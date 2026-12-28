// The words the pages use for a placement: whole degrees and full sign names,
// both frames, and both possible signs where the birth day does not fix one.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows } from '@/lib/readout'
import { bodyName, plainPlace, plainHouse, signShifts } from '@/lib/plain-place'

const CHICAGO = { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }
const rows = buildReadoutRows(calculateDualChart(CHICAGO))
const row = (id: string) => rows.find(r => r.id === id)!

describe('plain placements', () => {
  it('writes a whole degree and the full sign name, in either frame', () => {
    expect(plainPlace(row('sun'), 'tropical')).toBe('9° Scorpio')
    expect(plainPlace(row('sun'), 'sidereal')).toBe('15° Libra')
    expect(plainPlace(row('asc'), 'tropical')).toBe('6° Scorpio')
  })

  it('shortens the sign only when asked', () => {
    expect(plainPlace(row('saturn'), 'tropical', { short: true })).toBe('18° Sag')
  })

  it('gives both signs and no degree when the birth day does not fix one', () => {
    const r = { ...row('moon'), sRange: [11, 0] as [number, number] }
    expect(plainPlace(r, 'sidereal')).toBe('Pisces or Aries')
    expect(plainPlace(r, 'tropical')).toBe('29° Pisces')
  })

  it('names a house in words, and nothing when the time is unknown', () => {
    expect(plainHouse(row('mars'), 'tropical')).toBe('12th house')
    expect(plainHouse(row('asc'), 'tropical')).toBe('1st house')
    expect(plainHouse({ ...row('mars'), tHouse: null }, 'tropical')).toBe('')
  })

  it('uses the names a reader knows', () => {
    expect(bodyName('asc')).toBe('Rising sign')
    expect(bodyName('rahu')).toBe('North node')
    expect(bodyName('mercury')).toBe('Mercury')
  })

  it('counts how many placements change sign, leaving out what is unfixed', () => {
    expect(signShifts(rows)).toEqual({ changed: 6, of: 9 })
    const unknown = rows.filter(r => !r.isAngle).map(r => (r.id === 'moon' ? { ...r, sRange: [11, 0] as [number, number] } : r))
    expect(signShifts(unknown).of).toBe(7)
  })
})
