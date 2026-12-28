// The strip: one stretch of sky between two rulers, the Tropical one above and
// the Sidereal one below, slid along by the offset.
import { describe, it, expect } from 'vitest'
import { stripScale } from '@/lib/sky-wheel/strip'

const AY = 23.68

describe('the strip', () => {
  it('puts a single placement in the middle', () => {
    const s = stripScale([219.4], 600)
    expect(s.x(219.4)).toBeCloseTo(300)
  })

  it('runs longitude right to left, as the sky does looking south from the north', () => {
    const s = stripScale([219.4], 600)
    expect(s.x(229.4)).toBeLessThan(s.x(219.4))
  })

  it('keeps a pair inside the strip, however far apart', () => {
    const s = stripScale([196, 238, ], 600)
    for (const L of [196, 238]) { expect(s.x(L)).toBeGreaterThan(20); expect(s.x(L)).toBeLessThan(580) }
  })

  it('keeps a pair together across 0° Aries', () => {
    const s = stripScale([358, 4], 600)
    expect(Math.abs(s.x(358) - s.x(4))).toBeLessThan(120)
    expect((s.x(358) + s.x(4)) / 2).toBeCloseTo(300)
  })

  it('reads the offset as the distance between the two rulers', () => {
    const s = stripScale([219.4], 600)
    expect(s.x(219.4) - s.x(219.4 + AY)).toBeCloseTo(AY * s.k)
  })
})
