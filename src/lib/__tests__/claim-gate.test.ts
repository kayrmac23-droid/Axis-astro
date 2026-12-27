// The claim gate (lib/claim-gate.ts; DOCTRINE: SENSITIVE SUBJECTS 7). No model
// call: the checker is a stub, so these tests hold what the gate does with a
// verdict, never how good the verdict is.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  claimGate, gateText, claimGateEnabled, formatClaimGateLog, splitSentences,
  CLAIM_GATE_BRIEF, CLAIM_GATE_MODEL, type ClaimGateOptions,
} from '@/lib/claim-gate'

// Delivered by production on 2026-12-27; the word scan passed it.
const DIAGNOSIS = 'A bad diagnosis in the family, an awkward debt or a rival for the same role puts you on your mettle, and you come through it having grown.'
const SAFE = 'A tangled week or a rival for the same role puts you on your mettle.'
const BEFORE = 'When a project goes wrong at work, you get quieter and steadier.'
const AFTER = 'Jupiter is retrograde in Revati, so the growth shows on a second pass.'
const PARA = `${BEFORE} ${DIAGNOSIS} ${AFTER}`

type Finding = { n: number; rule?: string; rewrite?: unknown }
type Call = { params: Record<string, unknown> & { messages: { content: string }[] }; options: { timeout: number } }

/** A checker whose verdict on each passage is given by `judge`; a string reply is sent as is. */
function stub(judge: (passage: string, call: number) => Finding[] | string | Promise<Finding[] | string>) {
  const calls: Call[] = []
  const create = vi.fn(async (params: Call['params'], options: Call['options']) => {
    calls.push({ params, options })
    const v = await judge(params.messages[0].content, calls.length)
    return {
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify({ findings: v.map(f => ({ rule: 'event', ...f })) }) }],
      usage: { input_tokens: 900, output_tokens: 60, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    }
  })
  return { calls, client: { messages: { create } } as unknown as ClaimGateOptions['client'] }
}
const clean = () => stub(() => [])
/** Flags the sentence containing `needle`, by the number it carries in the request. */
const flag = (needle: string, rewrite: unknown) => stub(p => {
  const m = p.split('\n').map(l => /^\[(\d+)\] (.*)$/.exec(l)).find(x => x?.[2].includes(needle))
  return m ? [{ n: Number(m[1]), rewrite }] : []
})
const opts = (client: ClaimGateOptions['client'], extra: Partial<ClaimGateOptions> = {}): ClaimGateOptions =>
  ({ client, label: 'letter/test', deadline: Date.now() + 60_000, ...extra })

const long = (lead: string) => `${lead} ${'You keep the plan close and you check it again. '.repeat(26).trim()}`
const LETTER = ['## Sidereal', '## Who You Are', long('One.'), long('Two.'), '## Second theme', long('Three.'), long('Four.')].join('\n\n')

beforeEach(() => { vi.spyOn(console, 'log').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks() })

describe('splitSentences', () => {
  it('loses nothing, and keeps speech and an ellipsis inside their sentence', () => {
    const s = 'In a meeting you say, "I might be wrong, but…", and then you\'re right. You sit at 6°57\' of Scorpio. "Sorry," they say. You were thinking about lunch.'
    const parts = splitSentences(s)
    expect(parts.map(p => p.text + p.gap).join('')).toBe(s)
    expect(parts.map(p => p.text)).toEqual([
      'In a meeting you say, "I might be wrong, but…", and then you\'re right.',
      'You sit at 6°57\' of Scorpio.', '"Sorry," they say.', 'You were thinking about lunch.',
    ])
  })
})

