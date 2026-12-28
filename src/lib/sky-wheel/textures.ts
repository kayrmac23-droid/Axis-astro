// lib/sky-wheel/textures.ts
// The wheel's painted surfaces: the Milky Way, the faint star field and the
// planets' discs. Each is made once per page, on first use, and reused by every
// wheel on it. Browser only.
import { D2R, R_ECLIPTIC, R_RING, TAU, toEcliptic } from './geometry'

export const canvasOf = (w: number, h = w) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const ctx2d = (c: HTMLCanvasElement, read = false) =>
  c.getContext('2d', read ? { willReadFrequently: true } : undefined)!

/** Deterministic LCG, so the sky is the same sky on every visit. */
const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647

const smooth = (t: number) => t * t * (3 - 2 * t)
let lattice: number[] | null = null
function noise(x: number, y: number): number {
  if (!lattice) { const r = rng(77); lattice = Array.from({ length: 4096 }, r) }
  const g = lattice
  const X = Math.floor(x), Y = Math.floor(y), fx = smooth(x - X), fy = smooth(y - Y)
  const q = (i: number, j: number) => g[((X + i) & 63) + (((Y + j) & 63) << 6)]
  return (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy
}
const fbm = (x: number, y: number) =>
  noise(x, y) * .5 + noise(x * 2.1 + 9, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 5) * .15 + noise(x * 8.7 + 3, y * 8.7) * .08

// ── the Milky Way ────────────────────────────────────────────────────────────
// Brightness falls off either side of the galactic equator and swells towards
// the centre, from the galaxy's real pole and centre.
type Vec = [number, number, number]
const vec = (lon: number, lat: number): Vec =>
  [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const GAL_POLE = vec(...toEcliptic(192.86, 27.13))
const GAL_CENTRE = vec(...toEcliptic(266.4, -28.94))
function milky(lon: number, lat: number): number {
  const v = vec(lon, lat), s = dot(v, GAL_POLE), core = Math.max(0, dot(v, GAL_CENTRE))
  const w = .16 + .12 * core * core
  return Math.exp(-(s * s) / (w * w * .55)) * (.42 + .75 * core ** 3)
}

// Both fields are drawn with J2000 0° Aries at nine o'clock. The engine turns
// them to the chart, so one copy serves every chart on the page.
const latAt = (r: number) => 90 - 2 * Math.atan(r / R_ECLIPTIC) / D2R
const lonAt = (x: number, y: number) => (Math.atan2(-y, x) - Math.PI) / D2R

let haze: HTMLCanvasElement | null = null
export const hazeReady = () => haze !== null
export function hazeImage(): HTMLCanvasElement {
  if (haze) return haze
  const n = 460, c = canvasOf(n), x = ctx2d(c), im = x.createImageData(n, n), d = im.data
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = (i / n * 2 - 1) * R_RING, Y = (j / n * 2 - 1) * R_RING, r = Math.hypot(X, Y)
    if (r > R_RING) continue
    const m = milky(lonAt(X, Y), latAt(r))
    const f = fbm(X * 7 + 20, Y * 7 + 20), dust = fbm(X * 12 + 3, Y * 12 + 40)
    let v = m * (f * 1.5 - .12) * (dust > .52 ? 1 - (dust - .52) * 3.2 * Math.min(1, m * 1.6) : 1)
    v = Math.max(0, v) + .05 * f
    const o = (j * n + i) * 4, t = Math.min(1, v * 1.25)
    d[o] = 150 + 90 * t
    d[o + 1] = 148 + 78 * t
    d[o + 2] = 205 + 40 * t
    d[o + 3] = Math.min(255, 235 * v * .72)
  }
  x.putImageData(im, 0, 0)
  return haze = c
}

/** [x, y, size 0–1] in wheel units, denser along the Milky Way. */
let faint: [number, number, number][] | null = null
export function faintStars(): [number, number, number][] {
  if (faint) return faint
  const r = rng(1994), a: [number, number, number][] = []
  let guard = 0
  while (a.length < 1500 && guard++ < 60000) {
    const R = Math.sqrt(r()) * R_RING, t = r() * TAU, X = R * Math.cos(t), Y = R * Math.sin(t)
    if (r() < .14 + milky(lonAt(X, Y), latAt(R)) * .95) a.push([X, Y, r()])
  }
  return faint = a
}

// ── the planets ──────────────────────────────────────────────────────────────
export interface Sprite {
  /** The lit face, upright. */
  face: HTMLCanvasElement
  /** The night side, drawn with the light coming from +x and turned to the Sun. */
  shade: HTMLCanvasElement
  /** Saturn's near ring. */
  front: HTMLCanvasElement | null
  /** Disc radius as a fraction of half the image. */
  k: number
}

const SIZE = 320, MID = SIZE / 2
const BASE: Record<string, string> = {
  moon: '#ece8ee', mercury: '#b89a80', venus: '#f2e3c8', mars: '#c06a3e', jupiter: '#d8b48e', saturn: '#dcc598',
  uranus: '#c3d3dc', neptune: '#7f93cf', pluto: '#cdb9a6',
}
type Band = [number, number, string, number]
const BANDS: Record<string, Band[]> = {
  jupiter: [[.2, .05, '#a9724a', .5], [.33, .09, '#8d5532', .75], [.47, .12, '#f0dcc0', .7], [.6, .1, '#9b6038', .7], [.73, .05, '#b88257', .5], [.85, .08, '#8f6a50', .5], [.08, .08, '#8f6a50', .5]],
  saturn: [[.3, .08, '#b8975f', .4], [.5, .1, '#f1e0b9', .5], [.68, .09, '#b28f58', .4]],
  uranus: [[.16, .16, '#dfeaee', .35], [.6, .2, '#a9bfcb', .3]],
  neptune: [[.28, .09, '#6478bb', .5], [.56, .06, '#a5b4e4', .4], [.72, .1, '#5b6db0', .45]],
}
const GRAIN: Record<string, [number, number]> = {
  moon: [5.2, .5], mercury: [9, .4], venus: [3.4, .16], mars: [4.6, .62], pluto: [3.8, .5],
}

const faces = new Map<string, Omit<Sprite, 'shade'>>()
function faceOf(id: string): Omit<Sprite, 'shade'> {
  const hit = faces.get(id)
  if (hit) return hit
  const ringed = id === 'saturn', R = ringed ? 74 : 118
  const face = canvasOf(SIZE), x = ctx2d(face, true), r = rng(id.length * 991 + 7)
  const front = ringed ? canvasOf(SIZE) : null
  const rings = (c: CanvasRenderingContext2D, a0: number, a1: number) => {
    c.save()
    c.translate(MID, MID)
    c.rotate(-.32)
    for (const [rr, w, o] of [[1.38, 9, .35], [1.62, 19, .85], [1.86, 4, .15], [2.02, 13, .6]]) {
      c.beginPath()
      c.ellipse(0, 0, R * rr, R * rr * .27, 0, a0, a1)
      c.lineWidth = w * .62
      c.strokeStyle = `rgba(232,208,164,${o})`
      c.stroke()
    }
    c.restore()
  }
  if (front) { rings(x, Math.PI, TAU); rings(ctx2d(front), 0, Math.PI) }
  x.save()
  x.beginPath()
  x.arc(MID, MID, R, 0, TAU)
  x.clip()
  x.fillStyle = BASE[id] ?? '#cbc7e8'
  x.fillRect(0, 0, SIZE, SIZE)
  if (BANDS[id]) {
    x.translate(MID, MID)
    x.rotate(ringed ? -.32 : id === 'uranus' ? 1.45 : -.12)
    x.translate(-MID, -MID)
    for (const [y, h, col, o] of BANDS[id]) {
      x.globalAlpha = o
      x.fillStyle = col
      x.beginPath()
      for (let i = 0; i <= SIZE; i += 6) x.lineTo(i, MID - R + 2 * R * y + Math.sin(i * .07 + y * 30) * 2.2)
      for (let i = SIZE; i >= 0; i -= 6) x.lineTo(i, MID - R + 2 * R * (y + h) + Math.sin(i * .05 + y * 50) * 2.6)
      x.fill()
    }
    if (id === 'jupiter') {
      x.globalAlpha = .85
      x.fillStyle = '#a5482a'
      x.beginPath()
      x.ellipse(MID + 34, MID + 30, 19, 10, 0, 0, TAU)
      x.fill()
    }
    x.globalAlpha = 1
  } else {
    const [s, am] = GRAIN[id] ?? [5, .4]
    const im = x.getImageData(0, 0, SIZE, SIZE), d = im.data
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const f = fbm(i / SIZE * s + id.length * 7, j / SIZE * s * (id === 'venus' ? 2.6 : 1) + 3)
      const m = 1 - am * Math.max(0, Math.min(1, (f - .42) * 4.2))
      const o = (j * SIZE + i) * 4
      d[o] *= m
      d[o + 1] *= m * (id === 'mars' ? .97 : 1)
      d[o + 2] *= Math.min(1, m * 1.03)
    }
    // putImageData ignores the clip, and the pixels outside it are already clear.
    x.putImageData(im, 0, 0)
    if (id === 'moon' || id === 'mercury') for (let i = 0; i < 46; i++) {
      const a = r() * TAU, q = Math.sqrt(r()) * R, z = 2 + r() * r() * 13, X = MID + q * Math.cos(a), Y = MID + q * Math.sin(a)
      x.globalAlpha = .16
      x.fillStyle = '#fff'
      x.beginPath()
      x.arc(X - z * .14, Y - z * .14, z, 0, TAU)
      x.fill()
      x.fillStyle = '#221f2b'
      x.beginPath()
      x.arc(X + z * .1, Y + z * .1, z * .86, 0, TAU)
      x.fill()
    }
    if (id === 'mars') {
      x.globalAlpha = .85
      x.fillStyle = '#fbeee4'
      x.beginPath()
      x.ellipse(MID - 8, MID - R + 5, 34, 11, -.08, 0, TAU)
      x.fill()
    }
    x.globalAlpha = 1
  }
  x.restore()
  const made = { face, front, k: R / MID }
  faces.set(id, made)
  return made
}

