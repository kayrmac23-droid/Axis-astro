// lib/sky/engine.ts
// The wheel itself: one sky, and a copper zodiac ring that turns between the
// two frames. Real star positions in stereographic projection from the ecliptic
// pole, inside a ring lit from the chart's Sun. The planets never move; `band`
// turns the ring by the chart's ayanamsa (0 = Tropical, 1 = Sidereal).
//
// A camera (centre, zoom, turn) looks at it. `aim` flies the camera to a shot,
// `set` changes what is lit, and both animate from wherever things are now, so
// a new target mid-flight never jumps. Under prefers-reduced-motion every
// change is instant. Browser-only.
import {
  AYANAMSA_J2000, D, EC, EPS, IN, TAU, bodyPath, faintStars, haze, hasSprite, latRadius, metal, onFontsReady,
  readTheme, shade, signPath, sprite, stars, wrap, type Theme,
} from './paint'
import { FIGURES } from './stars'
import { spreadLongitudes } from '@/lib/wheel-layout'
import type { SkyAspect, SkyChart } from './chart'

type Pt = [number, number]
interface Camera {
  x: number; y: number; z: number; r: number
  /** Where on the canvas the looked-at point lands, 0..1. */
  ax: number; ay: number
  detail: number; web: number; names: number; offset: number
}
export type Shot = (w: number, h: number) => Partial<Camera>

export interface WholeOptions { size: number; x?: number; y?: number; tilt?: number; houses?: boolean; aspects?: boolean; origins?: boolean; offset?: boolean }

const INK = '234,232,248'
const DRAW_ORDER = ['ketu', 'rahu', 'pluto', 'neptune', 'uranus', 'saturn', 'jupiter', 'mars', 'venus', 'mercury', 'moon', 'sun']
const SIZE: Record<string, number> = { sun: 1.35, moon: 1.3, jupiter: 1.25, uranus: 0.85, neptune: 0.85, pluto: 0.7 }
// Least angle between two drawn glyphs, so close bodies stay readable.
const GLYPH_MIN_SEP_DEG = 11
const GLYPH_R = 0.725
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
/** The ring's turn, long enough for the divergence to be legible in motion. */
export const TURN_MS = 1900