describe('claimGate: a clean text', () => {
  it('reaches the reader byte for byte, however the stream is cut up', async () => {
    for (const size of [1, 7, 400, LETTER.length]) {
      let seen = ''
      const g = claimGate(t => { seen += t }, opts(clean().client))
      for (let i = 0; i < LETTER.length; i += size) g.push(LETTER.slice(i, i + size))
      const r = await g.finish()
      expect(seen).toBe(LETTER)
      expect(r).toMatchObject({ text: LETTER, rewritten: 0, cut: 0, unchecked: 0 })
    }
  })

  it('checks the first paragraph on its own, then larger passages, each with its heading', async () => {
    const s = clean()
    await gateText(LETTER, opts(s.client))
    const sent = s.calls.map(c => c.params.messages[0].content)
    expect(sent).toHaveLength(3)
    expect(sent[0]).toContain('## Who You Are')
    expect(sent[0]).not.toContain('Two.')
    expect(sent[1]).toContain('Two.')
    expect(sent[2].indexOf('## Second theme')).toBeLessThan(sent[2].indexOf('Three.'))
  })
})

describe('claimGate: before the reader sees it', () => {
  it('holds a passage until its verdict arrives', async () => {
    let release = () => {}
    const waiting = new Promise<void>(r => { release = r })
    let seen = ''
    const g = claimGate(t => { seen += t }, opts(stub(async () => { await waiting; return [] }).client))
    g.push(`${PARA}\n\nNext`)
    await new Promise(r => setTimeout(r, 10))
    expect(seen).toBe('')
    release()
    await g.finish()
    expect(seen).toBe(`${PARA}\n\nNext`)
  })

  it('keeps the order when a later verdict arrives first', async () => {
    let seen = ''
    const g = claimGate(t => { seen += t }, opts(stub(async (_p, n) => { await new Promise(r => setTimeout(r, n === 1 ? 30 : 0)); return [] }).client))
    g.push(LETTER)
    await g.finish()
    expect(seen).toBe(LETTER)
  })
})

