// lib/sky/paint.ts
// Shared drawing helpers: the theme read from CSS tokens, the copper metal, the
// projection, noise, and the planet textures. Browser-only, but importing it is
// safe on the server: nothing touches the DOM until a function is called.
import { STARS } from './stars'
import { BODY_PATHS, SIGN_PATHS } from './glyphs'

export const TAU = Math.PI * 2
export const D = Math.PI / 180
/** Ecliptic radius, and the ring's inner edge (its outer edge is 1). */
export const EC = 0.6
export const IN = 0.86
export const wrap = (x: number) => ((x % 360) + 360) % 360
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const rng = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

export function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d')!]
}

// ── theme ────────────────────────────────────────────────────────────────────
/** What the tokens decide. --ring recolours all the metal (globals.css). */
export interface Theme {
  hue: number; sat: number; lum: number
  live: string; liveRgb: string; sky: string; copperRgb: string
  serif: string; mono: string
}
type RGB = [number, number, number]
const RING: RGB = [203, 106, 67]

let probe: CanvasRenderingContext2D | null = null
const rgbCache = new Map<string, RGB>()
export function rgb(colour: string): RGB {
  const hit = rgbCache.get(colour)
  if (hit) return hit
  if (!probe) {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    probe = c.getContext('2d', { willReadFrequently: true })!
  }
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = '#000'
  probe.fillStyle = colour
  probe.fillRect(0, 0, 1, 1)
  const d = probe.getImageData(0, 0, 1, 1).data
  const v: RGB = [d[0], d[1], d[2]]
  rgbCache.set(colour, v)
  return v
}

function hsl([R, G, B]: RGB): RGB {
  const r = R / 255, g = G / 255, b = B / 255
  const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n
  let h = 0, s = 0
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4
  }
  return [h * 60, s, l]
}

export function readTheme(el: Element): Theme {
  const cs = getComputedStyle(el)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  const q = rgb(v('--ring', '#cb6a43'))
  let hue = 0, sat = 1, lum = 1
  if (q.join() !== RING.join()) {
    const a = hsl(RING), b = hsl(q)
    hue = b[0] - a[0]; sat = b[1] / a[1]; lum = b[2] / a[2]
  }
  const live = v('--live', '#2cc8c0')
  return {
    hue, sat, lum, live, liveRgb: rgb(live).join(),
    sky: v('--sky', '#04050e'), copperRgb: rgb(v('--copper', '#cb6a43')).join(),
    serif: v('--font-serif', 'Georgia, serif'), mono: v('--font-mono', '"Courier New", monospace'),
  }
}

const metalCache = new Map<string, string>()
/** A metal colour, shifted by however far --ring sits from its first value. */
export function metal(t: Theme, col: string): string {
  if (!t.hue && t.sat === 1 && t.lum === 1) return col
  const key = [t.hue, t.sat, t.lum, col].join('|')
  const hit = metalCache.get(key)
  if (hit) return hit
  let c: RGB, a = 1
  if (col[0] === '#') {
    const n = parseInt(col.slice(1), 16)
    c = [n >> 16, (n >> 8) & 255, n & 255]
  } else {
    const m = col.match(/[\d.]+(?:e-?\d+)?/g)!.map(Number)
    c = [m[0], m[1], m[2]]; a = m[3] ?? 1
  }
  const [h, s, l] = hsl(c)
  const out = `hsla(${wrap(h + t.hue)},${Math.min(100, s * t.sat * 100)}%,${Math.min(100, l * t.lum * 100)}%,${a})`
  metalCache.set(key, out)
  return out
}

// ── glyph paths ──────────────────────────────────────────────────────────────
let signs: Path2D[] | null = null
export const signPath = (i: number) => (signs ??= SIGN_PATHS.map(d => new Path2D(d)))[i]
const bodyPaths: Record<string, Path2D> = {}
export const bodyPath = (id: string): Path2D | null =>
  BODY_PATHS[id] ? (bodyPaths[id] ??= new Path2D(BODY_PATHS[id])) : null

