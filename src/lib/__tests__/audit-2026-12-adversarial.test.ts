// Audit 2026-12, §3: one fixture per adversarial chart condition, pinned at the
// context level (no API). Each asserts what the engine now emits for the
// condition that broke it. Charts 2 and 3 were found by searching 1985–2005
// Melbourne births (fixed UTC+10, as the audit's harness used).
import { describe, it, expect } from 'vitest'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import { buildInterpretationContext, buildDivergencePlan } from '@/lib/interpretation-engine'
import { buildReadoutRows } from '@/lib/readout'
import { emptyConcordanceNotice } from '@/lib/concordance-notice'

const MEL = { latitude: -37.70, longitude: 145.10, timezone: 10, tzName: 'Australia/Melbourne' }
const B = (y: number, m: number, d: number, h: number, mi: number, unknown = false): BirthData =>
  ({ year: y, month: m, day: d, hour: h, minute: mi, ...MEL, birthTimeUnknown: unknown })

const SIDEREAL_SECTIONS = ['lagna', 'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter_saturn', 'rahu_ketu']
const WESTERN = /\b(?:DETRIMENT|FALL|peregrine|DOMICILE|EXALTATION)\b/
const FIXITY = /least negotiable|fixed across both|quality is unchanged|certainty and weight/i

describe('1. every body and both angles shift (the reference chart)', () => {
  const c = calculateDualChart(B(1999, 7, 23, 23, 45))
  it('the Concordance is a deterministic notice, with nothing to read', () => {
    expect(buildDivergencePlan(c).allocation.agree).toEqual([])
    expect(emptyConcordanceNotice(c)).toMatch(/^## One Sign, Two Readings\n\nNone of the bodies compared here/)
    expect(emptyConcordanceNotice(c)).toContain('That is arithmetic, and it carries no meaning.')
  })
  it('no Sidereal context asks for a matching house to be said, names an outer planet, or uses a Western term', () => {
    for (const s of SIDEREAL_SECTIONS) {
      const ctx = buildInterpretationContext(c, 'sidereal', s)
      expect(ctx, s).not.toMatch(/say so once|House is unchanged/)
      expect(ctx, s).not.toMatch(/\b(?:Uranus|Neptune|Pluto)\b/)
      expect(ctx.split('\n').filter(l => WESTERN.test(l) && !/^FRAME SHIFT|Tropical/.test(l)), s).toEqual([])
    }
  })
  it('the readout\'s Sidereal column carries no Western label', () => {
    for (const r of buildReadoutRows(c)) expect(r.sDignity ?? '', r.name).not.toMatch(/fall|detriment|domicile|peregrine/i)
  })
})

describe('2. late-degree bodies hold their sign while the Ascendant shifts (1985-01-28 06:00)', () => {
  const c = calculateDualChart(B(1985, 1, 28, 6, 0))
  const plan = buildDivergencePlan(c)
  it('each held sign is read twice, with no fixity claim, and its house change is a divergence', () => {
    const held = plan.evidence.filter(e => e.kind === 'concordance')
    expect(held.length).toBeGreaterThanOrEqual(5)
    for (const e of held) {
      expect(e.summary).toMatch(/SIGN HELD: \w+ sits in \w+ in both frames — one sign, read twice/)
      expect(e.summary).not.toMatch(FIXITY)
    }
    expect(plan.candidates.some(cand => cand.reasons.some(r => /house changes \(H\d+ → H\d+\), sign held/.test(r)))).toBe(true)
  })
  it('the plan and the Sidereal Saturn section give Saturn the same Jyotish status', () => {
    const satPlan = buildInterpretationContext(c, 'synthesis', 'agree').match(/Sidereal Saturn: Scorpio [^;]*?\[([^\]]+)\]/)?.[1]
    expect(satPlan).toBe("enemy's sign")
    expect(buildInterpretationContext(c, 'sidereal', 'jupiter_saturn')).toContain("enemy's sign")
  })
})

describe('3. the Ascendant holds, the planets shift (1985-02-07 04:00)', () => {
  const c = calculateDualChart(B(1985, 2, 7, 4, 0))
  const plan = buildDivergencePlan(c)
  it('a held body\'s matching house is arithmetic, not part of the concordance', () => {
    const sat = plan.evidence.find(e => e.id === 'C-SATURN')!
    expect(sat.summary).toMatch(/The matching house number \(H\d+\) is arithmetic — the Ascendant kept its sign too — and carries no meaning/)
    expect(sat.summary).not.toMatch(/FULL CONCORDANCE|sign, dignity and house/)
  })
  it('a condition change names each frame in its own scheme', () => {
    const venus = plan.candidates.find(cand => cand.subject === 'Venus')
    const reason = venus?.reasons.find(r => r.startsWith('condition changes'))
    if (reason) expect(reason).toMatch(/Tropical [A-Z]+ → Sidereal (?:exalted|debilitated|moolatrikona|own sign|friend's sign|neutral sign|enemy's sign)\)/)
  })
})

describe('4. latitude above the polar circle (Tromsø 69.65°N)', () => {
  // P0-7 is not fixed in this branch: which horizon point counts as the
  // Ascendant at polar latitudes is a convention for Kay to ratify (see the PR).
  it.todo('the Ascendant is the eastern horizon point at 67–75°N across all RAMC (after the ruling)')
})

describe('5. unknown birth time on the reference date', () => {
  const c = calculateDualChart(B(1999, 7, 23, 12, 0, true))
  it('the Sun and Moon change sign during the day and are neither concorded nor ranked', () => {
    const plan = buildDivergencePlan(c)
    for (const body of ['Sun', 'Moon']) {
      expect(plan.allocation.agree, body).not.toContain(`C-${body.toUpperCase()}`)
      expect(plan.candidates.map(cand => cand.subject), body).not.toContain(body)
      expect(plan.evidence.find(e => e.id === `U-${body.toUpperCase()}`)?.summary, body).toMatch(/^SIGN UNCERTAIN/)
    }
  })
  it('the context names both signs and no longer calls every sign accurate', () => {
    const ctx = buildInterpretationContext(c, 'tropical', 'sun')
    expect(ctx).toMatch(/• Sun \(Tropical\): Cancer or Leo — Cancer before about \d\d:\d\d local time, Leo after\./)
    expect(ctx).not.toContain('which are accurate')
  })
})
