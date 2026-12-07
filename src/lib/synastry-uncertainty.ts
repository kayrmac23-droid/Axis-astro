// lib/synastry-uncertainty.ts
// Server-only companion to synastry-calc.ts. synastry-calc is imported by the
// browser (SynastryAspectsPanel), and this module needs the ephemeris through
// sign-range.ts, so the unknown-birth-time sign work lives here instead.
//
// With a birth time unknown, a body that changes sign during the birth day has
// no single sign, and neither does a composite body built from it. Each person
// gets `signUncertain` (as /api/calculate sets it), and the composite gets
// `compositeUncertain`: every sign a composite body takes across the day.
//
// The day's two ends are not enough. The composite takes the shorter-arc
// midpoint, which jumps 180° when the two natal bodies pass through
// opposition, so a sign can occur only between the ends (1990-03-03, unknown,
// with 1990-03-17 09:00: composite Moon Aquarius, Pisces or Virgo; the ends
// give only Aquarius and Virgo). Each unknown-time person is therefore sampled
// through the day. Between samples the midpoint moves under 0.2°, so the only
// sign that can be missed is one entered within that distance of the jump.

import type { DualChartData } from './astro-calc'
import { dayEnds, uncertainSigns } from './sign-range'
import { ZODIAC_SIGNS } from './zodiac-constants'
import { buildSynastryData, calculateComposite, midpointLon, type CompositeUncertainSign, type SynastryData } from './synastry-calc'

function withUncertainSigns(dual: DualChartData): DualChartData {
  if (dual.birthData.birthTimeUnknown !== true || dual.signUncertain) return dual
  return { ...dual, signUncertain: uncertainSigns(dual) }
}

// 49 points across the day, interpolated between the 00:00 and 23:59 charts
// (dayEnds, already computed for signUncertain): over one day every body moves
// close to linearly, the assumption sign-range.ts already makes. A step is
// about 0.3° of Moon, so about 0.15° of composite midpoint.
const SAMPLES = 49

/** Each body's tropical longitude at SAMPLES points across the birth day, or the one actual value. */
function daySamples(d: DualChartData, name: string): number[] {
  const at = (c: DualChartData) => c.tropical.planets.find(p => p.name === name)?.longitude
  if (d.birthData.birthTimeUnknown !== true) {
    const lon = at(d)
    return lon === undefined ? [] : [lon]
  }
  const [s, e] = dayEnds(d)
  const a = at(s), b = at(e)
  if (a === undefined || b === undefined) return []
  const delta = ((b - a + 540) % 360) - 180
  return Array.from({ length: SAMPLES }, (_, i) => (((a + delta * i / (SAMPLES - 1)) % 360) + 360) % 360)
}

export function compositeUncertainSigns(personA: DualChartData, personB: DualChartData): CompositeUncertainSign[] {
  if (personA.birthData.birthTimeUnknown !== true && personB.birthData.birthTimeUnknown !== true) return []
  const signsOf = new Map<string, string[]>()
  // The composite's own rule (calculateComposite): the shorter-arc midpoint of
  // the two tropical longitudes, for every body both charts hold. Midpoints
  // only, not a full composite chart per pair of samples.
  const names = calculateComposite(personA.tropical, personB.tropical).planets.map(p => p.name)
  for (const name of names) {
    const la = daySamples(personA, name), lb = daySamples(personB, name)
    const seen = new Set<number>()
    for (const x of la) for (const y of lb) seen.add(Math.floor(midpointLon(x, y) / 30) % 12)
    signsOf.set(name, Array.from(seen).sort((m, n) => m - n).map(i => ZODIAC_SIGNS[i].name))
  }
  return Array.from(signsOf, ([name, signs]) => ({ name, signs })).filter(u => u.signs.length > 1)
}

/** buildSynastryData, plus the unknown-birth-time sign ranges. Every route uses this. */
export function buildSynastryDataServer(personA: DualChartData, personB: DualChartData): SynastryData {
  const a = withUncertainSigns(personA), b = withUncertainSigns(personB)
  const data = buildSynastryData(a, b)
  const compositeUncertain = compositeUncertainSigns(a, b)
  return compositeUncertain.length ? { ...data, compositeUncertain } : data
}