// ── coordinates ──────────────────────────────────────────────────────────────
export const EPS = 23.4393 * D
/** Equatorial to ecliptic, degrees. */
export function ecliptic(raDeg: number, decDeg: number): [number, number] {
  const ra = raDeg * D, de = decDeg * D
  const s = Math.sin(de) * Math.cos(EPS) - Math.cos(de) * Math.sin(EPS) * Math.sin(ra)
  return [
    wrap(Math.atan2(Math.sin(ra) * Math.cos(EPS) + Math.tan(de) * Math.sin(EPS), Math.cos(ra)) / D),
    Math.asin(s) / D,
  ]
}
/** Stereographic radius from the ecliptic pole: the projection an astrolabe uses. */
export const latRadius = (b: number) => EC * Math.tan((90 - b) / 2 * D)

export interface Star { name: string; L: number; b: number; mag: number }
let starList: Star[] | null = null
/** J2000 ecliptic positions. */
export function stars(): Star[] {
  return starList ??= Object.entries(STARS).map(([name, [h, m, d, dm, mag]]) => {
    const south = d < 0 || Object.is(d, -0)
    const [L, b] = ecliptic((h + m / 60) * 15, south ? d - dm / 60 : d + dm / 60)
    return { name, L, b, mag }
  })
}
/** The Lahiri ayanamsa at J2000. A star's longitude on another date moves with
 *  the equinox by the same amount the ayanamsa does. */
export const AYANAMSA_J2000 = 23.853

// ── noise and the Milky Way ──────────────────────────────────────────────────
let grid: number[] | null = null
function noise(x: number, y: number): number {
  if (!grid) { const r = rng(77); grid = Array.from({ length: 4096 }, r) }
  const g = grid, X = Math.floor(x), Y = Math.floor(y), fx = smooth(x - X), fy = smooth(y - Y)
  const q = (i: number, j: number) => g[((X + i) & 63) + (((Y + j) & 63) << 6)]
  return (q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy
}
export const fbm = (x: number, y: number) =>
  noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 5) * 0.15 + noise(x * 8.7 + 3, y * 8.7) * 0.08

type Vec = [number, number, number]
const vec = (L: number, b: number): Vec => [Math.cos(b * D) * Math.cos(L * D), Math.cos(b * D) * Math.sin(L * D), Math.sin(b * D)]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const GALACTIC_POLE = vec(...ecliptic(192.86, 27.13))
const GALACTIC_CENTRE = vec(...ecliptic(266.4, -28.94))
const milky = (L: number, b: number) => {
  const v = vec(L, b), s = dot(v, GALACTIC_POLE), core = Math.max(0, dot(v, GALACTIC_CENTRE)), w = 0.16 + 0.12 * core * core
  return Math.exp(-(s * s) / (w * w * 0.55)) * (0.42 + 0.75 * core ** 3)
}
// Both layers are drawn once with longitude 0 at the left (J2000) and turned
// into place for each chart.
const unproject = (X: number, Y: number): [number, number] =>
  [(Math.atan2(-Y, X) - Math.PI) / D, 90 - 2 * Math.atan(Math.hypot(X, Y) / EC) / D]

let hazeCanvas: HTMLCanvasElement | null = null
export function haze(): HTMLCanvasElement {
  if (hazeCanvas) return hazeCanvas
  const n = 520, [c, x] = makeCanvas(n), im = x.createImageData(n, n), d = im.data
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = (i / n * 2 - 1) * IN, Y = (j / n * 2 - 1) * IN
    if (Math.hypot(X, Y) > IN) continue
    const m = milky(...unproject(X, Y))
    const f = fbm(X * 7 + 20, Y * 7 + 20), dust = fbm(X * 12 + 3, Y * 12 + 40)
    let v = m * (f * 1.5 - 0.12) * (dust > 0.52 ? 1 - (dust - 0.52) * 3.2 * Math.min(1, m * 1.6) : 1)
    v = Math.max(0, v) + 0.05 * f
    const o = (j * n + i) * 4, t = Math.min(1, v * 1.25)
    d[o] = 150 + 90 * t; d[o + 1] = 148 + 78 * t; d[o + 2] = 205 + 40 * t; d[o + 3] = Math.min(255, 235 * v * 0.72)
  }
  x.putImageData(im, 0, 0)
  return hazeCanvas = c
}

