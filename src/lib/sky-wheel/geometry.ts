// lib/sky-wheel/geometry.ts
// Where everything on the wheel is, with no drawing. Pure and client-safe, so
// the positions can be tested without a canvas.
//
// The projection is the one an astrolabe uses: stereographic, from the ecliptic
// pole. The pole is the centre, the ecliptic is a circle, and longitude runs
// anticlockwise from `ref` at nine o'clock (the Ascendant, when there is one).
import type { DualChartData } from '@/lib/astro-calc'
import { PLANET_ORDER, norm, signRanges } from '@/lib/readout'
import { computeAspects, type AspectKind } from '@/lib/wheel-aspects'
import { spreadLongitudes } from '@/lib/wheel-layout'
import { lahiriAyanamsa } from '@/lib/ayanamsa'
import { STAR_CATALOGUE } from './stars'

export const TAU = Math.PI * 2
export const D2R = Math.PI / 180

/** Radii in wheel units: the ring's outer edge is 1. */
export const R_ECLIPTIC = .6
export const R_LABEL = .752
export const R_RING = .86

/** Obliquity at J2000. It moves 0.013° a century, below a pixel here. */
export const OBLIQUITY = 23.4393

// Least angle between two drawn labels: at R_LABEL this is just over the width
// of the widest one ("29°59′" and its sign).
const LABEL_MIN_SEP_DEG = 14.5

/** RA/Dec in degrees to ecliptic longitude and latitude, J2000. */
export function toEcliptic(raDeg: number, decDeg: number): [number, number] {
  const ra = raDeg * D2R, de = decDeg * D2R, e = OBLIQUITY * D2R
  const lat = Math.asin(Math.sin(de) * Math.cos(e) - Math.cos(de) * Math.sin(e) * Math.sin(ra))
  const lon = Math.atan2(Math.sin(ra) * Math.cos(e) + Math.tan(de) * Math.sin(e), Math.cos(ra))
  return [norm(lon / D2R), lat / D2R]
}

export interface Star { name: string; lon: number; lat: number; mag: number }

/** Every star at its J2000 ecliptic position. */
export const STARS: readonly Star[] = Object.entries(STAR_CATALOGUE).map(([name, [h, m, d, dm, mag]]) => {
  const south = d < 0 || Object.is(d, -0)
  const [lon, lat] = toEcliptic((h + m / 60) * 15, south ? d - dm / 60 : d + dm / 60)
  return { name, lon, lat, mag }
})

/** How far the stars have moved in Tropical longitude between J2000 and the
 *  chart's date. The ayanamsa grows by exactly the precession, so the stars
 *  stay fixed in the Sidereal zodiac: that is what Sidereal means. */
export const starShift = (ayanamsa: number) => ayanamsa - lahiriAyanamsa(2451545.0)

export const angleOf = (lon: number, ref: number) => Math.PI + (lon - ref) * D2R

/** A longitude at a radius, in wheel units with y down. */
export function pointAt(lon: number, r: number, ref: number): [number, number] {
  const a = angleOf(lon, ref)
  return [r * Math.cos(a), -r * Math.sin(a)]
}

/** Radius of an ecliptic latitude under the projection. */
export const radiusOf = (lat: number) => R_ECLIPTIC * Math.tan((90 - lat) / 2 * D2R)

export interface SkyBody {
  id: string
  /** Tropical longitude: where the body is, in either frame. */
  lon: number
  /** Longitude its label is drawn at, fanned clear of its neighbours. */
  at: number
  /** Unknown birth time: the signs it may hold, per frame. */
  range?: { tropical?: [number, number]; sidereal?: [number, number] }
}

export interface SkyModel {
  /** The longitude at nine o'clock. */
  ref: number
  ayanamsa: number
  timeKnown: boolean
  /** Tropical longitudes; null when the birth time is unknown. */
  asc: number | null
  mc: number | null
  bodies: SkyBody[]
  sun: number
  /** Includes the angles when the time is known. */
  lonOf: Record<string, number>
  aspects: [string, string, AspectKind][]
}

export function buildSkyModel(data: DualChartData): SkyModel {
  const { tropical, ayanamsa } = data
  const timeKnown = data.birthData?.birthTimeUnknown !== true
  const tMap = Object.fromEntries(tropical.planets.map(p => [p.name, p]))
  const names = PLANET_ORDER.filter(n => tMap[n])
  const lons = names.map(n => norm(tMap[n].longitude))
  const at = spreadLongitudes(lons, LABEL_MIN_SEP_DEG)
  const ranges = signRanges(data)
  const bodies = names.map((n, i): SkyBody => {
    const id = n.toLowerCase()
    return { id, lon: lons[i], at: at[i], range: ranges.get(id) }
  })
  const lonOf: Record<string, number> = {}
  // Ketu is left out of the web, as in the engine: it is always exactly
  // opposite Rahu, so including both drew a permanent Rahu–Ketu "opposition"
  // and doubled every nodal contact. The body is still drawn.
  bodies.forEach(b => { if (b.id !== 'ketu') lonOf[b.id] = b.lon })
  // With no birth time the angles are a noon placeholder: they are not drawn,
  // not in the web, and do not turn the wheel. 0° Aries takes nine o'clock.
  if (timeKnown) {
    lonOf.asc = norm(tropical.ascendant)
    lonOf.mc = norm(tropical.midheaven)
  }
  return {
    ref: timeKnown ? norm(tropical.ascendant) : 0,
    ayanamsa,
    timeKnown,
    asc: timeKnown ? norm(tropical.ascendant) : null,
    mc: timeKnown ? norm(tropical.midheaven) : null,
    bodies,
    sun: bodies.find(b => b.id === 'sun')?.lon ?? 0,
    lonOf,
    aspects: computeAspects(lonOf),
  }
}

/** The instrument with no chart on it: the stars, the ring and the offset, for
 *  the loading screen and the Method page. `sun` only says where the light on
 *  the metal comes from; no Sun is drawn. */
export function bareModel(ayanamsa: number): SkyModel {
  return { ref: 0, ayanamsa, timeKnown: false, asc: null, mc: null, bodies: [], sun: 236, lonOf: {}, aspects: [] }
}

/** Whole Sign house of a sign (0–11) in a frame, or null with no birth time.
 *  `band` is the zodiac's rotation: 0 Tropical, the ayanamsa Sidereal. */
export function houseOfSign(model: SkyModel, sign: number, band: number): number | null {
  if (model.asc === null) return null
  const ascSign = Math.floor(norm(model.asc - band) / 30)
  return ((sign - ascSign + 12) % 12) + 1
}

/** The body under a point in wheel units, by its disc or by its label. */
export function bodyAt(model: SkyModel, x: number, y: number, reach: number): string | null {
  let best: string | null = null, min = reach
  for (const b of model.bodies) {
    for (const [px, py] of [pointAt(b.lon, R_ECLIPTIC, model.ref), pointAt(b.at, R_LABEL, model.ref)]) {
      const d = Math.hypot(px - x, py - y)
      if (d < min) { min = d; best = b.id }
    }
  }
  return best
}