export const degreeMinutes = (v: number) => {
  const m = Math.round(v * 60)
  return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`
}

export class Sky {
  private ctx: CanvasRenderingContext2D
  private w = 1
  private h = 1
  private dpr = 1
  private cam: Camera = { x: 0, y: 0, z: 1, r: 0, ax: 0.5, ay: 0.5, detail: 0, web: 0, names: 0, offset: 0 }
  private target: Camera = { ...this.cam }
  private band = 0
  private bandTarget = 0
  private focus: Record<string, number> = {}
  private focusTarget: Record<string, number> = {}
  private links: readonly SkyAspect[] = []
  private linkAlpha = 0
  private linkTarget = 0
  private shot: Shot | null = null
  private raf = 0
  private box: HTMLElement | null = null
  private observer: ResizeObserver
  private stopFonts: () => void
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  private theme: Theme
  // Per chart
  private ref = 0
  private lon = new Map<string, number>()
  private labelLon = new Map<string, number>()
  private starAt = new Map<string, Pt>()
  private faint: { x: number; y: number; size: number }[] = []
  private sun: Pt = [0, 0]
  /** Close-ups name the body in the page, so its glyph is not drawn as well. */
  close = false
  /** Small wheels leave the planet glyphs out. */
  showGlyphs = true
  /** A colour to paint under the sky. For the saved copy: a transparent canvas prints on white. */
  backdrop = ''

  constructor(readonly canvas: HTMLCanvasElement, private chart: SkyChart) {
    this.ctx = canvas.getContext('2d')!
    this.theme = readTheme(canvas)
    this.observer = new ResizeObserver(() => this.size())
    this.stopFonts = onFontsReady(() => this.draw())
    this.motion.addEventListener('change', this.onMotion)
    this.load(chart)
  }

  mount(box: HTMLElement) {
    this.box = box
    box.prepend(this.canvas)
    this.theme = readTheme(this.canvas)
    this.size()
    this.observer.observe(box)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.stopFonts()
    this.motion.removeEventListener('change', this.onMotion)
    this.canvas.remove()
  }

  private onMotion = () => { if (this.motion.matches) this.go(true) }

  load(chart: SkyChart) {
    this.chart = chart
    // The Ascendant sits at the left; with no birth time, 0° Aries does.
    this.ref = chart.asc ?? 0
    this.lon = new Map(chart.bodies.map(b => [b.id, b.lon]))
    if (chart.asc != null) this.lon.set('asc', chart.asc)
    if (chart.mc != null) this.lon.set('mc', chart.mc)
    this.labelLon = new Map()
    spreadLongitudes(chart.bodies.map(b => b.lon), GLYPH_MIN_SEP_DEG).forEach((L, i) => this.labelLon.set(chart.bodies[i].id, L))
    this.sun = this.at(this.lon.get('sun') ?? 0, EC)
    const drift = chart.ayanamsa - AYANAMSA_J2000
    this.starAt = new Map(stars().map(s => [s.name, this.at(s.L + drift, latRadius(s.b))]))
    const t = (this.ref - drift) * D, co = Math.cos(t), si = Math.sin(t)
    this.faint = faintStars().map(([x, y, size]) => ({ x: x * co - y * si, y: x * si + y * co, size }))
  }

  private ang(L: number) { return Math.PI + (L - this.ref) * D }
  private at(L: number, r: number): Pt { const a = this.ang(L); return [r * Math.cos(a), -r * Math.sin(a)] }

  // ── shots ──────────────────────────────────────────────────────────────────
  /** The whole wheel. `size` is its radius as a share of the smaller side. */
  static whole(o: WholeOptions): Shot {
    return (w, h) => ({
      x: 0, y: 0, z: Math.max(1, Math.min(w, h) * o.size), r: o.tilt ?? 0, ax: o.x ?? 0.5, ay: o.y ?? 0.5,
      detail: o.houses ? 1 : 0, web: o.aspects ? 1 : 0, names: o.origins ? 1 : 0, offset: o.offset ? 1 : 0,
    })
  }

  /** One body and the stretch of ring above it, with that stretch turned to the top. */
  bodyShot(id: string): Shot {
    const L = this.lon.get(id) ?? 0, angle = id === 'asc' || id === 'mc'
    return (w, h) => {
      const tall = h > 520
      return {
        x: 0, y: angle ? -(IN - 0.02) : -(EC + IN + 0.05) / 2 - 0.02,
        z: Math.min(h * (tall ? 1.28 : 1.72), w * (tall ? 1.75 : 1.9)),
        r: -Math.PI / 2 + this.ang(L), ax: 0.5, ay: tall ? 0.42 : 0.43, detail: 0, web: 0, names: 0, offset: 0,
      }
    }
  }

  /** Two bodies and the sky between them. */
  pairShot(a: string, b: string): Shot {
    const p = this.lon.get(a) ?? 0, q = this.lon.get(b) ?? 0
    const gap = wrap(q - p), mid = gap <= 180 ? p + gap / 2 : p - (360 - gap) / 2
    const half = Math.min(gap, 360 - gap) / 2 * D
    return (w, h) => {
      // How wide the pair spreads, and how far down it dips once turned upright.
      const across = Math.max(0.3, EC * Math.sin(half) + 0.16), low = -EC * Math.cos(half)
      const top = -1.02, bottom = Math.min(0.2, low + 0.2)
      const z = Math.min(h * 0.92 / (bottom - top), w * 0.47 / across, Math.max(h, w) * 1.5)
      return { x: 0, y: (top + bottom) / 2, z, r: -Math.PI / 2 + this.ang(mid), ax: 0.5, ay: 0.5, detail: 0, web: 0, names: 0, offset: 0 }
    }
  }

  // ── state ──────────────────────────────────────────────────────────────────
  aim(shot: Shot, now = false) {
    const instant = now || !this.shot
    this.shot = shot
    const s = shot(this.w, this.h), c = this.cam
    // The short way round, from wherever the camera is now.
    if (s.r != null) s.r = c.r + (((s.r - c.r) % TAU) + TAU * 1.5) % TAU - Math.PI
    Object.assign(this.target, s)
    this.go(instant)
  }

  set(o: { band?: number; focus?: readonly string[]; links?: readonly SkyAspect[] }, now = false) {
    if (o.band != null) this.bandTarget = o.band
    if (o.focus) this.focusTarget = Object.fromEntries(o.focus.map(k => [k, 1]))
    if (o.links) { if (o.links.length) this.links = o.links; this.linkTarget = o.links.length ? 1 : 0 }
    this.go(now)
  }

  private size() {
    const p = this.box
    if (!p) return
    const w = p.clientWidth, h = p.clientHeight, d = Math.min(2, devicePixelRatio || 1)
    if (!w || !h || (w === this.w && h === this.h && d === this.dpr)) return
    this.w = w; this.h = h; this.dpr = d
    this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d)
    if (this.shot) this.aim(this.shot, true)
    else this.draw()
  }

  private go(now: boolean) {
    const c0 = { ...this.cam }, t = this.target, f0 = { ...this.focus }, l0 = this.linkAlpha, b0 = this.band
    const start = performance.now()
    cancelAnimationFrame(this.raf)
    const dist = Math.hypot(t.x - c0.x, t.y - c0.y) + Math.abs(Math.log(t.z / c0.z)) + Math.abs(t.r - c0.r) * 0.5
    const still = now || this.motion.matches
    const dur = still ? 0 : Math.max(900, Math.min(2100, 900 + dist * 620))
    const turn = !still && Math.abs(this.bandTarget - b0) > 0.01 ? TURN_MS : 0
    const ids = new Set([...Object.keys(f0), ...Object.keys(this.focusTarget)])
    const step = (n: number) => {
      const p = dur ? clamp01((n - start) / dur) : 1, e = ease(p)
      const q = turn ? clamp01((n - start) / turn) : 1
      this.band = b0 + (this.bandTarget - b0) * ease(q)
      for (const k of Object.keys(t) as (keyof Camera)[]) {
        this.cam[k] = k === 'z' ? Math.exp(Math.log(c0.z) + (Math.log(t.z) - Math.log(c0.z)) * e) : c0[k] + (t[k] - c0[k]) * e
      }
      ids.forEach(k => { this.focus[k] = (f0[k] ?? 0) + ((this.focusTarget[k] ?? 0) - (f0[k] ?? 0)) * e })
      this.linkAlpha = l0 + (this.linkTarget - l0) * e
      this.draw()
      if (p < 1 || q < 1) this.raf = requestAnimationFrame(step)
    }
    if (dur || turn) this.raf = requestAnimationFrame(step)
    else step(start)
  }

  /** The body drawn nearest a point on the canvas (CSS pixels), if one is close. */
  hit(px: number, py: number, reach = 24): string | null {
    const C = this.cam, X = (px - C.ax * this.w) / C.z + C.x, Y = (py - C.ay * this.h) / C.z + C.y
    const co = Math.cos(-C.r), si = Math.sin(-C.r), x = X * co - Y * si, y = X * si + Y * co
    let best: string | null = null, least = reach / C.z
    const near = (id: string, p: Pt) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < least) { least = d; best = id } }
    for (const b of this.chart.bodies) {
      near(b.id, this.at(b.lon, EC))
      if (this.showGlyphs) near(b.id, this.at(this.labelLon.get(b.id) ?? b.lon, GLYPH_R))
    }
    for (const id of ['asc', 'mc'] as const) { const L = this.chart[id]; if (L != null) near(id, this.at(L, 1.08)) }
    return best
  }

  // ── drawing ────────────────────────────────────────────────────────────────
  private m(col: string) { return metal(this.theme, col) }

  /** Light falls off from the Sun. */
  private lit(stops: [number, string][], reach = 1.72) {
    const [x, y] = this.sun, g = this.ctx.createRadialGradient(x, y, 0.02, x, y, reach)
    stops.forEach(([o, c]) => g.addColorStop(o, this.m(c)))
    return g
  }

  private line(a: Pt, b: Pt, col: string, w: number, dash?: number[]) {
    const c = this.ctx, px = 1 / this.cam.z
    c.beginPath(); c.moveTo(...a); c.lineTo(...b)
    c.lineWidth = px * w; c.strokeStyle = col
    if (dash) c.setLineDash(dash.map(v => v * px))
    c.stroke(); c.setLineDash([])
  }

  private glyph(p: Path2D | null, [x, y]: Pt, s: number, col: string, w = 1.55, shadow = 0) {
    if (!p) return
    const c = this.ctx
    c.save()
    c.translate(x, y); c.rotate(-this.cam.r); c.scale(s / 24, s / 24); c.translate(-12, -12)
    c.lineCap = c.lineJoin = 'round'; c.lineWidth = w
    if (shadow) { c.save(); c.translate(0, shadow); c.strokeStyle = 'rgba(0,0,0,.75)'; c.stroke(p); c.restore() }
    c.strokeStyle = col; c.stroke(p)
    c.restore()
  }

  /** Text over the sky, haloed so a star never sits in a letter. */
  private text(s: string, [x, y]: Pt, px: number, col: string, halo = true) {
    const c = this.ctx, z = this.cam.z
    c.save()
    c.translate(x, y); c.rotate(-this.cam.r); c.scale(1 / z, 1 / z)
    c.font = `700 ${px}px ${this.theme.mono}`; c.textAlign = 'center'; c.textBaseline = 'middle'
    if (halo) { c.lineWidth = 4; c.strokeStyle = 'rgba(2,3,10,.8)'; c.strokeText(s, 0, 0) }
    else { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(s, 0, 1.2) }
    c.fillStyle = col; c.fillText(s, 0, 0)
    c.restore()
  }

  /** Text cut into the ring. */
  private engraved(s: string, p: Pt, px: number, col: string) {
    const lit = Math.hypot(p[0] - this.sun[0], p[1] - this.sun[1]) < 0.85
    this.text(s, p, px, this.m(lit ? '#FFF3EE' : col), false)
  }

  draw() {
    const c = this.ctx, C = this.cam, z = C.z, d = this.dpr
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, this.w, this.h)
    if (this.backdrop) { c.fillStyle = this.backdrop; c.fillRect(-1, -1, this.w + 2, this.h + 2) }
    if (this.w < 2) return
    c.translate(C.ax * this.w, C.ay * this.h); c.scale(z, z); c.translate(-C.x, -C.y); c.rotate(C.r)
    const inView = this.culler()
    this.drawSky(inView)
    this.drawRing(inView)
    this.drawMarks()
    this.drawWeb()
    this.drawBodies()
    this.drawAngles()
  }

  private culler() {
    const C = this.cam, z = C.z, R = Math.hypot(this.w, this.h) / z * 0.62
    const cx = C.x + (0.5 - C.ax) * this.w / z, cy = C.y + (0.5 - C.ay) * this.h / z
    const co = Math.cos(-C.r), si = Math.sin(-C.r), X = cx * co - cy * si, Y = cx * si + cy * co
    return (x: number, y: number) => (x - X) ** 2 + (y - Y) ** 2 < R * R
  }

  private drawSky(inView: (x: number, y: number) => boolean) {
    const c = this.ctx, z = this.cam.z, px = 1 / z, [sx, sy] = this.sun
    // Light spilling past the ring, on the wide shots only.
    const spill = clamp01((900 - z) / 420)
    let g = c.createRadialGradient(sx, sy, 0.1, sx, sy, 1.15)
    for (const [o, k, v] of [[0, '214,112,80', 0.3], [0.38, '190,84,54', 0.1], [0.7, '190,84,54', 0.025], [1, '190,84,54', 0]] as [number, string, number][]) {
      g.addColorStop(o, this.m(`rgba(${k},${(v * spill).toFixed(4)})`))
    }
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1.75, 0, TAU); c.fill()

    c.save()
    c.beginPath(); c.arc(0, 0, IN + 0.004, 0, TAU); c.clip()
    c.fillStyle = this.theme.sky; c.fillRect(-1, -1, 2, 2)
    c.save()
    c.rotate((this.ref - (this.chart.ayanamsa - AYANAMSA_J2000)) * D)
    c.imageSmoothingQuality = 'high'
    c.drawImage(haze(), -IN, -IN, IN * 2, IN * 2)
    c.restore()

    const lim = z > 700 ? this.faint.length : z > 380 ? 1000 : z > 260 ? 560 : 240
    for (const [lo, hi, al] of [[0, 0.55, 0.34], [0.55, 0.85, 0.55], [0.85, 1, 0.85]]) {
      c.fillStyle = `rgba(${INK},${al})`; c.beginPath()
      for (let i = 0; i < lim && i < this.faint.length; i++) {
        const s = this.faint[i]
        if (s.size < lo || s.size >= hi || !inView(s.x, s.y)) continue
        const r = (0.45 + s.size * 0.62) * px * (z > 700 ? 1.25 : 1)
        c.rect(s.x - r, s.y - r, r * 2, r * 2)
      }
      c.fill()
    }

    // The equator: where it crosses the Sun's path is the equinox.
    c.lineWidth = px; c.strokeStyle = `rgba(${INK},.2)`; c.setLineDash([5 * px, 5 * px]); c.beginPath()
    for (let L = 0; L <= 360; L += 4) {
      const b = -Math.atan(Math.tan(EPS) * Math.sin(L * D)) / D, p = this.at(L, latRadius(b))
      if (L) c.lineTo(...p); else c.moveTo(...p)
    }
    c.stroke(); c.setLineDash([])
    c.strokeStyle = this.m('rgba(240,169,140,.38)'); c.beginPath(); c.arc(0, 0, EC, 0, TAU); c.stroke()

    c.strokeStyle = `rgba(200,199,232,${z < 160 ? 0.14 : 0.3})`; c.lineWidth = px * 1.05; c.beginPath()
    for (const f of FIGURES) f.forEach((n, i) => { const p = this.starAt.get(n)!; if (i) c.lineTo(...p); else c.moveTo(...p) })
    c.stroke()
    for (const s of stars()) {
      const [x, y] = this.starAt.get(s.name)!
      if (!inView(x, y) || (z < 160 && s.mag > 2.7)) continue
      const k = Math.max(0.75, 3.1 - s.mag * 0.52) * Math.min(1.7, 0.36 + z / 640)
      if (s.mag < 1.8) {
        g = c.createRadialGradient(x, y, 0, x, y, k * 3.4 * px)
        g.addColorStop(0, 'rgba(206,210,255,.42)'); g.addColorStop(1, 'rgba(214,214,255,0)')
        c.fillStyle = g; c.beginPath(); c.arc(x, y, k * 3.4 * px, 0, TAU); c.fill()
      }
      c.fillStyle = '#F4F2FF'; c.beginPath(); c.arc(x, y, k * px, 0, TAU); c.fill()
    }

    // The horizon, and the ground below it. Only with a birth time.
    const asc = this.chart.asc
    if (asc != null) {
      const f = this.focus.asc ?? 0, a = this.at(asc, IN), b = this.at(asc + 180, IN)
      c.fillStyle = 'rgba(2,3,10,.34)'
      c.save(); c.rotate(-this.ang(asc)); c.fillRect(-1, -1.2, 2, 1.2); c.restore()
      this.line(a, b, `rgba(${INK},${0.2 + 0.5 * f})`, 1 + f)
      if (f > 0.01) {
        g = c.createRadialGradient(...a, 0, ...a, 0.4)
        g.addColorStop(0, `rgba(255,226,212,${0.3 * f})`); g.addColorStop(0.35, `rgba(240,169,140,${0.08 * f})`); g.addColorStop(1, 'rgba(240,169,140,0)')
        c.fillStyle = g; c.fillRect(-1, -1, 2, 2)
      }
    }

    c.globalCompositeOperation = 'lighter'
    g = c.createRadialGradient(sx, sy, 0, sx, sy, 0.46)
    g.addColorStop(0, 'rgba(255,226,186,.75)'); g.addColorStop(0.06, 'rgba(240,169,140,.42)'); g.addColorStop(0.3, 'rgba(196,96,62,.1)'); g.addColorStop(1, 'rgba(196,96,62,0)')
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2)
    c.globalCompositeOperation = 'source-over'

    // The ring's shadow on the sky.
    g = c.createRadialGradient(0, 0, IN - 0.1, 0, 0, IN)
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)')
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, IN, 0, TAU); c.fill()
    c.restore()
  }

  private annulus(r0: number, r1: number) {
    const c = this.ctx
    c.beginPath(); c.arc(0, 0, r1, 0, TAU); c.arc(0, 0, r0, 0, TAU, true)
  }

  private drawRing(inView: (x: number, y: number) => boolean) {
    const c = this.ctx, C = this.cam, z = C.z, px = 1 / z, [sx, sy] = this.sun, turn = this.band * this.chart.ayanamsa
    this.annulus(IN, 1)
    c.fillStyle = this.lit([[0, '#CB6A43'], [0.3, '#A64D2E'], [0.6, '#78351D'], [0.95, '#532315'], [1, '#4A2013']])
    c.fill()
    // Polished metal: a few hard, narrow glints that fan out from the centre,
    // as on a turned disc.
    if (typeof c.createConicGradient === 'function') {
      const s0 = Math.atan2(sy, sx), glint = c.createConicGradient(s0, 0, 0), dark = c.createConicGradient(s0, 0, 0)
      for (const [o, v] of [[0, .62], [.02, .74], [.045, .3], [.07, .46], [.1, .08], [.17, 0], [.215, .05], [.235, .34], [.25, .4], [.27, .07], [.36, 0], [.455, .05], [.485, .36], [.5, .42], [.52, .1], [.6, 0], [.7, .04], [.725, .36], [.74, .42], [.765, .06], [.86, .02], [.915, .12], [.94, .5], [.965, .22], [1, .62]]) {
        glint.addColorStop(o, this.m(`rgba(${v > .45 ? '252,196,170' : v > .2 ? '240,150,112' : '232,128,88'},${(v * .84).toFixed(3)})`))
      }
      for (const [o, v] of [[0, 0], [.1, .12], [.16, .5], [.22, .2], [.25, 0], [.31, .42], [.4, .55], [.47, .1], [.5, 0], [.56, .42], [.66, .5], [.73, 0], [.79, .4], [.87, .46], [.93, 0], [1, 0]]) dark.addColorStop(o, `rgba(20,6,6,${v})`)
      this.annulus(IN, 1); c.fillStyle = dark; c.fill()
      this.annulus(IN, 1); c.fillStyle = glint; c.fill()
    }
    // The scale sits on its own lower step, cut into the ring.
    this.annulus(IN, IN + 0.036); c.fillStyle = 'rgba(24,8,7,.5)'; c.fill()
    if (z > 300) {
      const n = z > 560 ? 30 : 16
      c.lineWidth = px * 0.6
      for (let i = 1; i < n; i++) {
        const q = ((i * 37) % 11) / 11
        c.strokeStyle = i % 2 ? `rgba(30,8,6,${0.05 + q * 0.1})` : `rgba(255,214,200,${0.02 + q * 0.06})`
        c.beginPath(); c.arc(0, 0, IN + 0.042 + (i / n) * 0.092, 0, TAU); c.stroke()
      }
    }
    // A rounded lip, dark towards both edges.
    const g = c.createRadialGradient(0, 0, IN, 0, 0, 1)
    for (const [o, col] of [[0, 'rgba(10,3,4,.55)'], [.23, 'rgba(10,3,4,.2)'], [.262, 'rgba(255,214,200,.34)'], [.3, 'rgba(255,214,200,.04)'], [.55, 'rgba(10,3,4,0)'], [.86, 'rgba(10,3,4,.2)'], [.93, 'rgba(255,214,200,.16)'], [1, 'rgba(10,3,4,.6)']] as [number, string][]) g.addColorStop(o, col)
    this.annulus(IN, 1); c.fillStyle = g; c.fill()
    const edge = (r: number, w: number, al: number) => {
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.lineWidth = w
      c.strokeStyle = this.lit([[0, `rgba(255,222,208,${al})`], [0.3, `rgba(240,169,140,${al * 0.85})`], [0.62, `rgba(214,128,94,${al * 0.5})`], [1, `rgba(140,66,46,${al * 0.55})`]])
      c.stroke()
    }
    edge(IN, Math.max(0.0036, 1.2 * px), 1); edge(1, Math.max(0.0044, 1.3 * px), 0.95); edge(0.986, px * 0.9, 0.4)

    const bright = this.lit([[0, '#FFF2EC'], [0.4, '#FBD5C6'], [0.72, '#F0A98C'], [1, '#D08A6C']])
    c.strokeStyle = bright
    for (const [step, len, al, lw] of [[1, .011, .5, .8], [5, .019, .8, .95], [10, .03, 1, 1.15]]) {
      if (step === 1 && z < 330) continue
      c.globalAlpha = al; c.lineWidth = px * lw; c.beginPath()
      for (let i = 0; i < 360; i += step) {
        if ((step === 1 && i % 5 === 0) || (step === 5 && i % 10 === 0) || i % 30 === 0) continue
        c.moveTo(...this.at(i + turn, IN)); c.lineTo(...this.at(i + turn, IN + len))
      }
      c.stroke()
    }
    c.globalAlpha = 1

    const rising = this.chart.ascSign && (this.band < 0.5 ? this.chart.ascSign.tropical : this.chart.ascSign.sidereal)
    for (let i = 0; i < 12; i++) {
      const a = this.at(i * 30 + turn, IN), b = this.at(i * 30 + turn, 1)
      this.line([a[0] + px, a[1] + px], [b[0] + px, b[1] + px], 'rgba(0,0,0,.6)', 2.6)
      c.lineWidth = px * 1.3; c.strokeStyle = bright; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke()
      const q = this.at(i * 30 + 15 + turn, 0.944)
      if (inView(...q) || z < 600) {
        const e = Math.hypot(q[0] - sx, q[1] - sy)
        this.glyph(signPath(i), q, z < 260 ? 0.09 : 0.07, this.m(e < 0.62 ? '#FFF4EF' : e < 1 ? '#FFDFD2' : e < 1.4 ? '#F2BBA4' : '#D8947A'), 1.9, 1.3)
      }
      if (z > 380) for (const t of [10, 20]) {
        const p = this.at(i * 30 + t + turn, IN + 0.046)
        if (inView(...p)) this.engraved(String(t), p, Math.max(13, Math.min(15, z * 0.0135)), '#F9CFBC')
      }
      if (rising == null) continue
      const house = ((i - rising + 12) % 12) + 1
      // Close up the house is cut into the ring; on the whole wheel it stands
      // just inside it.
      if (z > 600) {
        const p = this.at(i * 30 + 3.8 + turn, 0.966)
        if (inView(...p)) this.engraved(house + ({ 1: 'st', 2: 'nd', 3: 'rd' }[house] ?? 'th'), p, Math.max(13, Math.min(14, z * 0.0125)), '#F0A98C')
      } else if (C.detail > 0.02 && z > 190) {
        c.globalAlpha = C.detail
        this.text(String(house), this.at(i * 30 + 15 + turn, IN - 0.048), 13, '#A6A2B2')
        c.globalAlpha = 1
      }
    }
  }

  /** What each zodiac is measured from, and the offset between them. */
  private drawMarks() {
    const c = this.ctx, C = this.cam, z = C.z, ay = this.chart.ayanamsa, live = this.theme.live, n = this.band
    if (C.offset > 0.02) {
      c.globalAlpha = C.offset
      c.beginPath(); c.arc(0, 0, 1.05, -this.ang(0), -this.ang(ay), true)
      c.lineWidth = 1 / z; c.strokeStyle = `rgba(${INK},.55)`; c.stroke()
      for (const [L, on] of [[0, 1 - n], [ay, n]]) {
        const tip = this.at(L, 1.014), l = this.at(L - 1.6, 1.052), r = this.at(L + 1.6, 1.052)
        c.beginPath(); c.moveTo(...tip); c.lineTo(...l); c.lineTo(...r); c.closePath()
        c.fillStyle = on > 0.5 ? live : `rgba(${INK},.6)`; c.fill()
      }
      if (z > 130) {
        // Clear of the rising-sign label when the two fall together.
        const near = [this.chart.asc, this.chart.mc].some(L => L != null && Math.abs(wrap(L - ay / 2 + 180) - 180) < 13)
        this.text(degreeMinutes(ay), this.at(near ? ay + 12 : ay / 2, 1.125), 13, '#CFCBD8')
      }
      c.globalAlpha = 1
    }
    if (C.names > 0.02) {
      const spica = stars().find(s => s.name === 'Spica')!, S = this.starAt.get('Spica')!, SL = spica.L + ay - AYANAMSA_J2000, E = this.at(0, EC)
      c.globalAlpha = C.names
      this.line(S, this.at(SL, IN), `rgba(${this.theme.liveRgb},${0.15 + 0.75 * n})`, 1.1, [3, 4])
      this.line(E, this.at(0, IN), `rgba(${this.theme.liveRgb},${0.15 + 0.75 * (1 - n)})`, 1.1, [3, 4])
      for (const [p, on] of [[S, n > 0.5], [E, n < 0.5]] as [Pt, boolean][]) {
        c.strokeStyle = on ? live : '#CFCBD8'; c.lineWidth = 1.2 / z; c.beginPath(); c.arc(...p, 7 / z, 0, TAU); c.stroke()
      }
      c.globalAlpha = 1
    }
  }

  private drawWeb() {
    const { web, z } = this.cam, on = this.linkAlpha
    if (web > 0.02) for (const [p, q, k] of this.chart.aspects) {
      if (k === 'conj' || (z < 260 && k !== 'hard')) continue
      const al = web * (k === 'hard' ? 0.4 : 0.26) * (1 - 0.7 * on)
      this.line(this.at(this.lon.get(p)!, EC), this.at(this.lon.get(q)!, EC), `rgba(${INK},${al})`, k === 'hard' ? 1.2 : 1, k === 'soft' ? [4, 5] : undefined)
    }
    if (on > 0.01) for (const [p, q, k] of this.links) {
      const a = this.lon.get(p), b = this.lon.get(q)
      if (a == null || b == null) continue
      this.line(this.at(a, EC), this.at(b, EC), `rgba(${this.theme.liveRgb},${0.9 * on})`, k === 'soft' ? 1.4 : 1.7, k === 'soft' ? [5, 5] : undefined)
    }
  }

  private drawBodies() {
    const c = this.ctx, C = this.cam, z = C.z, px = 1 / z, { live, liveRgb, sky } = this.theme, [sx, sy] = this.sun
    const near = clamp01((z - 420) / 500)
    const order = DRAW_ORDER.filter(id => this.lon.has(id)).sort((a, b) => (this.focus[a] ?? 0) - (this.focus[b] ?? 0))
    for (const id of order) {
      const L = this.lon.get(id)!, p = this.at(L, EC), f = this.focus[id] ?? 0
      const grow = 1 + f * ((id === 'saturn' ? 1.9 : 1.55) + (this.close ? Math.max(0, (640 - z) / 260) : 0.35))
      const R = Math.max((z < 160 ? 0.036 : z < 260 ? 0.02 : 0.0125) * (SIZE[id] ?? 1) * (1 + near * 0.35) * grow, 3.4 * px)
      const label = this.labelLon.get(id) ?? L
      if (f > 0.02) this.line(this.at(L, EC + R * 1.7), this.at(L, IN + 0.034), `rgba(${liveRgb},${f * 0.95})`, 1.5)
      else if (z > 190 && C.detail > 0.5) {
        this.line(this.at(L, EC + R * 1.4), this.at(label, GLYPH_R - 0.04), `rgba(${INK},.16)`, 1)
        this.line(this.at(label, GLYPH_R + 0.04), this.at(L, IN), `rgba(${INK},.16)`, 1)
      }
      if (id === 'rahu' || id === 'ketu') {
        // The nodes are crossings, not bodies: an open circle, not a disc.
        c.lineWidth = px * 1.5; c.strokeStyle = this.m('#F0A98C'); c.beginPath(); c.arc(...p, R * 0.8, 0, TAU); c.stroke()
        const lift = id === 'rahu' ? 1 : -1
        this.line(this.at(L - 3.2, EC - 0.022 * lift), this.at(L + 3.2, EC + 0.022 * lift), 'rgba(207,203,216,.8)', 1.3)
      } else if (id === 'sun') {
        const g = c.createRadialGradient(...p, 0, ...p, R * 1.02)
        g.addColorStop(0, '#FFFDF8'); g.addColorStop(0.7, '#FFEBCD'); g.addColorStop(1, '#F3BE80')
        c.fillStyle = g; c.beginPath(); c.arc(...p, R, 0, TAU); c.fill()
      } else if (hasSprite(id)) {
        const s = sprite(id), q = R / s.k
        c.fillStyle = sky; c.beginPath(); c.arc(...p, R * 1.02, 0, TAU); c.fill()
        c.save(); c.translate(...p)
        c.save(); c.rotate(-C.r); c.drawImage(s.texture, -q, -q, q * 2, q * 2); c.restore()
        c.save(); c.rotate(Math.atan2(sy - p[1], sx - p[0])); c.drawImage(shade(id, L - (this.lon.get('sun') ?? 0)), -q, -q, q * 2, q * 2); c.restore()
        if (s.front) { c.rotate(-C.r); c.drawImage(s.front, -q, -q, q * 2, q * 2) }
        c.restore()
        if (id !== 'saturn') { c.lineWidth = px * 0.9; c.strokeStyle = `rgba(${INK},.22)`; c.beginPath(); c.arc(...p, R, 0, TAU); c.stroke() }
      }
      const ga = z < 160 || !this.showGlyphs ? 0 : (1 - near) * (this.close ? 1 - f : 1)
      if (ga > 0.03) {
        c.globalAlpha = ga
        this.glyph(bodyPath(id), this.at(label, GLYPH_R), Math.max(0.055, 17 * px), f > 0.5 ? live : '#EAE8F8', 1.7)
        c.globalAlpha = 1
      }
    }
  }

  private drawAngles() {
    const { detail, z } = this.cam
    for (const id of ['asc', 'mc'] as const) {
      const L = this.chart[id], f = this.focus[id] ?? 0
      if (L == null || !((detail > 0.5 && z < 900) || f > 0.1)) continue
      const col = f > 0.4 ? this.theme.live : '#EAE8F8'
      this.line(this.at(L, 1), this.at(L, 1.06), col, 1.6)
      if (detail > 0.5 && z > 130) this.text(id.toUpperCase(), this.at(L, 1.11), 13, col)
    }
  }
}
