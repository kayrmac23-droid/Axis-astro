// The letter's critique, revise and cache (lib/letter/critique.ts, revise.ts,
// cache.ts). Every deterministic check runs on fixture text, with a clean
// control for each; the model call is a stub. Nothing here spends money.
import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import {
  deterministicLetterFindings, letterLengthBounds, rederivedAspects, splitSections, countAspectMentions,
  mostRepeatedAspect, aspectRefFromKey, parseRubricReply, rubricFindings, criteriaFor, evaluateLetterPart,
  LETTER_RUBRIC, type LetterFinding,
} from '@/lib/letter/critique'
import { faultsFor, pickFewerFindings, cacheable, checkLetterPart, whyKept, letterReviseEnabled, letterRubricEnabled, formatLetterCheckLog } from '@/lib/letter/revise'
import { letterPartCacheKey } from '@/lib/letter/cache'
import {
  letterSystemBlocks, letterUserBlocks, letterRevisionBlock, LETTER_PART_TARGET_WORDS, LETTER_WRITER_VERSION,
} from '@/lib/letter/write'
import type { TropicalPlan, SiderealPlan } from '@/lib/letter/plan'

const REFERENCE = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const dual = calculateDualChart(REFERENCE)

// n words of plain second-person prose with no findings of any kind.
function prose(n: number): string {
  const sentence = 'You keep a light on for people who have left, and you notice the quiet only afterwards. '
  const out: string[] = []
  while (out.join(' ').split(/\s+/).length < n) out.push(sentence.trim())
  return out.join(' ').split(/\s+/).slice(0, n).join(' ') + '.'
}

const PLAN: TropicalPlan = {
  frame: 'tropical',
  centralSentence: 'You keep the lamp lit.',
  shape: [],
  themes: [
    { id: 't1', title: 'The Lamp Left On', claim: 'c', contrast: 'c', gift: 'g', cost: 'k', image: 'a lamp', evidence: [] },
    { id: 't2', title: 'The Late Answer', claim: 'c', contrast: 'c', gift: 'g', cost: 'k', image: 'a door', evidence: [] },
  ],
  aspectLedger: [
    { aspect: 'Moon square Saturn', owner: 't1' },
    { aspect: 'Sun trine Mercury',  owner: 't2' },
    { aspect: 'Venus sextile Mars', owner: 'none' },
  ],
}

const kinds = (fs: LetterFinding[]) => fs.map(f => f.check)
const clean = (part: 'tropical' | 'sidereal' | 'divergence' = 'divergence') => prose(LETTER_PART_TARGET_WORDS[part])

