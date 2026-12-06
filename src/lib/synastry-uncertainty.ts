// lib/synastry-uncertainty.ts
// Server-only companion to synastry-calc.ts. synastry-calc is imported by the
// browser (SynastryAspectsPanel), and this module needs the ephemeris through
// sign-range.ts, so the unknown-birth-time sign work lives here instead.
//
// With a birth time unknown, a body that changes sign during the birth day has
// no single sign, and neither does a composite body built from it. Each person
// gets `signUncertain` (as /api/calculate sets it), and the composite gets
// `compositeUncertain`: every composite body whose sign differs across the
// day's extremes. A midpoint moves monotonically with each input, so the
// extremes are the corners: each unknown-time person at 00:00 and at 23:59,
// each known-time person at their actual chart.

import type { DualChartData } from './astro-calc'
import { dayEnds, uncertainSigns } from './sign-range'
import { buildSynastryData, calculateComposite, type CompositeUncertainSign, type SynastryData } from './synastry-calc'

function withUncertainSigns(dual: DualChartData): DualChartData {
  if (dual.birthData.birthTimeUnknown !== true || dual.signUncertain) return dual
  return { ...dual, signUncertain: uncertainSigns(dual) }
}

export function compositeUncertainSigns(personA: DualChartData, personB: DualChartData): CompositeUncertainSign[] {
  const corners = (d: DualChartData) => d.birthData.birthTimeUnknown === true ? dayEnds(d) : [d]
  const as = corners(personA), bs = corners(personB)
  if (as.length === 1 && bs.length === 1) return []
  const signsOf = new Map<string, string[]>()
  for (const a of as) for (const b of bs) {
    for (const p of calculateComposite(a.tropical, b.tropical).planets) {
      const seen = signsOf.get(p.name) ?? []
      if (!seen.includes(p.sign)) seen.push(p.sign)
      signsOf.set(p.name, seen)
    }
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
