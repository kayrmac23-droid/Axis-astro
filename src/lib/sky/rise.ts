// lib/sky/rise.ts
// Where the home page's wheel sits in its box. Pure, so the wheel and the plate
// behind it share one centre.

/** Room kept above the ring for the plate's rings and the ring's own light, in
 *  the stacked layout. PreviewLanding.module.css lifts the box by the same. */
export const RISE_LIFT = 150

export interface Rise { X: number; Y: number; R: number; side: 'top' | 'left' }

/** A tall box has the ring arching over it like a horizon; a wide one has it
 *  coming in from the right. Either way it runs off the edges. */
export function rise(w: number, h: number): Rise {
  if (w < h * 1.2) { const R = w * 1.02; return { X: w / 2, Y: RISE_LIFT + 14 + R, R, side: 'top' } }
  const R = Math.max(w * 0.545, h * 0.8)
  return { X: w * 0.995, Y: h * 0.52, R, side: 'left' }
}