export type FaintStar = [x: number, y: number, size: number]
let faintList: FaintStar[] | null = null
export function faintStars(): FaintStar[] {
  if (faintList) return faintList
  const r = rng(1994), a: FaintStar[] = []
  for (let g = 0; a.length < 1500 && g < 60000; g++) {
    const R = Math.sqrt(r()) * IN, t = r() * TAU, X = R * Math.cos(t), Y = R * Math.sin(t)
    if (r() < 0.14 + milky(...unproject(X, Y)) * 0.95) a.push([X, Y, r()])
  }
  return faintList = a
}

// ── planets: an upright texture, and a shade turned to the Sun ───────────────
export interface Sprite { texture: HTMLCanvasElement; front: HTMLCanvasElement | null; k: number }
const SPRITE_PX = 320
const BASE: Record<string, string> = {
  moon: '#ece8ee', mercury: '#b89a80', venus: '#f2e3c8', mars: '#c06a3e', jupiter: '#d8b48e', saturn: '#dcc598',
  uranus: '#b3c3cc', neptune: '#7f8fc2', pluto: '#b7a595',
}
/** Texture scale and depth for the bodies drawn from noise. */
const SURFACE: Record<string, [number, number]> = {
  moon: [5.2, 0.5], mercury: [9, 0.4], venus: [3.4, 0.16], mars: [4.6, 0.62],
  uranus: [2.2, 0.1], neptune: [3.2, 0.26], pluto: [4.8, 0.5],
}
const BANDS: Record<string, [number, number, string, number][]> = {
  jupiter: [[0.2, 0.05, '#a9724a', 0.5], [0.33, 0.09, '#8d5532', 0.75], [0.47, 0.12, '#f0dcc0', 0.7], [0.6, 0.1, '#9b6038', 0.7], [0.73, 0.05, '#b88257', 0.5], [0.85, 0.08, '#8f6a50', 0.5], [0.08, 0.08, '#8f6a50', 0.5]],
  saturn: [[0.3, 0.08, '#b8975f', 0.4], [0.5, 0.1, '#f1e0b9', 0.5], [0.68, 0.09, '#b28f58', 0.4]],
}
const radiusOf = (id: string) => (id === 'saturn' ? 74 : 118)
const sprites: Record<string, Sprite> = {}

export const hasSprite = (id: string) => id in BASE