describe('deterministic checks', () => {
  it('a clean part of the right length has no findings', () => {
    expect(deterministicLetterFindings('divergence', clean())).toEqual([])
  })

  it('flags a working leak (aspect motion, orb class) and not the bare words', () => {
    const leaky = clean() + '\n\nYour Moon makes a close square to Saturn, applying.'
    const f = deterministicLetterFindings('divergence', leaky).find(x => x.check === 'working-leak')
    expect(f?.detail).toMatch(/orb-class|aspect-motion/)
    // Control: "close" and "applying" in sentences about a life.
    const ok = clean() + '\n\nYou are close to your sister, and you keep applying for the same kind of job.'
    expect(kinds(deterministicLetterFindings('divergence', ok))).not.toContain('working-leak')
  })

  it('flags a doctrine phrasing and names it in the detail but not in the fault', () => {
    const f = deterministicLetterFindings('divergence', clean() + '\n\nYou carry an incarnational core.').find(x => x.check === 'banned-phrasing')
    expect(f?.detail).toContain('incarnational core')
    expect(f?.fault).not.toContain('incarnational core')
    expect(kinds(deterministicLetterFindings('divergence', clean() + '\n\nYou carry a steady core of habits.'))).not.toContain('banned-phrasing')
  })

  it('flags a gendered pronoun for the reader, not a third party it plainly belongs to', () => {
    const bad = clean() + '\n\nYou are the one who stays. She waits at the window.'
    expect(kinds(deterministicLetterFindings('divergence', bad))).toContain('gendered-pronoun')
    const ok = clean() + '\n\nYour mother rings on Sundays, and she asks about the garden.'
    expect(kinds(deterministicLetterFindings('divergence', ok))).not.toContain('gendered-pronoun')
  })

  it('flags "you\'ll" in either apostrophe, and nothing else', () => {
    expect(kinds(deterministicLetterFindings('divergence', clean() + "\n\nYou'll go quiet."))).toContain('future-habitual')
    expect(kinds(deterministicLetterFindings('divergence', clean() + '\n\nYou’ll go quiet.'))).toContain('future-habitual')
    expect(kinds(deterministicLetterFindings('divergence', clean() + "\n\nYou're quiet, and you've always been."))).not.toContain('future-habitual')
  })

  it('holds the length to within 20% of the part target, both ends inclusive', () => {
    for (const part of ['tropical', 'sidereal', 'divergence'] as const) {
      const { min, max } = letterLengthBounds(part)
      expect(min).toBe(Math.round(LETTER_PART_TARGET_WORDS[part] * 0.8))
      expect(max).toBe(Math.round(LETTER_PART_TARGET_WORDS[part] * 1.2))
      expect(kinds(deterministicLetterFindings(part, prose(min)))).not.toContain('length')
      expect(kinds(deterministicLetterFindings(part, prose(max)))).not.toContain('length')
      expect(kinds(deterministicLetterFindings(part, prose(min - 1)))).toContain('length')
      expect(kinds(deterministicLetterFindings(part, prose(max + 1)))).toContain('length')
    }
  })
})

describe('an aspect owned by another theme', () => {
  const body = (extra: string) => `${prose(60)}\n\n## The Lamp Left On\n\nYou keep watch, because your Moon sits in a hard square to Saturn.\n\n## The Late Answer\n\n${extra}\n`

  it('the owner may explain it; a handle elsewhere is fine', () => {
    const text = body('You answer slowly, and the lamp left on is still what you answer from.')
    expect(rederivedAspects(text, PLAN)).toEqual([])
  })

  it('flags an aspect explained in a section that does not own it', () => {
    const text = body('You answer slowly, because the Moon square Saturn holds the reply back.')
    expect(rederivedAspects(text, PLAN)).toEqual([{ section: 'The Late Answer', aspect: 'Moon square Saturn' }])
  })

  it('flags it in the opening, which owns nothing', () => {
    const text = `Your Sun trine Mercury makes you quick.\n\n## The Lamp Left On\n\nYou keep watch.\n\n## The Late Answer\n\nYou wait.`
    expect(rederivedAspects(text, PLAN)).toEqual([{ section: '(opening)', aspect: 'Sun trine Mercury' }])
  })

  it('an aspect with owner "none" is nobody\'s and is never flagged', () => {
    const text = body('Your Venus sextile Mars is easy company.')
    expect(rederivedAspects(text, PLAN)).toEqual([])
  })

  it('needs both bodies and the type in one sentence', () => {
    const text = body('Your Moon is tender. Saturn is patient. A square is a shape.')
    expect(rederivedAspects(text, PLAN)).toEqual([])
  })

  it('reaches the findings only for a Tropical plan', () => {
    const text = body('You answer slowly, because the Moon square Saturn holds the reply back.') + clean('tropical')
    expect(kinds(deterministicLetterFindings('tropical', text, PLAN))).toContain('rederived-aspect')
    expect(kinds(deterministicLetterFindings('divergence', text))).not.toContain('rederived-aspect')
  })

  it('counts the sentences that name an aspect and finds the most repeated', () => {
    const refs = [aspectRefFromKey('Moon|Saturn|square')!, aspectRefFromKey('Mercury|Sun|trine')!]
    const text = 'The Moon square Saturn matters. It is the Saturn–Moon square again? No: your Moon is in a square with Saturn. Your Sun trine Mercury helps.'
    expect(countAspectMentions(text, refs).get('Moon|Saturn|square')).toBe(3)
    expect(mostRepeatedAspect(text, refs)).toEqual({ key: 'Moon|Saturn|square', count: 3 })
    expect(mostRepeatedAspect('Nothing here.', refs)).toBeNull()
  })

  it('splits at "## " headings', () => {
    expect(splitSections('intro\n\n## A\n\nx\n\n## B\n\ny').map(s => s.heading)).toEqual(['', 'A', 'B'])
  })
})

