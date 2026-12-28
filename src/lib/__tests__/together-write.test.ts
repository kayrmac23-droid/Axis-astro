import { describe, it, expect } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import { claimGate } from '@/lib/claim-gate'
import { detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { detectSensitiveClaims } from '@/lib/sensitive-subjects-scan'
import { SAMPLE_BIRTH, SAMPLE_CHAPTERS } from '@/lib/sample-reading'
import { TOGETHER_BRIEF, TOGETHER_EXAMPLES } from '@/lib/together/brief'
import { chaptersOfPart, partWords } from '@/lib/together/chapters'
import { checkTogetherPart, isTogetherDoctrineFinding } from '@/lib/together/check'
import { formatChapter, TOGETHER_PREFIX } from '@/lib/together/format'
import { chapterPlan, togetherSystemBlocks, togetherUserBlocks, writeTogetherPart } from '@/lib/together/write'

const dual = calculateDualChart(SAMPLE_BIRTH as never)
const noTime = calculateDualChart({ ...SAMPLE_BIRTH, birthTimeUnknown: true } as never)
const NOW = Date.UTC(2026, 11, 28)
const textOf = (b: Anthropic.TextBlockParam[]) => b.map(x => x.text).join('\n')

describe('the brief', () => {
  it('is short, and passes every scan the prose is held to', () => {
    expect(TOGETHER_BRIEF.split(/\s+/).length).toBeLessThanOrEqual(600)
    for (const t of [TOGETHER_BRIEF, TOGETHER_EXAMPLES]) {
      expect(detectBannedPhrasings(t)).toEqual([])
      expect(detectSensitiveClaims(t)).toEqual([])
    }
    expect(TOGETHER_BRIEF).not.toMatch(/\b(?:never|avoid|do not|don’t|don't)\b/i)   // positive instruction only
  })
  it('sends the same system blocks every time, cached', () => {
    expect(togetherSystemBlocks()).toEqual(togetherSystemBlocks())
    expect(togetherSystemBlocks()[0].cache_control).toEqual({ type: 'ephemeral' })
  })
})

describe('what the writer is given', () => {
  const blocks = togetherUserBlocks({ part: 'together-1', chartData: dual, priorParts: [], now: NOW })
  const text = textOf(blocks)
  it('has both charts, each in its own technique, and no orb', () => {
    expect(text).toContain('<tropical_facts>')
    expect(text).toContain('Moon trine Venus')
    const sidereal = text.slice(text.indexOf('<sidereal_facts>'), text.indexOf('</sidereal_facts>'))
    expect(sidereal).toContain('Swati')
    expect(sidereal).toMatch(/drishti|same sign/i)
    expect(sidereal).not.toMatch(/trine|square|Pluto/)
    expect(text).not.toMatch(/orb \d/)
  })
  it('lists the part’s chapters by key, and asks for its length', () => {
    for (const c of chaptersOfPart(chapterPlan(dual), 'together-1')) expect(text).toContain(`## ${c.key}: `)
    expect(text).toContain(partWords(chapterPlan(dual), 'together-1').toLocaleString('en-GB'))
    expect(text).toContain('LINE: ')
  })
  it('gives later parts the earlier text, cached, and no opening to write', () => {
    const later = togetherUserBlocks({ part: 'together-3', chartData: dual, now: NOW, priorParts: [{ part: 'together-1', text: 'A' }, { part: 'together-2', text: 'B' }] })
    expect(later.filter(b => b.cache_control)).toHaveLength(3)   // the facts and two parts: with the system block, the API's limit of four
    expect(textOf(later)).not.toContain('LINE: ')
    expect(textOf(later)).toContain('QUESTION: ')
    expect(later[0]).toEqual(blocks[0])   // the facts are the shared, cached prefix
  })
  it('has no house and no rising sign without a birth time', () => {
    const t = textOf(togetherUserBlocks({ part: 'together-1', chartData: noTime, priorParts: [], now: NOW }))
    expect(t).toContain('birth time is unknown')
    expect(t).not.toMatch(/House \d|## asc/)
  })
})

const reply = (text: string, seen: unknown[] = []) => ({
  messages: { stream: (p: unknown) => { seen.push(p); return {
    async *[Symbol.asyncIterator]() { for (let i = 0; i < text.length; i += 11) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: text.slice(i, i + 11) } } },
    finalMessage: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }),
  } } },
}) as unknown as Anthropic

