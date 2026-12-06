// Audit 2026-12, P0-3: with no birth time, a body that changes sign during the
// birth day has no single sign. Pinned on real dates (computed, 1990-03, London).
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { uncertainSigns, formatSignUncertainBlock } from '@/lib/sign-range'
import { buildInterpretationContext, buildDivergencePlan } from '@/lib/interpretation-engine'
import { checkNumericFacts, checkUncertainSignAsserted } from '@/lib/reading-fact-check'
import { emptyConcordanceNotice } from '@/lib/concordance-notice'
import { unknownTimeAngleNotice } from '@/lib/unknown-time-notice'

const at = (day: number, known = false) => calculateDualChart({
  year: 1990, month: 3, day, hour: known ? 9 : 12, minute: 0, latitude: 51.5, longitude: -0.1, timezone: 0, birthTimeUnknown: !known,
})

describe('sign range over the birth day', () => {
  it('finds the Moon crossing and its minute, per frame', () => {
    expect(uncertainSigns(at(1))).toEqual([{ name: 'Moon', frame: 'tropical', signs: ['Aries', 'Taurus'], crossesAt: '01:43' }])
    // Interpolated, so "about": a minute-by-minute bisection put this one at 17:04.
    expect(uncertainSigns(at(2))).toEqual([{ name: 'Moon', frame: 'sidereal', signs: ['Aries', 'Taurus'], crossesAt: '17:06' }])
    expect(uncertainSigns(at(6))).toEqual([])
  })
  it('finds every body, not only the Moon (1990-03-03: Moon, Mercury, Venus, Mars)', () => {
    expect(uncertainSigns(at(3)).map(u => `${u.name}/${u.frame}`)).toEqual(['Moon/tropical', 'Mercury/tropical', 'Venus/tropical', 'Mars/sidereal'])
  })
  it('is empty when the birth time is known', () => {
    expect(uncertainSigns(at(1, true))).toEqual([])
  })
})

describe('context and plan', () => {
  it('the Tropical Moon context names both signs and forbids asserting either', () => {
    const ctx = buildInterpretationContext(at(1), 'tropical', 'moon')
    expect(ctx).toContain('• Moon (Tropical): Aries or Taurus — Aries before about 01:43 local time, Taurus after.')
    expect(ctx).toContain("Never state either sign as the reader's")
    expect(ctx).not.toContain('which are accurate')
  })
  it('a Sidereal-only crossing is not shown to the Tropical frame', () => {
    expect(buildInterpretationContext(at(2), 'tropical', 'moon')).not.toContain('SIGN UNCERTAIN WITHOUT A BIRTH TIME')
    expect(buildInterpretationContext(at(2), 'sidereal', 'moon')).toContain('• Moon (Sidereal): Aries or Taurus')
    expect(formatSignUncertainBlock(at(2), ['tropical'])).toBe('')
  })
  it('the plan neither concords nor diverges an uncertain body, and names it as a limitation', () => {
    const plan = buildDivergencePlan(at(1))
    expect(plan.allocation.agree).not.toContain('C-MOON')
    expect(plan.candidates.map(c => c.subject)).not.toContain('Moon')
    expect(plan.evidence.find(e => e.id === 'U-MOON')?.summary).toMatch(/^SIGN UNCERTAIN: with no birth time, Moon is Tropical Aries or Taurus/)
  })
  it('an uncertain body gives no Sidereal relationship from its noon sign (PR #283 review)', () => {
    // 1990-03-03: Mars changes Sidereal sign during the day. At noon it shares
    // Capricorn with Rahu and aspects Ketu; both ended or began at the crossing.
    const ids = buildDivergencePlan(at(3)).evidence.map(e => e.id).filter(id => id.startsWith('J-'))
    expect(ids.some(id => id.includes('MARS'))).toBe(false)
    // Control: with the time known, the same day's Sidereal relationships stay.
    expect(buildDivergencePlan(at(3, true)).evidence.some(e => e.id.startsWith('J-'))).toBe(true)
  })
  it('the empty-Concordance notice says which body was left out', () => {
    const n = emptyConcordanceNotice(at(3))
    expect(n).toContain('apart from the Moon, Mercury, Venus and Mars')
    expect(n).toContain('change sign during the birth day')
  })
  it('the angle notice no longer calls every sign accurate', () => {
    expect(unknownTimeAngleNotice('ascendant')).not.toMatch(/do not depend on birth time and remain accurate/)
    expect(unknownTimeAngleNotice('ascendant')).toMatch(/The Moon is the exception/)
  })
})

describe('fact check: uncertain-sign-asserted', () => {
  const ctx = buildInterpretationContext(at(1), 'tropical', 'moon')
  it('flags a heading or sentence that picks one sign', () => {
    expect(checkUncertainSignAsserted('### Moon in Taurus\n\nYou feel it in your body first.', ctx).map(f => f.match)).toEqual(['Moon in Taurus'])
    expect(checkUncertainSignAsserted('Your Aries Moon wants it now, and you act.', ctx).map(f => f.severity)).toEqual(['hard'])
    expect(checkNumericFacts('Your Aries Moon wants it now, and you act.', ctx).map(f => f.check)).toContain('uncertain-sign-asserted')
  })
  it('false-positive controls', () => {
    expect(checkUncertainSignAsserted('Your Moon is in Aries or Taurus, and you feel it fast either way.', ctx)).toEqual([])
    expect(checkUncertainSignAsserted('If you were born after 01:43 your Moon is in Taurus, and you settle slowly.', ctx)).toEqual([])
    expect(checkUncertainSignAsserted('Your Sun in Pisces softens the edges, and you notice.', ctx)).toEqual([])
    // A known-time chart has no SIGN UNCERTAIN block: the check is off.
    expect(checkUncertainSignAsserted('### Moon in Taurus\n\nYou feel it.', buildInterpretationContext(at(1, true), 'tropical', 'moon'))).toEqual([])
  })
})
