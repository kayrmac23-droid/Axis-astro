// With no birth time, the instruments (readout, rail, placement cards, wheel)
// and the synastry context must not assert a sign the birth day does not fix.
// Same real dates as audit-2026-12-unknown-time (1990-03, London).
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { uncertainSigns } from '@/lib/sign-range'
import { buildReadoutRows, buildFlips, countBodies, countUnfixed, posStr, deltaStr, signRanges } from '@/lib/readout'
import { formatSynastryBlock, buildSynastryData } from '@/lib/synastry-calc'
import { buildSynastryDataServer, compositeUncertainSigns } from '@/lib/synastry-uncertainty'

const at = (day: number, known = false) => {
  const d = calculateDualChart({
    year: 1990, month: 3, day, hour: known ? 9 : 12, minute: 0, latitude: 51.5, longitude: -0.1, timezone: 0, birthTimeUnknown: !known,
  })
  // As /api/calculate sets it.
  if (!known) d.signUncertain = uncertainSigns(d)
  return d
}

describe('readout rows', () => {
  it('a Tropical Moon crossing (1990-03-01) shows both signs, no shift and no dignity', () => {
    const moon = buildReadoutRows(at(1)).find(r => r.id === 'moon')!
    expect(moon.tRange).toEqual([0, 1])          // Aries / Taurus
    expect(moon.sRange).toBeNull()
    expect(moon.flip).toBe(false)
    expect(moon.tDignity).toBe('')
    expect(posStr(moon, 'tropical')).toBe('Aries or Taurus')
    expect(posStr(moon, 'tropical')).not.toMatch(/°/)
    expect(deltaStr(moon, 24)).toBe('Turns on the birth time')
  })
  it('a Sidereal-only crossing (1990-03-02) withholds the nakshatra, keeps the Tropical degree', () => {
    const moon = buildReadoutRows(at(2)).find(r => r.id === 'moon')!
    expect(moon.sRange).toEqual([0, 1])
    expect(moon.nakshatra).toBe('')
    expect(posStr(moon, 'tropical')).toMatch(/°/)
  })
  it('an unfixed body is in neither count, and never in the flip table', () => {
    const rows = buildReadoutRows(at(3))   // Moon, Mercury, Venus, Mars unfixed
    expect(countUnfixed(rows)).toBe(4)
    expect(countBodies(rows) + countUnfixed(rows)).toBe(rows.filter(r => !r.isAngle).length)
    for (const id of ['moon', 'mercury', 'venus', 'mars']) expect(buildFlips(rows).some(f => f.id === id)).toBe(false)
  })
  it('nothing changes when the birth time is known', () => {
    const d = at(1, true)
    expect(signRanges(d).size).toBe(0)
    expect(buildReadoutRows(d).every(r => !r.tRange && !r.sRange)).toBe(true)
  })
  it('a stale signUncertain on a known-time chart is ignored', () => {
    const d = at(1, true)
    d.signUncertain = [{ name: 'Moon', frame: 'tropical', signs: ['Aries', 'Taurus'], crossesAt: '01:43' }]
    expect(signRanges(d).size).toBe(0)
  })
})

describe('synastry with an unknown birth time', () => {
  it('no longer calls every sign accurate without a birth time', () => {
    const block = formatSynastryBlock(buildSynastryDataServer(at(1), at(6, true)), 'luminaries')
    expect(block).not.toMatch(/accurate without a birth time/)
    expect(block).toContain('SIGN UNCERTAIN')
  })
  it('prints both signs and no degree for the uncertain body', () => {
    const block = formatSynastryBlock(buildSynastryDataServer(at(1), at(6, true)), 'luminaries')
    const personA = block.split('PERSON B')[0]
    expect(personA).toMatch(/Moon\s+Aries or Taurus — SIGN UNCERTAIN \(Aries before about 01:43 local time, Taurus after\)/)
  })
  it('the server builder attaches signUncertain when the caller did not', () => {
    const bare = calculateDualChart({ year: 1990, month: 3, day: 1, hour: 12, minute: 0, latitude: 51.5, longitude: -0.1, timezone: 0, birthTimeUnknown: true })
    expect(buildSynastryDataServer(bare, at(6, true)).personA.signUncertain?.length).toBe(1)
  })
  it('a composite body is uncertain only when its sign differs across the day', () => {
    expect(compositeUncertainSigns(at(8), at(20))).toEqual([{ name: 'Moon', signs: ['Libra', 'Scorpio'] }])
    expect(compositeUncertainSigns(at(8, true), at(20, true))).toEqual([])
    // The midpoint jumps 180° at opposition, so a sign can occur only mid-day
    // (code review on #285): the day's ends give Aquarius and Virgo, 03:00 gives Pisces.
    const moon = compositeUncertainSigns(at(3), at(17, true)).find(u => u.name === 'Moon')!
    expect(new Set(moon.signs)).toEqual(new Set(['Aquarius', 'Pisces', 'Virgo']))
    const block = formatSynastryBlock(buildSynastryDataServer(at(8), at(20)), 'composite_chart')
    expect(block.split('COMPOSITE CHART')[1]).toMatch(/Moon\s+Libra or Scorpio — SIGN UNCERTAIN/)
  })
  it('a known-time pair is unchanged', () => {
    const a = at(1, true), b = at(6, true)
    expect(formatSynastryBlock(buildSynastryDataServer(a, b), 'luminaries')).toBe(formatSynastryBlock(buildSynastryData(a, b), 'luminaries'))
  })
})
