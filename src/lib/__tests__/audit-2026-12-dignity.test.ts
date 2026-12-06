// Audit 2026-12, class C + D (P0-1, P1-8): one dignity scheme per frame.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildInterpretationContext, formatEliteChartBlock, buildDivergencePlan, jyotishStatusShort, conditionTier } from '@/lib/interpretation-engine'
import { buildReadoutRows } from '@/lib/readout'
import { scanSectionRules } from '@/lib/reading-rule-scan'

// The reference chart: every body and both angles change sign.
const KAY = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.70, longitude: 145.10, timezone: 10, tzName: 'Australia/Melbourne' }
const chart = calculateDualChart(KAY)
const WESTERN = /\b(?:DETRIMENT|FALL|peregrine|DOMICILE|EXALTATION|Domicile|Detriment|Peregrine)\b/

describe('Sidereal context carries Jyotish sign status only', () => {
  for (const body of ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter_saturn']) {
    it(`sidereal/${body} has no Western dignity term`, () => {
      const ctx = `${formatEliteChartBlock(chart.sidereal, 'sidereal')}\n${buildInterpretationContext(chart, 'sidereal', body)}`
      const hit = ctx.split('\n').find(l => WESTERN.test(l) && !/^FRAME SHIFT|Tropical/.test(l))
      expect(hit).toBeUndefined()
    })
  }
  it('states the Sidereal Sun as a friend\'s sign and its ruler as debilitated', () => {
    const ctx = buildInterpretationContext(chart, 'sidereal', 'sun')
    expect(ctx).toMatch(/JYOTISH SIGN STATUS: friend's sign/)
    expect(ctx).toMatch(/Moon in Scorpio H9 \(R\)? ?\[debilitated\]|Moon in Scorpio H9 \[debilitated\]/)
    expect(ctx).not.toMatch(/^DIGNITY:/m)
  })
  it('keeps the Western DIGNITY line in the Tropical frame', () => {
    expect(buildInterpretationContext(chart, 'tropical', 'sun')).toMatch(/^DIGNITY: DOMICILE/m)
  })
})

describe('Divergence plan states each frame in its own vocabulary', () => {
  const plan = buildInterpretationContext(chart, 'synthesis', 'diverge')
  it('labels the Sidereal Sun, Venus and Mars with Jyotish status', () => {
    expect(plan).toMatch(/Sidereal Sun: Cancer [^;]*\[friend's sign\]/)
    expect(plan).toMatch(/Sidereal Venus: Leo [^;]*\[enemy's sign\]/)
    expect(plan).toMatch(/Sidereal Mars: Libra [^;]*\[neutral sign\]/)
    expect(plan).toMatch(/Sidereal Moon: Scorpio [^;]*\[debilitated\]/)
  })
  it('never writes a Western term on a Sidereal placement', () => {
    for (const m of Array.from(plan.matchAll(/Sidereal \w+: [^;]*?\[([^\]]+)\]/g))) expect(m[1]).not.toMatch(WESTERN)
  })
  it('ranks a condition change by comparable tier, naming both frames', () => {
    const mars = buildDivergencePlan(chart).candidates.find(c => c.subject === 'Mars')!
    expect(mars.reasons.join(' ')).toMatch(/condition changes \(Tropical DOMICILE → Sidereal neutral sign\)/)
  })
})

describe('jyotishStatusShort / conditionTier', () => {
  it('reads the Jyotish table', () => {
    expect(jyotishStatusShort('Moon', 'Scorpio')).toBe('debilitated')
    expect(jyotishStatusShort('Sun', 'Leo', 10)).toBe('moolatrikona')
    expect(jyotishStatusShort('Sun', 'Leo', 25)).toBe('own sign')
    expect(jyotishStatusShort('Mars', 'Libra')).toBe('neutral sign')
    expect(jyotishStatusShort('Pluto', 'Scorpio')).toBe('not a graha')
  })
  it('puts both schemes on one tier scale', () => {
    expect(conditionTier('DOMICILE')).toBe('strong')
    expect(conditionTier('own sign')).toBe('strong')
    expect(conditionTier('debilitated')).toBe('weak')
    expect(conditionTier("friend's sign")).toBe('neutral')
    expect(conditionTier('not a graha')).toBe('unscored')
  })
})

describe('Readout Sidereal column', () => {
  const rows = buildReadoutRows(chart)
  const s = (n: string) => rows.find(r => r.name === n)!.sDignity
  it('shows Jyotish status, never the Western table', () => {
    expect(s('MOON')).toBe('debilitated')
    expect(s('MARS')).toBe('')        // neutral sign: unmarked, not "detriment"
    expect(s('SATURN')).toBe('debilitated')
    expect(s('PLUTO')).toBe('')
  })
})

describe('scan: western-dignity-in-sidereal', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'western-dignity-in-sidereal')
  it('flags the reference reading\'s Sidereal Mars line (hard)', () => {
    const f = find("You act on your own terms. In Western terms it's detriment, though, and that is what you feel.", 'sidereal')
    expect(f.map(x => x.severity)).toEqual(['hard'])
  })
  it('flags an explicitly Sidereal Divergence sentence (hard) and a carried one (doctrine)', () => {
    const f = find('In the Sidereal chart Mars falls to Libra, in detriment. Its ruler is Venus, peregrine in Leo.', 'synthesis')
    expect(f.map(x => x.severity)).toEqual(['hard', 'doctrine'])
  })
  it('false-positive controls', () => {
    expect(find('Mercury falls in Pushya, and you think in long loops.', 'sidereal')).toEqual([])
    expect(find('Tropically Mars is in its own sign, its domicile, so they move first.', 'synthesis')).toEqual([])
    expect(find('You meet the fall of a plan with a shrug.', 'sidereal')).toEqual([])
    expect(find('The Sun is in its detriment here, so you test your light.', 'tropical')).toEqual([])
  })
  it('a back-reference to the Tropical reading is doctrine; "in Western terms" stays hard (PR #283 review)', () => {
    expect(find("Where the Tropical chart called this Venus peregrine, here you have it in a friend's sign.", 'sidereal').map(x => x.severity)).toEqual(['doctrine'])
    expect(find("Unlike the Tropical reading, in Western terms it's a hard place, and you feel it.", 'sidereal').map(x => x.severity)).toEqual(['hard'])
  })
})

describe('scan: Jyotish technique only (D)', () => {
  const find = (t: string, frame: string, rule: string) => scanSectionRules(t, { frame }).filter(f => f.rule === rule)
  it('outer-graha: flags Uranus/Neptune/Pluto in the Sidereal account', () => {
    expect(find('Pluto sits in your 4th, so you guard the house.', 'sidereal', 'outer-graha').map(x => x.severity)).toEqual(['hard'])
    expect(find('Sidereally the Moon is in Scorpio. Neptune dissolves the edges.', 'synthesis', 'outer-graha').map(x => x.severity)).toEqual(['doctrine'])
  })
  it('outer-graha: false-positive controls', () => {
    expect(find('Tropically Pluto squares the Sun, so they push.', 'synthesis', 'outer-graha')).toEqual([])
    expect(find('You have a Plutonian streak, and you know it.', 'sidereal', 'outer-graha')).toEqual([])
    expect(find('Pluto sits in your 4th, so you guard the house.', 'tropical', 'outer-graha')).toEqual([])
  })
  it('outer-graha: a back-reference to the Tropical reading is doctrine, not hard (PR #283 review)', () => {
    expect(find('The Pluto square you met in the Tropical reading has no counterpart here; you read Saturn by its lord instead.', 'sidereal', 'outer-graha').map(x => x.severity)).toEqual(['doctrine'])
  })
  it('western-aspect-in-sidereal: flags degree aspects (hard) and graha-to-graha squares (doctrine)', () => {
    expect(find('Venus sextiles Saturn, and you keep promises.', 'sidereal', 'western-aspect-in-sidereal').map(x => x.severity)).toEqual(['hard'])
    expect(find('The Moon meets Mars at a 3° orb, so you flare fast.', 'sidereal', 'western-aspect-in-sidereal').map(x => x.severity)).toEqual(['hard'])
    expect(find('Your Moon squares Saturn, so you brace.', 'sidereal', 'western-aspect-in-sidereal').map(x => x.severity)).toEqual(['doctrine'])
  })
  it('western-aspect-in-sidereal: false-positive controls', () => {
    expect(find('You square up to it, the way Mars in the 10th would.', 'sidereal', 'western-aspect-in-sidereal')).toEqual([])
    expect(find('You meet opposition from family, and Saturn casts its 7th-sign drishti on the Moon.', 'sidereal', 'western-aspect-in-sidereal')).toEqual([])
    expect(find('Jupiter rules the trine houses, so you learn by teaching.', 'sidereal', 'western-aspect-in-sidereal')).toEqual([])
    expect(find('The Sun and Mercury sit 4° apart in Cancer, so you think aloud.', 'sidereal', 'western-aspect-in-sidereal')).toEqual([])
    expect(find('Venus sextiles Saturn, and you keep promises.', 'tropical', 'western-aspect-in-sidereal')).toEqual([])
  })
  it('cross-frame-aspect: flags one relationship claimed for both frames', () => {
    expect(find('The Moon–Saturn square survives the ayanamsa, so it holds.', 'synthesis', 'cross-frame-aspect').map(x => x.severity)).toEqual(['hard'])
    expect(find('In both frames the conjunction of Sun and Mercury stays.', 'synthesis', 'cross-frame-aspect').map(x => x.severity)).toEqual(['hard'])
  })
  it('cross-frame-aspect: false-positive controls', () => {
    expect(find('In both frames the Sun keeps its house, which is arithmetic. Tropically it squares Saturn and the reading turns on that.', 'synthesis', 'cross-frame-aspect')).toEqual([])
    expect(find('Tropically the Moon squares Saturn. Sidereally Saturn casts its 10th-sign drishti on the Moon.', 'synthesis', 'cross-frame-aspect')).toEqual([])
    expect(find('The square survives the ayanamsa.', 'sidereal', 'cross-frame-aspect')).toEqual([])
  })
})

describe('scan: house-match-interpreted (E)', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'house-match-interpreted')
  it('flags a matching house given weight (hard) and a bare mention (doctrine)', () => {
    expect(find('Sidereally your Moon keeps its house, so this part of you is the anchor.', 'sidereal').map(x => x.severity)).toEqual(['hard'])
    expect(find('Mars stays in the 10th house in both frames, a stable point in the chart.', 'synthesis').map(x => x.severity)).toEqual(['hard'])
    expect(find('In both charts her Sun stays in the same house.', 'synthesis').map(x => x.severity)).toEqual(['doctrine'])
    expect(find('Your Venus keeps its house across the frames, and you feel that.', 'tropical').map(x => x.severity)).toEqual(['doctrine'])
  })
  it('false-positive controls', () => {
    expect(find('Venus and Mars share the same house, so you love and fight in one room.', 'tropical')).toEqual([])
    expect(find('In both frames Mars keeps its house, which is arithmetic, so it says nothing.', 'synthesis')).toEqual([])
    expect(find('You keep the house tidy because Saturn sits on your 4th.', 'sidereal')).toEqual([])
    expect(find('Sidereally the Moon moves from the 4th house to the 3rd.', 'synthesis')).toEqual([])
  })
})

