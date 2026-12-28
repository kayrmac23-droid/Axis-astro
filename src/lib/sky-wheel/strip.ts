// lib/sky-wheel/strip.ts
//
// The strip: a stretch of the ecliptic laid flat, one sky between two copper
// rulers. The Tropical ruler is above it and the Sidereal one below, slid along
// by the offset, so a placement reads a different sign on each and has not
// moved. No motion: it is the offset at rest (FRAME-SHIFT WHEEL 6).
import { SIGN_NAMES, norm } from '@/lib/readout'
import { STARS, TAU, starShift } from './geometry'
import { BODY_PATHS } from './glyphs'
import { FIGURES } from './stars'
import { spriteOf } from './textures'

export interface StripBody { id: string; /** Tropical longitude. */ lon: number }
export interface StripOptions {
  sun: number
  ayanamsa: number
  serif: string
  mono: string
}

const wrap = (d: number) => ((d % 360) + 540) % 360 - 180

/** Where a longitude falls across `w` pixels: the placements centred, longitude
 *  increasing to the left. */
export function stripScale(lons: readonly number[], w: number) {
  const gaps = lons.map(L => wrap(L - lons[0]))
  const lo = Math.min(...gaps), hi = Math.max(...gaps), mid = lons[0] + (lo + hi) / 2
  const span = Math.max(w < 520 ? 44 : 62, (hi - lo) * 1.32), k = w / span
  return { mid, span, k, x: (L: number) => w / 2 - wrap(L - mid) * k }
}

const starByName = new Map(STARS.map(s => [s.name, s]))

