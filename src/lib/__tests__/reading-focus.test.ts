// What the sky looks at while a page is read: the last passage whose top has
// passed the reading line, and the placements that passage names.
import { describe, it, expect } from 'vitest'
import { passageAt, viewFor, captionFor } from '@/lib/reading-focus'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows } from '@/lib/readout'

const rows = buildReadoutRows(calculateDualChart({ year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }))

describe('the passage being read', () => {
  it('is the last one past the reading line', () => {
    expect(passageAt([-400, 120, 900], 450, false)).toBe(1)
  })
  it('is none before the first one arrives', () => {
    expect(passageAt([600, 900], 450, false)).toBe(-1)
  })
  it('is the last one at the foot of the page, which may never reach the line', () => {
    expect(passageAt([-900, -100, 700], 450, true)).toBe(2)
  })
})

describe('where the sky looks', () => {
  it('goes close to one placement, frames two, and stands back for none', () => {
    expect(viewFor(['sun'])).toEqual({ kind: 'near', id: 'sun' })
    expect(viewFor(['mars', 'venus'])).toEqual({ kind: 'pair', ids: ['mars', 'venus'] })
    expect(viewFor([])).toEqual({ kind: 'beside' })
  })
  it('gives both frames for whatever is in view', () => {
    expect(captionFor(rows, ['sun'], false)).toEqual({ name: 'Sun', tropical: '9° Scorpio', sidereal: '15° Libra' })
    expect(captionFor(rows, ['mars', 'venus'], true)).toEqual({ name: 'Mars and Venus', tropical: '15° Lib\n28° Sco', sidereal: '22° Vir\n4° Sco' })
  })
  it('says what each zodiac goes by when nothing is in view', () => {
    expect(captionFor(rows, [], false)).toEqual({ name: '', tropical: 'by the seasons', sidereal: 'by the stars' })
  })
  it('leaves out a placement the chart does not have', () => {
    expect(captionFor(rows.filter(r => r.id !== 'asc'), ['asc'], false).name).toBe('')
  })
})