describe('scan: global-fixity-claim (B)', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'global-fixity-claim')
  it('flags agreement made into certainty', () => {
    // Headings are skipped; the sentence is caught.
    expect(find('## Where the Chart Is Least Negotiable\n\nHer Venus is the least negotiable part of her, and you can see it.', 'synthesis').map(x => x.severity)).toEqual(['hard'])
    expect(find('This is fixed ground for her, and you would feel it.', 'synthesis').map(x => x.severity)).toEqual(['hard'])
    expect(find('Both frameworks confirm it, so she can rely on it.', 'synthesis').map(x => x.severity)).toEqual(['hard'])
    expect(find('Both charts agree on Leo, and you meet it twice.', 'synthesis').map(x => x.severity)).toEqual(['doctrine'])
  })
  it('false-positive controls', () => {
    expect(find('Taurus is a fixed sign, and you hold your ground.', 'tropical')).toEqual([])
    expect(find('Her Moon sits in Leo in both frames, read twice, and the readings land far apart.', 'synthesis')).toEqual([])
    expect(find('You negotiate hard because Mars sits in Libra.', 'sidereal')).toEqual([])
    // Ordinary words in single-frame prose (PR #283 review).
    expect(find('You treat your own time as non-negotiable, and you say so before anyone asks.', 'tropical')).toEqual([])
    expect(find('Saturn in Capricorn is the bedrock you build on when you feel the floor give.', 'tropical')).toEqual([])
    expect(find('Your boundaries are non-negotiable because Mars rules your Lagna.', 'sidereal')).toEqual([])
  })
  it('the same words count in a single-frame section when the sentence compares the frames', () => {
    expect(find('Your Venus is the bedrock in both frames, so you lean on it.', 'tropical').map(x => x.severity)).toEqual(['hard'])
  })
})