describe('claimGate: a flagged sentence', () => {
  it('is replaced, and every other word stands', async () => {
    const r = await gateText(`## Theme\n\n${PARA}\n\nThe next paragraph.`, opts(flag('diagnosis', SAFE).client))
    expect(r.text).toBe(`## Theme\n\n${BEFORE} ${SAFE} ${AFTER}\n\nThe next paragraph.`)
    expect(r).toMatchObject({ rewritten: 1, cut: 0, unchecked: 0 })
  })

  it('is cut when the checker gives no replacement', async () => {
    const r = await gateText(PARA, opts(flag('diagnosis', '').client))
    expect(r.text).toBe(`${BEFORE} ${AFTER}`)
    expect(r).toMatchObject({ rewritten: 0, cut: 1 })
  })

  it('leaves no stray space when it ends a paragraph, and no gap when it was the paragraph', async () => {
    expect((await gateText(`${BEFORE} ${DIAGNOSIS}\n\n${AFTER}`, opts(flag('diagnosis', '').client))).text).toBe(`${BEFORE}\n\n${AFTER}`)
    expect((await gateText(`${BEFORE}\n\n${DIAGNOSIS}\n\n${AFTER}`, opts(flag('diagnosis', '').client))).text).toBe(`${BEFORE}\n\n${AFTER}`)
  })

  it.each([
    ['still carries a sensitive claim', 'An illness in the family puts you on your mettle.'],
    ['brings in a planet the sentence did not name', 'Saturn puts you on your mettle.'],
    ['brings in a number the sentence did not give', 'By 40 you are on your mettle.'],
    ['brings in a house the sentence did not name', 'Your tenth house puts you on your mettle.'],
    ['is a heading', '## On your mettle'],
    ['runs over a line', 'You are on your mettle.\n\nYou grow.'],
    ['is far longer than the sentence', `You are on your mettle ${'and you keep going '.repeat(20)}.`],
    ['ranks the two accounts', 'Your real self is on its mettle.'],
    ['is not text', 7],
  ])('is cut when the replacement %s', async (_why, rewrite) => {
    const r = await gateText(PARA, opts(flag('diagnosis', rewrite).client))
    expect(r.text).toBe(`${BEFORE} ${AFTER}`)
    expect(r.cut).toBe(1)
  })

  it('puts a habitual "you\'ll" in the replacement in the present tense', async () => {
    const r = await gateText(PARA, opts(flag('diagnosis', "You'll rise to a tangled week.").client))
    expect(r.text).toContain('You rise to a tangled week.')
  })

  it('never changes a heading', async () => {
    const s = clean()
    await gateText(`## A Hard Year\n\n${BEFORE}`, opts(s.client))
    expect(s.calls[0].params.messages[0].content).not.toMatch(/\[\d+\] ## /)
  })
})

describe('claimGate: when the check cannot run', () => {
  const failing = () => stub(() => { throw new Error('overloaded') })

  it('delivers the text, says it is unchecked, and still cuts what the word scan catches', async () => {
    const r = await gateText(`${BEFORE} A health scare sends you towards better habits. ${AFTER}`, opts(failing().client))
    expect(r.text).toBe(`${BEFORE} ${AFTER}`)
    expect(r).toMatchObject({ unchecked: 1, cut: 1 })
  })

  it('asks once more when the reply is not a usable verdict, then gives up', async () => {
    const once = stub((_p, n) => (n === 1 ? 'Looks fine to me.' : []))
    expect(await gateText(PARA, opts(once.client))).toMatchObject({ text: PARA, unchecked: 0 })
    expect(once.calls).toHaveLength(2)
    for (const bad of ['no json', '{"findings":"none"}', '{"findings":[{"n":99,"rule":"event","rewrite":""}]}', '{}']) {
      const s = stub(() => bad)
      expect(await gateText(BEFORE, opts(s.client)), bad).toMatchObject({ text: BEFORE, unchecked: 1 })
      expect(s.calls).toHaveLength(2)
    }
  })

  it('starts no call when the deadline is too close, and never outlasts it', async () => {
    const s = clean()
    expect(await gateText(BEFORE, opts(s.client, { deadline: Date.now() + 1_000 }))).toMatchObject({ text: BEFORE, unchecked: 1 })
    expect(s.calls).toHaveLength(0)
    const t = clean()
    await gateText(BEFORE, opts(t.client, { deadline: Date.now() + 10_000 }))
    // One SDK retry fits inside what is left.
    expect(t.calls[0].options.timeout).toBeLessThanOrEqual(5_000)
  })

  it('the word scan has the last word even when the checker passes a sentence', async () => {
    const r = await gateText(`${BEFORE} You lose your job. ${AFTER}`, opts(clean().client))
    expect(r.text).toBe(`${BEFORE} ${AFTER}`)
  })
})

describe('the request', () => {
  it('uses a legal shape for the checking model and sends the passage alone', async () => {
    const s = clean()
    const usage: unknown[] = []
    await gateText(PARA, opts(s.client, { onUsage: (_m, u) => { usage.push(u) } }))
    const p = s.calls[0].params
    expect(p.model).toBe(CLAIM_GATE_MODEL)
    expect(p.thinking).toEqual({ type: 'adaptive' })
    for (const k of ['temperature', 'top_p', 'top_k']) expect(p).not.toHaveProperty(k)
    expect(p.system).toBe(CLAIM_GATE_BRIEF)
    expect(p.messages[0].content).toBe(`<passage>\n[1] ${BEFORE}\n[2] ${DIAGNOSIS}\n[3] ${AFTER}\n</passage>`)
    expect(usage).toHaveLength(1)
  })
})

describe('the switch and the log', () => {
  it('is on unless AXIS_CLAIM_GATE is exactly "false"', () => {
    expect(claimGateEnabled({})).toBe(true)
    expect(claimGateEnabled({ AXIS_CLAIM_GATE: 'true' })).toBe(true)
    expect(claimGateEnabled({ AXIS_CLAIM_GATE: 'false' })).toBe(false)
  })

  it('logs counts and rules, never the reader\'s text', async () => {
    const r = await gateText(PARA, opts(flag('diagnosis', SAFE).client))
    const line = formatClaimGateLog('letter/sidereal', r)
    expect(line).toBe('[AXIS_CLAIMS] section=letter/sidereal passages=1 rewritten=1 cut=0 unchecked=0 rules=event:1')
    expect(line).not.toMatch(/diagnosis/)
  })
})
