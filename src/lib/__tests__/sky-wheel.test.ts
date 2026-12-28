// The painted wheel's geometry (lib/sky-wheel). The drawing needs a canvas; where
// everything goes does not, and that is the part that can be wrong quietly.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, norm } from '@/lib/readout'
import { uncertainSigns } from '@/lib/sign-range'
import {
  R_ECLIPTIC, R_LABEL, R_RING, STARS, bodyAt, buildSkyModel, houseOfSign, pointAt, radiusOf, starShift, toEcliptic,
} from '@/lib/sky-wheel/geometry'
import { BODY_PATHS, SIGN_PATHS } from '@/lib/sky-wheel/glyphs'
import { FIGURES, STAR_CATALOGUE } from '@/lib/sky-wheel/stars'

const birth = { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }
const known = calculateDualChart({ ...birth, birthTimeUnknown: false })
const unknown = calculateDualChart({ ...birth, year: 1990, month: 3, day: 3, hour: 12, minute: 0, latitude: 51.5, longitude: -0.1, timezone: 0, birthTimeUnknown: true })
unknown.signUncertain = uncertainSigns(unknown)
const star = (n: string) => STARS.find(s => s.name === n)!

describe('the stars', () => {
  it('converts equatorial to ecliptic (published J2000 longitudes)', () => {
    expect(star('Spica').lon).toBeCloseTo(203.84, 1)
    expect(star('Spica').lat).toBeCloseTo(-2.05, 1)
    expect(star('Regulus').lon).toBeCloseTo(149.83, 1)
    expect(star('Aldebaran').lon).toBeCloseTo(69.79, 1)
    expect(star('Antares').lon).toBeCloseTo(249.76, 1)
  })
  it('keeps Spica at 0° Libra Sidereal at any date, which is what Lahiri fixes it to', () => {
    for (const ayanamsa of [22.5, known.ayanamsa, 24.24]) {
      expect(norm(star('Spica').lon + starShift(ayanamsa) - ayanamsa)).toBeCloseTo(180, 1)
    }
  })
  it('names only catalogued stars in its figures', () => {
    for (const n of FIGURES.flat()) expect(STAR_CATALOGUE[n], n).toBeDefined()
  })
  it('puts the ecliptic on its circle and the pole at the centre', () => {
    expect(radiusOf(0)).toBeCloseTo(R_ECLIPTIC, 10)
    expect(radiusOf(90)).toBeCloseTo(0, 10)
    expect(toEcliptic(0, 0)[0] % 360).toBeCloseTo(0, 10)
  })
})

describe('the model', () => {
  const m = buildSkyModel(known)
  it('carries every body at the readout\'s own Tropical longitude', () => {
    const rows = buildReadoutRows(known).filter(r => !r.isAngle)
    expect(m.bodies.map(b => b.id)).toEqual(rows.map(r => r.id))
    for (const r of rows) expect(m.bodies.find(b => b.id === r.id)!.lon).toBeCloseTo(norm(r.tLon), 9)
  })
  it('has a glyph for every body and every sign', () => {
    expect(SIGN_PATHS).toHaveLength(12)
    for (const b of m.bodies) expect(BODY_PATHS[b.id === 'ketu' ? 'rahu' : b.id], b.id).toBeDefined()
  })
  it('sets the Ascendant at nine o\'clock and runs longitude anticlockwise', () => {
    const [x, y] = pointAt(m.asc!, 1, m.ref)
    expect(x).toBeCloseTo(-1, 9)
    expect(y).toBeCloseTo(0, 9)
    // 90° on is the bottom of the wheel: y grows downwards on a canvas.
    expect(pointAt(m.asc! + 90, 1, m.ref)[1]).toBeCloseTo(1, 9)
  })
  it('numbers the houses as the readout does, in both frames', () => {
    for (const r of buildReadoutRows(known).filter(r => !r.isAngle)) {
      expect(houseOfSign(m, r.tSign, 0), r.id).toBe(r.tHouse)
      expect(houseOfSign(m, r.sSign, known.ayanamsa), r.id).toBe(r.sHouse)
    }
  })
  it('fans labels clear of each other', () => {
    const at = m.bodies.map(b => b.at).sort((a, b) => a - b)
    at.forEach((v, i) => expect(norm(at[(i + 1) % at.length] - v)).toBeGreaterThan(14.4))
  })
  it('finds a body by its disc and by its label, and nothing in empty sky', () => {
    const moon = m.bodies.find(b => b.id === 'moon')!
    expect(bodyAt(m, ...pointAt(moon.at, R_LABEL, m.ref), .05)).toBe('moon')
    expect(bodyAt(m, ...pointAt(moon.lon, R_ECLIPTIC, m.ref), .005)).toBe('moon')
    expect(bodyAt(m, 0, 0, .05)).toBeNull()
    expect(R_LABEL).toBeLessThan(R_RING)
  })
})

describe('with no birth time', () => {
  const m = buildSkyModel(unknown)
  it('has no angles, no houses and no angle in the web', () => {
    expect(m.asc).toBeNull()
    expect(m.mc).toBeNull()
    expect(houseOfSign(m, 0, 0)).toBeNull()
    expect(m.aspects.flat()).not.toContain('asc')
    expect(m.aspects.flat()).not.toContain('mc')
  })
  it('does not turn the wheel to the noon Ascendant', () => {
    expect(m.ref).toBe(0)
  })
  it('carries both signs of a body the date does not fix', () => {
    expect(m.bodies.find(b => b.id === 'moon')!.range?.tropical).toEqual([1, 2])
    expect(m.bodies.find(b => b.id === 'sun')!.range).toBeUndefined()
  })
})