describe('rescue family, extended (F, P1-5)', () => {
  it('catches the reference reading\'s rescue lines', async () => {
    const { detectBannedPhrasings } = await import('@/lib/reading-quality-gate')
    expect(detectBannedPhrasings('The capacity you undervalue sits in the same place.')).toContain('you undervalue')
    expect(detectBannedPhrasings('Because it comes so easily you barely count it as a skill.')).toContain('barely count it as')
    expect(detectBannedPhrasings('You also tend to discount what you give in those same conversations.')).toContain('discount what you give')
    expect(detectBannedPhrasings('What the arrangement gives them is that they seldom mistake a mood for a decision.')).toContain('what the arrangement gives')
  })
  it('false-positive controls', async () => {
    const { detectBannedPhrasings } = await import('@/lib/reading-quality-gate')
    expect(detectBannedPhrasings('You count every cost before you commit, because Saturn sits on your Moon.')).toEqual([])
    expect(detectBannedPhrasings('The arrangement of the houses puts Mars in your 10th.')).toEqual([])
    expect(detectBannedPhrasings('You give a discount to no one, Mars in Capricorn.')).toEqual([])
  })
  it('the generation prompt carries none of them (CLAUDE.md prompt rule 3)', async () => {
    const { SHARED_RULES, BANNED_RESCUE_PHRASINGS } = await import('@/lib/prompts')
    for (const p of BANNED_RESCUE_PHRASINGS) expect(SHARED_RULES.toLowerCase()).not.toContain(p)
  })
})

