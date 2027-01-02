// lib/sky/strip.ts
// One strip of sky between two copper rulers. Two instruments use it: one body
// between the Tropical and the Sidereal scale, and today between the long and
// the short Vimshottari periods. Browser-only.
import {
  AYANAMSA_J2000, TAU, TINTS, catalogueStars, copper, flare, metal, readTheme, shade, sprite, stars, wrap, type Theme,
} from './paint'
import { FIGURES } from './stars'
import { SIGN_NAMES } from '@/lib/readout'

export interface StripBody { id: string; lon: number; sunLon: number; ayanamsa: number }

/** One named stretch of a ruler, in pixels from the left. */
interface Stretch { from: number; to: number; name: string; short: string; lit?: boolean }

interface Frame { c: CanvasRenderingContext2D; t: Theme; w: number; h: number; ty: number; by: number; my: number }

function frame(cv: HTMLCanvasElement): Frame | null {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, devicePixelRatio || 1)
  if (!w || !h) return null
  cv.width = w * d; cv.height = h * d
  const c = cv.getContext('2d')!, t = readTheme(cv), rh = Math.round(h * 0.27)
  c.scale(d, d)
  c.fillStyle = t.sky; c.fillRect(0, 0, w, h)
  return { c, t, w, h, ty: rh, by: h - rh, my: h / 2 }
}

/** The real sky along the ecliptic, centred on one longitude. */
function sky({ c, t, w, ty, by, my }: Frame, lon: number, ayanamsa: number, k: number) {
  const X = (L: number) => w / 2 - (wrap(L - lon + 180) - 180) * k, Y = (lat: number) => my - lat * k * 0.92
  const drift = ayanamsa - AYANAMSA_J2000
  c.save()
  c.beginPath(); c.rect(0, ty, w, by - ty); c.clip()
  const at = new Map(stars().map(s => [s.name, [X(s.L + drift), Y(s.b)] as const]))
  c.strokeStyle = 'rgba(178,190,232,.2)'; c.lineWidth = 0.8
  for (const f of FIGURES) {
    c.beginPath()
    f.forEach((n, i) => {
      const p = at.get(n)!, prev = i ? at.get(f[i - 1])! : null
      if (!prev || Math.abs(prev[0] - p[0]) > w * 0.8) c.moveTo(...p); else c.lineTo(...p)
    })
    c.stroke()
  }
  c.globalCompositeOperation = 'lighter'
  for (const s of catalogueStars()) {
    const x = X(s.L + drift), y = Y(s.b)
    if (x < -20 || x > w + 20 || y < ty - 20 || y > by + 20) continue
    const r = s.mag > 4 ? 1.9 : 4.4 + (4 - s.mag) * 3
    c.globalAlpha = Math.min(1, Math.max(0.28, 1.45 - s.mag * 0.17))
    c.drawImage(flare(TINTS[s.tint]), x - r, y - r, r * 2, r * 2)
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
  c.strokeStyle = metal(t, 'rgba(240,169,140,.3)'); c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, my); c.lineTo(w, my); c.stroke()
  c.restore()
}

/** A brushed bar, brightest over the body it measures. `inner` is the side its
 *  scale is on. */
function bar({ c, t, w }: Frame, y0: number, y1: number, inner: 1 | -1) {
  const h = y1 - y0, n = Math.max(12, Math.round(h / 1.6))
  // What each brushed line reflects along its length: one broad light over the
  // middle and a narrower one to each side.
  const shine = (x: number, off: number) => {
    const g = (at: number, wide: number) => Math.exp(-(((x - at - off) / wide) ** 2))
    return 0.13 + 0.5 * g(0.5, 0.2) + 0.2 * g(0.44, 0.035) + 0.16 * g(0.17, 0.05) + 0.13 * g(0.86, 0.06)
  }
  for (let i = 0; i < n; i++) {
    const q = ((i * 37 + 11) % 23) / 23, v = ((i * 17 + 5) % 19) / 19, g = c.createLinearGradient(0, 0, w, 0)
    for (let j = 0; j <= 24; j++) g.addColorStop(j / 24, copper(t, shine(j / 24, (q - 0.5) * 0.07) * (0.82 + v * 0.34)))
    c.fillStyle = g; c.fillRect(0, y0 + h * i / n, w, h / n + 0.5)
  }
  // The scale stands on a lower step; a lit chamfer closes each edge.
  const step = Math.min(17, h * 0.3), e = inner > 0 ? y1 : y0
  c.fillStyle = 'rgba(8,2,2,.5)'; c.fillRect(0, inner > 0 ? e - step : e, w, step)
  const edge = (y: number, a: number) => {
    const g = c.createLinearGradient(0, 0, w, 0)
    for (let j = 0; j <= 12; j++) g.addColorStop(j / 12, copper(t, shine(j / 12, 0) * 1.35, a))
    c.fillStyle = g; c.fillRect(0, y, w, 1)
  }
  edge(e - (inner > 0 ? 1 : 0), 1); edge(inner > 0 ? e - step : e + step - 1, 0.7); edge(inner > 0 ? y0 : y1 - 1, 0.45)
}

