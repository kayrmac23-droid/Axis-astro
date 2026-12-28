// "Where this comes from": the placements under a chapter, built from the chart
// and never from the model, so a fact shown there is always the computed one.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows } from '@/lib/readout'
import { sourceFor } from '@/lib/chapters'

const rows = buildReadoutRows(calculateDualChart({ year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }))
const words = { tropical: 'You don’t do halfway.', sidereal: 'You wait for the scales.', together: 'Last to say yes, last to leave.' }

describe('where a chapter comes from', () => {
  it('states one placement in each frame, each in its own terms', () => {
    const s = sourceFor(rows, ['sun'], words)
    expect(s.label).toBe('Sun')
    expect(s.tropical).toEqual({ facts: ['9° Scorpio', '1st house'], says: words.tropical })
    expect(s.sidereal.facts[0]).toBe('15° Libra')
    expect(s.sidereal.facts[1]).toBe('1st house · debilitated · in Swati')
    expect(s.together).toBe(words.together)
  })

  it('never puts a Western dignity under Sidereal or a Jyotish one under Tropical', () => {
    const s = sourceFor(rows, ['mars'], words)
    expect(s.tropical.facts.join(' ')).toContain('in detriment')
    expect(s.sidereal.facts.join(' ')).not.toMatch(/detriment|fall|domicile/)
  })

  it('names each of two placements', () => {
    const s = sourceFor(rows, ['mars', 'venus'], words)
    expect(s.label).toBe('Mars and Venus')
    expect(s.tropical.facts).toEqual(['Mars 15° Libra, 12th house', 'Venus 28° Scorpio, 1st house'])
  })

  it('says why a house number matches when the sign does not', () => {
    expect(sourceFor(rows, ['sun'], words).notes.join(' ')).toMatch(/rising sign moves/)
    expect(sourceFor(rows, ['asc'], words).notes).toEqual([])
  })

  it('has no house and says so when the birth time is unknown', () => {
    const noTime = rows.filter(r => !r.isAngle).map(r => ({ ...r, tHouse: null, sHouse: null }))
    const s = sourceFor(noTime, ['sun'], words)
    expect(s.tropical.facts).toEqual(['9° Scorpio'])
    expect(s.notes.join(' ')).toMatch(/birth time/)
  })
})
