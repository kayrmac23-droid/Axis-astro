// DOCTRINE: LENGTH FOLLOWS EVIDENCE, and THE READING WITHOUT A BIRTH TIME 5.
// Each part's target is set by what its chart can give (lib/letter/length.ts),
// and the writer's instruction, the length check and the progress bar all read
// that one target. No model call.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildDivergencePlan } from '@/lib/interpretation-engine'
import {
  letterTargetWords, LETTER_PART_TARGET_WORDS, LETTER_UNKNOWN_TIME_TARGET_WORDS,
  DIVERGENCE_BASE_WORDS, DIVERGENCE_WORDS_PER_DEPTH, DIVERGENCE_MAX_DEPTH, FULL_CHART_LENGTH,
} from '@/lib/letter/length'
import { letterLengthInputFor, letterWordBand, letterUserBlocks, letterProseTokens } from '@/lib/letter/write'
import { deterministicLetterFindings, letterLengthBounds } from '@/lib/letter/critique'
import { letterPartProgress, letterOverallFraction, LETTER_DISPLAY_TARGET_WORDS } from '@/lib/letter-progress'
import type { TropicalPlan } from '@/lib/letter/plan'

const REFERENCE = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const KNOWN = calculateDualChart(REFERENCE)
const UNKNOWN = calculateDualChart({ ...REFERENCE, birthTimeUnknown: true } as never)

const prose = (n: number) => Array.from({ length: n }, (_, i) => (i % 12 === 11 ? 'you.' : 'you')).join(' ')
const text = (blocks: { text?: string }[]) => blocks.map(b => b.text ?? '').join('\n')
const PLAN: TropicalPlan = {
  frame: 'tropical', centralSentence: 'You keep the lamp lit.', shape: [],
  themes: [{ id: 't1', title: 'The Lamp Left On', claim: 'c', contrast: 'c', gift: 'g', cost: 'k', image: 'a lamp', evidence: [] }],
  aspectLedger: [],
}

describe('the targets', () => {
  it('a full chart keeps the ceiling, about 7,500 words', () => {
    for (const part of ['tropical', 'sidereal', 'divergence'] as const) {
      expect(letterTargetWords(part, FULL_CHART_LENGTH)).toBe(LETTER_PART_TARGET_WORDS[part])
    }
    expect(Object.values(LETTER_PART_TARGET_WORDS).reduce((a, b) => a + b, 0)).toBe(7500)
  })

  it('no birth time: the starting values the doctrine names, shorter than the full chart', () => {
    const input = { timeKnown: false, divergenceDepth: DIVERGENCE_MAX_DEPTH }
    expect(letterTargetWords('tropical', input)).toBe(2600)
    expect(letterTargetWords('sidereal', input)).toBe(1800)
    expect(LETTER_UNKNOWN_TIME_TARGET_WORDS.tropical).toBeLessThan(LETTER_PART_TARGET_WORDS.tropical)
    expect(LETTER_UNKNOWN_TIME_TARGET_WORDS.sidereal).toBeLessThan(LETTER_PART_TARGET_WORDS.sidereal)
    // The Divergence's figure turns on its evidence, not on the time.
    expect(letterTargetWords('divergence', input)).toBe(LETTER_PART_TARGET_WORDS.divergence)
  })

  it('the Divergence: 500 plus 300 for each divergence in depth, at most four', () => {
    expect(DIVERGENCE_BASE_WORDS + DIVERGENCE_WORDS_PER_DEPTH * DIVERGENCE_MAX_DEPTH).toBe(LETTER_PART_TARGET_WORDS.divergence)
    const at = (d: number) => letterTargetWords('divergence', { timeKnown: true, divergenceDepth: d })
    expect([0, 1, 2, 3, 4, 9].map(at)).toEqual([500, 800, 1100, 1400, 1700, 1700])
    expect(at(-2)).toBe(500)
  })
})

describe('what the chart can give', () => {
  it('reads the birth time and the divergences read in depth, never the full ranked list', () => {
    const k = letterLengthInputFor(KNOWN)
    expect(k.timeKnown).toBe(true)
    expect(k.divergenceDepth).toBe(buildDivergencePlan(KNOWN).allocation.diverge.length)
    expect(k.divergenceDepth).toBeLessThanOrEqual(DIVERGENCE_MAX_DEPTH)
    expect(letterLengthInputFor(UNKNOWN).timeKnown).toBe(false)
  })

  it("the writer is asked for the chart's own target", () => {
    const n = (x: number) => x.toLocaleString('en-GB')
    const band = letterWordBand('tropical', letterLengthInputFor(UNKNOWN))
    expect(band.target).toBe(2600)
    const user = text(letterUserBlocks({ part: 'tropical', chartData: UNKNOWN, priorParts: [], plan: PLAN }) as { text?: string }[])
    expect(user).toContain(`write ${n(2600)} words, and keep the part between ${n(band.min)} and ${n(band.max)} words.`)
    // max_tokens stays on the full chart's ceiling: a shorter part only stops sooner.
    expect(letterProseTokens('tropical')).toBe(Math.ceil(3000 * 1.35 * 1.3))
  })
})

describe('the length check', () => {
  it('measures against the chart, so a part at its own target is complete', () => {
    const unknown = { timeKnown: false, divergenceDepth: DIVERGENCE_MAX_DEPTH }
    expect(letterLengthBounds('sidereal', unknown)).toEqual({ min: 1440, max: 2160 })
    const at1800 = prose(1800)
    expect(deterministicLetterFindings('sidereal', at1800, undefined, { length: unknown }).some(f => f.check === 'length')).toBe(false)
    // The same text against the full chart is short.
    const short = deterministicLetterFindings('sidereal', at1800, undefined, { length: FULL_CHART_LENGTH }).find(f => f.check === 'length')
    expect(short?.fault).toContain('about 2800 words')
  })

  it('falls back to the given birth time when no length input is passed', () => {
    const f = deterministicLetterFindings('tropical', prose(1500), undefined, { timeKnown: false }).find(x => x.check === 'length')
    expect(f?.fault).toContain('about 2600 words')
  })
})

describe('the progress bar', () => {
  it("fills against the chart's target", () => {
    const targets = { tropical: 2600, sidereal: 1800, divergence: 1700 }
    expect(letterPartProgress('streaming', prose(900), 'sidereal', targets).fraction).toBeCloseTo(0.5, 2)
    expect(letterPartProgress('streaming', prose(900), 'sidereal').fraction).toBeCloseTo(900 / 2800, 2)
    const p = { tropical: letterPartProgress('done', '', 'tropical'), sidereal: letterPartProgress('queued', '', 'sidereal'), divergence: letterPartProgress('queued', '', 'divergence') }
    expect(letterOverallFraction(p, targets)).toBeCloseTo(2600 / 6100, 3)
    expect(LETTER_DISPLAY_TARGET_WORDS).toEqual(LETTER_PART_TARGET_WORDS)
  })

  it('the route sends the target with every part, cached or streamed, and the panel reads it', () => {
    const route = readFileSync(join(process.cwd(), 'src/app/api/letter/route.ts'), 'utf8')
    expect(route.match(/'X-Axis-Target-Words': targetWords/g)?.length).toBe(2)
    expect(route).toContain('letterTargetWords(letterPart, letterLengthInputFor(dual))')
    const panel = readFileSync(join(process.cwd(), 'src/components/LetterPanel.tsx'), 'utf8')
    expect(panel).toContain("res.headers.get('X-Axis-Target-Words')")
  })
})