describe('writing a part', () => {
  it('streams what it returns, with habits in the present tense', async () => {
    const seen: { model: string; temperature?: number }[] = []
    let streamed = ''
    const r = await writeTogetherPart('together-1', dual, [], { client: reply('LINE: You wait.\n\nYou’ll say yes last.', seen), now: NOW, onText: t => { streamed += t } })
    expect(streamed).toBe(r.text)
    expect(r.text).toBe('LINE: You wait.\n\nYou say yes last.')
    expect(seen[0]).not.toHaveProperty('temperature')
  })
})

describe('the claim gate on this format', () => {
  const gated = async (text: string, verdict: (p: string) => string) => {
    const passages: string[] = []
    const g = claimGate(() => {}, {
      label: 't', deadline: Date.now() + 60_000, prefix: TOGETHER_PREFIX,
      client: { messages: { create: async (p: { messages: { content: string }[] }) => { passages.push(p.messages[0].content); return { stop_reason: 'end_turn', content: [{ type: 'text', text: verdict(p.messages[0].content) }], usage: null } } } } as never,
    })
    g.push(text)
    return { r: await g.finish(), passages: passages.join('\n') }
  }
  const text = 'LINE: You wait.\n\n## sun: You lost someone\nTROPICAL: You stay.\nSIDEREAL: You weigh.\n\nYou take your time.\n\nKEEP: You wait, and you mean it.'
  it('reads headings and labelled lines as claims, without their labels', async () => {
    const { r, passages } = await gated(text, () => '{"findings":[]}')
    expect(r.text).toBe(text)
    expect(passages).toContain('] You lost someone')
    expect(passages).not.toMatch(/## sun|TROPICAL:|KEEP:/)
  })
  it('puts the label back on a rewrite, and keeps the chapter when its heading is cut', async () => {
    const rewrite = (p: string, words: string, to: string) => { const m = new RegExp(`\\[(\\d+)\\] ${words}`).exec(p); return m ? `{"findings":[{"n":${m[1]},"rule":"past","rewrite":"${to}"}]}` : '{"findings":[]}' }
    expect((await gated(text, p => rewrite(p, 'You stay', 'You hold.'))).r.text).toContain('TROPICAL: You hold.')
    expect((await gated(text, p => rewrite(p, 'You lost', ''))).r.text).toMatch(/## sun:\s*\nTROPICAL/)
  })
})

describe('the check that decides the cache', () => {
  const specs = [{ key: 'mars-venus', bodies: ['mars', 'venus'] }]
  const good = formatChapter('mars-venus', { ...SAMPLE_CHAPTERS[1], paragraphs: Array.from({ length: 5 }, (_, i) => `You hold on to the ${['kettle', 'ladder', 'bicycle', 'atlas', 'piano'][i]} question ${'and you keep looking at it from the other end of the room '.repeat(6)}until it settles.`), heading: 'You hold on', tropical: 'You hold.', sidereal: 'You look.', keep: 'You hold it a while longer.' })
  const find = (text: string, timeKnown = true) => checkTogetherPart(text, specs, { timeKnown, target: 410, first: false })
  it('passes a whole chapter', () => { expect(find(good).filter(isTogetherDoctrineFinding)).toEqual([]) })
  it('will not keep a part with a chapter missing', () => {
    const f = find(good.replace('## mars-venus: ', '## '))
    expect(f.map(x => x.check)).toContain('shape')
    expect(f.some(isTogetherDoctrineFinding)).toBe(true)
  })
  it('will not keep one that repeats the sample', () => {
    const f = find(good + '\n\n' + SAMPLE_CHAPTERS[2].paragraphs[1])
    expect(f.map(x => x.check)).toContain('sample-echo')
    expect(f.some(isTogetherDoctrineFinding)).toBe(true)
  })
  it('notes a planet or a house in the prose, and keeps the part', () => {
    const f = find(good.replace('You hold on to the kettle', 'Your Mars in the twelfth house holds on to the kettle'))
    expect(f.map(x => x.check)).toContain('technique')
    expect(f.some(isTogetherDoctrineFinding)).toBe(false)
  })
  it('will not keep one that ranks the accounts', () => {
    expect(find(good + '\n\nThe Sidereal one is the real you underneath the Tropical mask.').some(isTogetherDoctrineFinding)).toBe(true)
  })
})