describe('scan: dasha-forecast (G)', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'dasha-forecast')
  it('flags the reference reading\'s present-tense forecasts', () => {
    for (const t of [
      "You're in a long Ketu period that runs until 2030, and it already brings forward a loosening of attachments.",
      "The Ketu period running until 2030 is loosening the faiths you've held longest.",
      "Rahu's sub-period from September 2026 makes that restlessness inside shared commitments sharper now, and you feel it.",
      "From September 2026 until October 2027 Rahu's stretch inside it turns the freed energy towards your fifth house.",
    ]) expect(find(t, 'sidereal').map(x => x.severity), t).toEqual(['hard'])
  })
  it('false-positive controls', () => {
    expect(find("You're in the Ketu mahadasha until 2030, with the Rahu sub-period running from September 2026.", 'sidereal')).toEqual([])
    expect(find('Mars in your 10th turns anger into work, and you rarely rest.', 'sidereal')).toEqual([])
    expect(find('Your Moon sits in Ashwini, ruled by Ketu, the planet whose period you are in until 2030.', 'sidereal')).toEqual([])
    expect(find('Rahu\'s sub-period brings a change, you think.', 'tropical')).toEqual([])
    // "turns" with no direction or object is not a forecast (PR #283 review).
    expect(find('You are in your Saturn period, which turns on duty.', 'sidereal')).toEqual([])
  })
  it('"turns X into Y" is still a forecast (PR #284 review)', () => {
    expect(find("Rahu's sub-period turns work into obligation, and you feel it.", 'sidereal').map(x => x.severity)).toEqual(['hard'])
    expect(find('The Saturn period is turning duty towards your fourth house, and you feel it.', 'sidereal').map(x => x.severity)).toEqual(['hard'])
  })
})