const NIGHT = 'rgba(3,4,12,'
let shadeWide: HTMLCanvasElement | null = null, shadeRinged: HTMLCanvasElement | null = null
function shadeOf(R: number): HTMLCanvasElement {
  const c = canvasOf(SIZE), y = ctx2d(c)
  y.beginPath()
  y.arc(MID, MID, R + 1, 0, TAU)
  y.clip()
  const g = y.createRadialGradient(MID + R * .62, MID, R * .1, MID + R * .3, MID, R * 1.42)
  g.addColorStop(0, 'rgba(255,240,220,.22)')
  g.addColorStop(.3, NIGHT + '0)')
  g.addColorStop(.62, NIGHT + '.52)')
  g.addColorStop(.86, NIGHT + '.93)')
  g.addColorStop(1, NIGHT + '.97)')
  y.fillStyle = g
  y.fillRect(0, 0, SIZE, SIZE)
  return c
}

/** The Moon's night side at the phase it had: 0 new, 180 full. */
function moonShade(elongation: number, R: number): HTMLCanvasElement {
  const c = canvasOf(SIZE), y = ctx2d(c), q = Math.cos(elongation * D2R)
  y.fillStyle = NIGHT + '.9)'
  y.beginPath()
  y.arc(MID, MID, R + 1, Math.PI / 2, -Math.PI / 2)
  y.ellipse(MID, MID, (R + 1) * Math.abs(q), R + 1, 0, -Math.PI / 2, Math.PI / 2, q < 0)
  y.fill()
  return c
}

/** A body's disc. `elongation` is the Moon's angle from the Sun. */
export function spriteOf(id: string, elongation = 0): Sprite {
  const f = faceOf(id), R = f.k * MID
  if (id === 'moon') return { ...f, shade: moonShade(elongation, R) }
  if (id === 'saturn') return { ...f, shade: (shadeRinged ??= shadeOf(R)) }
  return { ...f, shade: (shadeWide ??= shadeOf(R)) }
}
