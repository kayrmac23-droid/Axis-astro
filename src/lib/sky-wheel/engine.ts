// lib/sky-wheel/engine.ts
// Draws the wheel: one sky, and one copper zodiac ring that turns over it
// between the two frames. The planets never move when the ring does; the
// rotation IS the offset (DOCTRINE: FRAME-SHIFT WHEEL 1).
//
// It paints only when something changes (a frame shift, a selection, a camera
// move, a resize): there is no idle loop. Units: the ring's outer edge is 1.
import { dms, norm } from '@/lib/readout'
import {
  D2R, R_ECLIPTIC as EC, R_LABEL, R_RING as IN, OBLIQUITY, STARS, TAU,
  angleOf, bodyAt, houseOfSign, pointAt, radiusOf, starShift, type SkyModel,
} from './geometry'
import { BODY_PATHS, SIGN_PATHS } from './glyphs'
import { FIGURES } from './stars'
import { canvasOf, faintStars, hazeImage, hazeReady, spriteOf, type Sprite } from './textures'

export type Frame = 'tropical' | 'sidereal'

/** How the wheel sits in its box. */
export type Framing =
  | { kind: 'whole' }
  /** The landing hero: large, off to one side, or low under the copy. */
  | { kind: 'hero' }
  /** Whole, with the two zero points named. */
  | { kind: 'anchors' }
  /** Whole, with no figure on it: the ring over the stars. */
  | { kind: 'bare' }
  | { kind: 'body'; id: string }

interface Camera {
  x: number; y: number; z: number; r: number; ax: number; ay: number
  /** 0 Tropical, 1 Sidereal. */
  band: number
  /** The bodies' labels, the angles and the offset arc. */
  detail: number
  web: number
  /** What each zodiac is measured from. */
  names: number
}

export interface Palette {
  text: string; text2: string; copper: string; copperBright: string; copperLight: string; cyan: string; void: string
  mono: string
}

const SHIFT_MS = 2400
// The wheel's radius, in CSS pixels, from which each body carries its degree.
// Below it neighbouring labels would touch, and the close view has them.
const LABELS_FROM = 262
const NAKS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'P. Phalguni', 'U. Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'P. Ashadha', 'U. Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'P. Bhadrapada', 'U. Bhadrapada', 'Revati']
// Furthest first, so the Sun and Moon are never hidden behind a slower body.
const DRAW_ORDER = ['ketu', 'rahu', 'pluto', 'neptune', 'uranus', 'saturn', 'jupiter', 'mars', 'venus', 'mercury', 'moon', 'sun']
const DISC: Record<string, number> = { sun: 1.35, moon: 1.3, jupiter: 1.25, pluto: .8 }

const easeInOut = (p: number) => (p < .5 ? 4 * p ** 3 : 1 - ((-2 * p + 2) ** 3) / 2)
const starByName = new Map(STARS.map(s => [s.name, s]))

let signPaths: Path2D[] | null = null
const bodyPaths = new Map<string, Path2D>()
const signPath = (i: number) => (signPaths ??= SIGN_PATHS.map(d => new Path2D(d)))[i]
function bodyPath(id: string): Path2D | null {
  const hit = bodyPaths.get(id)
  if (hit) return hit
  const d = BODY_PATHS[id === 'ketu' ? 'rahu' : id]
  if (!d) return null
  const p = new Path2D(d)
  bodyPaths.set(id, p)
  return p
}

export class SkyWheel {
  private c: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private d = 1
  private m: SkyModel
  private stars: { name: string; x: number; y: number; mag: number }[] = []
  private starAt = new Map<string, { x: number; y: number }>()
  private sprites = new Map<string, Sprite>()
  private sunP: [number, number] = [0, 0]
  private cam: Camera = { x: 0, y: 0, z: 1, r: 0, ax: .5, ay: .5, band: 0, detail: 0, web: 0, names: 0 }
  private to: Camera = { ...this.cam }
  /** 0–1 per body: how strongly it is picked out. */
  private foc: Record<string, number> = {}
  private focTo: Record<string, number> = {}
  private framing: Framing = { kind: 'whole' }
  private selected: string | null = null
  private still = canvasOf(1)
  private stillCtx = this.still.getContext('2d')!
  private stillKey = ''
  /** Counts charts loaded, so a new one is never drawn over the old sky. */
  private revision = 0
  /** The camera is in flight. */
  private moving = false
  private raf = 0
  private idle = 0
  private placed = false
  private dead = false
  private motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  /** Called with the live offset, in degrees, on every painted frame. */
  onOffset: ((deg: number) => void) | null = null