describe('scan: undecidable-ending (P0-5, P1-9)', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'undecidable-ending')
  it('flags both reference Tension endings (soft)', () => {
    expect(find("They can't settle whether they acted or were acted upon, and you see it in them.", 'synthesis').map(x => x.severity)).toEqual(['soft'])
    expect(find("So they can't tell whether they gave it or it was taken from them, and you see it in them.", 'synthesis').map(x => x.severity)).toEqual(['soft'])
    expect(find('There is no way to know which account is right, and you feel that.', 'synthesis').map(x => x.severity)).toEqual(['soft'])
  })
  it('false-positive controls', () => {
    expect(find('They tell you exactly what they want, and the Sidereal Moon in Scorpio sharpens it.', 'synthesis')).toEqual([])
    expect(find("You can't tell whether it's Tuesday, and Mercury is in your 3rd.", 'tropical')).toEqual([])
    expect(find('They know which way they lean before they speak, and you see it.', 'synthesis')).toEqual([])
  })
})

describe('fact check: count-claim (I, P0-4)', () => {
  it('flags the reference reading\'s count and checks numbers against the named tally', async () => {
    const { checkCountClaims } = await import('@/lib/reading-fact-check')
    const ctx = buildInterpretationContext(chart, 'tropical', 'overview')
    const fixed = Number(ctx.match(/MODALITIES, of the seven traditional planets and the Ascendant \(8; [^)]*\): .*Fixed (\d+)/)?.[1])
    expect(fixed).toBe(5)
    const sev = (t: string) => checkCountClaims(t, ctx).map(f => f.severity)
    // P0-4 verbatim: the number is right for the 8 points, false for "placements".
    expect(sev('Five of your placements are in fixed signs and none of the personal planets is in an air sign, so you hold on.')).toEqual(['hard'])
    expect(sev('Six planets sit in fixed signs, so you hold on.')).toEqual(['hard'])
    expect(sev('Five planets sit in fixed signs, so you hold on.')).toEqual(['soft'])
    expect(sev('Five of the seven traditional planets sit in fixed signs, so you hold on.')).toEqual([])
    // Read as a reader reads it: five planets plus the Ascendant, and this
    // Ascendant (Aries) is cardinal.
    expect(sev('Five of the seven traditional planets and the Ascendant sit in fixed signs, so you hold on.')).toEqual(['hard'])
  })
  it('a count of planets is checked against the planets, not the tally with the Ascendant (PR #283 review)', async () => {
    const { checkCountClaims } = await import('@/lib/reading-fact-check')
    const ctx = buildInterpretationContext(chart, 'tropical', 'overview')
    // Aries rising: Fire 4 (Sun, Moon, Mercury, Ascendant) — three planets.
    expect(ctx).toMatch(/Fire 4 \(Sun, Moon, Mercury, Ascendant\)/)
    const sev = (t: string) => checkCountClaims(t, ctx).map(f => f.severity)
    expect(sev('Three traditional planets are in fire signs, so you move first.')).toEqual([])
    expect(sev('Four traditional planets are in fire signs, so you move first.')).toEqual(['hard'])
    // "N planets and the Ascendant" is N planets plus the Ascendant, never N of eight.
    expect(sev('Four of the seven traditional planets and the Ascendant are in fire signs, so you move first.')).toEqual(['hard'])
    expect(sev('Three planets and the Ascendant are in fire signs, so you move first.')).toEqual([])
    expect(sev('Three traditional planets are in fire signs, and so is the Ascendant, so you move first.')).toEqual([])
    expect(sev('Four of your placements are in fire signs, so you move first.')).toEqual(['hard'])
  })
  it('the wording the context recommends is checked too (PR #283 review)', async () => {
    const { checkCountClaims } = await import('@/lib/reading-fact-check')
    const ctx = buildInterpretationContext(chart, 'tropical', 'overview')
    const sev = (t: string) => checkCountClaims(t, ctx).map(f => f.severity)
    // Fixed 5 (Sun, Mercury, Mars, Jupiter, Saturn); Fire 4 with the Ascendant, 3 without.
    expect(sev('Six of the seven traditional planets and the Ascendant sit in fixed signs, so you hold on.')).toEqual(['hard'])
    expect(sev('Five of the seven traditional planets sit in fixed signs, so you hold on.')).toEqual([])
    expect(sev('Three of the seven traditional planets and the Ascendant are in fire signs, so you move first.')).toEqual([])
    expect(sev('Two of the seven traditional planets and the Ascendant are in fire signs, so you move first.')).toEqual(['hard'])
    expect(sev('Three of the seven traditional planets are in fire signs, so you move first.')).toEqual([])
    expect(sev('Four of the seven traditional planets are in fire signs, so you move first.')).toEqual(['hard'])
  })
  it('false-positive controls', async () => {
    const { checkCountClaims } = await import('@/lib/reading-fact-check')
    const ctx = buildInterpretationContext(chart, 'tropical', 'overview')
    expect(checkCountClaims('Two of your planets sit in Leo, and you shine.', ctx)).toEqual([])
    expect(checkCountClaims('Your Moon is in a fixed sign, so you hold on.', ctx)).toEqual([])
    expect(checkCountClaims('Two personal planets sit in fire, and you move fast.', ctx)).toEqual([])
    // No tally in the context (a planet section): the check is off.
    expect(checkCountClaims('Six planets sit in fixed signs, so you hold on.', buildInterpretationContext(chart, 'tropical', 'sun'))).toEqual([])
  })
})