describe('the rubric verdict', () => {
  const good = { specificity: 4, voice: 3, faithfulness: 4, the_law: 3, valence: 3 }

  it('criteria: timing is the Sidereal part\'s alone', () => {
    expect(criteriaFor('tropical')).not.toContain('timing')
    expect(criteriaFor('divergence')).not.toContain('timing')
    expect(criteriaFor('sidereal')).toContain('timing')
  })

  it('parses a verdict, with a code fence or prose around it', () => {
    const reply = 'Here you go:\n```json\n' + JSON.stringify({ scores: good, issues: [] }) + '\n```'
    expect(parseRubricReply(reply, 'tropical')?.scores).toEqual(good)
  })

  it('rejects a verdict missing a criterion, out of range, or not JSON', () => {
    expect(parseRubricReply(JSON.stringify({ scores: { ...good, voice: undefined } }), 'tropical')).toBeNull()
    expect(parseRubricReply(JSON.stringify({ scores: { ...good, voice: 9 } }), 'tropical')).toBeNull()
    expect(parseRubricReply('no json', 'tropical')).toBeNull()
    expect(parseRubricReply(JSON.stringify({ scores: good }), 'sidereal')).toBeNull() // timing missing
  })

  it('every criterion under 3 is a finding, carrying the evaluator\'s problem as the fault', () => {
    const r = parseRubricReply(JSON.stringify({
      scores: { ...good, voice: 2, valence: 1 },
      issues: [{ criterion: 'voice', problem: 'The Moon theme turns into a lecture.' }],
    }), 'tropical')!
    const fs = rubricFindings(r)
    expect(fs.map(f => f.check)).toEqual(['rubric', 'rubric'])
    expect(fs[0].fault).toBe('The Moon theme turns into a lecture.')
    expect(fs[1].fault).toMatch(/valence/) // no issue given: a plain fallback
    expect(rubricFindings(parseRubricReply(JSON.stringify({ scores: good }), 'tropical')!)).toEqual([])
  })
})

// ── The model call and the revise step, against a stub ───────────────────────