/** A cut across the bar, with its lit lip. */
function divide({ c, t }: Frame, x: number, y0: number, y1: number) {
  c.fillStyle = 'rgba(8,2,2,.85)'; c.fillRect(x - 1, y0, 2, y1 - y0)
  c.fillStyle = metal(t, 'rgba(255,238,228,.72)'); c.fillRect(x + 1, y0, 0.8, y1 - y0)
}

function tick({ c, t }: Frame, x: number, y: number, inner: 1 | -1, len: number, al: number) {
  c.globalAlpha = al; c.fillStyle = metal(t, '#FBE0D3'); c.fillRect(x - 0.45, inner > 0 ? y - len - 1 : y + 1, 0.9, len); c.globalAlpha = 1
}

/** Each stretch's name, where it fits and clear of the line down the middle. */
function names({ c, t, w }: Frame, list: readonly Stretch[], y: number) {
  c.textBaseline = 'middle'; c.textAlign = 'center'
  for (const s of list) {
    const x0 = Math.max(0, s.from), x1 = Math.min(w, s.to)
    if (x1 - x0 < 20) continue
    for (const [name, px] of [[s.name, 17], [s.name, 14], [s.short, 17]] as const) {
      c.font = `600 ${px}px ${t.serif}`
      const tw = c.measureText(name).width
      const spot = [(x0 + x1) / 2, x0 + tw / 2 + 10, x1 - tw / 2 - 10]
        .find(x => x - tw / 2 > x0 + 4 && x + tw / 2 < x1 - 4 && Math.abs(x - w / 2) > tw / 2 + 12)
      if (spot == null) continue
      c.shadowColor = 'rgba(8,2,2,.9)'; c.shadowBlur = 5 * c.getTransform().a
      c.fillStyle = metal(t, s.lit === false ? '#F8DDD0' : '#FFFFFF'); c.fillText(name, spot, y); c.shadowBlur = 0
      break
    }
  }
}

/** The body in the middle, and the live line through it to both scales. */
function body({ c, t, w, ty, by, my }: Frame, id: string, lon: number, sunLon: number) {
  const cx = w / 2, R = Math.min(20, (by - ty) * 0.2)
  c.strokeStyle = t.live; c.lineWidth = 1.5; c.beginPath()
  c.moveTo(cx, ty - 14); c.lineTo(cx, my - R * 1.3); c.moveTo(cx, my + R * 1.3); c.lineTo(cx, by + 14); c.stroke()
  if (id === 'sun') {
    c.globalCompositeOperation = 'lighter'
    const g = c.createRadialGradient(cx, my, 0, cx, my, R * 3.6)
    for (const [o, col] of [[0, 'rgba(255,255,252,1)'], [0.2, 'rgba(255,250,236,1)'], [0.27, 'rgba(255,226,178,.86)'], [0.36, 'rgba(255,184,120,.42)'], [0.58, 'rgba(240,138,84,.15)'], [1, 'rgba(214,100,60,0)']] as [number, string][]) g.addColorStop(o, col)
    c.fillStyle = g; c.beginPath(); c.arc(cx, my, R * 3.6, 0, TAU); c.fill()
    c.globalCompositeOperation = 'source-over'
    return
  }
  const s = sprite(id)
  if (!s) {
    c.strokeStyle = '#CFCBD8'; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, my, R * 0.55, 0, TAU); c.stroke()
    return
  }
  const q = R / s.k, toSun = wrap(sunLon - lon + 180) - 180
  c.save(); c.translate(cx, my)
  c.imageSmoothingQuality = 'high'
  c.drawImage(s.texture, -q, -q, q * 2, q * 2)
  c.rotate(toSun > 0 ? Math.PI : 0); c.drawImage(shade(id, lon - sunLon), -q, -q, q * 2, q * 2)
  c.restore()
}

