// The letter's analysis context without the section pipeline's stock glosses
// (lib/letter/context-filter.ts), sect (lib/letter/sect.ts) and the reader's
// age. No model calls.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import { parseBirthDataInput } from '@/lib/birth-data-validation'
import { buildLetterContext, buildRawLetterContext } from '@/lib/letter/plan'
import { filterLetterContext, trimGloss, dedupeParagraphs } from '@/lib/letter/context-filter'
import { listContextAspects } from '@/lib/letter/validate-plan'
import { computeSect, belowHorizon, formatSectBlock, readerAge } from '@/lib/letter/sect'
import { letterUserBlocks, readerBlock } from '@/lib/letter/write'

const KAY: BirthData = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const kay = calculateDualChart(KAY)
const NOW = Date.UTC(2026, 11, 9)

const evalCharts = (JSON.parse(readFileSync(join(process.cwd(), 'scripts/eval-charts.json'), 'utf8')).charts as Array<{ id: string; birth: unknown }>)
  .map(c => {
    const parsed = parseBirthDataInput(c.birth, { label: c.id })
    if (!parsed.ok) throw new Error(`${c.id}: ${parsed.error}`)
    return { id: c.id, chart: calculateDualChart(parsed.data) }
  })
const ALL = [{ id: 'reference', chart: kay }, ...evalCharts]

// Stock lines the section pipeline's context writes for every chart alike:
// the same words for every square, every trine, every Moon in the 9th, every fall.
const STOCK = [
  'recurs without clean resolution',
  'coordinate without friction',
  'cannot survive prolonged confinement',
  'must work hardest',
  'constructive capacity',
  'Core need:',
  'Keywords:',
  'CORE FUNCTION OF',
  'polarisation dynamic',
  'Attachment indicators',
  'Mode when activated',
  'full access to its natural function',
  'A station is itself significant',
  'Aspect-type definition',
  'First-principles reasoning scaffold',
]

describe('filterLetterContext: the facts without the stock glosses', () => {
  for (const { id, chart } of ALL) {
    for (const frame of ['tropical', 'sidereal'] as const) {
      describe(`${id} / ${frame}`, () => {
        const raw = buildRawLetterContext(chart, frame, { now: NOW })
        const ctx = buildLetterContext(chart, frame, { now: NOW })

        it('carries no stock gloss and no house-topic line', () => {
          for (const phrase of STOCK) expect(ctx, phrase).not.toContain(phrase)
          expect(ctx).not.toMatch(/^HOUSE H\d+:/m)
          expect(ctx).not.toMatch(/^FRAME SHIFT:/m)
          expect(ctx).not.toMatch(/^CROSS-CHART/m)
        })

        it('lists exactly the aspects the unfiltered context lists, at the same orb class', () => {
          const key = (c: string) => listContextAspects(c).map(a => `${a.key}:${a.orbClass}`).sort()
          expect(key(ctx)).toEqual(key(raw))
        })

        it('keeps every planet block, its dignity and its dispositor chain', () => {
          const headers = (c: string) => c.split('\n').filter(l => /^── [A-Z]/.test(l)).map(l => l.split(' ')[1])
          expect(headers(ctx)).toEqual(Array.from(new Set(headers(raw))))
          expect((ctx.match(/^DISPOSITOR \/ RULERSHIP CHAIN:/gm) ?? []).length).toBeGreaterThan(0)
        })

        it('is much shorter than the unfiltered context', () => {
          expect(ctx.length).toBeLessThan(raw.length * 0.6)
        })

        if (frame === 'sidereal') {
          it('keeps the Jyotish evidence: sign status, lordship, drishti, nakshatra lord and deity', () => {
            expect(ctx).toMatch(/JYOTISH SIGN STATUS:/)
            // No lordships with an unknown birth time (CLAUDE.md, the engine).
            if (!chart.birthData.birthTimeUnknown) expect(ctx).toMatch(/HOUSE LORDSHIP/)
            expect(ctx).toMatch(/GRAHA RELATIONSHIPS RECEIVED/)
            expect(ctx).toMatch(/Presiding deity:/)
          })
          it('states the active dasha exactly once, when there is one', () => {
            const n = (ctx.match(/^ACTIVE VIMSHOTTARI DASHA:/gm) ?? []).length
            expect(n).toBe(chart.birthData.birthTimeUnknown ? 0 : 1)
          })
        }
      })
    }
  }

  it('trims a gloss to its fact', () => {
    expect(trimGloss('SIGN (Leo): Fire Fixed | Ruler: Sun | Core need: to matter | Keywords: pride')).toBe('SIGN (Leo): Fire Fixed | Ruler: Sun')
    expect(trimGloss('DIGNITY: DOMICILE — Sun in its own sign — full access')).toBe('DIGNITY: DOMICILE')
    expect(trimGloss('Sun in Leo → ruled by Sun → Sun in Leo H5 [DOMICILE] — the sign of Sun is governed by a planet placed in Leo H5; whatever Sun does modifies what Sun can deliver'))
      .toBe('Sun in Leo → ruled by Sun → Sun in Leo H5 [DOMICILE]')
    expect(trimGloss('HOUSE H5: creativity, romance, pleasure')).toBeNull()
    expect(trimGloss('KETU IN AQUARIUS: the qualities of Aquarius (independence, originality) are the competence'))
      .toBe('KETU IN AQUARIUS: the qualities of Aquarius are the competence')
  })

  it('keeps a repeated paragraph once, and every rule and header', () => {
    const block = 'ACTIVE VIMSHOTTARI DASHA:\nMahadasha: Ketu (until 2030-10)\nAntardasha: Rahu (from 2026-09 until 2027-10)'
    const text = `### CONTEXT — a\n\n${block}\n\n### CONTEXT — b\n\n${block}`
    const out = dedupeParagraphs(text)
    expect(out.match(/ACTIVE VIMSHOTTARI DASHA/g)).toHaveLength(1)
    expect(out).toContain('### CONTEXT — b')
  })

  it('is idempotent', () => {
    const ctx = buildLetterContext(kay, 'tropical', { now: NOW })
    expect(filterLetterContext(ctx)).toBe(ctx)
  })
})

