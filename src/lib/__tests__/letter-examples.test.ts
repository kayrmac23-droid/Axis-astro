// The letter writer's two worked examples (lib/letter/examples.ts). Every chart
// fact either passage states is checked here against the engine-computed chart,
// claim by claim: the sentence that makes the claim must be in the passage, and
// the chart must bear it out. An edit to either passage that adds a fact without
// a row here, or a change to the engine that falsifies one, fails the build.
import { describe, it, expect } from 'vitest'
import { calculateDualChart, type PlanetPosition } from '@/lib/astro-calc'
import { computeVimshottariDasha, detectMajorYogas, drishtiHouses, jyotishSignStatus, lordshipsOf, neechaBhangaConditions, frameDignityLabel, dispositorChain } from '@/lib/interpretation-engine'
import { buildLetterContext } from '@/lib/letter/plan'
import {
  EXAMPLE_BIRTH, EXAMPLE_NOW, EXAMPLE_TROPICAL_THEME, EXAMPLE_SIDEREAL_CHAPTER, LETTER_EXAMPLES, LETTER_EXAMPLE_PLACEMENTS,
} from '@/lib/letter/examples'
import { detectWorkingLeaks, detectAntithesisTic, scanSectionRules } from '@/lib/reading-rule-scan'
import { countWords, detectBannedPhrasings, detectRescuePhrasings, detectBannedOpeners } from '@/lib/reading-quality-gate'
import { SCENE_EXEMPLAR } from '@/lib/prompts'

const chart = calculateDualChart(EXAMPLE_BIRTH)
const trop = chart.tropical
const sid = chart.sidereal
const p = (c: typeof trop, name: string): PlanetPosition => {
  const x = c.planets.find(q => q.name === name)
  if (!x) throw new Error(`no ${name}`)
  return x
}
const TROP_CTX = buildLetterContext(chart, 'tropical', { now: EXAMPLE_NOW })
const SID_CTX = buildLetterContext(chart, 'sidereal', { now: EXAMPLE_NOW })
const oppositeSign = (a: PlanetPosition, b: PlanetPosition) => (a.signIndex + 6) % 12 === b.signIndex
const trineSign = (a: PlanetPosition, b: PlanetPosition) => [4, 8].includes((b.signIndex - a.signIndex + 12) % 12)
// Whole-sign drishti: does `from` cast a drishti on the house `to` occupies?
const castsDrishti = (from: PlanetPosition, to: PlanetPosition) =>
  drishtiHouses(from.name, from.house).some(d => d.house === to.house)
const signOf = (c: typeof trop, house: number) => {
  const asc = c.planets.length ? Math.floor(c.ascendant / 30) : 0
  return (asc + house - 1) % 12
}
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']

describe('the example chart is the SCENE_EXEMPLAR chart', () => {
  it('is Perth, 14 Mar 1992', () => {
    expect(EXAMPLE_BIRTH).toMatchObject({ year: 1992, month: 3, day: 14, tzName: 'Australia/Perth' })
    expect(SCENE_EXEMPLAR).toMatch(/Mercury in Aries, House 12/)
  })
  it('reproduces the placements SCENE_EXEMPLAR states at the pinned minute', () => {
    expect(p(trop, 'Mercury')).toMatchObject({ sign: 'Aries', house: 12 })
    expect(p(trop, 'Mars')).toMatchObject({ sign: 'Aquarius', house: 10 })
    expect(p(trop, 'Saturn')).toMatchObject({ house: 10 })
    expect(trop.ascendantSign).toBe('Taurus')
  })
})

type Fact = { claim: string; holds: () => boolean }

describe('Example A: every Tropical fact is true of the chart', () => {
  const moon = p(trop, 'Moon')
  const facts: Fact[] = [
    { claim: 'Your Moon is at home in Cancer', holds: () => moon.sign === 'Cancer' && /domicile/i.test(frameDignityLabel('tropical', 'Moon', 'Cancer')) },
    // "no other planet leans on it": in the dispositor tree no other planet traces back to the Moon.
    { claim: 'no other planet in your chart leans on it', holds: () =>
        trop.planets.filter(q => q.name !== 'Moon' && !['Uranus', 'Neptune', 'Pluto', 'Rahu', 'Ketu'].includes(q.name))
          .every(q => !dispositorChain(trop, q.name).chain.includes('Moon'))
        && /Moon \(own sign\): no other planet traces back to it/.test(TROP_CTX) },
    { claim: 'it sits in your third house', holds: () => moon.house === 3 },
    { claim: 'Neptune and Uranus sit opposite your Moon', holds: () =>
        oppositeSign(moon, p(trop, 'Neptune')) && oppositeSign(moon, p(trop, 'Uranus'))
        && /Moon opposition Neptune/.test(TROP_CTX) && /Moon opposition Uranus/.test(TROP_CTX) },
    { claim: 'Pluto, trine your Moon from your seventh house', holds: () =>
        p(trop, 'Pluto').house === 7 && trineSign(moon, p(trop, 'Pluto')) && /Moon trine Pluto/.test(TROP_CTX) },
  ]
  for (const f of facts) {
    it(f.claim, () => {
      expect(EXAMPLE_TROPICAL_THEME.replace(/\s+/g, ' ')).toContain(f.claim)
      expect(f.holds()).toBe(true)
    })
  }
})

