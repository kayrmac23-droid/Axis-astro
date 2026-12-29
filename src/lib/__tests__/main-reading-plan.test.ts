// The main reading's plan (lib/main-reading/plan.ts): what code checks before
// a plan reaches the writer, and the one retry.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'

// The real client parses a stored JSON object back into an object, and
// getCachedReading returns null for anything but a string, so the mock does too.
const rows = vi.hoisted(() => new Map<string, string>())
vi.mock('@/lib/reading-cache', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/reading-cache')>()
  return {
    ...actual,
    getCachedReading: async (k: string) => {
      const row = rows.get(k)
      if (row === undefined) return null
      try { JSON.parse(row); return null } catch { return row }
    },
    setCachedReading: async (k: string, v: string) => { rows.set(k, v) },
  }
})

import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { mainReadingFacts, type BodyFacts } from '@/lib/main-reading/facts'
import { MAIN_PLAN_PROMPT } from '@/lib/main-reading/plan-prompt'
import { buildMainPlan, mainPlanCacheKey, validateMainPlan, MainPlanError, type MainPlan } from '@/lib/main-reading/plan'
import { detectBannedPhrasings, detectRescuePhrasings } from '@/lib/reading-quality-gate'

const chart = calculateDualChart(EXAMPLE_BIRTH)
const facts = mainReadingFacts(chart)
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

/** A plan that passes: each point pairs a Tropical fact with a Sidereal one, and relationships are left out. */
export function validPlan(bodies: BodyFacts[] = facts): MainPlan {
  return {
    entries: bodies.map(b => {
      const solo = b.facts.filter(f => !f.pair)
      const t = solo.filter(f => f.frame === 'tropical'), s = solo.filter(f => f.frame === 'sidereal')
      const n = b.held ? 2 : 3
      return {
        body: b.body,
        together: 'You feel it and then you explain it.',
        points: Array.from({ length: n }, (_, i) => ({
          claim: 'You look after people by keeping in touch.',
          daily: 'You check in, and you remember what they said.',
          facts: [t[i % t.length].id, s[i % s.length].id],
        })),
        strength: 'You are loyal.', cost: null, test: 'You let friendships lapse.',
      }
    }),
  }
}
const PLAN = validPlan()
const at = (p: MainPlan, body: string) => p.entries.find(e => e.body === body)!

describe('validateMainPlan', () => {
  it('accepts a plan that rests on both charts', () => {
    expect(validateMainPlan(PLAN, facts)).toEqual([])
  })
  it('rejects something that is not a plan', () => {
    expect(validateMainPlan([], facts)).toEqual(['the reply is not a JSON object with an "entries" list'])
    expect(validateMainPlan({ entries: 'x' }, facts)).toHaveLength(1)
  })
  it('rejects a missing planet, an unknown one and a repeated one', () => {
    const p = clone(PLAN); p.entries = p.entries.filter(e => e.body !== 'venus')
    expect(validateMainPlan(p, facts)).toEqual(['there is no entry for venus'])
    const q = clone(PLAN); q.entries.push({ ...clone(at(q, 'moon')), body: 'pluto' as never })
    expect(validateMainPlan(q, facts).join()).toMatch(/pluto/)
    const r = clone(PLAN); r.entries.push(clone(at(r, 'moon')))
    expect(validateMainPlan(r, facts).join()).toMatch(/moon has 2 entries/)
  })
  it('rejects an unknown fact id', () => {
    const p = clone(PLAN); at(p, 'moon').points[0].facts.push('moon.t.trine-venus')
    expect(validateMainPlan(p, facts)).toEqual(['moon: "moon.t.trine-venus" is not a fact id in <chart_facts>'])
  })
  it('rejects a fact that belongs to another planet', () => {
    const p = clone(PLAN); at(p, 'moon').points[0].facts.push('mars.t.house')
    expect(validateMainPlan(p, facts)).toEqual(['moon: "mars.t.house" belongs to mars'])
  })
  // The writer joins a point's facts and names them as evidence, and a cached plan is
  // checked by this same function, so a hole here would break the chart for 30 days.
  it('rejects a point with no evidence, or with facts that are not a list', () => {
    for (const bad of [undefined, 'moon.t.sign', [], [7]]) {
      const p = clone(PLAN) as unknown as { entries: Array<{ body: string; points: Array<Record<string, unknown>> }> }
      p.entries.find(e => e.body === 'moon')!.points[0].facts = bad
      expect(validateMainPlan(p, facts), String(bad)).toContain('moon: a point has no "facts"; give the ids it rests on')
    }
    const q = clone(PLAN) as unknown as { entries: Array<{ body: string; points: unknown[] }> }
    q.entries.find(e => e.body === 'moon')!.points.push('You wait.')
    expect(validateMainPlan(q, facts)).toEqual(['moon: "points" holds something that is not an object'])
  })
  it('rejects one relationship used by two planets', () => {
    const p = clone(PLAN)
    at(p, 'mars').points[0].facts.push('mars.t.conjunction-saturn')
    at(p, 'saturn').points[0].facts.push('saturn.t.conjunction-mars')
    expect(validateMainPlan(p, facts)).toEqual(['mars and saturn both use the same relationship (mars.t.conjunction-saturn, saturn.t.conjunction-mars): give it to one of them'])
  })
  it('rejects an entry written from the signs alone', () => {
    const p = clone(PLAN)
    for (const pt of at(p, 'moon').points) pt.facts = ['moon.t.sign', 'moon.s.sign']
    expect(validateMainPlan(p, facts)).toEqual(['moon: rests on 0 facts beyond the signs; use at least 2'])
  })
  it('rejects an entry with no point resting on both charts', () => {
    const p = clone(PLAN)
    at(p, 'moon').points.forEach((pt, i) => { pt.facts = [['moon.t.house', 'moon.t.condition'], ['moon.s.house'], ['moon.s.ruler']][i] })
    expect(validateMainPlan(p, facts)).toEqual(['moon: no point rests on both charts; at least one must'])
  })
  it('asks for 3 to 5 points, and 2 or 3 where the sign is the same in both', () => {
    const p = clone(PLAN); at(p, 'moon').points.length = 2
    expect(validateMainPlan(p, facts)).toEqual(['moon: has 2 points; give 3 to 5'])
    const q = clone(PLAN); at(q, 'sun').points = [...at(q, 'sun').points, ...at(q, 'sun').points]
    expect(validateMainPlan(q, facts)).toEqual(['sun: has 4 points; give 2 to 3'])
  })
  it('rejects an empty field, and accepts an absent strength or cost', () => {
    const p = clone(PLAN); at(p, 'moon').together = ' '
    expect(validateMainPlan(p, facts)).toEqual(['moon: "together" is empty'])
    const q = clone(PLAN) as unknown as { entries: Array<Record<string, unknown>> }
    delete q.entries[0].strength; delete q.entries[0].cost
    expect(validateMainPlan(q, facts)).toEqual([])
  })
})

