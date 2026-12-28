// lib/sky-wheel/views.ts
//
// Where the camera stands for each view of the sky. Pure: a view, a box and a
// chart in, a shot out. The engine flies between them (engine.ts).
//
// Units are the wheel's: the ring's outer edge is 1. `ax`, `ay` say where in the
// box the camera's own point lands.
import { D2R, R_ECLIPTIC as EC, R_RING as IN, angleOf, type SkyModel } from './geometry'

/** How the wheel sits in its box. */
export type Framing =
  // The pages' sky: glyphs, no figures. The text beside it carries the degrees.
  /** The landing page: large, hung off the right edge, or low under the copy. */
  | { kind: 'hero' }
  /** Whole, beside a form; on a phone, the ring's rim across a short band. */
  | { kind: 'banner' }
  /** Whole, beside the reading. */
  | { kind: 'beside' }
  /** Whole, with the angles, the aspects and what each zodiac counts from. */
  | { kind: 'chart' }
  /** Whole and large, while a chart is cast. */
  | { kind: 'cast' }
  /** Close on one placement, turned to the top, in sight of the ring. */
  | { kind: 'near'; id: string }
  /** Close on two placements and the line between them. */
  | { kind: 'pair'; ids: readonly [string, string] }
  // The instrument: every figure on the wheel itself.
  | { kind: 'whole' }
  /** Whole, with the two zero points named. */
  | { kind: 'anchors' }
  /** Whole, with no figure on it: the ring over the stars. */
  | { kind: 'bare' }
  | { kind: 'body'; id: string }

export interface Shot {
  x: number; y: number; z: number; r: number; ax: number; ay: number
  /** The angles, and on the instrument the offset's figure. */
  detail: number
  web: number
  /** What each zodiac is measured from. */
  names: number
  /** 1: each body carries its degree on the wheel. */
  labels: number
}

export interface Box { w: number; h: number; /** One-column layout. */ small: boolean }

const PLAIN = { x: 0, y: 0, r: 0, ax: .5, ay: .5, detail: 0, web: 0, names: 0, labels: 0 }

export function longitudeOf(m: SkyModel, id: string): number | null {
  if (id === 'asc') return m.asc
  if (id === 'mc') return m.mc
  return m.bodies.find(b => b.id === id)?.lon ?? null
}
export const isAngle = (id: string) => id === 'asc' || id === 'mc'

/** The turn that puts a longitude at twelve o'clock. */
const toTop = (lon: number, m: SkyModel) => -Math.PI / 2 + angleOf(lon, m.ref)

/** The turn that puts the Sun at nine o'clock, `lift` radians above level. The
 *  landing sky is the sky now, so its Sun can be anywhere; the light on the ring
 *  comes from it and has to fall on the copy's side. */
const sunLeft = (m: SkyModel, lift: number) => (m.sun - m.ref) * D2R + lift

function whole(b: Box, f: number, ay: number): Shot {
  return { ...PLAIN, z: Math.min(b.w, b.h) * f, ay }
}

export function shotOf(v: Framing, b: Box, m: SkyModel): Shot {
  const { w, h, small } = b
  const beside = () => (small ? whole(b, .45, .5) : whole(b, .4, .44))
  switch (v.kind) {
    case 'hero': {
      if (small) {
        const z = Math.min(w * .7, 330)
        return { ...PLAIN, z, r: sunLeft(m, .374), ay: (h - 296 + z) / h }
      }
      return { ...PLAIN, z: Math.max(h * .6, w * .33), r: sunLeft(m, .074), ax: .755, ay: .6 }
    }
    case 'banner': {
      if (h >= 340) return whole(b, .45, .5)
      const z = w * .66
      return { ...PLAIN, z, r: sunLeft(m, .374), ay: (z + 14) / h }
    }
    case 'beside': return beside()
    case 'chart': return { ...(small ? whole(b, .445, .52) : whole(b, .385, .46)), detail: 1, web: 1, names: small ? 0 : 1 }
    case 'cast': return whole(b, .46, .52)
    case 'near': {
      const lon = longitudeOf(m, v.id)
      if (lon === null) return beside()
      const tall = h > 520
      return {
        ...PLAIN,
        y: isAngle(v.id) ? -(IN - .02) : -(EC + IN + .05) / 2 - .02,
        z: Math.min(h * (tall ? 1.28 : 1.95), w * (tall ? 1.75 : 1.9)),
        r: toTop(lon, m), ay: tall ? .42 : .45,
      }
    }
    case 'pair': {
      const p = longitudeOf(m, v.ids[0]), q = longitudeOf(m, v.ids[1])
      if (p === null || q === null) return beside()
      const mid = (p + q) / 2 + (Math.abs(p - q) > 180 ? 180 : 0)
      return h < 260
        ? { ...PLAIN, y: -.7, z: Math.max(h * 1.3, w * .6), r: toTop(mid, m), ay: .44 }
        : { ...PLAIN, y: -.45, z: Math.min(h * .8, w * (w > 500 ? .68 : .78)), r: toTop(mid, m), ay: .44 }
    }
    case 'body': {
      const lon = longitudeOf(m, v.id)
      if (lon === null) return shotOf({ kind: 'whole' }, b, m)
      return {
        x: 0, y: isAngle(v.id) ? -(IN - .02) : -(EC + IN + .05) / 2 - .02,
        z: Math.min(h * 1.5, w * 1.75), r: toTop(lon, m), ax: .5, ay: .45, detail: 1, web: .5, names: 0, labels: 1,
      }
    }
    default:
      return {
        x: 0, y: 0, z: Math.min(w, h) * (v.kind === 'anchors' ? .385 : w < 560 ? .41 : .42), r: 0, ax: .5, ay: .5,
        detail: v.kind === 'bare' ? 0 : 1, web: 1, names: v.kind === 'anchors' ? 1 : 0, labels: 1,
      }
  }
}

/** A wheel point in CSS pixels from the box's corner. */
export function project(s: Shot, b: Pick<Box, 'w' | 'h'>, [x, y]: readonly [number, number]): [number, number] {
  const co = Math.cos(s.r), si = Math.sin(s.r)
  return [s.ax * b.w + (x * co - y * si - s.x) * s.z, s.ay * b.h + (x * si + y * co - s.y) * s.z]
}