describe('Example B: every Sidereal fact is true of the chart', () => {
  const dasha = computeVimshottariDasha(chart, EXAMPLE_NOW)!
  const mercury = p(sid, 'Mercury')
  const moon = p(sid, 'Moon')
  const facts: Fact[] = [
    { claim: "You are in Mercury's mahadasha, which runs until September 2036", holds: () => dasha.mahadasha === 'Mercury' && dasha.mahaDashaEndDate === '2036-09' },
    { claim: "the Moon's sub-period, from October 2026 to March 2028", holds: () =>
        dasha.antardasha === 'Moon' && dasha.antarDashaStartDate === '2026-10' && dasha.antarDashaEndDate === '2028-03' },
    { claim: 'Mercury is debilitated in Pisces in your twelfth house, sitting with the Sun', holds: () =>
        mercury.sign === 'Pisces' && mercury.house === 12 && /debilitated/.test(jyotishSignStatus(mercury))
        && p(sid, 'Sun').signIndex === mercury.signIndex },
    { claim: "Saturn's drishti from your tenth presses on it", holds: () => p(sid, 'Saturn').house === 10 && castsDrishti(p(sid, 'Saturn'), mercury) },
    { claim: 'Mercury, lord of Virgo, its own sign of exaltation, stands in a kendra from your Moon', holds: () =>
        neechaBhangaConditions(sid, mercury).some(c => /Virgo/.test(c) && /kendra from the Moon/.test(c))
        && [0, 3, 6, 9].includes((mercury.signIndex - moon.signIndex + 12) % 12) },
    { claim: 'Mercury is also lord of your sixth, placed in your twelfth, and that is a Harsha yoga', holds: () =>
        lordshipsOf(sid, 'Mercury').includes(6) && mercury.house === 12 && detectMajorYogas(sid).some(y => /^Harsha Yoga/.test(y)) },
    { claim: "The Moon sits in Gemini, a guest in Mercury's own sign", holds: () => moon.sign === 'Gemini' && /friend/.test(jyotishSignStatus(moon)) },
    { claim: 'As lord of your fourth living in your third beside Ketu', holds: () =>
        lordshipsOf(sid, 'Moon').includes(4) && moon.house === 3 && p(sid, 'Ketu').signIndex === moon.signIndex },
    { claim: 'Its drishti falls on Rahu in your ninth', holds: () => p(sid, 'Rahu').house === 9 && castsDrishti(moon, p(sid, 'Rahu')) },
    { claim: "The Moon is in Punarvasu, Aditi's nakshatra", holds: () => moon.nakshatra === 'Punarvasu' && /presided over by Aditi/.test(SID_CTX) },
  ]
  for (const f of facts) {
    it(f.claim, () => {
      expect(EXAMPLE_SIDEREAL_CHAPTER.replace(/\s+/g, ' ')).toContain(f.claim)
      expect(f.holds()).toBe(true)
    })
  }

  it('the chapter is read clear of a sub-period boundary, so it carries no TRANSITION flag', () => {
    expect(dasha.daysSinceAntarStart).toBeGreaterThan(60)
    expect(dasha.daysToAntarEnd).toBeGreaterThan(60)
  })

  it('the house lordships the chapter relies on come from the Aries Lagna', () => {
    expect(SIGNS[signOf(sid, 6)]).toBe('Virgo')
    expect(SIGNS[signOf(sid, 4)]).toBe('Cancer')
  })
})

describe('LETTER_EXAMPLE_PLACEMENTS matches the chart', () => {
  for (const { frame, body, sign } of LETTER_EXAMPLE_PLACEMENTS) {
    it(`${frame} ${body} in ${sign}`, () => expect(p(chart[frame], body).sign).toBe(sign))
  }
})

describe('both examples obey the rules they teach', () => {
  const cases = [
    ['Example A', EXAMPLE_TROPICAL_THEME, 'tropical'],
    ['Example B', EXAMPLE_SIDEREAL_CHAPTER, 'sidereal'],
  ] as const
  for (const [name, text, frame] of cases) {
    it(`${name} is about 250 words`, () => {
      const w = countWords(text)
      expect(w).toBeGreaterThanOrEqual(225)
      expect(w).toBeLessThanOrEqual(275)
    })
    it(`${name} returns zero working leaks`, () => expect(detectWorkingLeaks(text)).toEqual([]))
    it(`${name} returns zero rule-scan, antithesis and banned-phrase findings`, () => {
      expect(scanSectionRules(text, { frame })).toEqual([])
      expect(detectAntithesisTic(text)).toEqual([])
      expect(detectBannedPhrasings(text)).toEqual([])
      expect(detectRescuePhrasings(text)).toEqual([])
      expect(detectBannedOpeners(text)).toEqual([])
    })
    it(`${name} opens on a plain-language "## " heading`, () => expect(text).toMatch(/^## [A-Z][a-z]+(?: [A-Za-z]+)+\n\n/))
  }

  it('the writer receives both fenced, with the method line outside the fence', () => {
    expect(LETTER_EXAMPLES.match(/<worked_example>/g)).toHaveLength(2)
    expect(LETTER_EXAMPLES.match(/<\/worked_example>/g)).toHaveLength(2)
    const outside = LETTER_EXAMPLES.split('<worked_example>')[0]
    expect(outside).toMatch(/Take the method, leave the facts/)
    expect(LETTER_EXAMPLES).toContain(EXAMPLE_TROPICAL_THEME)
    expect(LETTER_EXAMPLES).toContain(EXAMPLE_SIDEREAL_CHAPTER)
  })
})
