// The sky's pictures: the star catalogue the wheel reads, and the home page's crop.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readCatalogue, stars } from '@/lib/sky/paint'
import { rise } from '@/lib/sky/rise'

// The wheel's glass ends here; stars further south are behind the ring and left out.
const SOUTH = -20
const file = (n: string) => join(process.cwd(), 'public/sky', n)

describe('public/sky', () => {
  const buf = readFileSync(file('stars.bin'))
  const catalogue = readCatalogue(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer)

  it('holds the naked-eye stars inside the ring, brightest first', () => {
    expect(catalogue.length).toBeGreaterThan(5000)
    // Arcturus: Sirius and Canopus are behind the ring.
    expect(catalogue[0].mag).toBeCloseTo(-0.04, 2)
    expect(catalogue[0].L).toBeCloseTo(204.2, 0)
    expect(catalogue[0].b).toBeCloseTo(30.7, 0)
    for (let i = 1; i < catalogue.length; i++) expect(catalogue[i].mag).toBeGreaterThanOrEqual(catalogue[i - 1].mag)
  })

  it('puts them where the constellation figures are drawn', () => {
    const near = (L: number, b: number) => Math.min(...catalogue.map(s => Math.hypot((s.L - L) * Math.cos(b * Math.PI / 180), s.b - b)))
    for (const s of stars().filter(q => q.b > SOUTH)) expect(near(s.L, s.b), s.name).toBeLessThan(0.2)
  })

  it('has every picture the wheel asks for', () => {
    for (const n of ['milky-way', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']) {
      expect(existsSync(file(`${n}.webp`)), n).toBe(true)
    }
  })
})

describe('rise — where the home page wheel sits', () => {
  it.each([[390, 439], [820, 757], [980, 875], [1100, 860], [1440, 740], [1920, 920]])('runs off the screen at %i by %i', (w, h) => {
    const r = rise(w, h)
    // The ring's near edge is inside the box, and the ring is wider than it.
    if (r.side === 'top') { expect(r.Y - r.R).toBeGreaterThan(0); expect(r.R * 2).toBeGreaterThan(w); expect(r.Y - r.R).toBeLessThan(h / 2) }
    else { expect(r.X - r.R).toBeGreaterThan(w * 0.25); expect(r.X - r.R).toBeLessThan(w / 2); expect(r.R * 2).toBeGreaterThan(h) }
  })
})
