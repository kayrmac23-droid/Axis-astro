// lib/sign-range.ts
// With no birth time, noon is a placeholder, and a body that changes sign during
// the birth day has no single sign. The Moon does so on about 44% of days
// (audit 2026-12, P0-3, measured over 1,000 dates); the Sun and Mercury on about
// 4%. This computes, for each body, the signs it occupies between 00:00 and
// 23:59 local time in each frame, and the minute it crosses, so the context can
// say "Taurus or Gemini" instead of asserting the noon sign.
//
// Pure and deterministic. Only runs for an unknown-time chart.

import { calculateDualChart, type BirthData, type DualChartData, type UncertainSign } from './astro-calc'

export type { UncertainSign }

const cache = new WeakMap<DualChartData, UncertainSign[]>()
const DAY_END = 23 * 60 + 59

function chartAt(birth: BirthData, minuteOfDay: number): DualChartData {
  return calculateDualChart({ ...birth, hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 })
}

const endsCache = new WeakMap<DualChartData, [DualChartData, DualChartData]>()

/** The chart at 00:00 and at 23:59 local time on the birth date. */
export function dayEnds(dual: DualChartData): [DualChartData, DualChartData] {
  const hit = endsCache.get(dual)
  if (hit) return hit
  const ends: [DualChartData, DualChartData] = [chartAt(dual.birthData, 0), chartAt(dual.birthData, DAY_END)]
  endsCache.set(dual, ends)
  return ends
}

/** Every body whose sign is not fixed by the birth date alone. Empty when the time is known. */
export function uncertainSigns(dual: DualChartData): UncertainSign[] {
  if (dual.birthData.birthTimeUnknown !== true) return []
  const hit = cache.get(dual)
  if (hit) return hit

  const [start, end] = dayEnds(dual)
  const out: UncertainSign[] = []
  for (const frame of ['tropical', 'sidereal'] as const) {
    for (const p of dual[frame].planets) {
      const a = start[frame].planets.find(q => q.name === p.name)
      const b = end[frame].planets.find(q => q.name === p.name)
      if (!a || !b || a.sign === b.sign) continue
      // No body crosses more than one sign boundary in a day, and over a day
      // every body moves close to linearly, so the crossing is interpolated
      // between the two ends (two chart computations, not a bisection: the
      // route recomputes the chart on every section request).
      const delta = ((b.longitude - a.longitude + 540) % 360) - 180
      const boundary = delta > 0 ? (a.signIndex + 1) * 30 : a.signIndex * 30
      const toBoundary = ((boundary - a.longitude + 540) % 360) - 180
      const minute = Math.min(DAY_END, Math.max(0, Math.round((toBoundary / delta) * DAY_END)))
      const hh = String(Math.floor(minute / 60)).padStart(2, '0'), mm = String(minute % 60).padStart(2, '0')
      out.push({ name: p.name, frame, signs: [a.sign, b.sign], crossesAt: `${hh}:${mm}` })
    }
  }
  cache.set(dual, out)
  return out
}

/** The bodies with an uncertain sign in either frame. */
export function uncertainBodies(dual: DualChartData): Set<string> {
  return new Set(uncertainSigns(dual).map(u => u.name))
}

/** Context lines for the frames given. Empty when nothing is uncertain. */
export function formatSignUncertainBlock(dual: DualChartData, frames: ('tropical' | 'sidereal')[]): string {
  const rows = uncertainSigns(dual).filter(u => frames.includes(u.frame))
  if (!rows.length) return ''
  const lines = ['SIGN UNCERTAIN WITHOUT A BIRTH TIME (computed from 00:00 to 23:59 local time on the birth date):']
  for (const u of rows) {
    const frame = u.frame === 'tropical' ? 'Tropical' : 'Sidereal'
    lines.push(`  • ${u.name} (${frame}): ${u.signs[0]} or ${u.signs[1]} — ${u.signs[0]} before about ${u.crossesAt} local time, ${u.signs[1]} after.`)
  }
  lines.push('  The noon placement shown elsewhere is a placeholder for these bodies. Never state either sign as the reader\'s: name both, or read only what the two signs share, and give no sign status, dignity, nakshatra or relationship that depends on which one it is.')
  return lines.join('\n') + '\n'
}