describe('sect', () => {
  it('the reference chart is a night chart: Sun in the 5th, below the horizon', () => {
    expect(computeSect(kay)).toEqual({
      sect: 'night', light: 'Moon', beneficOfSect: 'Venus', maleficOfSect: 'Mars', beneficContrary: 'Jupiter', maleficContrary: 'Saturn',
    })
  })

  it('a midday birth is a day chart', () => {
    const noon = calculateDualChart({ ...KAY, hour: 12, minute: 30 })
    expect(computeSect(noon)?.sect).toBe('day')
    expect(computeSect(noon)?.maleficContrary).toBe('Mars')
  })

  it('reads the real horizon: the half from the Ascendant forward to the Descendant is below it', () => {
    expect(belowHorizon(100, 90)).toBe(true)
    expect(belowHorizon(269, 90)).toBe(true)
    expect(belowHorizon(271, 90)).toBe(false)
    expect(belowHorizon(80, 90)).toBe(false)
    expect(belowHorizon(10, 350)).toBe(true)
  })

  it('has no sect with an unknown birth time', () => {
    const unknown = evalCharts.find(c => c.chart.birthData.birthTimeUnknown)!.chart
    expect(computeSect(unknown)).toBeNull()
    expect(formatSectBlock(unknown)).toBe('')
    expect(buildLetterContext(unknown, 'tropical', { now: NOW })).not.toMatch(/^SECT:/m)
  })

  it('is in the Tropical context and the Tropical writer facts, never the Sidereal', () => {
    expect(buildLetterContext(kay, 'tropical', { now: NOW })).toMatch(/^SECT: night chart/m)
    expect(buildLetterContext(kay, 'sidereal', { now: NOW })).not.toMatch(/SECT|malefic|benefic/i)
  })
})

describe("the reader's age reaches the writer", () => {
  it('is computed in whole years at the clock', () => {
    expect(readerAge(kay, NOW)).toBe(27)
    expect(readerAge(kay, Date.UTC(2026, 6, 22))).toBe(26)
    expect(readerAge(kay, Date.UTC(2026, 6, 23))).toBe(27)
    expect(readerBlock(kay, NOW)).toBe('YOUR READER: 27 years old.')
  })

  it('heads the evidence of every part', () => {
    const plan = { frame: 'tropical' } as never
    const trop = letterUserBlocks({ part: 'tropical', chartData: kay, priorParts: [], plan, now: NOW }).map(b => b.text).join('\n')
    expect(trop).toMatch(/^YOUR READER: 27 years old\./m)
    expect(trop).toMatch(/^SECT: night chart/m)
    const div = letterUserBlocks({ part: 'divergence', chartData: kay, priorParts: [], now: NOW }).map(b => b.text).join('\n')
    expect(div).toMatch(/^YOUR READER: 27 years old\./m)
    expect(div).not.toMatch(/^SECT:/m)
  })
})
