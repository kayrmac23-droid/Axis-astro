// lib/sky/strip.ts
// One strip of sky between two copper rulers: the Tropical scale above, the
// Sidereal scale below, one body crossing both. Browser-only.
import { AYANAMSA_J2000, TAU, metal, readTheme, rng, shade, sprite, stars, wrap } from './paint'
import { FIGURES } from './stars'
import { SIGN_NAMES } from '@/lib/readout'

export interface StripBody { id: string; lon: number; sunLon: number; ayanamsa: number }

export function drawStrip(cv: HTMLCanvasElement, b: StripBody) {
  const t = readTheme(cv), w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1)
  if (!w || !h) return
  cv.width = w * d; cv.height = h * d
  const c = cv.getContext('2d')!, M = (s: string) => metal(t, s)
  c.scale(d, d)
  const span = w < 520 ? 44 : 62, k = w / span
  const X = (L: number) => w / 2 - ((wrap(L - b.lon + 180)) - 180) * k
  const rh = Math.round(h * 0.27), ty = rh, by = h - rh, my = h / 2, cx = w / 2
  c.fillStyle = t.sky; c.fillRect(0, 0, w, h)

  const r = rng(b.id.length * 71 + 3), Y = (lat: number) => my - lat * k * 0.92
  for (let i = 0; i < w * 0.34; i++) {
    const x = r() * w, y = ty + r() * (by - ty), s = r(), q = s > 0.9 ? 1.6 : 1
    c.fillStyle = `rgba(234,232,248,${0.12 + s * 0.45})`; c.fillRect(x, y, q, q)
  }
  c.save()
  c.beginPath(); c.rect(0, ty, w, by - ty); c.clip()
  const drift = b.ayanamsa - AYANAMSA_J2000
  const at = new Map(stars().map(s => [s.name, { x: X(s.L + drift), y: Y(s.b), mag: s.mag }]))
  c.strokeStyle = 'rgba(200,199,232,.28)'; c.lineWidth = 1
  for (const f of FIGURES) {
    c.beginPath()
    f.forEach((n, i) => {
      const p = at.get(n)!, prev = i ? at.get(f[i - 1])! : null
      if (!prev || Math.abs(prev.x - p.x) > w * 0.8) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y)
    })
    c.stroke()
  }
  c.fillStyle = '#F4F2FF'
  for (const p of Array.from(at.values())) {
    if (p.x < -9 || p.x > w + 9) continue
    c.beginPath(); c.arc(p.x, p.y, Math.max(1, 3.3 - p.mag * 0.52), 0, TAU); c.fill()
  }
  c.strokeStyle = M('rgba(240,169,140,.35)'); c.beginPath(); c.moveTo(0, my); c.lineTo(w, my); c.stroke()
  c.restore()

  const ruler = (y0: number, y1: number, off: number, inner: 1 | -1) => {
    const g = c.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, M('#2A110B')); g.addColorStop(0.5, M('#B05F41')); g.addColorStop(1, M('#2A110B'))
    c.fillStyle = g; c.fillRect(0, y0, w, y1 - y0)
    const v = c.createLinearGradient(0, y0, 0, y1)
    v.addColorStop(0, 'rgba(255,214,200,.22)'); v.addColorStop(0.07, 'rgba(255,214,200,.03)'); v.addColorStop(0.6, 'rgba(20,6,6,0)'); v.addColorStop(1, 'rgba(20,6,6,.34)')
    c.fillStyle = v; c.fillRect(0, y0, w, y1 - y0)
    const e = inner > 0 ? y1 : y0
    c.fillStyle = M('#F0A98C'); c.fillRect(0, e - (inner > 0 ? 1.2 : 0), w, 1.2)
    const from = b.lon - span / 2 - off, to = b.lon + span / 2 - off
    for (let n = Math.ceil(from); n <= Math.floor(to); n++) {
      const m = wrap(n)
      if (k < 4.2 && m % 5) continue
      const len = m % 30 === 0 ? y1 - y0 : m % 10 === 0 ? 13 : m % 5 === 0 ? 9 : 5
      c.fillStyle = m % 30 === 0 ? M('#FFE3D9') : m % 5 === 0 ? M('#F0A98C') : M('rgba(240,169,140,.6)')
      c.fillRect(X(n + off) - 0.6, inner > 0 ? e - len : e, m % 30 === 0 ? 1.6 : 1.1, len)
    }
    c.font = `600 17px ${t.serif}`; c.textBaseline = 'middle'; c.textAlign = 'center'
    for (let s = Math.floor(from / 30); s <= Math.floor(to / 30); s++) {
      const mid = b.lon + span / 2, x0 = Math.max(0, w / 2 - (s * 30 + 30 + off - b.lon) * k), x1 = Math.min(w, w / 2 - (s * 30 + off - b.lon) * k)
      if (s * 30 + off > mid) continue
      const full = SIGN_NAMES[((s % 12) + 12) % 12]
      const name = c.measureText(full).width + 10 > 30 * k ? full.slice(0, 3) : full, tw = c.measureText(name).width
      const spot = [(x0 + x1) / 2, x0 + tw / 2 + 12, x1 - tw / 2 - 12]
        .find(x => x - tw / 2 > x0 + 5 && x + tw / 2 < x1 - 5 && Math.abs(x - cx) > tw / 2 + 34)
      if (spot != null) { c.fillStyle = M('#F9CFBC'); c.fillText(name, spot, inner > 0 ? y0 + (y1 - y0) * 0.38 : y0 + (y1 - y0) * 0.64) }
    }
  }
  ruler(0, ty, 0, 1)
  ruler(by, h, b.ayanamsa, -1)

  const R = Math.min(19, (by - ty) * 0.2)
  c.strokeStyle = t.live; c.lineWidth = 1.5; c.beginPath()
  c.moveTo(cx, ty - 14); c.lineTo(cx, my - R * 1.25); c.moveTo(cx, my + R * 1.25); c.lineTo(cx, by + 14); c.stroke()
  if (b.id === 'sun') {
    const g = c.createRadialGradient(cx, my, 0, cx, my, R * 3.4)
    g.addColorStop(0, 'rgba(255,235,205,.95)'); g.addColorStop(0.25, 'rgba(240,169,140,.5)'); g.addColorStop(1, 'rgba(194,110,46,0)')
    c.fillStyle = g; c.beginPath(); c.arc(cx, my, R * 3.4, 0, TAU); c.fill()
    c.fillStyle = '#FFF7EA'; c.beginPath(); c.arc(cx, my, R * 0.95, 0, TAU); c.fill()
  } else {
    const s = sprite(b.id), q = R / s.k, toSun = wrap(b.sunLon - b.lon + 180) - 180
    c.save(); c.translate(cx, my)
    c.drawImage(s.texture, -q, -q, q * 2, q * 2)
    c.save(); c.rotate(toSun > 0 ? Math.PI : 0); c.drawImage(shade(b.id, b.lon - b.sunLon), -q, -q, q * 2, q * 2); c.restore()
    if (s.front) c.drawImage(s.front, -q, -q, q * 2, q * 2)
    c.restore()
  }
}
