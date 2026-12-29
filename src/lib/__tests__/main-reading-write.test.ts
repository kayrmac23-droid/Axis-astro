// The main reading's writer (lib/main-reading/write.ts): what it is sent, and
// that the reader, the check and the cache all hold the same words.
import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'

vi.mock('@/lib/reading-cache', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/reading-cache')>(),
  getCachedReading: async () => null, setCachedReading: async () => {},
}))

import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { LETTER_THINKING_HEADROOM_TOKENS } from '@/lib/letter/write'
import { MAIN_BRIEF } from '@/lib/main-reading/brief'
import { MAIN_EXAMPLES_BLOCK } from '@/lib/main-reading/examples'
import { mainReadingFacts } from '@/lib/main-reading/facts'
import type { MainPlan } from '@/lib/main-reading/plan'
import { mainWriterBlocks, writeMainReading } from '@/lib/main-reading/write'
import { SHARED_RULES } from '@/lib/prompts'
import { ModelRefusalError } from '@/lib/reading-stream'

const chart = calculateDualChart(EXAMPLE_BIRTH)
const facts = mainReadingFacts(chart)
const PLAN: MainPlan = {
  entries: facts.map(b => {
    const solo = b.facts.filter(f => !f.pair)
    const t = solo.filter(f => f.frame === 'tropical'), s = solo.filter(f => f.frame === 'sidereal')
    return {
      body: b.body, together: `Together for ${b.body}.`,
      points: Array.from({ length: b.held ? 2 : 3 }, (_, i) => ({ claim: `Claim ${i}.`, daily: `Daily ${i}.`, facts: [t[i % t.length].id, s[i % s.length].id] })),
      strength: 'You are loyal.', cost: null, test: `TEST-ONLY ${b.body}`,
    }
  }),
}

/** One plan reply, then the writer's reply in small chunks. */
function stub(prose: string, stop = 'end_turn') {
  const calls: Anthropic.MessageStreamParams[] = []
  const client = { messages: { stream: vi.fn((params: Anthropic.MessageStreamParams) => {
    calls.push(params)
    const text = calls.length === 1 ? JSON.stringify(PLAN) : prose
    return {
      async *[Symbol.asyncIterator]() {
        for (const c of text.match(/[\s\S]{1,7}/g) ?? []) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: c } }
      },
      finalMessage: async () => ({ content: [{ type: 'text', text }], stop_reason: calls.length === 1 ? 'end_turn' : stop, usage: null }),
    }
  }) } } as unknown as Anthropic
  return { client, calls }
}

describe('mainWriterBlocks', () => {
  const text = mainWriterBlocks(facts, PLAN).map(b => b.text).join('\n')
  it('sends each entry with its words, its points and what the two placements do together', () => {
    expect(text).toContain('Together for moon.')
    expect(text).toMatch(/\[moon\][^\n]*about 400 words/)
    expect(text).toMatch(/\[sun\][^\n]*about 200 words/)
    expect(text).toContain('Daily 1.')
  })
  it('sends only the facts the plan cites, and never the plan\'s test', () => {
    expect(text).toContain('moon.t.house: ')
    expect(text).not.toContain('moon.t.square-jupiter')
    expect(text).not.toContain('moon.s.conjunction-ketu')
    expect(text).not.toContain('TEST-ONLY')
  })
  it('puts the task last', () => {
    expect(text.trimEnd().endsWith('</task>')).toBe(true)
    expect(text.indexOf('<task>')).toBeGreaterThan(text.indexOf('</chart_facts>'))
  })
})

describe('writeMainReading', () => {
  // A slow plan leaves the writing call to be cut off half way. The plan is kept, so
  // stopping here costs nothing and the browser's own second try has the full time.
  it('does not start writing with too little time left to finish', async () => {
    const { client, calls } = stub('## Moon\n\nYou wait.')
    await expect(writeMainReading(chart, { client, deadlineAt: Date.now() + 60_000 })).rejects.toThrow(/too little time/)
    expect(calls).toHaveLength(1)
    const again = stub('## Moon\n\nYou wait.')
    await expect(writeMainReading(chart, { client: again.client, deadlineAt: Date.now() + 290_000 })).resolves.toMatchObject({ text: '## Moon\n\nYou wait.' })
  })
  it('sends the brief and the examples, cached, and none of the section pipeline\'s rules', async () => {
    const { client, calls } = stub('## Moon\n\nYou wait.')
    await writeMainReading(chart, { client })
    const req = calls[1]
    const system = req.system as Anthropic.TextBlockParam[]
    expect(system.map(b => b.text)).toEqual([MAIN_BRIEF, MAIN_EXAMPLES_BLOCK])
    expect(system[1].cache_control).toEqual({ type: 'ephemeral' })
    expect(JSON.stringify(req)).not.toContain(SHARED_RULES.slice(0, 200))
    expect(req).toMatchObject({ model: 'claude-opus-5-5', thinking: { type: 'adaptive' }, output_config: { effort: 'medium' } })
    for (const k of ['temperature', 'top_p', 'top_k']) expect(req).not.toHaveProperty(k)
    const words = facts.reduce((n, b) => n + b.targetWords, 0)
    expect(req.max_tokens).toBe(words * 2 + LETTER_THINKING_HEADROOM_TOKENS)
  })
  it('streams the words it returns, with one heading level and the habitual present', async () => {
    const { client } = stub("### Moon\n\nYou'll go quiet when plans change. You'll be back.\n\n# Mars\n\nYou push.")
    let seen = ''
    let plan: MainPlan | undefined
    const r = await writeMainReading(chart, { client, onText: t => { seen += t }, onPlan: p => { plan = p } })
    expect(r.text).toBe("## Moon\n\nYou go quiet when plans change. You're back.\n\n## Mars\n\nYou push.")
    expect(seen).toBe(r.text)
    expect(r.truncated).toBe(false)
    expect(plan).toEqual(PLAN)
  })
  it('reports a cut-off reading', async () => {
    const { client } = stub('## Moon\n\nYou wa', 'max_tokens')
    expect((await writeMainReading(chart, { client })).truncated).toBe(true)
  })
  it('throws on an empty reply and on a refusal', async () => {
    await expect(writeMainReading(chart, { client: stub('  ').client })).rejects.toThrow(/empty/)
    await expect(writeMainReading(chart, { client: stub('no', 'refusal').client })).rejects.toBeInstanceOf(ModelRefusalError)
  })
})