export function drawStrip(cv: HTMLCanvasElement, bodies: readonly StripBody[], o: StripOptions) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1)
  const c = cv.getContext('2d')
  if (!w || !h || !c || !bodies.length) return
  cv.width = Math.round(w * d); cv.height = Math.round(h * d)
  c.scale(d, d)
  const lons = bodies.map(b => b.lon)
  const { mid, span, k, x: X } = stripScale(lons, w)
  const rule = Math.round(h * .27), top = rule, foot = h - rule, my = h / 2, pair = bodies.length > 1

  c.fillStyle = '#04050E'
  c.fillRect(0, 0, w, h)
  // Dust, seeded by the placements so a strip never flickers between paints.
  let seed = Math.round(lons.reduce((a, b) => a + b, 0) * 100) + 7
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
  for (let i = 0; i < w * .34; i++) {
    const x = rnd() * w, y = top + rnd() * (foot - top), s = rnd()
    c.fillStyle = `rgba(234,232,248,${.12 + s * .45})`
    c.fillRect(x, y, s > .9 ? 1.6 : 1, s > .9 ? 1.6 : 1)
  }

  // Stars at their true longitude and latitude.
  const shift = starShift(o.ayanamsa), Y = (lat: number) => my - lat * k * .92
  c.save()
  c.beginPath(); c.rect(0, top, w, foot - top); c.clip()
  c.strokeStyle = 'rgba(200,199,232,.28)'
  c.lineWidth = 1
  for (const fig of FIGURES) {
    c.beginPath()
    let last: number | null = null
    for (const name of fig) {
      const s = starByName.get(name)
      if (!s) continue
      const x = X(s.lon + shift), y = Y(s.lat)
      if (last === null || Math.abs(last - x) > w * .8) c.moveTo(x, y)
      else c.lineTo(x, y)
      last = x
    }
    c.stroke()
  }
  c.fillStyle = '#F4F2FF'
  for (const s of STARS) {
    const x = X(s.lon + shift)
    if (x < -9 || x > w + 9) continue
    c.beginPath(); c.arc(x, Y(s.lat), Math.max(1, 3.3 - s.mag * .52), 0, TAU); c.fill()
  }
  c.strokeStyle = 'rgba(240,185,120,.35)'
  c.beginPath(); c.moveTo(0, my); c.lineTo(w, my); c.stroke()
  const cx = X(lons[0]), haze = c.createRadialGradient(cx, my, 0, cx, my, w * .3)
  haze.addColorStop(0, 'rgba(120,128,190,.2)')
  haze.addColorStop(1, 'rgba(120,128,190,0)')
  c.fillStyle = haze
  c.fillRect(0, top, w, foot - top)
  c.restore()

  const ruler = (y0: number, y1: number, off: number, down: boolean) => {
    const g = c.createLinearGradient(0, 0, w, 0), H = y1 - y0
    g.addColorStop(0, '#24110B')
    g.addColorStop(Math.max(.05, Math.min(.95, cx / w)), '#9A5430')
    g.addColorStop(1, '#24110B')
    c.fillStyle = g
    c.fillRect(0, y0, w, H)
    for (let i = 0; i < 7; i++) {
      c.fillStyle = `rgba(${i % 2 ? '255,214,164' : '0,0,0'},${.05 + i * .012})`
      c.fillRect(0, y0 + H * (.08 + i * .13), w, 1)
    }
    const e = down ? y1 : y0
    c.fillStyle = '#F0B978'
    c.fillRect(0, e - (down ? 1.2 : 0), w, 1.2)
    for (let n = Math.ceil(mid - span / 2 - off); n <= Math.floor(mid + span / 2 - off); n++) {
      const x = X(n + off), m = norm(n)
      if (k < 4.2 && m % 5) continue
      const sign = m % 30 === 0, L = sign ? H : m % 10 === 0 ? 13 : m % 5 === 0 ? 9 : 5
      c.fillStyle = sign ? '#FFE7C7' : m % 5 === 0 ? '#F0B978' : 'rgba(240,185,120,.6)'
      c.fillRect(x - .6, down ? e - L : e, sign ? 1.6 : 1.1, L)
    }
    const at = lons.map(X)
    c.font = `600 17px ${o.serif}`
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    for (let s = Math.floor((mid - span / 2 - off) / 30); s <= Math.floor((mid + span / 2 - off) / 30); s++) {
      const x0 = Math.max(0, X(s * 30 + 30 + off - .001)), x1 = Math.min(w, X(s * 30 + off))
      const full = SIGN_NAMES[((s % 12) + 12) % 12]
      const name = c.measureText(full).width + 10 > 30 * k ? full.slice(0, 3) : full, tw = c.measureText(name).width
      // Clear of its sign's edges, and of the figure a single placement carries.
      const spot = [(x0 + x1) / 2, x0 + tw / 2 + 12, x1 - tw / 2 - 12]
        .find(v => v - tw / 2 > x0 + 5 && v + tw / 2 < x1 - 5 && (pair || at.every(p => Math.abs(v - p) > tw / 2 + 34)))
      if (spot === undefined) continue
      c.fillStyle = '#F6CC98'
      c.fillText(name, spot, y0 + H * (down ? .38 : .64))
    }
  }
  ruler(0, top, 0, true)
  ruler(foot, h, o.ayanamsa, false)

  if (pair) {
    const [p, q] = [X(lons[0]), X(lons[1])]
    c.strokeStyle = '#2CC8C0'
    c.lineWidth = 1.6
    c.beginPath(); c.moveTo(p, my); c.quadraticCurveTo((p + q) / 2, my - (my - top) * 1.5, q, my); c.stroke()
  }
  for (const { id, lon } of bodies) {
    const x = X(lon), R = pair ? 11 : Math.min(19, (foot - top) * .2)
    c.strokeStyle = '#2CC8C0'
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(x, top - 14); c.lineTo(x, my - R * 1.25)
    c.moveTo(x, my + R * 1.25); c.lineTo(x, foot + 14)
    c.stroke()
    if (!pair) {
      const deg = (L: number) => `${Math.floor((Math.round(norm(L) * 60) % 1800) / 60)}°`
      c.font = `700 14px ${o.mono}`
      c.textAlign = 'left'
      c.fillStyle = '#B9FFFA'
      c.fillText(deg(lon), x + 8, top - 20)
      c.fillText(deg(lon - o.ayanamsa), x + 8, foot + 21)
    }
    if (id === 'asc' || id === 'rahu' || id === 'ketu') {
      c.save()
      c.translate(x - 14, my - 14)
      c.scale(28 / 24, 28 / 24)
      if (id === 'ketu') { c.translate(0, 24); c.scale(1, -1) }
      c.lineCap = c.lineJoin = 'round'
      c.lineWidth = 1.7
      c.strokeStyle = '#F0B978'
      c.stroke(new Path2D(BODY_PATHS[id === 'ketu' ? 'rahu' : id]))
      c.restore()
    } else if (id === 'sun') {
      const g = c.createRadialGradient(x, my, 0, x, my, R * 3.4)
      g.addColorStop(0, 'rgba(255,235,205,.95)')
      g.addColorStop(.25, 'rgba(240,185,120,.5)')
      g.addColorStop(1, 'rgba(194,110,46,0)')
      c.fillStyle = g
      c.beginPath(); c.arc(x, my, R * 3.4, 0, TAU); c.fill()
      c.fillStyle = '#FFF7EA'
      c.beginPath(); c.arc(x, my, R * .95, 0, TAU); c.fill()
    } else {
      const s = spriteOf(id, id === 'moon' ? lon - o.sun : 0), q = R / s.k
      c.fillStyle = '#04050E'
      c.beginPath(); c.arc(x, my, R, 0, TAU); c.fill()
      c.save()
      c.translate(x, my)
      c.drawImage(s.face, -q, -q, q * 2, q * 2)
      c.save()
      c.rotate(wrap(o.sun - lon) > 0 ? Math.PI : 0)
      c.drawImage(s.shade, -q, -q, q * 2, q * 2)
      c.restore()
      if (s.front) c.drawImage(s.front, -q, -q, q * 2, q * 2)
      c.restore()
      if (id !== 'saturn') {
        c.lineWidth = .9
        c.strokeStyle = 'rgba(234,232,248,.3)'
        c.beginPath(); c.arc(x, my, R, 0, TAU); c.stroke()
      }
    }
  }
}
