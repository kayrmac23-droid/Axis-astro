// The prompt must not demonstrate what the scans reject (CLAUDE.md, prompt rule
// 2). reading-review-fixes.test.ts guards the cached SHARED_RULES block; this
// file guards the rest of what the generator reads: the frame prompts and the
// uncached tail (section instruction + scene clause), which sits nearest the
// generation and is the text this model follows first.

import { describe, it, expect } from 'vitest'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import {
  SECTION_INSTRUCTIONS, renderSectionInstruction, TENSE_CLAUSE, UNKNOWN_TIME_CLAUSE,
  TROPICAL_SYSTEM_PROMPT, SIDEREAL_SYSTEM_PROMPT, SYNTHESIS_SYSTEM_PROMPT, SYNASTRY_SYSTEM_PROMPT,
  BANNED_META_PHRASINGS, OPENER_MODES, CLOSER_MODES, SHARED_RULES, detectContextualHierarchy,
} from '@/lib/prompts'
import { detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { detectAntithesisTic } from '@/lib/reading-rule-scan'
import { sceneClause } from '@/lib/scene-expectation'
import { buildSectionRequest } from '@/lib/reading-request'

const unquoted = (t: string) => t.replace(/["“”][^"“”]*["“”]/g, '…')

const SECTIONS = Object.entries(SECTION_INSTRUCTIONS)
  .flatMap(([section, m]) => Object.keys(m).map(p => [section, p] as const))

const FRAMES = { TROPICAL_SYSTEM_PROMPT, SIDEREAL_SYSTEM_PROMPT, SYNTHESIS_SYSTEM_PROMPT, SYNASTRY_SYSTEM_PROMPT }

describe('the uncached tail does not model what the scans reject', () => {
  it.each(SECTIONS)('%s/%s: no antithesis construction in the instruction\'s own voice', (section, p) => {
    const body = renderSectionInstruction(section, p)!
    expect(detectAntithesisTic(unquoted(body))).toEqual([])
  })

  // "The plan allocates nothing to agreement" reached a reader (2026-11-10)
  // while the `agree` instruction itself read "If the plan allocates little".
  it.each(SECTIONS)('%s/%s: no banned meta collocation in the instruction', (section, p) => {
    const body = renderSectionInstruction(section, p)!.toLowerCase()
    for (const phrase of BANNED_META_PHRASINGS) expect(body).not.toContain(phrase)
  })

  it('scene clauses carry no banned meta collocation', () => {
    const clauses = [
      sceneClause('divergence', 'synthesis'), sceneClause('no', 'synthesis'),
      sceneClause('yes', 'tropical'), sceneClause('no', 'tropical'),
      sceneClause('yes', 'sidereal'), sceneClause('no', 'sidereal'),
    ].join('\n').toLowerCase()
    for (const phrase of BANNED_META_PHRASINGS) expect(clauses).not.toContain(phrase)
  })
})

describe('the frame prompts', () => {
  it.each(Object.entries(FRAMES))('%s: no antithesis construction in its own voice', (_name, text) => {
    expect(detectAntithesisTic(unquoted(text))).toEqual([])
  })

  it.each(Object.entries(FRAMES))('%s: no banned meta collocation', (_name, text) => {
    for (const phrase of BANNED_META_PHRASINGS) expect(text.toLowerCase()).not.toContain(phrase)
  })

  // The Tropical frame is the cached prefix of 9 sections. Naming the "mask"
  // beside "identity" is the collocation the doctrine scan flags.
  it('the Tropical frame does not name the mask', () => {
    expect(TROPICAL_SYSTEM_PROMPT).not.toMatch(/mask/i)
  })
})

// v10.64. scripts/verify-thesis.sh excludes prompts.ts, so nothing stopped the
// Sidereal frame (cached ahead of 8 sections) from carrying "the real self", a
// literal BANNED_HIERARCHY_PHRASINGS entry, or the Divergence frame from naming
// "essence" and "mask". A prompt that names the doctrine scan's tokens primes
// the model toward the hits that cost a regeneration.
describe('the prompt carries none of the doctrine scan\'s tokens', () => {
  const surfaces: [string, string][] = [
    ['SHARED_RULES', SHARED_RULES],
    ...Object.entries(FRAMES),
    ...SECTIONS.map(([s, p]) => [`${s}/${p}`, renderSectionInstruction(s, p)!] as [string, string]),
  ]

  it.each(surfaces)('%s: no banned phrasing', (_name, text) => {
    expect(detectBannedPhrasings(text)).toEqual([])
  })

  it.each(surfaces)('%s: no contextual hierarchy hit', (_name, text) => {
    expect(detectContextualHierarchy(text)).toEqual([])
  })

  it.each(surfaces)('%s: does not name the mask', (_name, text) => {
    expect(text).not.toMatch(/\bthe mask\b|\bthe real self\b/i)
  })
})

describe('opening and closing modes', () => {
  // A mode phrased toward the future invites the prediction PART 4 bans; both
  // Mars closers said "the next time" and sidereal/mars shipped a prediction.
  it('no mode points at the future', () => {
    const modes = [OPENER_MODES, CLOSER_MODES]
      .flatMap(t => Object.values(t)).flatMap(f => Object.values(f))
    for (const mode of modes) expect(mode).not.toMatch(/\bnext time\b|\bwill\b/i)
  })
})

describe('unknown birth time', () => {
  it('appends the clause to natal instructions only when the time is unknown', () => {
    expect(renderSectionInstruction('tropical', 'mercury')).not.toContain(UNKNOWN_TIME_CLAUSE)
    for (const [section, p] of [['tropical', 'mercury'], ['sidereal', 'venus']] as const) {
      const text = renderSectionInstruction(section, p, { birthTimeUnknown: true })!
      expect(text).toContain(UNKNOWN_TIME_CLAUSE)
      // The tense reminder stays last, nearest the generation.
      expect(text.indexOf(UNKNOWN_TIME_CLAUSE)).toBeLessThan(text.indexOf(TENSE_CLAUSE))
      expect(text.endsWith(TENSE_CLAUSE)).toBe(true)
    }
  })

  it('leaves The Divergence and synastry alone', () => {
    expect(renderSectionInstruction('synthesis', 'diverge', { birthTimeUnknown: true })).not.toContain(UNKNOWN_TIME_CLAUSE)
    expect(renderSectionInstruction('synastry', 'luminaries', { birthTimeUnknown: true })).not.toContain(UNKNOWN_TIME_CLAUSE)
  })

  it('reaches the request the route and the eval harness both build', () => {
    const base: BirthData = {
      year: 1996, month: 7, day: 4, hour: 12, minute: 0,
      latitude: 55.8642, longitude: -4.2518, timezone: 1, tzName: 'Europe/London',
    }
    const unknown = buildSectionRequest(calculateDualChart({ ...base, birthTimeUnknown: true }), 'tropical', 'mercury', [])
    const known   = buildSectionRequest(calculateDualChart(base), 'tropical', 'mercury', [])
    expect(unknown.userContent).toContain(UNKNOWN_TIME_CLAUSE)
    expect(known.userContent).not.toContain(UNKNOWN_TIME_CLAUSE)
  })
})

// v10.64. The context block is model input too, but it is built in
// interpretation-engine.ts, outside READING_PROMPT_VERSION's usual reach and
// outside every check above. It had grown its own instructions ("give these
// the SAME precision…", "name the tension…", a second copy of FACT
// DISCIPLINE's orb rule) and node copy in the soul/karma register the Rahu/Ketu
// instructions ban. It carries facts and labels; the rules live in prompts.ts.
describe('the chart context carries facts, not instructions', () => {
  const charts: BirthData[] = [
    { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6, tzName: 'America/Chicago' },
    { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -38.07, longitude: 145.0, timezone: 10, tzName: 'Australia/Melbourne' },
  ]
  const natal = SECTIONS.filter(([s]) => s !== 'synastry')

  it.each(natal)('%s/%s: no embedded instruction, no soul or karma register', (section, p) => {
    for (const birth of charts) {
      const { userContent } = buildSectionRequest(calculateDualChart(birth), section as 'tropical' | 'sidereal' | 'synthesis', p, [])
      const context = userContent.split('\n\n---\n\n')[0]
      expect(context).not.toMatch(/ORB WEIGHT:/)
      expect(context).not.toMatch(/SAME precision|name the tension|Render this with/)
      expect(context).not.toMatch(/\bsoul\b|\bkarmic\b|past-life/i)
      expect(detectBannedPhrasings(context)).toEqual([])
    }
  })
})

// s3 (2026-12-18). SHARED_RULES, cached ahead of the synastry frame, bans orb
// figures in the prose (NO SHOWN WORKING); s2 asked for "its houses and orb
// stated" and "the specific aspects, their orbs". The frame also quoted the
// clichés it banned and named three smoke-detector words.
describe('the synastry prompts', () => {
  const synastry = [
    SYNASTRY_SYSTEM_PROMPT,
    ...SECTIONS.filter(([s]) => s === 'synastry').map(([s, p]) => renderSectionInstruction(s, p)!),
  ].join('\n')

  it('ask for no orb in the prose: the orb sets weight only', () => {
    expect(synastry).not.toMatch(/\borbs? stated\b|\btheir orbs\b|\baspects and orbs\b|\bsigns and the orb\b/i)
    expect(SYNASTRY_SYSTEM_PROMPT).toMatch(/The orb sets the weight silently/)
  })

  it('quote no cliché and name no smoke-detector word', () => {
    expect(synastry).not.toMatch(/soulmate|twin flame|past-life|\bfated\b/i)
    expect(synastry).not.toMatch(/\b(?:resolv|reconcil|blend|synthes|integrat|merg|unif|harmoni[sz]|bridg)\w*/i)
  })

  // The live overlay (DOCTRINE A4, retired 2026-12-18; PARALLEL FRAMES is not built yet).
  // These pins go with the rebuild: the prompt must match what synastry-calc.ts computes.
  it('match the live overlay: a tropical spine, a sign-shift note, no sidereal composite', () => {
    expect(SYNASTRY_SYSTEM_PROMPT).toMatch(/tropical spine/)
    expect(SYNASTRY_SYSTEM_PROMPT).toMatch(/a sidereal composite is undefined/)
    expect(SYNASTRY_SYSTEM_PROMPT).toMatch(/Give the note to the listed contacts only/)
  })
})
