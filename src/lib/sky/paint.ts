// lib/sky/paint.ts
// Shared drawing helpers: the theme read from CSS tokens, the copper metal, the
// projection, the photographs and the star catalogue. Browser-only, but importing it is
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

// ── the photographs and the star catalogue (public/sky, scripts/build-sky-assets.py) ──
/** Longitude and latitude in degrees (J2000), visual magnitude, B-V colour. */
export interface CatalogueStar { L: number; b: number; mag: number; tint: 0 | 1 | 2 }
const BODIES = ['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']
/** The globe's radius as a share of half the picture. Saturn's leaves room for its rings. */
const discOf = (id: string) => (id === 'saturn' ? 0.40 : 0.92)
const photos = new Map<string, HTMLImageElement>()
let catalogue: CatalogueStar[] = []
let asked = false
const waiting = new Set<() => void>()

/** Fetch the sky once, and call back as each piece arrives. Without it the
 *  wheel still draws: the ring, the named stars and plain discs. */
export function onSkyReady(draw: () => void): () => void {
  waiting.add(draw)
  if (!asked) {
    asked = true
    const tell = () => waiting.forEach(f => f())
    for (const name of ['milky-way', ...BODIES]) {
      const im = new Image()
      im.onload = () => { photos.set(name, im); tell() }
      im.src = `/sky/${name}.webp`
    }
    fetch('/sky/stars.bin').then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(buf => {
      catalogue = readCatalogue(buf); tell()
    }).catch(() => { /* the named stars stand in */ })
  }
  return () => { waiting.delete(draw) }
}

/** Four little-endian 16-bit numbers a star, brightest first. */
export function readCatalogue(buf: ArrayBuffer): CatalogueStar[] {
  const v = new DataView(buf), out: CatalogueStar[] = []
  for (let o = 0; o + 8 <= buf.byteLength; o += 8) {
    const bv = v.getInt16(o + 6, true) / 100
    out.push({ L: v.getInt16(o, true) / 90, b: v.getInt16(o + 2, true) / 90, mag: v.getInt16(o + 4, true) / 100, tint: bv < 0.25 ? 0 : bv < 1 ? 1 : 2 })
  }
  return out
}

export const catalogueStars = (): CatalogueStar[] =>
  catalogue.length ? catalogue : stars().map(s => ({ L: s.L, b: s.b, mag: s.mag, tint: 1 as const }))

/** The Milky Way, projected onto the wheel's sky with J2000 longitude 0 at the left. */
export const milkyWay = () => photos.get('milky-way') ?? null

/** Star colours by B-V: blue-white, white, amber. */
export const TINTS = ['196,214,255', '244,242,255', '255,214,176'] as const

const flares = new Map<string, HTMLCanvasElement>()
/** How a point of light lands on film: a small hot core and a quick falloff. */
export function flare(tint: string): HTMLCanvasElement {
  const hit = flares.get(tint)
  if (hit) return hit
  const N = 96, [c, x] = makeCanvas(N), g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2)
  for (let i = 0; i <= 14; i++) {
    const q = i / 14, v = Math.max(0, 1 / (1 + (q / 0.1) ** 2) ** 1.35 - 0.0019)
    g.addColorStop(q, i === 0 ? '#fff' : `rgba(${tint},${v.toFixed(4)})`)
  }
  x.fillStyle = g; x.fillRect(0, 0, N, N)
  flares.set(tint, c)
  return c
}

// ── planets: a photograph, and a shade turned to the Sun ─────────────────────
export const hasSprite = (id: string) => BODIES.includes(id)
/** null until the picture has loaded. */
export function sprite(id: string): { texture: HTMLImageElement; k: number } | null {
  const texture = photos.get(id)
  return texture ? { texture, k: discOf(id) } : null
}
/** A body too small to show a face: its own colour, and how bright it looks. */
export const GLINT: Record<string, readonly [string, number]> = {
  moon: ['236,234,246', 1.2], mercury: ['226,206,186', 0.85], venus: ['255,246,224', 1.25], mars: ['255,150,96', 0.95], jupiter: ['255,230,196', 1.15],
  saturn: ['246,220,160', 0.95], uranus: ['176,236,232', 0.75], neptune: ['140,164,255', 0.75], pluto: ['226,196,176', 0.65],
}