function stubClient(replies: string[], stop = 'end_turn') {
  const calls: Anthropic.MessageStreamParams[] = []
  const client = {
    messages: {
      stream: vi.fn((params: Anthropic.MessageStreamParams) => {
        calls.push(params)
        const text = replies[calls.length - 1] ?? ''
        return { finalMessage: async () => ({ content: [{ type: 'text', text }], stop_reason: stop, usage: null }) }
      }),
    },
  } as unknown as Anthropic
  return { client, calls }
}
const userText = (c: Anthropic.MessageStreamParams) => (c.messages[0].content as Anthropic.TextBlockParam[]).map(b => b.text).join('\n')

describe('buildMainPlan', () => {
  beforeEach(() => rows.clear())

  it('sends the facts with their ids and the reader\'s age, on the generation model', async () => {
    const { client, calls } = stubClient([JSON.stringify(PLAN)])
    await expect(buildMainPlan(chart, { client, now: Date.UTC(2026, 11, 29) })).resolves.toEqual(PLAN)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ model: 'claude-opus-5-5', thinking: { type: 'adaptive' }, output_config: { effort: 'medium' } })
    for (const k of ['temperature', 'top_p', 'top_k']) expect(calls[0]).not.toHaveProperty(k)
    const sent = userText(calls[0])
    expect(sent).toContain('moon.s.conjunction-ketu')
    expect(sent).toContain('Moon: Cancer (Tropical), Gemini (Sidereal)')
    expect(sent).toMatch(/Sun: Pisces \(Tropical\), Pisces \(Sidereal\)[^\n]*same sign in both/)
    expect(sent).toContain('Age: 34.')
  })
  // Small slips code can mend: a second plan costs as much as the first.
  it('drops a spare id that is another planet\'s, or used already, instead of paying for a retry', async () => {
    const p = clone(PLAN)
    at(p, 'moon').points[0].facts.push('mercury.s.condition')
    at(p, 'mars').points[0].facts.push('mars.t.conjunction-saturn')
    at(p, 'saturn').points[0].facts.push('saturn.t.conjunction-mars')
    const { client, calls } = stubClient([JSON.stringify(p)])
    const built = await buildMainPlan(chart, { client })
    expect(calls).toHaveLength(1)
    expect(at(built, 'moon').points[0].facts).toEqual(at(PLAN, 'moon').points[0].facts)
    expect(at(built, 'mars').points[0].facts).toContain('mars.t.conjunction-saturn')
    expect(at(built, 'saturn').points[0].facts).toEqual(at(PLAN, 'saturn').points[0].facts)
  })
  it('still retries when the spare id was all a point had', async () => {
    const p = clone(PLAN); at(p, 'moon').points[0].facts = ['mars.t.house']
    const { client, calls } = stubClient([JSON.stringify(p), JSON.stringify(PLAN)])
    await buildMainPlan(chart, { client })
    expect(calls).toHaveLength(2)
    expect(userText(calls[1])).toContain('"mars.t.house" belongs to mars')
  })
  // The writer gives each point a paragraph, and one chart's paragraph straight
  // after the other's is the reading Kay turned down.
  it('never puts a Tropical-only point beside a Sidereal-only one', async () => {
    const p = clone(PLAN)
    const both = at(p, 'moon').points[0]
    at(p, 'moon').points = [
      { claim: 'S.', daily: 'D.', facts: ['moon.s.house'] }, { claim: 'T.', daily: 'D.', facts: ['moon.t.house'] }, { ...both, claim: 'B.' },
    ]
    const { client, calls } = stubClient([JSON.stringify(p)])
    const claims = at(await buildMainPlan(chart, { client }), 'moon').points.map(x => x.claim)
    expect(claims).toEqual(['S.', 'B.', 'T.'])
    expect(calls).toHaveLength(1)
  })
  it('puts the entries in reading order whatever order they came in', async () => {
    const shuffled = { entries: [...clone(PLAN).entries].reverse() }
    const { client } = stubClient([JSON.stringify(shuffled)])
    expect((await buildMainPlan(chart, { client })).entries.map(e => e.body)).toEqual(PLAN.entries.map(e => e.body))
  })
  it('retries once with the faults named and the failed reply left out', async () => {
    const bad = clone(PLAN); at(bad, 'moon').points[0].claim = 'A claim only the failed reply holds.'; at(bad, 'moon').points[0].facts.push('moon.t.trine-venus')
    const { client, calls } = stubClient([JSON.stringify(bad), JSON.stringify(PLAN)])
    await buildMainPlan(chart, { client })
    expect(calls).toHaveLength(2)
    expect(userText(calls[1])).toContain('"moon.t.trine-venus" is not a fact id')
    expect(userText(calls[1])).not.toContain('A claim only the failed reply holds.')
  })
  it('throws the faults when the retry fails too', async () => {
    const { client, calls } = stubClient(['not json', '{"entries":[]}'])
    const err = await buildMainPlan(chart, { client }).catch(e => e)
    expect(calls).toHaveLength(2)
    expect(err).toBeInstanceOf(MainPlanError)
    expect(err.message).toMatch(/there is no entry for moon/)
  })
  it('reuses a stored plan without a call, and rebuilds one that no longer passes', async () => {
    const first = stubClient([JSON.stringify(PLAN)])
    await buildMainPlan(chart, { client: first.client })
    const second = stubClient([])
    await expect(buildMainPlan(chart, { client: second.client })).resolves.toEqual(PLAN)
    expect(second.calls).toHaveLength(0)
    const key = mainPlanCacheKey(chart)
    rows.set(key, rows.get(key)!.replace('moon.t.sign', 'moon.t.gone'))
    const third = stubClient([JSON.stringify(PLAN)])
    await buildMainPlan(chart, { client: third.client })
    expect(third.calls).toHaveLength(1)
  })
  it('keys the stored plan on the chart', () => {
    expect(mainPlanCacheKey(chart)).toMatch(/^axis:main-plan:[0-9a-f]{40}$/)
    expect(mainPlanCacheKey(calculateDualChart({ ...EXAMPLE_BIRTH, minute: 46 }))).not.toBe(mainPlanCacheKey(chart))
  })
})

describe('MAIN_PLAN_PROMPT', () => {
  it('demonstrates none of the phrasings the checks reject', () => {
    expect(detectBannedPhrasings(MAIN_PLAN_PROMPT)).toEqual([])
    expect(detectRescuePhrasings(MAIN_PLAN_PROMPT)).toEqual([])
    expect(MAIN_PLAN_PROMPT).not.toMatch(/you['’]ll/i)
  })
  it('states every rule the checks apply', () => {
    expect(MAIN_PLAN_PROMPT).toContain("from that planet's own lines")
    expect(MAIN_PLAN_PROMPT).toContain('Tropical relationships are listed closest first')
  })
  it('asks what the two placements do together, before any point', () => {
    expect(MAIN_PLAN_PROMPT.indexOf('do together')).toBeGreaterThan(0)
    expect(MAIN_PLAN_PROMPT.indexOf('do together')).toBeLessThan(MAIN_PLAN_PROMPT.indexOf('POINTS.'))
  })
})