/** One body between the two zodiacs: the Tropical scale above, the Sidereal below. */
export function drawStrip(cv: HTMLCanvasElement, b: StripBody) {
  const f = frame(cv)
  if (!f) return
  const { w, h, ty, by } = f, span = w < 520 ? 44 : 62, k = w / span
  sky(f, b.lon, b.ayanamsa, k)
  const ruler = (y0: number, y1: number, off: number, inner: 1 | -1) => {
    bar(f, y0, y1, inner)
    const from = b.lon - span / 2 - off, to = b.lon + span / 2 - off, X = (L: number) => w / 2 - (L + off - b.lon) * k
    for (let n = Math.ceil(from); n <= Math.floor(to); n++) {
      const m = wrap(n)
      if (m % 30 === 0) divide(f, X(n), y0, y1)
      else if (k >= 4.2 || m % 5 === 0) tick(f, X(n), inner > 0 ? y1 : y0, inner, m % 10 === 0 ? 13 : m % 5 === 0 ? 9 : 5, m % 5 === 0 ? 0.95 : 0.6)
    }
    const list: Stretch[] = []
    for (let s = Math.floor(from / 30); s <= Math.floor(to / 30); s++) {
      const name = SIGN_NAMES[((s % 12) + 12) % 12]
      list.push({ from: X(s * 30 + 30), to: X(s * 30), name, short: name.slice(0, 3) })
    }
    names(f, list, inner > 0 ? y0 + (y1 - y0) * 0.36 : y0 + (y1 - y0) * 0.66)
  }
  ruler(0, ty, 0, 1)
  ruler(by, h, b.ayanamsa, -1)
  body(f, b.id, b.lon, b.sunLon)
}

export interface StripPeriod { lord: string; startMS: number; endMS: number }
export interface StripPeriods {
  now: number
  long: readonly StripPeriod[]
  short: readonly StripPeriod[]
  /** The birth Moon, which the periods are counted from. */
  moonLon: number
  sunLon: number
  ayanamsa: number
}
const YEAR = 365.25 * 864e5

/** Today between the long periods above and the short ones below. Each scale is
 *  cut in years; the lower one is stretched so its shorter periods can be read. */
export function drawPeriods(cv: HTMLCanvasElement, p: StripPeriods) {
  const f = frame(cv)
  if (!f) return
  const { c, w, h, ty, by } = f
  sky(f, p.moonLon, p.ayanamsa, w / (w < 520 ? 44 : 62))
  const ruler = (y0: number, y1: number, list: readonly StripPeriod[], years: number, inner: 1 | -1) => {
    bar(f, y0, y1, inner)
    const k = w / (years * YEAR), X = (ms: number) => w / 2 + (ms - p.now) * k, e = inner > 0 ? y1 : y0
    const first = list[0].startMS, last = list[list.length - 1].endMS
    // Beyond the periods there is nothing to measure: the metal goes dark.
    for (const [a, b] of [[0, X(first)], [X(last), w]]) if (b > a) { c.fillStyle = 'rgba(6,2,2,.72)'; c.fillRect(a, y0, b - a, y1 - y0) }
    // A cut for each year, longer every tenth; on the lower scale, each quarter.
    const per = years > 30 ? 1 : 4, y = new Date(p.now).getUTCFullYear()
    for (let i = -Math.ceil(years) * per; i <= Math.ceil(years) * per; i++) {
      const month = (((i % per) + per) % per) * 12 / per, year = y + Math.floor(i / per), x = X(Date.UTC(year, month))
      if (x < Math.max(0, X(first)) || x > Math.min(w, X(last))) continue
      const major = per === 1 ? year % 10 === 0 : month === 0
      tick(f, x, e, inner, major ? 12 : per === 1 && year % 5 === 0 ? 8 : 5, major ? 0.95 : 0.55)
    }
    for (const s of [...list.map(q => q.startMS), last]) { const x = X(s); if (x > 0 && x < w) divide(f, x, y0, y1) }
    names(f, list.map(q => ({ from: X(q.startMS), to: X(q.endMS), name: q.lord, short: q.lord.slice(0, 2), lit: q.startMS <= p.now && p.now < q.endMS })),
      inner > 0 ? y0 + (y1 - y0) * 0.36 : y0 + (y1 - y0) * 0.66)
  }
  const wide = w >= 520
  ruler(0, ty, p.long, wide ? 74 : 38, 1)
  if (p.short.length) ruler(by, h, p.short, wide ? 11 : 6.5, -1)
  else bar(f, by, h, -1)
  body(f, 'moon', p.moonLon, p.sunLon)
}
