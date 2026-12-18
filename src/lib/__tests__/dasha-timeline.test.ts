// DOCTRINE.md: DASHA TIMELINE. The Chart tab's timeline is data only, and the
// period it marks as now must be the period the reading names.

import { describe, it, expect } from 'vitest'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import { computeVimshottariDasha, computeVimshottariTimeline, currentDashaKey } from '@/lib/interpretation-engine'

const BIRTH: BirthData = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const chart = calculateDualChart(BIRTH)
const DAY = 24 * 3600 * 1000

describe('dasha timeline — DOCTRINE.md: DASHA TIMELINE', () => {
  it('marks as now the same period the reading names, on every probe date', () => {
    for (const now of [Date.UTC(2005, 0, 1), Date.UTC(2026, 8, 1), Date.UTC(2026, 9, 5), Date.UTC(2040, 5, 15), Date.UTC(2070, 2, 1)]) {
      const d  = computeVimshottariDasha(chart, now)!
      const tl = computeVimshottariTimeline(chart, now)!
      const maha  = tl.mahadashas[tl.currentMaha]
      const antar = tl.antardashas[tl.currentAntar]
      expect(`${maha.lord}/${antar.lord}`).toBe(currentDashaKey(chart, now))
      expect(maha.end).toBe(d.mahaDashaEndDate)
      expect(antar.start).toBe(d.antarDashaStartDate)
      expect(antar.end).toBe(d.antarDashaEndDate)
    }
  })

  it('lists nine contiguous mahadashas from birth, the first starting at birth', () => {
    const tl = computeVimshottariTimeline(chart, Date.UTC(2026, 9, 5))!
    expect(tl.mahadashas).toHaveLength(9)
    expect(new Set(tl.mahadashas.map(p => p.lord)).size).toBe(9)
    expect(tl.mahadashas[0].fromBirth).toBe(true)
    expect(tl.mahadashas[0].start).toBe('1999-07')
    expect(tl.mahadashas.slice(1).every(p => !p.fromBirth)).toBe(true)
    for (let i = 1; i < 9; i++) expect(tl.mahadashas[i].startMS).toBe(tl.mahadashas[i - 1].endMS)
  })

  it('lists the antardashas of the mahadasha in effect, contiguous, ending with it', () => {
    const tl = computeVimshottariTimeline(chart, Date.UTC(2040, 5, 15))!
    const maha = tl.mahadashas[tl.currentMaha]
    expect(tl.antardashas).toHaveLength(9)
    expect(tl.antardashas[0].lord).toBe(maha.lord)
    expect(tl.antardashas[0].startMS).toBe(maha.startMS)
    for (let i = 1; i < 9; i++) expect(tl.antardashas[i].startMS).toBe(tl.antardashas[i - 1].endMS)
    expect(Math.abs(tl.antardashas[8].endMS - maha.endMS)).toBeLessThan(DAY)
  })

  it('drops antardashas that ended before birth when born into a running mahadasha', () => {
    const tl = computeVimshottariTimeline(chart, Date.UTC(2001, 0, 1))!
    expect(tl.currentMaha).toBe(0)
    expect(tl.antardashas[0].fromBirth).toBe(true)
    expect(tl.antardashas.every(p => p.endMS > tl.mahadashas[0].startMS)).toBe(true)
  })

  it('flags a transition within 60 days, as the reading does', () => {
    expect(computeVimshottariTimeline(chart, Date.UTC(2026, 9, 5))!.transition).toBe('began')
    const tl = computeVimshottariTimeline(chart, Date.UTC(2040, 5, 15))!
    const antar = tl.antardashas[tl.currentAntar]
    expect(computeVimshottariTimeline(chart, antar.endMS - 10 * DAY)!.transition).toBe('ending')
  })

  it('computes no timeline without a birth time', () => {
    const unknown = calculateDualChart({ ...BIRTH, hour: 12, minute: 0, birthTimeUnknown: true })
    expect(computeVimshottariTimeline(unknown)).toBeNull()
  })
})
