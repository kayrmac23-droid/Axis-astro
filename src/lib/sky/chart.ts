// lib/sky/chart.ts
// What the drawn sky needs to know about one chart, derived from the engine's
// DualChartData. Pure and client-safe; the drawing itself is engine.ts.
import type { DualChartData } from '@/lib/astro-calc'
import { PLANET_ORDER, norm } from '@/lib/readout'

export type AspectKind = 'hard' | 'soft' | 'conj'
export type SkyAspect = readonly [string, string, AspectKind]

export interface SkyChart {
  /** Tropical longitudes. The sky is drawn once; only the ring turns. */
  bodies: readonly { id: string; lon: number }[]
  /** null with no birth time: no horizon, no angles, no houses. */
  asc: number | null
  mc: number | null
  ayanamsa: number
  /** The rising sign's index in each frame, for the Whole Sign house numbers. */
  ascSign: { tropical: number; sidereal: number } | null
  aspects: readonly SkyAspect[]
}

// Major aspects, frame-invariant (both systems shift by the same ayanamsa).
// The SAME set and orbs the interpretation engine reads (interpretation-engine.ts
// ASPECT_DEFS, and its 5° orb for an angle), so the web on the wheel is the web
// the reading discusses.
const ASPECT_DEFS: readonly (readonly [number, number, AspectKind])[] = [
  [0, 8, 'conj'], [180, 8, 'hard'], [120, 8, 'soft'], [90, 8, 'hard'], [60, 6, 'soft'],
]
const ANGLE_ORB = 5
const ANGLES = new Set(['asc', 'mc'])

export function computeAspects(lonOf: Record<string, number>): SkyAspect[] {
  const ids = Object.keys(lonOf)
  const out: SkyAspect[] = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ANGLES.has(ids[i]), b = ANGLES.has(ids[j])
      if (a && b) continue
      let d = norm(lonOf[ids[i]] - lonOf[ids[j]])
      if (d > 180) d = 360 - d
      for (const [angle, orb, kind] of ASPECT_DEFS) {
        if (Math.abs(d - angle) <= (a || b ? Math.min(orb, ANGLE_ORB) : orb)) { out.push([ids[i], ids[j], kind]); break }
      }
    }
  }
  return out
}

export function skyChartFrom(data: DualChartData): SkyChart {
  const { tropical, sidereal } = data
  const timeKnown = data.birthData?.birthTimeUnknown !== true
  const lonByName = new Map(tropical.planets.map(p => [p.name, p.longitude]))
  const bodies = PLANET_ORDER
    .filter(n => lonByName.has(n))
    .map(n => ({ id: n.toLowerCase(), lon: norm(lonByName.get(n)!) }))

  // Ketu is left out of the web, as in the engine: it is always exactly
  // opposite Rahu, so including both draws a permanent "opposition" and
  // doubles every nodal contact. Its place is still drawn. The angles join
  // only when they are real: with no birth time they are a noon placeholder.
  const lonOf: Record<string, number> = {}
  bodies.forEach(b => { if (b.id !== 'ketu') lonOf[b.id] = b.lon })
  if (timeKnown) { lonOf.asc = tropical.ascendant; lonOf.mc = tropical.midheaven }

  return {
    bodies,
    asc: timeKnown ? norm(tropical.ascendant) : null,
    mc: timeKnown ? norm(tropical.midheaven) : null,
    ayanamsa: data.ayanamsa,
    ascSign: timeKnown
      ? { tropical: Math.floor(norm(tropical.ascendant) / 30), sidereal: Math.floor(norm(sidereal.ascendant) / 30) }
      : null,
    aspects: computeAspects(lonOf),
  }
}

/** The aspects one body makes, as pairs. */
export const aspectsOf = (c: SkyChart, id: string): SkyAspect[] =>
  c.aspects.filter(([a, b]) => a === id || b === id)

export const inAspect = (c: SkyChart, a: string, b: string): boolean =>
  c.aspects.some(([p, q]) => (p === a && q === b) || (p === b && q === a))