function stub(replies: Array<string | Error>) {
  const calls: Anthropic.MessageStreamParams[] = []
  const client = {
    messages: {
      stream: vi.fn((params: Anthropic.MessageStreamParams, _o?: unknown) => {
        const reply = replies[calls.length] ?? ''
        calls.push(params)
        const msg = { content: [{ type: 'text', text: reply instanceof Error ? '' : reply }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }
        const events = reply instanceof Error ? [] : [{ type: 'content_block_delta', delta: { type: 'text_delta', text: reply } }]
        return {
          async *[Symbol.asyncIterator]() { for (const e of events) yield e },
          finalMessage: async () => { if (reply instanceof Error) throw reply; return msg },
        }
      }),
    },
  } as unknown as Anthropic
  return { client, calls }
}

const verdict = (scores: Record<string, number>, issues: unknown[] = []) => JSON.stringify({ scores, issues })
const PASS = verdict({ specificity: 4, voice: 4, faithfulness: 4, the_law: 4, valence: 4 })
const FAIL = verdict({ specificity: 4, voice: 2, faithfulness: 4, the_law: 4, valence: 4 }, [{ criterion: 'voice', problem: 'It reads as a lecture.' }])
const base = { part: 'divergence' as const, chartData: dual, priorParts: [{ part: 'tropical' as const, text: 'T.' }, { part: 'sidereal' as const, text: 'S.' }] }

describe('evaluateLetterPart', () => {
  it('one call on the evaluation model, the rubric as the system, the part and the facts as the user', async () => {
    const { client, calls } = stub([PASS])
    const c = await evaluateLetterPart('divergence', clean(), undefined, 'CHART-FACTS-MARKER', { client })
    expect(calls).toHaveLength(1)
    expect(calls[0].model).toBe('claude-sonnet-5-5')
    expect(calls[0].thinking).toEqual({ type: 'adaptive' })
    expect(calls[0]).not.toHaveProperty('temperature')
    expect((calls[0].system as Anthropic.TextBlockParam[])[0].text).toBe(LETTER_RUBRIC)
    const user = (calls[0].messages[0].content as string)
    expect(user).toContain('CHART-FACTS-MARKER')
    expect(c.findings).toEqual([])
    expect(c.rubric?.scores.voice).toBe(4)
  })

  it('a failing score becomes a finding; a failed model call leaves the deterministic findings standing', async () => {
    const failing = await evaluateLetterPart('divergence', clean(), undefined, 'x', { client: stub([FAIL]).client })
    expect(kinds(failing.findings)).toEqual(['rubric'])
    const errored = await evaluateLetterPart('divergence', clean() + "\n\nYou'll go.", undefined, 'x', { client: stub([new Error('boom')]).client })
    expect(errored.rubric).toBeNull()
    expect(errored.rubricError).toBe('boom')
    expect(kinds(errored.findings)).toEqual(['future-habitual'])
  })

  it('deterministicOnly makes no call', async () => {
    const { client, calls } = stub([])
    await evaluateLetterPart('divergence', clean(), undefined, 'x', { client, deterministicOnly: true })
    expect(calls).toHaveLength(0)
  })
})

describe('checkLetterPart (critique, then at most one revision)', () => {
  const first = clean()          // in band, no deterministic finding
  const better = clean() + ' '   // a distinct reply, equally clean

  it('a clean first pass: one critique call, no revision, cacheable', async () => {
    const { client, calls } = stub([PASS])
    const r = await checkLetterPart({ ...base, text: first, truncated: false, client })
    expect(calls).toHaveLength(1)
    expect(r).toMatchObject({ kept: 'first', cacheable: true })
  })

  it('a finding earns one revision, then a second critique; fewer findings keeps the revision', async () => {
    const { client, calls } = stub([FAIL, better, PASS])
    const r = await checkLetterPart({ ...base, text: first, truncated: false, client })
    expect(calls).toHaveLength(3)
    expect(calls[1].model).toBe('claude-opus-5-5')
    expect(r.kept).toBe('second')
    expect(r.text).toBe(better)
    expect(r.cacheable).toBe(true)
  })

  it('reports the revised draft and why the kept version won', async () => {
    const win = await checkLetterPart({ ...base, text: first, truncated: false, client: stub([FAIL, better, PASS]).client })
    expect(win).toMatchObject({ revised: better, why: 'fewer', kept: 'second' })
    const tie = await checkLetterPart({ ...base, text: first, truncated: false, client: stub([FAIL, better, FAIL]).client })
    expect(tie).toMatchObject({ revised: better, why: 'tie', kept: 'first' })
    const more = await checkLetterPart({ ...base, text: first, truncated: false, client: stub([FAIL, 'short', FAIL]).client })
    expect(more).toMatchObject({ revised: 'short', why: 'more', kept: 'first' })
    expect(whyKept(3, { text: ' ', count: 0 })).toBe('empty')
    expect(whyKept(2, { text: 'x', count: 1 })).toBe('fewer')
    expect(whyKept(2, { text: 'x', count: 2 })).toBe('tie')
    expect(whyKept(2, { text: 'x', count: 3 })).toBe('more')
  })

  it('the revision request names the faults and does not contain the failed draft or the rubric', async () => {
    const draft = clean() + ' DRAFT-MARKER-SENTENCE-THAT-MUST-NOT-RETURN.'
    const { client, calls } = stub([FAIL, better, PASS])
    await checkLetterPart({ ...base, text: draft, truncated: false, client })
    const sent = JSON.stringify([calls[1].system, calls[1].messages])
    expect(sent).toContain('It reads as a lecture.')
    expect(sent).toContain('REWRITE REQUIRED')
    expect(sent).not.toContain('DRAFT-MARKER-SENTENCE-THAT-MUST-NOT-RETURN')
    expect(sent).not.toContain(LETTER_RUBRIC.slice(0, 80))
  })

  it('a tie keeps the first', async () => {
    const { client } = stub([FAIL, better, FAIL])
    const r = await checkLetterPart({ ...base, text: first, truncated: false, client })
    expect(r.kept).toBe('first')
    expect(r.text).toBe(first)
  })

  it('a revision with more findings is discarded', async () => {
    const { client } = stub([FAIL, 'short', FAIL])
    const r = await checkLetterPart({ ...base, text: first, truncated: false, client })
    expect(r.kept).toBe('first')
  })

  it('revise:false critiques and stops; so does a part with no time left', async () => {
    const a = stub([FAIL])
    expect((await checkLetterPart({ ...base, text: first, truncated: false, client: a.client, revise: false })).skipped).toBe('disabled')
    expect(a.calls).toHaveLength(1)
    const b = stub([FAIL])
    expect((await checkLetterPart({ ...base, text: first, truncated: false, client: b.client, canRevise: () => false })).skipped).toBe('no-time')
    expect(b.calls).toHaveLength(1)
  })

  it('a failed revision keeps the first; a truncated part is never critiqued', async () => {
    const a = stub([FAIL, new Error('overloaded')])
    const r = await checkLetterPart({ ...base, text: first, truncated: false, client: a.client })
    expect(r).toMatchObject({ kept: 'first', skipped: 'revise-failed' })
    const t = stub([])
    const rt = await checkLetterPart({ ...base, text: first, truncated: true, client: t.client })
    expect(t.calls).toHaveLength(0)
    expect(rt).toMatchObject({ skipped: 'truncated', cacheable: false })
  })

  it('rubric:false makes no model call, reserves nothing, and decides the cache deterministically', async () => {
    const before: string[] = []
    const { client, calls } = stub([])
    const ok = await checkLetterPart({ ...base, text: first, truncated: false, client, rubric: false, revise: false, beforeCall: k => before.push(k) })
    expect(calls).toHaveLength(0)
    expect(before).toEqual([])
    expect(ok).toMatchObject({ kept: 'first', cacheable: true })
    expect(ok.first.rubric).toBeNull()
    // A deterministic doctrine finding still blocks the cache without the rubric.
    const banned = first + ' Your Sidereal chart is the deeper truth beneath the Tropical one.'
    const bad = await checkLetterPart({ ...base, text: banned, truncated: false, client, rubric: false, revise: false })
    expect(calls).toHaveLength(0)
    expect(bad.cacheable).toBe(false)
  })

  it('reports each call to the caller, before and after', async () => {
    const before: string[] = [], after: string[] = []
    const { client } = stub([FAIL, better, PASS])
    await checkLetterPart({ ...base, text: first, truncated: false, client, beforeCall: k => before.push(k), afterCall: k => after.push(k) })
    expect(before).toEqual(['critique', 'revise', 'critique'])
    expect(after).toEqual(['critique', 'revise', 'critique'])
  })
})

describe('what is kept and cached', () => {
  const f = (check: LetterFinding['check'], fault = 'x'): LetterFinding => ({ check, detail: 'd', fault })
  it('fewer findings wins, a tie keeps the first, an empty rewrite never wins', () => {
    expect(pickFewerFindings({ text: 'a', findings: [f('rubric'), f('length')] }, { text: 'b', findings: [f('rubric')] }).kept).toBe('second')
    expect(pickFewerFindings({ text: 'a', findings: [f('rubric')] }, { text: 'b', findings: [f('length')] }).kept).toBe('first')
    expect(pickFewerFindings({ text: 'a', findings: [f('rubric')] }, { text: ' ', findings: [] }).kept).toBe('first')
  })
  it('only a doctrine finding blocks the cache: THE LAW, a banned phrasing, a gendered pronoun', () => {
    expect(cacheable([])).toBe(true)
    expect(cacheable([f('banned-phrasing')])).toBe(false)
    expect(cacheable([f('gendered-pronoun')])).toBe(false)
    expect(cacheable([{ ...f('rubric'), criterion: 'the_law' }])).toBe(false)
    // One doctrine finding among harmless ones still blocks.
    expect(cacheable([f('working-leak'), f('length'), f('banned-phrasing')])).toBe(false)
  })
  it('working leaks, "you\'ll", length, a re-derived aspect and the other rubric findings are logged, not blocking', () => {
    for (const check of ['working-leak', 'future-habitual', 'length', 'rederived-aspect', 'rubric'] as const)
      expect(cacheable([f(check)]), check).toBe(true)
    for (const criterion of ['specificity', 'voice', 'faithfulness', 'valence', 'timing'] as const)
      expect(cacheable([{ ...f('rubric'), criterion }]), criterion).toBe(true)
    expect(cacheable([f('working-leak'), f('future-habitual'), f('length'), f('rederived-aspect'), f('rubric')])).toBe(true)
  })
  it('a rubric finding carries its criterion', () => {
    const fs = rubricFindings({ scores: { voice: 2, the_law: 2, specificity: 4 }, issues: [] })
    expect(fs.map(x => x.criterion).sort()).toEqual(['the_law', 'voice'])
  })
  it('end to end: a part with only a leak and a "you\'ll" is cached; a failing the_law score is not; a truncated part is not', async () => {
    const leaky = clean() + "\n\nYou'll go."
    const a = await checkLetterPart({ ...base, text: leaky, truncated: false, client: stub([PASS]).client, revise: false })
    expect(kinds(a.first.findings)).toEqual(['future-habitual'])
    expect(a).toMatchObject({ skipped: 'disabled', cacheable: true })
    const lawFail = verdict({ specificity: 4, voice: 4, faithfulness: 4, the_law: 2, valence: 4 }, [{ criterion: 'the_law', problem: 'One frame sits beneath the other.' }])
    const b = await checkLetterPart({ ...base, text: clean(), truncated: false, client: stub([lawFail]).client, revise: false })
    expect(b.cacheable).toBe(false)
    const c = await checkLetterPart({ ...base, text: clean(), truncated: true, client: stub([]).client })
    expect(c.cacheable).toBe(false)
  })
  it('revision is on only when AXIS_LETTER_REVISE is exactly "true"', () => {
    expect(letterReviseEnabled({})).toBe(false)
    expect(letterReviseEnabled({ AXIS_LETTER_REVISE: '' })).toBe(false)
    expect(letterReviseEnabled({ AXIS_LETTER_REVISE: '1' })).toBe(false)
    expect(letterReviseEnabled({ AXIS_LETTER_REVISE: 'TRUE' })).toBe(false)
    expect(letterReviseEnabled({ AXIS_LETTER_REVISE: 'true' })).toBe(true)
    expect(letterRubricEnabled({})).toBe(false)
    expect(letterRubricEnabled({ AXIS_LETTER_RUBRIC: '1' })).toBe(false)
    expect(letterRubricEnabled({ AXIS_LETTER_RUBRIC: 'true' })).toBe(true)
  })
  it('faults are de-duplicated', () => {
    expect(faultsFor([f('rubric', 'a'), f('length', 'a'), f('rubric', 'b')])).toEqual(['a', 'b'])
  })
})

describe('the writer never sees the rubric or the failed draft', () => {
  it('the revision block lists faults only', () => {
    const b = letterRevisionBlock(['It reads as a lecture.', 'The part is too short.'])
    expect(b).toContain('· It reads as a lecture.')
    expect(b).toContain('· The part is too short.')
    expect(b).toMatch(/in full/)
  })
  it('no writer block, with or without a revision, contains the rubric', () => {
    const sidereal: SiderealPlan = { frame: 'sidereal', centralSentence: 'c', lagnaLord: null, themes: [], indications: { direction: 'same', toward: '', summary: '', evidence: [] }, nakshatraImage: null, chapter: null }
    const blocks = [
      ...letterSystemBlocks(),
      ...letterUserBlocks({ part: 'sidereal', chartData: dual, priorParts: [], plan: sidereal, revision: ['A fault.'] }),
    ].map(b => b.text).join('\n')
    for (const line of LETTER_RUBRIC.split('\n').map(l => l.trim()).filter(l => l.length >= 50)) expect(blocks).not.toContain(line)
    expect(blocks).toContain('REWRITE REQUIRED')
  })
  it('a first-pass request has no rewrite block', () => {
    const blocks = letterUserBlocks({ part: 'divergence', chartData: dual, priorParts: [] }).map(b => b.text).join('\n')
    expect(blocks).not.toContain('REWRITE REQUIRED')
  })
})

describe('the checked-part cache key', () => {
  const scope = { birth: REFERENCE, dasha: 'Venus/Mars' }
  it('differs by part, chart and dasha, and is stable otherwise', () => {
    const k = letterPartCacheKey(scope, 'tropical')
    expect(letterPartCacheKey(scope, 'tropical')).toBe(k)
    expect(letterPartCacheKey(scope, 'sidereal')).not.toBe(k)
    expect(letterPartCacheKey({ ...scope, dasha: 'Venus/Sun' }, 'tropical')).not.toBe(k)
    expect(letterPartCacheKey({ ...scope, birth: { ...REFERENCE, day: 24 } }, 'tropical')).not.toBe(k)
    expect(k).toMatch(/^axis:letter-checked:[0-9a-f]{40}$/)
  })
  it('is bound to the prompt and writer versions', () => {
    expect(LETTER_WRITER_VERSION).toBeTruthy()
    expect(letterPartCacheKey(scope, 'tropical')).not.toContain('letter-v1')
  })
})

describe('[AXIS_LETTER_CHECK] log line', () => {
  it('carries counts, leak patterns and the rubric criterion, so the logs say what to fix next', () => {
    const findings: LetterFinding[] = [
      { check: 'working-leak', detail: 'd', fault: 'f', count: 3, patterns: { 'house-gloss': 2, 'reason-sentence': 1 } },
      { check: 'future-habitual', detail: 'd', fault: 'f', count: 1 },
      { check: 'rubric', criterion: 'the_law', detail: 'd', fault: 'f' },
    ]
    const line = formatLetterCheckLog('sidereal', {
      text: 't', kept: 'first', cacheable: false, skipped: 'disabled',
      first: { part: 'sidereal', words: 1, findings, rubric: null, usage: null },
    }, 'uncached')
    expect(line).toBe('[AXIS_LETTER_CHECK] part=sidereal outcome=uncached kept=first first=3(working-leak×3[house-gloss:2,reason-sentence:1],future-habitual,rubric:the_law) skipped=disabled')
  })

  it('the deterministic findings carry the counts the line prints', () => {
    const text = clean() + "\n\nThat's why you'll go quiet. The house of money and values matters, and you'll be fine."
    const fs = deterministicLetterFindings('divergence', text)
    expect(fs.find(f => f.check === 'future-habitual')?.count).toBe(2)
    const leak = fs.find(f => f.check === 'working-leak')
    expect(leak?.count).toBeGreaterThan(0)
    expect(Object.values(leak?.patterns ?? {}).reduce((a, b) => a + b, 0)).toBe(leak?.count)
  })
})

// ── 2026-12-18 review: unknown birth time, leak faults, rubric scope ────────
import { unknownTimeSentences, workingLeakFault, letterCritiqueContext } from '@/lib/letter/critique'
import { isDoctrineFinding } from '@/lib/letter/revise'
import { writerFactsFor } from '@/lib/letter/writer-facts'

describe('unknown birth time: a time-dependent fact stated as the reader\'s', () => {
  const find = (t: string, timeKnown: boolean) =>
    deterministicLetterFindings('sidereal', clean('sidereal') + '\n\n' + t, undefined, { timeKnown }).find(f => f.check === 'unknown-time')

  for (const bad of [
    'You put your effort where people can see it, because Saturn sits in your tenth house.',
    'Jupiter, your Lagna lord, is in its own sign.',
    'The Ketu mahadasha asks you to let go.',
    'Your rising sign is Leo.',
    'Saturn sits in House 10.',
  ]) it(`flags: ${bad}`, () => {
    const f = find(bad, false)
    expect(f).toBeDefined()
    expect(isDoctrineFinding(f!)).toBe(true)
    expect(f!.fault).not.toContain(bad)
    expect(find(bad, true)).toBeUndefined()
  })

  for (const ok of [
    'Your birth time is unknown, so this letter reads your signs and leaves the houses and the Lagna lord aside.',
    'You still talk about the first house you bought, and the street it stood on.',
    'Their second house together had a garden you never finished.',
    'You keep a light on for people who have left.',
  ]) it(`leaves alone: ${ok}`, () => {
    expect(unknownTimeSentences(ok)).toEqual([])
  })
})

describe('the working-leak fault names the fix for each leak found', () => {
  it('a house gloss gets the house fix, a reason sentence the reason fix, and neither quotes the draft', () => {
    const text = clean() + '\n\nYour Mars sits in the house of shared money. That\'s because Saturn is slow.'
    const f = deterministicLetterFindings('divergence', text).find(x => x.check === 'working-leak')!
    expect(f.patterns).toMatchObject({ 'house-gloss': 1, 'reason-sentence': 1 })
    expect(f.fault).toMatch(/Call each house by its number, "your tenth house"/)
    expect(f.fault).toMatch(/inside the same sentence, after "because" or "since"/)
    expect(f.fault).not.toMatch(/house of|That's because/)
  })
  it('one line per distinct fix', () => {
    expect(workingLeakFault(['orb-class', 'orb-figure', 'orb-class']).match(/your Moon square Saturn/g)).toHaveLength(1)
  })
})

describe('the rubric\'s scope', () => {
  it('a Sidereal part with no birth time (so no chapter) is not scored on timing', () => {
    expect(criteriaFor('sidereal', false)).not.toContain('timing')
    const scores = { specificity: 4, voice: 4, faithfulness: 4, the_law: 4, valence: 4 }
    expect(parseRubricReply(JSON.stringify({ scores }), 'sidereal', false)?.scores).toEqual(scores)
    expect(parseRubricReply(JSON.stringify({ scores }), 'sidereal', true)).toBeNull()
  })
  it('the request lists the criteria to score', async () => {
    const calls: Array<{ messages: Array<{ content: string }> }> = []
    const client = { messages: { stream: (p: never) => { calls.push(p); return { finalMessage: async () => ({ content: [{ type: 'text', text: '{"scores":{}}' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }) } } } } as unknown as Anthropic
    await evaluateLetterPart('sidereal', clean('sidereal'), undefined, 'x', { client, timeKnown: false })
    expect(calls[0].messages[0].content).toMatch(/Score the part on specificity, voice, faithfulness, the_law, valence, and return/)
    expect(LETTER_RUBRIC).toMatch(/Score exactly the criteria the request lists/)
    expect(LETTER_RUBRIC).toMatch(/birth time is unknown, a house[^.]*is an invented fact/)
  })
  it('the Divergence critic is given both frames\' facts beside its own evidence', () => {
    const ctx = letterCritiqueContext(dual, 'divergence')
    expect(ctx).toContain('RANKED DIVERGENCES')
    expect(ctx).toContain(writerFactsFor(dual, 'tropical'))
    expect(ctx).toContain(writerFactsFor(dual, 'sidereal'))
  })
})
