// lib/sky/plate.ts
// The turned-copper plate a wheel is set in: fine concentric cuts around the
// wheel's centre, and a grain tile. --plate-strength and --grain-strength
// (globals.css) turn either down to nothing. Browser-only.
import { TAU, makeCanvas } from './paint'

let tile = ''
export function grainTile(): string {
  if (tile) return tile
  const n = 200, [g, x] = makeCanvas(n), im = x.createImageData(n, n)
  let s = 4242
  for (let i = 0; i < im.data.length; i += 4) {
    s = s * 16807 % 2147483647
    const v = s / 2147483647
    im.data[i] = 236; im.data[i + 1] = 206; im.data[i + 2] = 196; im.data[i + 3] = v * v * v * 20
  }
  x.putImageData(im, 0, 0)
  return tile = `url(${g.toDataURL()})`
}

export function drawPlate(c: CanvasRenderingContext2D, w: number, h: number, o: { X: number; Y: number; radius: number; strength: number; rgb: string }) {
  const { X, Y, radius, strength, rgb } = o
  const ink = (a: number) => `rgba(${rgb},${Math.min(1, a * strength)})`
  const far = Math.hypot(Math.max(X, w - X), Math.max(Y, h - Y))
  let s = 77
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
  for (let r = radius * 1.03; r < far; r += 1.6 + rnd() * 2.6) {
    const q = rnd()
    c.strokeStyle = ink(0.12 + q * q * 0.88); c.lineWidth = 0.5 + rnd() * 0.9
    c.beginPath(); c.arc(X, Y, r, 0, TAU); c.stroke()
  }
  for (const k of [1.12, 1.135, 1.62, 1.63, 2.2, 2.21]) {
    c.strokeStyle = ink(0.9); c.lineWidth = 1; c.beginPath(); c.arc(X, Y, radius * k, 0, TAU); c.stroke()
  }
  c.globalCompositeOperation = 'destination-in'
  if (typeof c.createConicGradient === 'function') {
    const g = c.createConicGradient(-Math.PI / 2, X, Y)
    for (const [p, a] of [[0, .5], [.03, .92], [.07, .4], [.12, .24], [.2, .2], [.3, .46], [.37, .2], [.5, .2], [.585, .3], [.63, .95], [.665, .4], [.7, .8], [.735, .34], [.77, .66], [.83, .24], [.9, .4], [.94, .9], [.97, .42], [1, .5]]) g.addColorStop(p, `rgba(0,0,0,${a})`)
    c.fillStyle = g; c.fillRect(0, 0, w, h)
  }
  const g = c.createRadialGradient(X, Y, radius * 0.98, X, Y, far)
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.66)'); g.addColorStop(1, 'rgba(0,0,0,.3)')
  c.fillStyle = g; c.fillRect(0, 0, w, h)
  c.globalCompositeOperation = 'source-over'
}
