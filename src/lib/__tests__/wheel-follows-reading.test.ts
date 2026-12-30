// The wheel goes where the reader is: which bodies a passage is about, which
// passage is at the reading line, and which lines the wheel may draw there.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { castLine } from '@/lib/cast-line'
import { passageAt } from '@/lib/reading-focus'
import { bodiesInText, focusForBlocks, focusForEntry } from '@/lib/sky/bodies-in-text'
import { aspectsOf, computeAspects, inAspect, skyChartFrom } from '@/lib/sky/chart'

const ALL = new Set(['asc', 'mc', 'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'rahu', 'ketu'])
const h = (text: string) => ({ kind: 'heading' as const, text })
const p = (text: string) => ({ kind: 'paragraph' as const, text })

describe('bodiesInText', () => {
  it('names at most two, in the order the passage does', () => {
    expect(bodiesInText('Your Moon answers Saturn, and the Sun waits.', ALL)).toEqual(['moon', 'saturn'])
  })
  it('knows the other names for the angles and the nodes', () => {
    expect(bodiesInText('Your Lagna', ALL)).toEqual(['asc'])
    expect(bodiesInText('the South Node and the North Node', ALL)).toEqual(['ketu', 'rahu'])
  })
  it('does not take ordinary words for bodies', () => {
    expect(bodiesInText('You sit in the sun on Sunday, moonlit, and the marshal rises.', ALL)).toEqual([])
  })
  it('leaves out a body the chart cannot place', () => {
    expect(bodiesInText('The Ascendant and Venus', new Set(['venus']))).toEqual(['venus'])
  })
})

describe('focusForBlocks', () => {
  it('holds still through a passage that names nothing, and lets a heading look ahead', () => {
    expect(focusForBlocks([p('You arrive early.'), h('A door'), p('Venus.'), p('You wait.'), h('Next'), p('Nothing here.')], ALL))
      .toEqual([[], ['venus'], ['venus'], ['venus'], ['venus'], ['venus']])
  })
  it('does not look past the next heading', () => {
    expect(focusForBlocks([h('One'), p('Quiet.'), h('Two'), p('Mars.')], ALL)[0]).toEqual([])
  })
})

describe('focusForEntry', () => {
  it('stays with the entry’s own planet, and brings in the first other one named', () => {
    expect(focusForEntry('moon', 'You go quiet.', ALL)).toEqual(['moon'])
    expect(focusForEntry('moon', 'Uranus sits opposite your Moon, and Ketu beside it.', ALL)).toEqual(['moon', 'uranus'])
    expect(focusForEntry('moon', 'Your Moon answers to Mercury.', new Set(['moon']))).toEqual(['moon'])
  })
})

describe('passageAt', () => {
  it('is the last passage that starts at or above the line', () => {
    const tops = [-400, 10, 300, 700]
    expect([-500, -400, 299, 300, 9999].map(l => passageAt(tops, l))).toEqual([-1, 0, 1, 2, 3])
    expect(passageAt([], 100)).toBe(-1)
  })
})

describe('the drawn chart', () => {
  const birth = { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }
  const known = skyChartFrom(calculateDualChart(birth))
  const unknown = skyChartFrom(calculateDualChart({ ...birth, hour: 12, minute: 0, birthTimeUnknown: true }))

  it('has no angles, houses or angle aspects without a birth time', () => {
    expect(known.asc).not.toBeNull()
    expect([unknown.asc, unknown.mc, unknown.ascSign]).toEqual([null, null, null])
    expect(aspectsOf(unknown, 'asc')).toEqual([])
  })
  it('uses the reading engine\'s orbs: 8°, 6° for a sextile, 5° to an angle', () => {
    expect(computeAspects({ sun: 0, moon: 98 })).toEqual([['sun', 'moon', 'hard']])
    expect(computeAspects({ sun: 0, moon: 98.1 })).toEqual([])
    expect(computeAspects({ sun: 0, moon: 66.1 })).toEqual([])
    expect(computeAspects({ sun: 0, asc: 5.1 })).toEqual([])
    expect(computeAspects({ asc: 0, mc: 90 })).toEqual([])
  })
  it('draws the line between two bodies only when they are in aspect, in either order', () => {
    expect(known.aspects.length).toBeGreaterThan(0)
    const [a, b] = known.aspects[0]
    expect(inAspect(known, b, a)).toBe(true)
    expect(inAspect(known, 'rahu', 'ketu')).toBe(false)
  })
})

describe('castLine', () => {
  const f = { day: '2', month: '11', year: '1987', hour: '19', minute: '5', location: 'Chicago, Illinois' }
  it('says the birth details in plain words', () => {
    expect(castLine(f)).toBe('2 November 1987, 7:05 pm, Chicago, Illinois')
    expect(castLine({ ...f, hour: '0' })).toContain('12:05 am')
    expect(castLine({ ...f, birthTimeUnknown: 'true' })).toBe('2 November 1987, time not known, Chicago, Illinois')
  })
})