describe('scan: house-match-interpreted on the reference reading\'s wording (E)', () => {
  const find = (t: string, frame: string) => scanSectionRules(t, { frame }).filter(f => f.rule === 'house-match-interpreted').map(f => f.severity)
  it('flags the match and its interpretation in the next sentence (hard)', () => {
    expect(find('It stays in your fifth house in both charts. So the same arena of romance, creativity, play and children is lit here, and you feel it.', 'sidereal')).toEqual(['hard'])
    expect(find('The Moon moves from Sagittarius to Scorpio and stays in the ninth house in both charts. So the arena of belief and teaching holds steady for them.', 'synthesis')).toEqual(['hard'])
  })
  it('flags a bare mention (doctrine)', () => {
    expect(find('In the Sidereal chart Mars falls to Libra in the same eighth house, and they act.', 'synthesis')).toEqual(['doctrine'])
    expect(find('Both stay in the same houses as before, the fifth and the eleventh, and you feel it.', 'sidereal')).toEqual(['doctrine'])
  })
  it('false-positive controls', () => {
    expect(find('Sidereally the Moon moves from the ninth house to the eighth, and you feel it.', 'synthesis')).toEqual([])
    expect(find('Venus and Mars share the same house, so you love and fight in one room.', 'tropical')).toEqual([])
  })
})

describe('reference Closing line (D + E)', () => {
  it('flags "the sextile … in both frames" as a cross-frame aspect and a house match', () => {
    const f = scanSectionRules('Sidereally Venus sits in Leo, and the sextile between Venus and Mars ties desire to the sixth house in both frames, so they keep working.', { frame: 'synthesis' })
    expect(f.filter(x => x.rule === 'cross-frame-aspect').map(x => x.severity)).toEqual(['hard'])
    expect(f.filter(x => x.rule === 'house-match-interpreted').length).toBe(1)
  })
})
