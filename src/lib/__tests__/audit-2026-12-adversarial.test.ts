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
    expect(emptyConcordanceNotice(c)).toMatch(/^## One Sign, Two Readings\n\nIn your chart, none of the bodies compared here/)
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
  // P0-7, Kay's ruling (December 2026): the Ascendant is the eastern horizon
  // point. Checked by independent spherical astronomy, not against the engine's
  // own formula: from the returned longitude, the point's altitude must be 0
  // and its hour angle east of the meridian. Times are UT (timezone 0); angles
  // are computed in UT.
  const D2R = Math.PI / 180
  const horizonCheck = (lat: number, lon: number, y: number, mo: number, d: number, h: number, mi: number) => {
    const c = calculateDualChart({ year: y, month: mo, day: d, hour: h, minute: mi, latitude: lat, longitude: lon, timezone: 0 })
    const jd = Date.UTC(y, mo - 1, d, h, mi) / 86_400_000 + 2440587.5
    const T = (jd - 2451545) / 36525
    const lst = (((280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T + lon) % 360) + 360) % 360
    const eps = (23.4397 - 0.013 * T) * D2R
    const l = c.tropical.ascendant * D2R
    const ra = Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l))
    const dec = Math.asin(Math.sin(l) * Math.sin(eps))
    const H = lst * D2R - ra
    const alt = Math.asin(Math.sin(lat * D2R) * Math.sin(dec) + Math.cos(lat * D2R) * Math.cos(dec) * Math.cos(H)) / D2R
    return { alt, east: Math.sin(H) < 0, polar: c.polarAscendant === true }
  }
  for (const lat of [67, 69.65, 70, 75, -70]) {
    it(`the Ascendant is the eastern horizon point at ${lat}° across a whole day`, () => {
      for (let m = 0; m < 24 * 60; m += 10) {
        const r = horizonCheck(lat, 18.96, 2000, 3, 21, Math.floor(m / 60), m % 60)
        expect(Math.abs(r.alt), `${lat}° ${m} min`).toBeLessThan(0.01)
        expect(r.east, `${lat}° ${m} min`).toBe(true)
        expect(r.polar).toBe(true)
      }
    })
  }
  it('control: at 60° the Ascendant is east too, and the birth is not flagged polar', () => {
    for (let m = 0; m < 24 * 60; m += 30) {
      const r = horizonCheck(60, 18.96, 2000, 3, 21, Math.floor(m / 60), m % 60)
      expect(Math.abs(r.alt)).toBeLessThan(0.01)
      expect(r.east).toBe(true)
      expect(r.polar).toBe(false)
    }
  })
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