const shades = new Map<string, HTMLCanvasElement>()
/** The unlit side; light comes from +x. The Moon's is its true phase, from its
 *  elongation. The planets are lit from the Sun's side and a little in front. */
export function shade(id: string, elongation: number): HTMLCanvasElement {
  const moon = id === 'moon', key = moon ? `moon${Math.round(elongation)}` : id === 'saturn' ? 'small' : 'full'
  const hit = shades.get(key)
  if (hit) return hit
  const N = 256, C = N / 2, R = C * discOf(id), [h, y] = makeCanvas(N), im = y.createImageData(N, N)
  const e = moon ? Math.acos(Math.cos(elongation * D)) : 128 * D
  const lx = Math.sin(e), lz = -Math.cos(e), dark = moon ? 0.95 : 0.985
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const nx = (i + 0.5 - C) / R, ny = (j + 0.5 - C) / R, q = nx * nx + ny * ny
    if (q > 1.03) continue
    const nz = Math.sqrt(Math.max(0, 1 - q)), lit = nx * lx + nz * lz
    // The Moon keeps its brightness to the edge; a planet falls away from the light.
    const v = moon ? smooth(Math.min(1, Math.max(0, (lit + 0.015) / 0.2))) : Math.min(1, Math.max(0, lit + 0.03) ** 0.8 * 1.06)
    const o = (j * N + i) * 4, edge = Math.min(1, (1.03 - q) / 0.03)
    im.data[o] = 2; im.data[o + 1] = 3; im.data[o + 2] = 10; im.data[o + 3] = 255 * dark * (1 - v) * edge
  }
  y.putImageData(im, 0, 0)
  shades.set(key, h)
  return h
}

// ── turned metal ─────────────────────────────────────────────────────────────
/** Copper from shadow to a hot reflection. Real metal is mostly dark. */
const COPPER: readonly (readonly [number, RGB])[] = [
  [0, [20, 7, 5]], [0.16, [54, 20, 11]], [0.36, [118, 50, 28]], [0.56, [189, 92, 55]], [0.74, [231, 142, 101]], [0.9, [255, 208, 180]], [1, [255, 240, 228]],
]
export function copper(t: Theme, v: number, alpha = 1): string {
  const q = Math.min(1, Math.max(0, v))
  let i = 1
  while (COPPER[i][0] < q) i++
  const [p0, a] = COPPER[i - 1], [p1, b] = COPPER[i], f = (q - p0) / (p1 - p0)
  return metal(t, `rgba(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join()},${alpha})`)
}
/** What a disc turned on a lathe reflects at an angle from the light, 0..1: each
 *  lamp makes a pair of opposite glints, as on the back of a watch. */
export function lathe(a: number): number {
  let v = 0.17
  for (const [at, wide, how] of [[0, 0.3, 0.62], [0.13, 0.05, 0.3], [0.74, 0.12, 0.34], [1.36, 0.2, 0.42], [1.5, 0.045, 0.26], [2.3, 0.16, 0.34], [2.66, 0.05, 0.16]]) {
    const d = ((a - at) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2
    v += how * Math.exp(-((d / wide) ** 2))
  }
  // The lamp's own side is the brighter one.
  return v * (0.72 + 0.28 * Math.cos(a))
}

/** Repaint when the web fonts arrive: canvas text does not do it by itself. */
export function onFontsReady(draw: () => void): () => void {
  let live = true
  document.fonts?.load('400 14px "Courier Prime"').catch(() => {}).then(() => { if (live) draw() })
  document.fonts?.ready.then(() => { if (live) draw() })
  return () => { live = false }
}
