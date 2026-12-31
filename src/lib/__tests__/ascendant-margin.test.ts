// DOCTRINE: BIRTH-TIME PRECISION 1. The margin must agree with the chart itself:
// cast at the stated time ± (margin − 1) minutes the Ascendant keeps its sign,
// and at ± margin it is in the sign reported. Checked against calculateDualChart,
// the function every other number on the page comes from.
import { describe, it, expect } from 'vitest'
import { ascendantMargin, calculateDualChart, ASC_MARGIN_SEARCH_MINUTES, ASC_MARGIN_MARK_MINUTES, type BirthData } from '@/lib/astro-calc'
import { ascendantMarginView } from '@/lib/readout'

const at = (b: BirthData, deltaMin: number): BirthData => ({ ...b, minute: b.minute + deltaMin })
const ascSigns = (b: BirthData) => {
  const c = calculateDualChart(b)
  return { tropical: c.tropical.ascendantSign, sidereal: c.sidereal.ascendantSign }
}

// A deterministic spread of births: latitudes from the equator to 60°, both
// hemispheres, every hour of the day.
function births(n: number): BirthData[] {
  let seed = 12345
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  return Array.from({ length: n }, () => ({
    year: 1940 + Math.floor(rnd() * 80), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28),
    hour: Math.floor(rnd() * 24), minute: Math.floor(rnd() * 60),
    latitude: (rnd() * 120 - 60), longitude: rnd() * 360 - 180, timezone: 0,
  }))
}

describe('ascendantMargin', () => {
  births(12).forEach((b, i) => {
    it(`agrees with calculateDualChart minute by minute (birth ${i})`, () => {
      const m = ascendantMargin(b)
      const here = ascSigns(b)
      for (const frame of ['tropical', 'sidereal'] as const) {
        for (const [dir, side] of [[-1, m[frame].before], [1, m[frame].after]] as const) {
          expect(side, `${frame} ${dir}`).not.toBeNull()
          const k = side!.minutes
          expect(ascSigns(at(b, dir * (k - 1)))[frame]).toBe(here[frame])
          expect(ascSigns(at(b, dir * k))[frame]).toBe(side!.sign)
          expect(side!.sign).not.toBe(here[frame])
        }
      }
    })
  })

  it('finds a change on both sides within the search window outside the polar circles', () => {
    for (const b of births(60)) {
      const m = ascendantMargin(b)
      for (const s of [m.tropical.before, m.tropical.after, m.sidereal.before, m.sidereal.after]) {
        expect(s).not.toBeNull()
        expect(s!.minutes).toBeGreaterThan(0)
        expect(s!.minutes).toBeLessThanOrEqual(ASC_MARGIN_SEARCH_MINUTES)
      }
    }
  })

  // The doctrine's measurement (2026-12-18): the Ascendant changes sign in at
  // least one frame within 5 minutes either side for ~17% of births, 15 for
  // ~46%, 30 for ~70%. Re-measured here on 400 births with the margin itself.
  it('reproduces the doctrine\'s figures for how often the sign is within reach', () => {
    const sample = births(400).map(ascendantMargin)
    const within = (w: number) => sample.filter(m =>
      [m.tropical.before, m.tropical.after, m.sidereal.before, m.sidereal.after].some(s => s && s.minutes <= w),
    ).length / sample.length
    expect(within(5)).toBeGreaterThan(0.12)
    expect(within(5)).toBeLessThan(0.23)
    expect(within(15)).toBeGreaterThan(0.38)
    expect(within(15)).toBeLessThan(0.55)
    expect(within(30)).toBeGreaterThan(0.6)
    expect(within(30)).toBeLessThan(0.8)
  })
})

describe('ascendantMarginView (the readout, DOCTRINE: BIRTH-TIME PRECISION 2)', () => {
  const m = {
    tropical: { before: { minutes: 42, sign: 'Taurus' }, after: { minutes: 71, sign: 'Cancer' } },
    sidereal: { before: { minutes: 4, sign: 'Aries' }, after: { minutes: 110, sign: 'Gemini' } },
  }

  it('shows both sides in both frames, with the neighbouring sign', () => {
    const v = ascendantMarginView(m)!
    expect(v.map(f => f.frame)).toEqual(['tropical', 'sidereal'])
    expect(v[0].before.label).toBe('Taurus, 42 min earlier')
    expect(v[0].after.label).toBe('Cancer, 71 min later')
    expect(v[0].notes).toEqual([])
  })

  it('marks a side within five minutes and names the sign', () => {
    const v = ascendantMarginView(m)!
    expect(v[1].before.tight).toBe(true)
    expect(v[1].after.tight).toBe(false)
    expect(v[1].notes).toEqual(['The SIDEREAL Ascendant is Aries 4 minutes earlier'])
  })

  it('five is marked and six is not', () => {
    const at = (n: number) => ascendantMarginView({ ...m, sidereal: { ...m.sidereal, before: { minutes: n, sign: 'Aries' } } })![1].before.tight
    expect(at(ASC_MARGIN_MARK_MINUTES)).toBe(true)
    expect(at(ASC_MARGIN_MARK_MINUTES + 1)).toBe(false)
  })

  it('shows nothing without a margin (no birth time) and says so when a side finds no change', () => {
    expect(ascendantMarginView(undefined)).toBeNull()
    expect(ascendantMarginView({ ...m, tropical: { before: null, after: m.tropical.after } })![0].before.label).toBe('no change within 6 h before')
  })
})

describe('the calculate route sets the margin only with a known birth time', () => {
  it('ascendantMargin is computed for a known time and withheld for an unknown one', async () => {
    const src = (await import('fs')).readFileSync('src/app/api/calculate/route.ts', 'utf8')
    expect(src).toMatch(/if \(birthData\.birthTimeUnknown === true\) chartData\.signUncertain = uncertainSigns\(chartData\)\s*\n\s*else chartData\.ascendantMargin = ascendantMargin\(birthData\)/)
  })
})