export function sprite(id: string): Sprite {
  if (sprites[id]) return sprites[id]
  const N = SPRITE_PX, C = N / 2, R = radiusOf(id), [t, x] = makeCanvas(N), r = rng(id.length * 991 + 7)
  let front: HTMLCanvasElement | null = null
  if (id === 'saturn') {
    const arc = (cx: CanvasRenderingContext2D, a0: number, a1: number) => {
      cx.save(); cx.translate(C, C); cx.rotate(-0.32)
      for (const [rr, w, o] of [[1.38, 9, 0.35], [1.62, 19, 0.85], [1.86, 4, 0.15], [2.02, 13, 0.6]]) {
        cx.beginPath(); cx.ellipse(0, 0, R * rr, R * rr * 0.27, 0, a0, a1)
        cx.lineWidth = w * 0.62; cx.strokeStyle = `rgba(232,208,164,${o})`; cx.stroke()
      }
      cx.restore()
    }
    arc(x, Math.PI, TAU)
    const [f, fx] = makeCanvas(N)
    arc(fx, 0, Math.PI)
    front = f
  }
  x.save()
  x.beginPath(); x.arc(C, C, R, 0, TAU); x.clip()
  x.fillStyle = BASE[id]; x.fillRect(0, 0, N, N)
  if (BANDS[id]) {
    x.translate(C, C); x.rotate(id === 'saturn' ? -0.32 : -0.12); x.translate(-C, -C)
    for (const [y, h, c, o] of BANDS[id]) {
      x.globalAlpha = o; x.fillStyle = c; x.beginPath()
      for (let i = 0; i <= N; i += 6) x.lineTo(i, C - R + 2 * R * y + Math.sin(i * 0.07 + y * 30) * 2.2)
      for (let i = N; i >= 0; i -= 6) x.lineTo(i, C - R + 2 * R * (y + h) + Math.sin(i * 0.05 + y * 50) * 2.6)
      x.fill()
    }
    if (id === 'jupiter') { x.globalAlpha = 0.85; x.fillStyle = '#a5482a'; x.beginPath(); x.ellipse(C + 34, C + 30, 19, 10, 0, 0, TAU); x.fill() }
    x.globalAlpha = 1
  } else {
    const [s, am] = SURFACE[id], im = x.getImageData(0, 0, N, N), d = im.data
    const stretch = id === 'venus' || id === 'uranus' || id === 'neptune' ? 2.6 : 1
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const f = fbm(i / N * s + id.length * 7, j / N * s * stretch + 3)
      const m = 1 - am * Math.max(0, Math.min(1, (f - 0.42) * 4.2)), o = (j * N + i) * 4
      d[o] *= m; d[o + 1] *= m * (id === 'mars' ? 0.97 : 1); d[o + 2] *= Math.min(1, m * 1.03)
    }
    x.putImageData(im, 0, 0)
    if (id === 'moon' || id === 'mercury') for (let i = 0; i < 46; i++) {
      const a = r() * TAU, q = Math.sqrt(r()) * R, z = 2 + r() * r() * 13, X = C + q * Math.cos(a), Y = C + q * Math.sin(a)
      x.globalAlpha = 0.16
      x.fillStyle = '#fff'; x.beginPath(); x.arc(X - z * 0.14, Y - z * 0.14, z, 0, TAU); x.fill()
      x.fillStyle = '#221f2b'; x.beginPath(); x.arc(X + z * 0.1, Y + z * 0.1, z * 0.86, 0, TAU); x.fill()
    }
    if (id === 'mars') { x.globalAlpha = 0.85; x.fillStyle = '#fbeee4'; x.beginPath(); x.ellipse(C - 8, C - R + 5, 34, 11, -0.08, 0, TAU); x.fill() }
    x.globalAlpha = 1
  }
  x.restore()
  return sprites[id] = { texture: t, front, k: R / C }
}

const shades = new Map<string, HTMLCanvasElement>()
/** The dark side; light comes from +x. The Moon's is its true phase, from its
 *  elongation; every other body gets the same soft terminator. */
export function shade(id: string, elongation: number): HTMLCanvasElement {
  const moon = id === 'moon', key = moon ? `moon${Math.round(elongation)}` : id === 'saturn' ? 'small' : 'full'
  const hit = shades.get(key)
  if (hit) return hit
  const N = SPRITE_PX, C = N / 2, R = radiusOf(id), [h, y] = makeCanvas(N)
  if (moon) {
    const q = Math.cos(elongation * D)
    y.fillStyle = 'rgba(3,4,12,.9)'
    y.beginPath()
    y.arc(C, C, R + 1, Math.PI / 2, -Math.PI / 2)
    y.ellipse(C, C, (R + 1) * Math.abs(q), R + 1, 0, -Math.PI / 2, Math.PI / 2, q < 0)
    y.fill()
  } else {
    y.beginPath(); y.arc(C, C, R + 1, 0, TAU); y.clip()
    const g = y.createRadialGradient(C + R * 0.62, C, R * 0.1, C + R * 0.3, C, R * 1.42)
    for (const [o, c] of [[0, 'rgba(255,240,220,.22)'], [0.3, 'rgba(3,4,12,0)'], [0.62, 'rgba(3,4,12,.52)'], [0.86, 'rgba(3,4,12,.93)'], [1, 'rgba(3,4,12,.97)']] as [number, string][]) g.addColorStop(o, c)
    y.fillStyle = g; y.fillRect(0, 0, N, N)
  }
  shades.set(key, h)
  return h
}

/** Repaint when the web fonts arrive: canvas text does not do it by itself. */
export function onFontsReady(draw: () => void): () => void {
  let live = true
  document.fonts?.load('700 14px "Courier Prime"').catch(() => {}).then(() => { if (live) draw() })
  document.fonts?.ready.then(() => { if (live) draw() })
  return () => { live = false }
}
