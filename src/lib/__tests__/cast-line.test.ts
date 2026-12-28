import { describe, it, expect } from 'vitest'
import { birthLine, castLineFor, sourcesLine } from '@/lib/cast-line'

const form = { day: '2', month: '11', year: '1987', hour: '6', minute: '5', location: 'Chicago, Illinois', birthTimeUnknown: 'false', tzName: 'America/Chicago' }

describe('the birth in one line', () => {
  it('says the date, the time and the place in words', () => {
    expect(birthLine(form)).toBe('2 November 1987, 6:05 am, Chicago, Illinois')
    expect(birthLine({ ...form, hour: '0' })).toBe('2 November 1987, 12:05 am, Chicago, Illinois')
    expect(birthLine({ ...form, hour: '18', minute: '30' })).toBe('2 November 1987, 6:30 pm, Chicago, Illinois')
  })
  it('says so when the time is unknown, and never prints the noon stand-in', () => {
    expect(birthLine({ ...form, hour: '12', birthTimeUnknown: 'true' })).toBe('2 November 1987, time unknown, Chicago, Illinois')
  })
  it('keeps the instrument form for the stacked dossier', () => {
    expect(castLineFor(form)).toBe('CHICAGO, ILLINOIS · 2 NOV 1987 · 06:05\u00a0AM · AMERICA/CHICAGO')
  })
})

describe('where the numbers come from', () => {
  const d = (plutoSource: string, year = 1987) => ({ plutoSource, birthData: { year } }) as never
  it('names Pluto’s source, and warns only when it is approximate', () => {
    expect(sourcesLine(d('jpl-horizons-de440'))).toContain('Pluto from JPL Horizons (DE440)')
    expect(sourcesLine(d('local-meeus'))).toContain('Pluto from Meeus')
    expect(sourcesLine(d('local-meeus'))).not.toContain('approximate')
    expect(sourcesLine(d('local-meeus', 1790))).toContain('approximate')
  })
})
