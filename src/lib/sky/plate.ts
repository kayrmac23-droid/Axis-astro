// lib/sky/plate.ts
// What the home page's wheel is set in: three thin rings close around it, and a
// grain tile. --plate-strength and --grain-strength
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

/** How far out the last ring stands, as a multiple of the wheel's radius. Close
 *  enough in that no ring runs behind the words. */
export const PLATE_REACH = 1.085

// Three rings, thinning as they leave the metal.
const RINGS = [[1.022, 1.4, 0.62], [1.05, 1, 0.36], [PLATE_REACH, 0.8, 0.18]] as const

export function drawPlate(c: CanvasRenderingContext2D, o: { X: number; Y: number; radius: number; strength: number; rgb: string }) {
  for (const [k, width, alpha] of RINGS) {
    c.strokeStyle = `rgba(${o.rgb},${Math.min(1, alpha * o.strength)})`
    c.lineWidth = width
    c.beginPath(); c.arc(o.X, o.Y, o.radius * k, 0, TAU); c.stroke()
  }
}
