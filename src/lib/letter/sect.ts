// lib/letter/sect.ts
//
// Sect, for the letter's Tropical frame. Sect is the first judgement of
// Hellenistic technique: a chart is diurnal when the Sun is above the horizon
// and nocturnal when it is below, and that sets which luminary leads the chart
// and which benefic and which malefic work with the chart or against it. The
// brief tells the writer to read the Tropical part with Hellenistic technique;
// before this, the engine computed nothing that technique starts from, so the
// writer could only guess.
//
// The horizon is the real Ascendant–Descendant axis, not the whole-sign house
// line: the Sun is below the horizon when it lies in the half of the ecliptic
// that runs from the Ascendant forward in zodiacal order to the Descendant.
// With an unknown birth time the Sun's side of the horizon is unknown, so there
// is no sect.
//
// Tropical frame only (DOCTRINE: FRAME TECHNIQUE 4 — the Sidereal frame uses
// Jyotish technique only). Mercury's sect depends on its phase and is left out.
import type { DualChartData } from '@/lib/astro-calc'

export type SectName = 'day' | 'night'

export interface Sect {
  sect:                SectName
  light:               'Sun' | 'Moon'
  beneficOfSect:       'Jupiter' | 'Venus'
  maleficOfSect:       'Saturn' | 'Mars'
  beneficContrary:     'Jupiter' | 'Venus'
  maleficContrary:     'Saturn' | 'Mars'
}

/** True when the ecliptic longitude `lon` lies below the horizon for an Ascendant at `asc`. */
export function belowHorizon(lon: number, asc: number): boolean {
  const d = ((lon - asc) % 360 + 360) % 360
  return d > 0 && d < 180
}

/** The chart's sect, or null when the birth time is unknown. */
export function computeSect(chartData: DualChartData): Sect | null {
  if (chartData.birthData.birthTimeUnknown === true) return null
  const chart = chartData.tropical
  const sun = chart.planets.find(p => p.name === 'Sun')
  if (!sun) return null
  return belowHorizon(sun.longitude, chart.ascendant)
    ? { sect: 'night', light: 'Moon', beneficOfSect: 'Venus', maleficOfSect: 'Mars', beneficContrary: 'Jupiter', maleficContrary: 'Saturn' }
    : { sect: 'day',   light: 'Sun',  beneficOfSect: 'Jupiter', maleficOfSect: 'Saturn', beneficContrary: 'Venus', maleficContrary: 'Mars' }
}

/**
 * The SECT block: the facts, and the one classical judgement each role carries,
 * so the plan can weigh a benefic or malefic by its sect and not by the stock
 * meaning of the planet. Empty with an unknown birth time.
 */
export function formatSectBlock(chartData: DualChartData): string {
  const s = computeSect(chartData)
  if (!s) return ''
  const where = s.sect === 'night' ? 'below' : 'above'
  return [
    `SECT: ${s.sect} chart (the Sun is ${where} the horizon).`,
    `Light of the sect: ${s.light}. Benefic of the sect: ${s.beneficOfSect}. Malefic of the sect: ${s.maleficOfSect}. Benefic contrary to the sect: ${s.beneficContrary}. Malefic contrary to the sect: ${s.maleficContrary}.`,
    `In traditional judgement the benefic of the sect gives most reliably, the malefic of the sect is the more constructive of the two malefics, and the malefic contrary to the sect is the chart's most difficult planet; its sign, house and condition show where that difficulty sits.`,
  ].join('\n')
}

/** The reader's age in whole years at `now`, from the birth date. */
export function readerAge(chartData: DualChartData, now: number = Date.now()): number | null {
  const { year, month, day } = chartData.birthData
  if (!year || !month || !day) return null
  const d = new Date(now)
  let age = d.getUTCFullYear() - year
  if (d.getUTCMonth() + 1 < month || (d.getUTCMonth() + 1 === month && d.getUTCDate() < day)) age--
  return age >= 0 && age < 130 ? age : null
}