  constructor(private cv: HTMLCanvasElement, model: SkyModel, private pal: Palette) {
    this.c = cv.getContext('2d')!
    this.m = model
    this.load(model)
    // The Milky Way costs ~100ms to paint once. The chart does not wait for it.
    if (!hazeReady()) {
      const later = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 60))
      this.idle = later(() => { if (!this.dead) { hazeImage(); this.draw() } }) as number
    }
    document.fonts?.ready.then(() => { if (!this.dead) this.draw() })
  }

  destroy() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    window.cancelIdleCallback?.(this.idle)
  }

  /** Show another chart. Paints at once, wherever the camera is. */
  load(m: SkyModel) {
    this.m = m
    const shift = starShift(m.ayanamsa)
    this.stars = STARS.map(s => {
      const [x, y] = pointAt(s.lon + shift, radiusOf(s.lat), m.ref)
      return { name: s.name, x, y, mag: s.mag }
    })
    this.starAt = new Map(this.stars.map(s => [s.name, s]))
    this.sprites.clear()
    this.revision++
    this.sunP = pointAt(m.sun, EC, m.ref)
    this.draw()
  }

  // ── state ──
  resize(w: number, h: number) {
    const d = Math.min(2, window.devicePixelRatio || 1)
    if (!w || !h) return
    if (w !== this.w || h !== this.h || d !== this.d) {
      this.w = w; this.h = h; this.d = d
      this.cv.width = Math.round(w * d)
      this.cv.height = Math.round(h * d)
      this.aim(this.framing, true)
    }
  }

  setFrame(f: Frame, now = false) {
    this.to.band = f === 'sidereal' ? 1 : 0
    this.go(now)
  }

  select(id: string | null, now = false) {
    this.selected = id
    this.focTo = id ? { [id]: 1 } : {}
    this.go(now)
  }

  aim(f: Framing, now = false) {
    this.framing = f
    if (!this.w) return
    const s = this.shot(f)
    // The short way round.
    s.r = this.cam.r + ((((s.r - this.cam.r) % TAU) + TAU * 1.5) % TAU - Math.PI)
    Object.assign(this.to, s)
    this.go(now || !this.placed)
    this.placed = true
  }

  private shot(f: Framing): Omit<Camera, 'band'> {
    const { w, h } = this
    if (f.kind === 'hero') {
      if (w <= 860) {
        // Under the copy, above the frame control (PreviewLanding.module.css
        // reserves the same height).
        const z = w * .41
        return { x: 0, y: 0, z, r: 0, ax: .5, ay: 1 - (z * 1.14 + 92) / h, detail: 1, web: 0, names: 0 }
      }
      const z = Math.min((h - 96) * .435, w * .27)
      return { x: 0, y: 0, z, r: 0, ax: Math.min(.715, 1 - (z * 1.24) / w), ay: (h - 84) / 2 / h, detail: 1, web: .7, names: 1 }
    }
    const L = f.kind === 'body' ? this.lonOfId(f.id) : null
    if (L !== null) {
      const angle = f.kind === 'body' && this.isAngle(f.id)
      const z = Math.min(h * 1.5, w * 1.75)
      return { x: 0, y: angle ? -(IN - .02) : -(EC + IN + .05) / 2 - .02, z, r: -Math.PI / 2 + angleOf(L, this.m.ref), ax: .5, ay: .45, detail: 1, web: .5, names: 0 }
    }
    return { x: 0, y: 0, z: Math.min(w, h) * (f.kind === 'anchors' ? .385 : w < 560 ? .41 : .42), r: 0, ax: .5, ay: .5, detail: f.kind === 'bare' ? 0 : 1, web: 1, names: f.kind === 'anchors' ? 1 : 0 }
  }

  private isAngle(id: string) { return id === 'asc' || id === 'mc' }
  private lonOfId(id: string): number | null {
    if (id === 'asc') return this.m.asc
    if (id === 'mc') return this.m.mc
    return this.m.bodies.find(b => b.id === id)?.lon ?? null
  }

  /** The body under a point in CSS pixels from the canvas's corner. */
  hit(px: number, py: number): string | null {
    const C = this.cam
    const x = (px - C.ax * this.w) / C.z + C.x, y = (py - C.ay * this.h) / C.z + C.y
    const co = Math.cos(-C.r), si = Math.sin(-C.r)
    return bodyAt(this.m, x * co - y * si, x * si + y * co, 24 / C.z)
  }

  private go(now: boolean) {
    cancelAnimationFrame(this.raf)
    if (this.dead || !this.w) return
    const c0 = { ...this.cam }, f0 = { ...this.foc }, T = performance.now()
    const to = this.to
    const travel = Math.hypot(to.x - c0.x, to.y - c0.y) + Math.abs(Math.log(to.z / c0.z)) + Math.abs(to.r - c0.r) * .5
    const still = now || this.motion.matches
    const dur = still ? 0 : travel > .01 ? Math.min(1900, 900 + travel * 560) : 380
    const bandDur = still ? 0 : Math.abs(to.band - c0.band) > .001 ? SHIFT_MS : 0
    const ids = Object.keys({ ...f0, ...this.focTo })
    const step = (n: number) => {
      const p = dur ? Math.min(1, (n - T) / dur) : 1, e = easeInOut(p)
      const q = bandDur ? Math.min(1, (n - T) / bandDur) : 1, eb = easeInOut(q)
      for (const k of Object.keys(to) as (keyof Camera)[]) {
        this.cam[k] = k === 'z' ? Math.exp(Math.log(c0.z) + (Math.log(to.z) - Math.log(c0.z)) * e)
          : c0[k] + (to[k] - c0[k]) * (k === 'band' ? eb : e)
      }
      this.moving = travel > .01 && p < 1
      for (const id of ids) this.foc[id] = (f0[id] ?? 0) + ((this.focTo[id] ?? 0) - (f0[id] ?? 0)) * e
      this.draw()
      if (p < 1 || q < 1) this.raf = requestAnimationFrame(step)
    }
    if (dur || bandDur) this.raf = requestAnimationFrame(step)
    else step(T)
  }

  // ── drawing helpers ──
  private pt(L: number, r: number) { return pointAt(L, r, this.m.ref) }

  private glyph(p: Path2D, x: number, y: number, s: number, col: string, w = 1.6, o: { flip?: boolean; shadow?: number; halo?: boolean } = {}) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.rotate(-this.cam.r)
    c.scale(s / 24, (o.flip ? -s : s) / 24)
    c.translate(-12, -12)
    c.lineCap = c.lineJoin = 'round'
    if (o.halo) { c.lineWidth = w + 3.4; c.strokeStyle = 'rgba(2,3,10,.78)'; c.stroke(p) }
    if (o.shadow) {
      c.save()
      c.translate(0, o.shadow)
      c.lineWidth = w
      c.strokeStyle = 'rgba(0,0,0,.75)'
      c.stroke(p)
      c.restore()
    }
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke(p)
    c.restore()
  }

  /** Upright mono text at a wheel point, nudged by dx, dy CSS pixels. */
  private text(s: string, p: [number, number], px: number, col: string, o: { dx?: number; dy?: number; align?: CanvasTextAlign; bold?: boolean; halo?: number } = {}) {
    const c = this.c, z = this.cam.z
    c.save()
    c.translate(p[0], p[1])
    c.rotate(-this.cam.r)
    c.scale(1 / z, 1 / z)
    c.translate(o.dx ?? 0, o.dy ?? 0)
    c.font = `${o.bold === false ? 400 : 700} ${px}px ${this.pal.mono}`
    c.textAlign = o.align ?? 'center'
    c.textBaseline = 'middle'
    if (o.halo !== 0) {
      c.lineJoin = 'round'
      c.lineWidth = o.halo ?? 4
      c.strokeStyle = 'rgba(2,3,10,.82)'
      c.strokeText(s, 0, 0)
    }
    c.fillStyle = col
    c.fillText(s, 0, 0)
    c.restore()
  }

  /** How far to nudge a label, in CSS pixels, to keep it inside the box. Only
   *  for the upright camera: turned, these labels are off the picture anyway. */
  private inset(p: [number, number], half: number): number {
    const C = this.cam, x = C.ax * this.w + (p[0] - C.x) * C.z
    return Math.abs(C.r) > .01 ? 0 : Math.max(half + 2 - x, 0) + Math.min(this.w - half - 2 - x, 0)
  }

  private line(A: [number, number], B: [number, number], col: string, w: number, dash?: number[]) {
    const c = this.c, px = 1 / this.cam.z
    c.beginPath()
    c.moveTo(A[0], A[1])
    c.lineTo(B[0], B[1])
    c.lineWidth = px * w
    c.strokeStyle = col
    if (dash) c.setLineDash(dash.map(v => v * px))
    c.stroke()
    if (dash) c.setLineDash([])
  }

  /** Light falls off across the metal from the chart's own Sun. */
  private lit(stops: [number, string][], rad = 1.72) {
    const g = this.c.createRadialGradient(this.sunP[0], this.sunP[1], .02, this.sunP[0], this.sunP[1], rad)
    stops.forEach(([o, col]) => g.addColorStop(o, col))
    return g
  }

  /** Is a wheel point near enough to the box to be worth drawing? */
  private viewTest() {
    const C = this.cam, R = Math.hypot(this.w, this.h) / C.z * .62
    const cx = C.x + (.5 - C.ax) * this.w / C.z, cy = C.y + (.5 - C.ay) * this.h / C.z
    const co = Math.cos(-C.r), si = Math.sin(-C.r), X = cx * co - cy * si, Y = cx * si + cy * co
    return (x: number, y: number) => (x - X) ** 2 + (y - Y) ** 2 < R * R
  }

  // ── the picture ──
  draw() {
    const { c, cam: C, m } = this
    if (this.dead || !this.w || typeof Path2D === 'undefined') return
    const a = C.band * m.ayanamsa
    this.onOffset?.(a)
    const vis = this.viewTest()
    this.paintStill(vis)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.cv.width, this.cv.height)
    c.drawImage(this.still, 0, 0, this.cv.width, this.cv.height)
    this.toCamera(c, this.d)
    this.drawScale(a, vis)
    this.drawMarks(a)
    this.drawWeb()
    this.drawBodies(a)
    this.drawAngles(a)
  }

  private toCamera(c: CanvasRenderingContext2D, d: number) {
    const C = this.cam, z = C.z
    c.setTransform(d, 0, 0, d, 0, 0)
    c.translate(C.ax * this.w, C.ay * this.h)
    c.scale(z, z)
    c.translate(-C.x, -C.y)
    c.rotate(C.r)
  }

  /** The sky and the bare metal, kept on their own canvas. Neither moves when
   *  the zodiac turns, and together they are most of the cost of a frame, so
   *  they are repainted only when the camera moves. */
  private paintStill(vis: (x: number, y: number) => boolean) {
    const C = this.cam
    // At one pixel per CSS pixel while the camera is moving, when nobody can
    // see the difference; at full density the moment it lands.
    const d = this.moving ? 1 : this.d, w = Math.round(this.w * d), h = Math.round(this.h * d)
    const key = [C.x, C.y, C.z, C.r, C.ax, C.ay, C.detail, this.w, this.h, d, this.framing.kind, hazeReady(), this.foc.asc ?? 0, this.foc.mc ?? 0, this.revision].join()
    if (key === this.stillKey) return
    this.stillKey = key
    if (this.still.width !== w || this.still.height !== h) {
      this.still.width = w
      this.still.height = h
    }
    const main = this.c, c = this.c = this.stillCtx
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.still.width, this.still.height)
    this.toCamera(c, d)

    // light spilling past the ring
    const g = this.lit([[0, 'rgba(216,148,85,.42)'], [.38, 'rgba(194,110,46,.2)'], [.7, 'rgba(194,110,46,.06)'], [1, 'rgba(194,110,46,0)']], 1.05)
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, 1.75, 0, TAU)
    c.fill()
    // Gone before it reaches the box, so the box never shows.
    const out = this.framing.kind === 'hero' ? 1.7 : 1.18
    const fade = c.createRadialGradient(0, 0, .98, 0, 0, out)
    fade.addColorStop(0, '#000')
    fade.addColorStop(.5, 'rgba(0,0,0,.32)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    c.globalCompositeOperation = 'destination-in'
    c.fillStyle = fade
    c.fillRect(-9, -9, 18, 18)
    c.globalCompositeOperation = 'source-over'

    this.drawSky(vis)
    this.drawMetal()
    this.c = main
  }

  private drawSky(vis: (x: number, y: number) => boolean) {
    const { c, cam: C, m } = this, z = C.z, px = 1 / z
    c.save()
    c.beginPath()
    c.arc(0, 0, IN + .004, 0, TAU)
    c.clip()
    c.fillStyle = '#04050E'
    c.fillRect(-1, -1, 2, 2)
    // The haze and the faint field are kept with J2000 0° Aries at nine
    // o'clock; turn them to this chart's sky.
    c.save()
    c.rotate((m.ref - starShift(m.ayanamsa)) * D2R)
    if (hazeReady()) {
      c.imageSmoothingQuality = 'high'
      c.drawImage(hazeImage(), -IN, -IN, IN * 2, IN * 2)
    }
    const F = faintStars(), lim = z > 700 ? F.length : z > 380 ? 1000 : z > 260 ? 560 : 260
    for (const [lo, hi, al] of [[0, .55, .34], [.55, .85, .55], [.85, 1, .85]]) {
      c.fillStyle = `rgba(234,232,248,${al})`
      c.beginPath()
      for (let i = 0; i < lim; i++) {
        const s = F[i]
        if (s[2] < lo || s[2] >= hi) continue
        const r = (.45 + s[2] * .62) * px * (z > 700 ? 1.25 : 1)
        c.rect(s[0] - r, s[1] - r, r * 2, r * 2)
      }
      c.fill()
    }
    c.restore()

    // The celestial equator. Where it crosses the Sun's path is the equinox,
    // which is where Tropical starts counting.
    c.lineWidth = px
    c.strokeStyle = 'rgba(234,232,248,.2)'
    c.setLineDash([5 * px, 5 * px])
    c.beginPath()
    for (let L = 0; L <= 360; L += 4) {
      const p = this.pt(L, radiusOf(-Math.atan(Math.tan(OBLIQUITY * D2R) * Math.sin(L * D2R)) / D2R))
      if (L) c.lineTo(p[0], p[1])
      else c.moveTo(p[0], p[1])
    }
    c.stroke()
    c.setLineDash([])
    // the Sun's path, with the 27 nakshatras, which are fixed to the stars
    c.strokeStyle = 'rgba(240,185,120,.38)'
    c.beginPath()
    c.arc(0, 0, EC, 0, TAU)
    c.stroke()
    if (z > 240) for (let n = 0; n < 27; n++) {
      const L = n * (360 / 27) + m.ayanamsa
      this.line(this.pt(L, EC - .014), this.pt(L, EC + .006), 'rgba(240,185,120,.5)', 1)
      const p = this.pt(L + 180 / 27, EC - .05)
      if (z > 620 && vis(p[0], p[1])) this.text(NAKS[n], p, 12, 'rgba(203,199,232,.8)', { bold: false })
    }

    // the figures
    c.strokeStyle = `rgba(200,199,232,${z < 200 ? .16 : .3})`
    c.lineWidth = px * 1.05
    c.beginPath()
    for (const f of FIGURES) f.forEach((n, i) => {
      const s = this.starAt.get(n)
      if (!s) return
      if (i) c.lineTo(s.x, s.y)
      else c.moveTo(s.x, s.y)
    })
    c.stroke()
    for (const s of this.stars) {
      if (!vis(s.x, s.y) || (z < 200 && s.mag > 2.7)) continue
      const k = Math.max(.75, 3.1 - s.mag * .52) * Math.min(1.7, .36 + z / 640)
      if (s.mag < 1.8) {
        const h = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, k * 3.4 * px)
        h.addColorStop(0, 'rgba(206,210,255,.42)')
        h.addColorStop(1, 'rgba(214,214,255,0)')
        c.fillStyle = h
        c.beginPath()
        c.arc(s.x, s.y, k * 3.4 * px, 0, TAU)
        c.fill()
      }
      c.fillStyle = '#F4F2FF'
      c.beginPath()
      c.arc(s.x, s.y, k * px, 0, TAU)
      c.fill()
    }

    // Below the horizon the sky is shaded. Only with a birth time: the horizon
    // is the Ascendant, and without one it would be a noon placeholder.
    if (m.asc !== null) {
      c.save()
      c.rotate(-angleOf(m.asc, m.ref))
      c.fillStyle = 'rgba(2,3,10,.34)'
      c.fillRect(-1, -1.2, 2, 1.2)
      c.restore()
      const f = this.foc.asc ?? 0
      this.line(this.pt(m.asc, IN), this.pt(m.asc + 180, IN), `rgba(234,232,248,${.2 + .5 * f})`, 1 + f)
    }
    if (m.mc !== null && C.detail > .02) this.line(this.pt(m.mc, IN), this.pt(m.mc + 180, IN), `rgba(234,232,248,${(.12 + .5 * (this.foc.mc ?? 0)) * C.detail})`, 1)

    // sunlight in the sky
    c.globalCompositeOperation = 'lighter'
    if (m.bodies.length) c.fillStyle = this.lit([[0, 'rgba(255,226,186,.75)'], [.06, 'rgba(240,185,120,.42)'], [.3, 'rgba(194,110,46,.15)'], [1, 'rgba(194,110,46,0)']], .46)
    else c.fillStyle = 'transparent'
    c.fillRect(-1, -1, 2, 2)
    c.globalCompositeOperation = 'source-over'
    // the ring stands proud of the sky behind it
    const s = c.createRadialGradient(0, 0, IN - .1, 0, 0, IN)
    s.addColorStop(0, 'rgba(0,0,0,0)')
    s.addColorStop(1, 'rgba(0,0,0,.72)')
    c.fillStyle = s
    c.beginPath()
    c.arc(0, 0, IN, 0, TAU)
    c.fill()
    c.restore()
  }

  private drawMetal() {
    const { c, sunP } = this, z = this.cam.z, px = 1 / z
    const annulus = () => { c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.arc(0, 0, IN, 0, TAU, true) }
    annulus()
    c.fillStyle = this.lit([[0, '#8E4A24'], [.22, '#6E3519'], [.46, '#3B1C10'], [.74, '#1B0E0A'], [1, '#0E0807']])
    c.fill()
    // turned metal: highlights fan out from the centre
    if (c.createConicGradient) {
      const g = c.createConicGradient(Math.atan2(sunP[1], sunP[0]), 0, 0)
      for (const [o, v] of [[0, .62], [.035, .3], [.075, .5], [.12, .1], [.19, .03], [.27, .2], [.31, .05], [.42, .02], [.5, .17], [.55, .03], [.66, .02], [.72, .16], [.77, .03], [.86, .08], [.915, .46], [.955, .26], [1, .62]]) g.addColorStop(o, `rgba(255,176,124,${v})`)
      c.globalCompositeOperation = 'lighter'
      annulus()
      c.fillStyle = g
      c.fill()
      c.globalCompositeOperation = 'source-over'
    }
    const grooves = z > 560 ? 46 : 22
    c.lineWidth = Math.max(px * .55, .0007)
    for (let i = 0; i < grooves; i++) {
      c.strokeStyle = i % 2 ? 'rgba(20,8,4,.3)' : 'rgba(255,214,180,.07)'
      c.beginPath()
      c.arc(0, 0, IN + .034 + (i / grooves) * .1, 0, TAU)
      c.stroke()
    }
    const g = c.createRadialGradient(0, 0, IN, 0, 0, 1)
    for (const [o, col] of [[0, 'rgba(6,3,4,.72)'], [.2, 'rgba(6,3,4,.34)'], [.235, 'rgba(255,220,190,.12)'], [.3, 'rgba(6,3,4,.05)'], [.62, 'rgba(6,3,4,.05)'], [.9, 'rgba(6,3,4,.4)'], [1, 'rgba(6,3,4,.7)']] as [number, string][]) g.addColorStop(o, col)
    annulus()
    c.fillStyle = g
    c.fill()
    const edge = (r: number, w: number, al: number) => {
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.lineWidth = w
      c.strokeStyle = this.lit([[0, `rgba(255,231,199,${al})`], [.3, `rgba(240,185,120,${al * .85})`], [.62, `rgba(216,148,85,${al * .6})`], [1, `rgba(170,98,52,${al * .7})`]])
      c.stroke()
    }
    edge(IN, Math.max(.0036, 1.2 * px), 1)
    edge(1, Math.max(.0044, 1.3 * px), .95)
    edge(IN + .03, px * .9, .45)
    edge(.988, px * .9, .4)

  }

  /** Everything on the ring that turns with the zodiac. */
  private drawScale(a: number, vis: (x: number, y: number) => boolean) {
    const { c, cam: C, m, sunP } = this, z = C.z, px = 1 / z
    // one mark a degree when there is room, always one every five
    const ink = this.lit([[0, '#FFF4E6'], [.4, '#FBDDB9'], [.72, '#F0B978'], [1, '#D89A62']])
    c.strokeStyle = ink
    for (const [st, len, al, lw] of [[1, .011, .5, .8], [5, .019, .8, .95], [10, .03, 1, 1.15]]) {
      if (st === 1 && z < 300) continue
      c.globalAlpha = al
      c.lineWidth = px * lw
      c.beginPath()
      for (let i = 0; i < 360; i += st) {
        if ((st === 1 && i % 5 === 0) || (st === 5 && i % 10 === 0) || i % 30 === 0) continue
        const A = this.pt(i + a, IN), B = this.pt(i + a, IN + len)
        c.moveTo(A[0], A[1])
        c.lineTo(B[0], B[1])
      }
      c.stroke()
    }
    c.globalAlpha = 1
    const far = (p: [number, number]) => Math.hypot(p[0] - sunP[0], p[1] - sunP[1])
    for (let i = 0; i < 12; i++) {
      const A = this.pt(i * 30 + a, IN), B = this.pt(i * 30 + a, 1)
      this.line([A[0] + px, A[1] + px], [B[0] + px, B[1] + px], 'rgba(0,0,0,.6)', 2.6)
      c.lineWidth = px * 1.3
      c.strokeStyle = ink
      c.beginPath()
      c.moveTo(A[0], A[1])
      c.lineTo(B[0], B[1])
      c.stroke()
      const q = this.pt(i * 30 + 15 + a, .944)
      const e = far(q)
      this.glyph(signPath(i), q[0], q[1], z < 260 ? .092 : .072, e < .62 ? '#FFF6EA' : e < 1 ? '#FFE3C2' : e < 1.4 ? '#F3C48E' : '#E2A870', 1.9, { shadow: 1.3 })
      if (z > 560) {
        const small = (s: string, L: number, r: number) => {
          const p = this.pt(L, r)
          if (vis(p[0], p[1])) this.text(s, p, 13, far(p) < .85 ? '#FFF4E4' : '#F6CC98', { halo: 2 })
        }
        small('10', i * 30 + 10 + a, IN + .046)
        small('20', i * 30 + 20 + a, IN + .046)
        const house = houseOfSign(m, i, C.band < .5 ? 0 : m.ayanamsa)
        if (house !== null) small('H' + house, i * 30 + 3.8 + a, .966)
      }
    }
  }

  /** What each zodiac counts from, and the arc between them: the offset. Always
   *  drawn, so it reads with no motion at all (FRAME-SHIFT WHEEL 6). */
  private drawMarks(a: number) {
    const { c, cam: C, m, pal } = this, z = C.z
    const small = z < 230
    if (z < 620) {
      const r0 = 1.012, r1 = small ? 1.075 : 1.06, AY = m.ayanamsa
      this.line(this.pt(0, r0), this.pt(0, r1), pal.copperLight, 1.5)
      this.line(this.pt(AY, r0), this.pt(AY, r1), pal.copperLight, 1.5, [3, 3])
      c.beginPath()
      c.arc(0, 0, (r0 + r1) / 2 + .008, -angleOf(0, m.ref), -angleOf(AY, m.ref), true)
      c.lineWidth = 2 / z
      c.strokeStyle = pal.copperBright
      c.stroke()
      // Where the turning ring's own 0° Aries has got to.
      const p = this.pt(a, (r0 + r1) / 2 + .008)
      c.beginPath()
      c.arc(p[0], p[1], 3.6 / z, 0, TAU)
      c.fillStyle = pal.cyan
      c.fill()
      if (C.detail > .5) {
        // Beside the arc, at the first place no angle's label already has.
        const angles = m.asc === null || m.mc === null ? [] : [m.asc, m.mc, m.asc + 180, m.mc + 180]
        const free = (L: number) => angles.every(x => Math.abs(((x - L + 900) % 360) - 180) > 14)
        const L = [AY / 2, AY - 3, 3, AY + 9, -9].find(free) ?? AY / 2
        const q = this.pt(L, C.names > .5 && !m.bodies.length ? 1.175 : 1.125)
        const dx = this.inset(q, small ? 21 : 26)
        this.text('Δ', q, small ? 12 : 13, pal.copperLight, { dx, dy: small ? -6 : -7 })
        this.text(dms(AY), q, small ? 11 : 13, pal.copperLight, { dx, dy: small ? 6 : 8 })
      }
    }
    if (C.names > .02 && z > 140) {
      const S = this.starAt.get('Spica'), E = this.pt(0, EC)
      if (!S) return
      c.globalAlpha = C.names
      const sid = C.band > .5
      const spicaLon = starByName.get('Spica')!.lon + starShift(m.ayanamsa)
      for (const [p, lon, label, on] of [[[S.x, S.y], spicaLon, 'Spica', sid], [E, 0, 'Equinox', !sid]] as [[number, number], number, string, boolean][]) {
        c.strokeStyle = on ? pal.cyan : pal.text2
        c.lineWidth = 1.3 / z
        c.beginPath()
        c.arc(p[0], p[1], 8 / z, 0, TAU)
        c.stroke()
        // Runs in towards the middle, clear of the bodies' labels.
        const side = Math.cos(angleOf(lon, m.ref))
        this.text(label, p, 13, on ? pal.cyan : pal.text2, Math.abs(side) > .35 ? { align: side < 0 ? 'left' : 'right', dx: side < 0 ? 14 : -14 } : { dy: this.pt(lon, 1)[1] < 0 ? 20 : -20 })
      }
      c.globalAlpha = 1
    }
  }

  private drawWeb() {
    const { cam: C, m, pal } = this
    if (C.web < .02) return
    const sel = this.selected
    for (const [p, q, kind] of m.aspects) {
      const mine = sel ? p === sel || q === sel : false
      const f = mine ? this.foc[sel!] ?? 0 : 0
      const A = this.pt(m.lonOf[p], EC), B = this.pt(m.lonOf[q], EC)
      const base = (kind === 'soft' ? .26 : .38) * C.web * (sel && !mine ? .32 : 1)
      this.line(A, B, `rgba(234,232,248,${base})`, 1, kind === 'soft' ? [4, 5] : undefined)
      if (f > .01) {
        this.c.globalAlpha = f * Math.min(1, C.web + .3)
        this.line(A, B, pal.cyan, 1.5, kind === 'soft' ? [5, 4] : undefined)
        this.c.globalAlpha = 1
      }
    }
  }

  private drawBodies(a: number) {
    const { c, cam: C, m, pal, sunP } = this, z = C.z, px = 1 / z
    const near = Math.min(1, Math.max(0, (z - 420) / 500))
    const labels = z > LABELS_FROM && C.detail > .02
    const type = z < 290 ? 11 : 12
    const glyphs = z > 150
    const list = DRAW_ORDER.map(id => m.bodies.find(b => b.id === id)).filter(b => b !== undefined)
    for (const b of list) {
      const k = b.id, p = this.pt(b.lon, EC), f = this.foc[k] ?? 0
      const node = k === 'rahu' || k === 'ketu'
      const R = Math.max((z < 230 ? .027 : z < 290 ? .02 : .0135) * (DISC[k] ?? 1) * (1 + near * .35)
        * (1 + f * (near > .5 ? (k === 'saturn' ? 1.9 : 1.55) : .7)), 3.4 * px)
      const col = f > .5 ? pal.cyan : pal.text

      // pointer: the scale at the true longitude, then the body's label
      if (labels || f > .02) {
        c.globalAlpha = labels ? 1 : f
        const live = f > .02
        const lineCol = live ? pal.cyan : 'rgba(234,232,248,.26)'
        this.line(this.pt(b.lon, EC + R * 1.2), this.pt(live && near > .5 ? b.lon : b.at, live && near > .5 ? IN + .034 : R_LABEL - .045), lineCol, live ? 1.4 : 1)
        if (!(live && near > .5)) this.line(this.pt(b.at, R_LABEL + .05), this.pt(b.lon, IN + (live ? .03 : 0)), lineCol, live ? 1.4 : 1)
        c.globalAlpha = 1
      }

      if (node) {
        c.fillStyle = '#04050E'
        c.beginPath()
        c.arc(p[0], p[1], R * .85, 0, TAU)
        c.fill()
        c.lineWidth = px * 1.6
        c.strokeStyle = f > .5 ? pal.cyan : pal.copperLight
        c.stroke()
        if (k === 'rahu') { c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(p[0], p[1], R * .34, 0, TAU); c.fill() }
      } else if (k === 'sun') {
        const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 1.02)
        g.addColorStop(0, '#FFFDF8')
        g.addColorStop(.7, '#FFEBCD')
        g.addColorStop(1, '#F3BE80')
        c.fillStyle = g
        c.beginPath()
        c.arc(p[0], p[1], R, 0, TAU)
        c.fill()
      } else {
        const s = this.sprite(k), q = R / s.k
        c.fillStyle = '#04050E'
        c.beginPath()
        c.arc(p[0], p[1], R * 1.02, 0, TAU)
        c.fill()
        c.save()
        c.translate(p[0], p[1])
        c.save()
        c.rotate(-C.r)
        c.drawImage(s.face, -q, -q, q * 2, q * 2)
        c.restore()
        c.save()
        c.rotate(Math.atan2(sunP[1] - p[1], sunP[0] - p[0]))
        c.drawImage(s.shade, -q, -q, q * 2, q * 2)
        c.restore()
        if (s.front) { c.rotate(-C.r); c.drawImage(s.front, -q, -q, q * 2, q * 2) }
        c.restore()
        if (k !== 'saturn') {
          c.lineWidth = px * .9
          c.strokeStyle = 'rgba(234,232,248,.3)'
          c.beginPath()
          c.arc(p[0], p[1], R, 0, TAU)
          c.stroke()
        }
      }
      if (f > .02) {
        c.globalAlpha = f
        c.lineWidth = px * 1.5
        c.strokeStyle = pal.cyan
        c.beginPath()
        c.arc(p[0], p[1], R * (k === 'saturn' ? 2.1 : 1) + 5 * px, 0, TAU)
        c.stroke()
        c.globalAlpha = 1
      }

      const path = bodyPath(k)
      if (!glyphs || !path || (f > .5 && near > .5)) continue
      const at = this.pt(b.at, R_LABEL)
      if (!labels) {
        this.glyph(path, at[0], at[1], Math.max(.05, 17 * px), col, 1.8, { flip: k === 'ketu', halo: true })
        continue
      }
      // Glyph over degree, stacked on the screen's vertical at any camera angle.
      const co = Math.cos(-C.r), si = Math.sin(-C.r), up = 9 * px
      this.glyph(path, at[0] + up * si, at[1] - up * co, 18 * px, col, 1.9, { flip: k === 'ketu', halo: true })
      const range = b.range && (C.band < .5 ? b.range.tropical : b.range.sidereal)
      const dy = 9 * px, dx = (v: number): [number, number] => [at[0] - dy * si + v * px * co, at[1] + dy * co + v * px * si]
      const ink = f > .5 ? pal.cyan : pal.text2
      if (range) {
        // The date does not fix this sign: both, and no degree.
        const l = dx(-9), r = dx(9)
        this.glyph(signPath(range[0]), l[0], l[1], 12 * px, ink, 2, { halo: true })
        this.text('/', at, 12, ink, { dy: 9 })
        this.glyph(signPath(range[1]), r[0], r[1], 12 * px, ink, 2, { halo: true })
      } else {
        // Rounded to the arcminute before the sign is taken, as lonStr does.
        const min = Math.round(norm(b.lon - a) * 60) % 21600
        this.text(dms((min % 1800) / 60), at, type, ink, { dx: -7, dy: 9 })
        const s = dx(type + 10)
        this.glyph(signPath(Math.floor(min / 1800)), s[0], s[1], 12 * px, ink, 2.1, { halo: true })
      }
    }
  }

  private sprite(id: string): Sprite {
    let s = this.sprites.get(id)
    if (!s) {
      const moon = this.m.bodies.find(b => b.id === 'moon')
      s = spriteOf(id, moon ? moon.lon - this.m.sun : 0)
      this.sprites.set(id, s)
    }
    return s
  }

  private drawAngles(a: number) {
    const { cam: C, m, pal } = this
    if (m.asc === null || m.mc === null || C.detail < .02 || C.z < 150) return
    this.c.globalAlpha = C.detail
    const list: [string, string, number][] = [['asc', 'ASC', m.asc], ['mc', 'MC', m.mc]]
    if (C.z > LABELS_FROM) list.push(['asc', 'DSC', norm(m.asc + 180)], ['mc', 'IC', norm(m.mc + 180)])
    for (const [id, label, L] of list) {
      const main = label === 'ASC' || label === 'MC'
      const on = main && (this.foc[id] ?? 0) > .4
      const col = on ? pal.cyan : main ? pal.text : pal.text2
      this.line(this.pt(L, 1.004), this.pt(L, 1.045), col, 1.6)
      if (C.z > 620 && !on) continue
      const q = this.pt(L, 1.105)
      if (C.z > LABELS_FROM) {
        const min = Math.round(norm(L - a) * 60) % 21600
        const dx = this.inset(q, 24)
        this.text(label, q, 13, col, { dx, dy: -7 })
        this.text(dms((min % 1800) / 60), q, 12, pal.text2, { dx, dy: 8, bold: false })
      } else this.text(label, q, 12, col, { dx: this.inset(q, 13) })
    }
    this.c.globalAlpha = 1
  }
}
