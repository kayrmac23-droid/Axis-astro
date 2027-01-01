// lib/main-reading/facts.ts: the facts the main reading is planned and written
// from. Every id and placement is checked on the engine's own chart.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { uncertainSigns } from '@/lib/sign-range'
import { MAIN_BODIES, mainReadingFacts, omittedBodies, type MainBody } from '@/lib/main-reading/facts'

const chart = calculateDualChart(EXAMPLE_BIRTH)
const facts = mainReadingFacts(chart)
const by = (b: MainBody) => facts.find(x => x.body === b)!
const ids = (b: MainBody) => by(b).facts.map(f => f.id)
const text = (id: string) => facts.flatMap(b => b.facts).find(f => f.id === id)?.text ?? ''

describe('mainReadingFacts, birth time known', () => {
  it('gives nine bodies in the fixed order', () => {
    expect(facts.map(x => x.body)).toEqual([...MAIN_BODIES])
    expect(omittedBodies(chart)).toEqual([])
  })
  it('holds both signs and says when they are the same', () => {
    expect(by('moon').signs).toEqual({ tropical: 'Cancer', sidereal: 'Gemini' })
    expect(by('asc').signs).toEqual({ tropical: 'Taurus', sidereal: 'Aries' })
    expect(by('moon').held).toBe(false)
    expect(by('sun').held).toBe(true)
  })
  it('gives each relationship an id in its own chart', () => {
    expect(ids('moon')).toEqual(expect.arrayContaining([
      'moon.t.sign', 'moon.s.sign', 'moon.t.house', 'moon.t.condition', 'moon.s.ruler',
      'moon.t.opposition-uranus', 'moon.t.opposition-neptune', 'moon.t.trine-pluto', 'moon.s.conjunction-ketu']))
    expect(ids('mercury')).toEqual(expect.arrayContaining(['mercury.t.sextile-saturn', 'mercury.s.drishti-saturn']))
    expect(ids('mars')).toEqual(expect.arrayContaining(['mars.t.conjunction-saturn', 'mars.t.square-pluto', 'mars.s.rules']))
  })
  it('lists a body\'s closest aspect first', () => {
    const aspects = by('moon').facts.filter(f => f.kind === 'aspect').map(f => f.id)
    expect(aspects[0]).toBe('moon.t.opposition-neptune')
  })
  it('names the ruler and where it is, and a ruler of the rising sign', () => {
    expect(text('sun.t.ruler')).toMatch(/Jupiter.*Virgo/)
    expect(text('sun.s.ruler')).toMatch(/Jupiter.*Leo/)
    expect(text('moon.t.ruler')).toMatch(/no other planet/)
    expect(text('mars.s.rules')).toMatch(/rising sign/)
  })
  it('names what each fact contains, for the wrong-placement check', () => {
    const f = by('sun').facts.find(x => x.id === 'sun.t.ruler')!
    expect(f.names).toEqual(expect.arrayContaining(['Jupiter', 'Virgo']))
    expect(by('moon').facts.find(x => x.id === 'moon.t.house')!.names).toContain('3rd house')
  })
  it('gives one relationship the same pair from both sides', () => {
    const a = by('mars').facts.find(f => f.id === 'mars.t.conjunction-saturn')!
    const b = by('saturn').facts.find(f => f.id === 'saturn.t.conjunction-mars')!
    expect(a.pair).toBe('tropical:Mars|Saturn')
    expect(b.pair).toBe(a.pair)
  })
  it('sets the length: 400 for the three most divergent, 340 for the rest, 200 for a held sign', () => {
    expect(by('moon').targetWords).toBe(400)
    expect(by('mercury').targetWords).toBe(340)
    expect(by('sun').targetWords).toBe(200)
    expect(facts.filter(b => b.targetWords === 400)).toHaveLength(3)
  })
  it('keeps each chart to its own technique, and shows no working', () => {
    const all = facts.flatMap(b => b.facts)
    expect(all.length).toBeGreaterThan(60)
    for (const f of all.filter(x => x.frame === 'sidereal')) {
      expect(f.text).not.toMatch(/Uranus|Neptune|Pluto|domicile|detriment|peregrine|\bin fall\b/i)
    }
    for (const f of all) expect(f.text).not.toMatch(/\d°|\borb\b|applying|separating/i)
    expect(new Set(all.map(f => f.id)).size).toBe(all.length)
  })
})

describe('mainReadingFacts, no birth time', () => {
  const unknown = (day: number) => calculateDualChart({ ...EXAMPLE_BIRTH, day, hour: 12, minute: 0, birthTimeUnknown: true })
  // Two dates found by the engine itself: one where the Moon keeps both signs all day, one where it doesn't.
  const days = Array.from({ length: 28 }, (_, i) => i + 1)
  const moonFixed = (d: number) => !uncertainSigns(unknown(d)).some(u => u.name === 'Moon')
  const fixed = unknown(days.find(moonFixed)!)
  const moving = unknown(days.find(d => !moonFixed(d))!)

  it('has no rising sign, no house and no house ruler', () => {
    const f = mainReadingFacts(fixed)
    expect(f.map(x => x.body)).not.toContain('asc')
    expect(f.flatMap(x => x.facts).some(x => x.kind === 'house' || x.kind === 'rules')).toBe(false)
    for (const x of f.flatMap(y => y.facts)) expect(x.text).not.toMatch(/house|rising/i)
  })
  it('leaves out a planet whose sign the date does not fix, everywhere', () => {
    expect(omittedBodies(moving)).toEqual(['moon'])
    const f = mainReadingFacts(moving)
    expect(f.map(x => x.body)).not.toContain('moon')
    for (const x of f.flatMap(y => y.facts).filter(y => y.kind !== 'ruler')) expect(x.names).not.toContain('Moon')
  })
  it('keeps the Moon when both its signs hold all day', () => {
    expect(omittedBodies(fixed)).toEqual([])
    expect(mainReadingFacts(fixed).map(x => x.body)).toContain('moon')
  })
})
