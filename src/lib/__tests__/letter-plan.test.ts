// The letter's analysis pass (lib/letter/*). Every validation rule is pinned on
// hand-written fixture plans for the reference chart. No model calls: the one
// test that drives buildLetterPlan uses a stub client.

import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import {
  buildLetterContext, buildLetterPlan, extractJson, letterPlanCacheKey, LetterPlanError, LETTER_PROMPT_VERSION,
  type SiderealPlan, type TropicalPlan,
} from '@/lib/letter/plan'
import { LETTER_ANALYSIS_INSTRUCTIONS } from '@/lib/letter/analysis-prompt'
import { listContextAspects, normalizeForQuote, parseLedgerAspect, validatePlan } from '@/lib/letter/validate-plan'
import { createHash } from 'node:crypto'
import { makeCacheKey, READING_PROMPT_VERSION } from '@/lib/reading-cache'
import { SHARED_RULES, TROPICAL_SYSTEM_PROMPT, SIDEREAL_SYSTEM_PROMPT } from '@/lib/prompts'

// The reference chart (Kay, Epping, 23 Jul 1999 23:45 AEST).
const KAY: BirthData = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const kay = calculateDualChart(KAY)
// Ketu mahadasha until 2030-10; Rahu antardasha from 2026-09 until 2027-10.
const NOW = Date.UTC(2026, 11, 9)
const TROP_CTX = buildLetterContext(kay, 'tropical', { now: NOW })
const SID_CTX  = buildLetterContext(kay, 'sidereal', { now: NOW })

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const vTrop = (plan: unknown, context = TROP_CTX) => validatePlan(plan, { chartData: kay, frame: 'tropical', context, now: NOW })
const vSid  = (plan: unknown, chartData = kay, context = SID_CTX) => validatePlan(plan, { chartData, frame: 'sidereal', context, now: NOW })

// Every major aspect the reference chart's Tropical context lists, tightest
// first. Pinned: if the engine rewords an aspect format, listContextAspects
// stops seeing it and this list shrinks.
const REF_ASPECTS = [
  'Mercury trine Moon', 'Jupiter square Neptune', 'Saturn square Uranus', 'Moon square Venus', 'Jupiter trine Venus',
  'Mars square Mercury', 'Jupiter square Mercury', 'Moon sextile Neptune', 'Mercury opposition Neptune', 'Rahu opposition Uranus',
  'Moon conjunction Pluto', 'Mercury trine Pluto', 'Ascendant sextile Uranus', 'Neptune opposition Sun', 'Jupiter square Sun',
  'Mars sextile Venus', 'Rahu square Saturn', 'Pluto square Venus', 'Jupiter opposition Mars', 'Mars square Neptune',
  'Moon trine Sun', 'Mercury conjunction Sun', 'Pluto trine Rahu', 'Mars square Rahu',
  // wide
  'Mars square Sun', 'Pluto trine Sun', 'Moon trine Rahu', 'Mercury conjunction Rahu',
]
const WIDE = new Set(REF_ASPECTS.slice(-4))

const theme = (id: string, title: string, evidence: string[]) => ({
  id, title,
  claim: `A claim for ${title.toLowerCase()}.`,
  contrast: 'Someone with a neighbouring chart would say this is untrue of them.',
  gift: 'What the pattern gives.',
  cost: 'What it costs, as far as the evidence establishes.',
  image: 'A kettle left to boil on the back of the stove.',
  evidence,
})

const TROPICAL: TropicalPlan = {
  frame: 'tropical',
  centralSentence: 'You run on a steady centre that everything else answers to, with a second will that answers to nobody.',
  shape: [
    { structure: 'Every chain of rulers but one ends on the dignified Sun.', evidence: ['Sun (own sign): rules directly (in its sign): Mercury', 'Sun in Leo H5 [Domicile ✓]'] },
    { structure: 'The chart ruler disposes only itself.', evidence: ['CHART RULER CHAIN: Aries rising → Mars in Scorpio H8 [Domicile ✓]; the chain ends on Mars, in its own sign.', "Mars (own sign): no other planet traces back to it"] },
  ],
  themes: [
    theme('centre', 'The steady centre', ['Sun: Leo 0°17\' · House 5 · Domicile ✓ · direct']),
    theme('second-will', 'A will that answers to no one', ['Mars: Scorpio 7°19\' · House 8 · Domicile ✓ · direct']),
    theme('quick-mind', 'Thinking at the speed of feeling', ['Moon trine Mercury (orb 0°, tight', 'Mercury square Mars (orb 1.9°, tight']),
    theme('exacting-care', 'Care measured to the gram', ['DEBILITATED: Venus in Virgo H6 [Fall].']),
  ],
  aspectLedger: REF_ASPECTS.map((aspect, i) => ({ aspect, owner: WIDE.has(aspect) ? 'none' : ['centre', 'second-will', 'quick-mind', 'exacting-care'][i % 4] })),
}

const SIDEREAL: SiderealPlan = {
  frame: 'sidereal',
  centralSentence: 'You hold your worth in your own hands and keep it there.',
  lagnaLord: {
    lord: 'Jupiter',
    condition: "In a friend's sign in the 2nd house, receiving nothing.",
    carries: 'The whole person is staked on what they can earn and keep.',
    evidence: ["LAGNA LORD: Ascendant Pisces · Ruler: Jupiter · Jupiter in House 2, Aries, friend's sign"],
  },
  themes: [
    theme('worth', 'Worth kept close', ["Jupiter: Aries 9°27' · House 2 · friend's sign"]),
    theme('feeling', 'Feeling held under pressure', ['JYOTISH SIGN STATUS: debilitated (neecha) in Scorpio', "Venus, lord of Moon's exaltation sign Taurus, is in a kendra from the Moon (Leo, H6)"]),
    theme('crowded-room', 'A crowded room of the heart', ["Sun: Cancer 6°26' · House 5 · friend's sign", "Rahu: Cancer 19°09' · House 5"]),
  ],
  indications: {
    direction: 'tilt',
    toward: 'toward effort over ease',
    summary: 'The strongest indications lean on effort: a debilitated Moon and Saturn against a well-placed Lagna lord and the same-sign conjunction in the 5th.',
    evidence: ["Saturn: Aries 22°08' · House 2 · debilitated", 'Sarala Yoga (a Viparita Raja Yoga)'],
  },
  nakshatraImage: { nakshatra: 'Anuradha', of: 'Moon', image: 'A friendship kept through a hard winter.', evidence: ['Nakshatra: Anuradha Pada 3'] },
  chapter: {
    mahadasha:  { lord: 'Ketu', until: '2030-10', natalCondition: 'In the 11th, unscored as a node.', rules: [], occupies: 11 },
    antardasha: { lord: 'Rahu', from: '2026-09', until: '2027-10', natalCondition: 'In the 5th, sharing the sign with the Sun and Mercury.', rules: [], occupies: 5 },
    foreground: 'What you make for the pleasure of it, and who you make it with, stands in the foreground.',
    question: 'What do you want for yourself once nobody is counting?',
    evidence: ['Mahadasha: Ketu (until 2030-10)', 'Antardasha: Rahu (from 2026-09 until 2027-10)'],
  },
}

// ── The context and its aspects ─────────────────────────────────────────────

describe('the context a plan is built from', () => {
  it('is the frame chart block plus every section of the frame', () => {
    expect(TROP_CTX).toMatch(/^TROPICAL CHART/)
    for (const s of ['overview', 'sun', 'moon', 'ascendant', 'mercury', 'venus', 'mars', 'jupiter_saturn', 'rahu_ketu']) expect(TROP_CTX).toContain(`CONTEXT — tropical/${s}`)
    expect(SID_CTX).toMatch(/^SIDEREAL CHART/)
    expect(SID_CTX).toContain('Antardasha: Rahu (from 2026-09 until 2027-10)')
  })

  it('lists every major aspect the Tropical context names, once, with its orb class', () => {
    const listed = listContextAspects(TROP_CTX)
    expect(listed.map(a => `${a.bodies[0]} ${a.type} ${a.bodies[1]}`)).toEqual(REF_ASPECTS)
    expect(listed.filter(a => a.orbClass === 'wide').map(a => `${a.bodies[0]} ${a.type} ${a.bodies[1]}`)).toEqual(Array.from(WIDE))
  })

  it('finds no aspects in the Sidereal context', () => {
    expect(listContextAspects(SID_CTX)).toEqual([])
  })

  it('parses a ledger aspect in any of the engine\'s spellings, order-free', () => {
    expect(parseLedgerAspect('Mercury trine Moon')).toBe(parseLedgerAspect('Moon trine Mercury'))
    expect(parseLedgerAspect('Sun opposite Neptune')).toBe(parseLedgerAspect('Neptune opposition Sun'))
    expect(parseLedgerAspect('Ascendant ⚹ Uranus')).toBe(parseLedgerAspect('Uranus sextile Ascendant'))
    expect(parseLedgerAspect('the Moon and Mercury')).toBeNull()
  })
})

// ── Valid plans ─────────────────────────────────────────────────────────────

describe('a valid plan passes', () => {
  it('Tropical', () => expect(vTrop(TROPICAL)).toEqual([]))
  it('Sidereal', () => expect(vSid(SIDEREAL)).toEqual([]))
  it('Sidereal, with the Lagna\'s nakshatra (Revati) as the image', () => {
    const p = clone(SIDEREAL)
    p.nakshatraImage = { nakshatra: 'Revati', of: 'Lagna', image: 'A shepherd counting in the dark.', evidence: ["Ascendant: Pisces 24°12'"] }
    expect(vSid(p)).toEqual([])
  })
  it('the plan is read from a reply with a code fence around it', () => {
    expect(vTrop(extractJson('```json\n' + JSON.stringify(TROPICAL) + '\n```'))).toEqual([])
  })
})

// ── Theme count ─────────────────────────────────────────────────────────────

describe('3 or 4 themes per frame', () => {
  it('fails on 2', () => {
    const p = clone(TROPICAL); p.themes = p.themes.slice(0, 2)
    p.aspectLedger = p.aspectLedger.map(e => ({ ...e, owner: e.owner === 'none' ? 'none' : 'centre' }))
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/themes has 2 entries; it needs 3 or 4/))
  })
  it('fails on 5', () => {
    const p = clone(SIDEREAL)
    for (let i = 0, n = 5 - p.themes.length; i < n; i++) p.themes.push({ ...p.themes[0], id: `extra-${i}` })
    expect(vSid(p)).toContainEqual(expect.stringMatching(/themes has 5 entries/))
  })
  it('fails on a repeated theme id', () => {
    const p = clone(TROPICAL); p.themes[1].id = 'centre'
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/"centre" is used by another theme/))
  })
})

// ── Evidence ────────────────────────────────────────────────────────────────

describe('every evidence string appears in the context it was built from', () => {
  it('fails on an invented placement', () => {
    const p = clone(TROPICAL); p.themes[0].evidence = ['Sun: Aries 0°17\' · House 1 · Exalted']
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/themes\[0\]\.evidence\[0\].*does not appear in the context/))
  })
  it('fails on an invented degree', () => {
    const p = clone(SIDEREAL); p.lagnaLord!.evidence = ["Jupiter: Aries 19°27' · House 2"]
    expect(vSid(p)).toContainEqual(expect.stringMatching(/lagnaLord\.evidence\[0\].*does not appear/))
  })
  it('fails on an invented aspect quoted as evidence', () => {
    const p = clone(TROPICAL); p.shape[0].evidence = ['Sun trine Saturn (orb 1°, tight']
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/shape\[0\]\.evidence\[0\].*does not appear/))
  })
  it('fails on evidence from the other frame', () => {
    const p = clone(SIDEREAL); p.themes[0].evidence = ['Sun in Leo H5 [Domicile ✓]']
    expect(vSid(p)).toContainEqual(expect.stringMatching(/themes\[0\]\.evidence\[0\].*does not appear/))
  })
  it('fails on an empty or a fragment-length list', () => {
    const p = clone(TROPICAL); p.themes[0].evidence = []; p.themes[1].evidence = ['Sun']
    const f = vTrop(p)
    expect(f).toContainEqual(expect.stringMatching(/themes\[0\]\.evidence has no evidence/))
    expect(f).toContainEqual(expect.stringMatching(/themes\[1\]\.evidence\[0\] "Sun" is too short/))
  })
  it('ignores whitespace, case and typographic quotes', () => {
    expect(normalizeForQuote('Jupiter  in House 2,\nAries, FRIEND’S sign')).toBe("jupiter in house 2, aries, friend's sign")
    const p = clone(SIDEREAL); p.lagnaLord!.evidence = ['jupiter in house 2,  Aries, friend’s sign']
    expect(vSid(p)).toEqual([])
  })
})

// ── The Tropical aspect ledger ──────────────────────────────────────────────

describe('the Tropical ledger covers every major aspect, each owned by a theme that exists', () => {
  it('fails when an aspect is missing, and names it', () => {
    const p = clone(TROPICAL); p.aspectLedger = p.aspectLedger.filter(e => e.aspect !== 'Saturn square Uranus')
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/aspectLedger is missing 1 aspect\(s\) the context lists: Saturn square Uranus/))
  })
  it('fails on an aspect the context does not list', () => {
    const p = clone(TROPICAL); p.aspectLedger.push({ aspect: 'Sun trine Saturn', owner: 'centre' })
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/"Sun trine Saturn" is not an aspect the context lists/))
  })
  it('fails on an owner that is not a theme', () => {
    const p = clone(TROPICAL); p.aspectLedger[0].owner = 'ghost'
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/names the owner "ghost", which is not a theme id/))
  })
  it('fails on an aspect listed twice', () => {
    const p = clone(TROPICAL); p.aspectLedger.push({ aspect: 'Moon trine Mercury', owner: 'centre' })
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/listed twice/))
  })
  it('fails when a tight or close aspect is left to "none"', () => {
    const p = clone(TROPICAL); p.aspectLedger[0].owner = 'none'
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/"Mercury trine Moon" is tight; a tight or close aspect belongs to a theme/))
  })
  it('allows "none" for a moderate aspect the plan leaves out', () => {
    const moderate = TROPICAL.aspectLedger.findIndex(e => e.aspect === 'Moon trine Sun')
    expect(moderate).toBeGreaterThanOrEqual(0)
    const p = clone(TROPICAL); p.aspectLedger[moderate].owner = 'none'
    expect(vTrop(p)).toEqual([])
  })
  it('allows "none" for a generational aspect between two outer planets', () => {
    const ctx = `${TROP_CTX}\n  Uranus conjunction Neptune (orb 1.2°, tight, separating, Uranus H11, Neptune H11)`
    const p = clone(TROPICAL); p.aspectLedger.push({ aspect: 'Uranus conjunction Neptune', owner: 'none' })
    expect(vTrop(p, ctx)).toEqual([])
    expect(vTrop(TROPICAL, ctx)).toContainEqual(expect.stringMatching(/missing 1 aspect\(s\).*Neptune conjunction Uranus/))
  })
  it('fails on an aspect written in a form it cannot read', () => {
    const p = clone(TROPICAL); p.aspectLedger[0].aspect = 'the Moon and Mercury together'
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/is not written as/))
  })
})

// ── Jyotish technique only ──────────────────────────────────────────────────

describe('the Sidereal plan uses no Western aspect, orb, Tropical dignity or outer planet', () => {
  const failsWith = (mutate: (p: SiderealPlan) => void, re: RegExp) => {
    const p = clone(SIDEREAL); mutate(p)
    expect(vSid(p)).toContainEqual(expect.stringMatching(re))
  }
  it('fails on a Western aspect name', () => {
    failsWith(p => { p.themes[0].claim = 'Saturn squares the Moon, and that is the knot.' }, /themes\[0\]\.claim uses a Western aspect name \("squares"\)/)
    failsWith(p => { p.indications.summary = 'A trine between the lords carries it.' }, /indications\.summary uses a Western aspect name \("trine"\)/)
    failsWith(p => { p.themes[1].image = 'An opposition across the table.' }, /uses a Western aspect name \("opposition"\)/)
  })
  it('fails on an orb word', () => {
    failsWith(p => { p.lagnaLord!.condition = 'Within a tight orb of Saturn.' }, /lagnaLord\.condition uses an orb word \("orb"\)/)
    failsWith(p => { p.themes[2].claim = 'The applying contact matters most.' }, /uses an orb word \("applying"\)/)
  })
  it('fails on domicile, detriment, fall or peregrine', () => {
    for (const w of ['domicile', 'detriment', 'fall', 'peregrine']) {
      failsWith(p => { p.themes[0].gift = `The lord in its ${w} still gives.` }, new RegExp(`uses a Tropical dignity term \\("${w}"\\)`))
    }
  })
  it('fails on an outer planet', () => {
    failsWith(p => { p.themes[0].claim = 'Pluto presses on the Moon.' }, /uses an outer planet \(not a graha\) \("Pluto"\)/)
  })
  it('allows the same-sign conjunction, which is Jyotish technique', () => {
    const p = clone(SIDEREAL); p.themes[2].claim = 'The same-sign conjunction of the Sun, Mercury and Rahu crowds the 5th.'
    expect(vSid(p)).toEqual([])
  })
  it('does not apply the Sidereal vocabulary to the Tropical plan', () => {
    const p = clone(TROPICAL); p.themes[0].claim = 'Mercury squares Mars and the Sun is in its domicile.'
    expect(vTrop(p)).toEqual([])
  })
})

// ── The chapter ─────────────────────────────────────────────────────────────

describe('the chapter equals computeVimshottariDasha', () => {
  const failsWith = (mutate: (p: SiderealPlan) => void, re: RegExp) => {
    const p = clone(SIDEREAL); mutate(p)
    expect(vSid(p)).toContainEqual(expect.stringMatching(re))
  }
  it('fails on a changed date', () => {
    failsWith(p => { p.chapter!.mahadasha.until = '2030-11' }, /chapter\.mahadasha\.until is "2030-11"; the engine gives "2030-10"/)
    failsWith(p => { p.chapter!.antardasha.from = 'September 2026' }, /chapter\.antardasha\.from is "September 2026"; the engine gives "2026-09"/)
    failsWith(p => { p.chapter!.antardasha.until = '2027-09' }, /antardasha\.until.*"2027-10"/)
  })
  it('fails on the wrong lord', () => {
    failsWith(p => { p.chapter!.antardasha.lord = 'Venus' }, /chapter\.antardasha\.lord is "Venus"; the engine gives Rahu/)
  })
  it('fails on houses the lord does not rule or occupy', () => {
    failsWith(p => { p.chapter!.mahadasha.rules = [12] }, /chapter\.mahadasha\.rules is \[12\]; Ketu rules \[\]/)
    failsWith(p => { p.chapter!.antardasha.occupies = 6 }, /chapter\.antardasha\.occupies is 6; Rahu is in house 5/)
  })
  it('fails when the chapter is missing', () => {
    failsWith(p => { p.chapter = null }, /chapter is missing/)
  })
  it('must be null when the birth time is unknown (no dasha)', () => {
    const noTime = calculateDualChart({ ...KAY, birthTimeUnknown: true })
    const ctx = buildLetterContext(noTime, 'sidereal', { now: NOW })
    const p = clone(SIDEREAL); p.lagnaLord = null; p.nakshatraImage = null
    p.themes.forEach(t => { t.evidence = ['JYOTISH SIGN STATUS'] })
    p.indications.evidence = ['JYOTISH SIGN STATUS']
    expect(vSid(p, noTime, ctx)).toContainEqual(expect.stringMatching(/chapter must be null/))
    p.chapter = null
    expect(vSid(p, noTime, ctx).filter(f => /chapter/.test(f))).toEqual([])
  })
})

describe('the Lagna lord and the nakshatra image are the chart\'s', () => {
  it('fails on the wrong Lagna lord', () => {
    const p = clone(SIDEREAL); p.lagnaLord!.lord = 'Mars'
    expect(vSid(p)).toContainEqual(expect.stringMatching(/lagnaLord\.lord is "Mars"; the Lagna lord is Jupiter/))
  })
  it('fails on a nakshatra that is neither the Moon\'s nor the Lagna\'s', () => {
    const p = clone(SIDEREAL); p.nakshatraImage!.nakshatra = 'Pushya'
    expect(vSid(p)).toContainEqual(expect.stringMatching(/nakshatraImage names Pushya for the Moon; the Moon's nakshatra is Anuradha/))
  })
  it('fails on an indications direction outside same/tilt', () => {
    const p = clone(SIDEREAL); (p.indications as { direction: string }).direction = 'mixed'
    expect(vSid(p)).toContainEqual(expect.stringMatching(/indications\.direction is "mixed"/))
  })
})

// ── Theme titles ────────────────────────────────────────────────────────────

describe('no theme title names a planet, sign, house or aspect', () => {
  for (const [title, word] of [
    ['The Saturn in you', 'Saturn'], ['A lunar tide', 'lunar'], ['Leo pride', 'Leo'], ['Simha fire', 'Simha'],
    ['The fifth house of play', 'house'], ['Life in H8', 'H8'], ['Rising to the Ascendant', 'Ascendant'],
    ['A square peg', 'square'], ['Trines everywhere', 'Trines'], ['The Rahu hunger', 'Rahu'],
  ] as const) {
    it(`fails on "${title}"`, () => {
      const p = clone(TROPICAL); p.themes[0].title = title
      expect(vTrop(p)).toContainEqual(expect.stringContaining(`names "${word}"`))
    })
  }
  it('passes plain words, including words that contain a planet name', () => {
    const p = clone(TROPICAL); p.themes[0].title = 'A honeymoon with sunlight'
    expect(vTrop(p)).toEqual([])
  })
})

// ── Inter-system vocabulary ─────────────────────────────────────────────────

describe('no banned inter-system vocabulary (the live scans)', () => {
  it('fails on a smoke-detector term used of the two frames', () => {
    const p = clone(SIDEREAL); p.centralSentence = 'Here the Tropical and Sidereal charts reconcile.'
    expect(vSid(p)).toContainEqual(expect.stringMatching(/centralSentence uses banned inter-system vocabulary: reconcile/))
  })
  it('fails on a LAW claim', () => {
    const p = clone(TROPICAL); p.themes[0].claim = 'This gives you the complete picture.'
    expect(vTrop(p)).toContainEqual(expect.stringMatching(/themes\[0\]\.claim uses banned inter-system vocabulary: the complete picture/))
  })
  it('fails on a hierarchy phrasing', () => {
    const p = clone(SIDEREAL); p.themes[1].contrast = 'This is the real self.'
    expect(vSid(p)).toContainEqual(expect.stringMatching(/uses banned inter-system vocabulary: "the real self"/))
  })
  it('leaves an ordinary use alone (no frame named in the sentence)', () => {
    const p = clone(TROPICAL); p.themes[0].gift = 'You resolve quarrels quickly.'
    expect(vTrop(p)).toEqual([])
  })
})

describe('frame', () => {
  it('fails when the plan names the other frame', () => {
    expect(vTrop({ ...clone(TROPICAL), frame: 'sidereal' })).toContainEqual(expect.stringMatching(/frame is "sidereal"; this is the tropical plan/))
  })
  it('fails on something that is not an object', () => {
    expect(vTrop([])).toEqual(['the plan is not a JSON object'])
  })
})

// ── buildLetterPlan: one call, one retry naming the failures, then a throw ───

function stubClient(replies: string[]) {
  const calls: Anthropic.MessageStreamParams[] = []
  const client = {
    messages: {
      stream: vi.fn((params: Anthropic.MessageStreamParams) => {
        calls.push(params)
        const text = replies[calls.length - 1] ?? ''
        return { finalMessage: async () => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: null }) }
      }),
    },
  } as unknown as Anthropic
  return { client, calls }
}

describe('buildLetterPlan', () => {
  it('returns a plan that validates on the first call', async () => {
    const { client, calls } = stubClient([JSON.stringify(TROPICAL)])
    await expect(buildLetterPlan(kay, 'tropical', { client, now: NOW, useCache: false })).resolves.toEqual(TROPICAL)
    expect(calls).toHaveLength(1)
    // The generation model, adaptive thinking, no sampling params.
    expect(calls[0]).toMatchObject({ model: 'claude-opus-5-5', thinking: { type: 'adaptive' } })
    expect(calls[0]).not.toHaveProperty('temperature')
    expect(calls[0].system).toEqual([expect.objectContaining({ text: LETTER_ANALYSIS_INSTRUCTIONS.tropical })])
    expect((calls[0].messages[0].content as Anthropic.TextBlockParam[])[0].text).toBe(TROP_CTX)
  })

  it('retries once with the failures named, without the failed reply', async () => {
    const bad = clone(SIDEREAL); bad.chapter!.antardasha.until = '2027-09'
    const badText = JSON.stringify(bad)
    const { client, calls } = stubClient([badText, JSON.stringify(SIDEREAL)])
    await expect(buildLetterPlan(kay, 'sidereal', { client, now: NOW, useCache: false })).resolves.toEqual(SIDEREAL)
    expect(calls).toHaveLength(2)
    const retry = (calls[1].messages[0].content as Anthropic.TextBlockParam[]).map(b => b.text).join('\n')
    expect(retry).toContain('chapter.antardasha.until is "2027-09"; the engine gives "2027-10"')
    expect(retry).not.toContain(badText)
    expect(calls[1].messages).toHaveLength(1)
  })

  it('throws with the failures listed when the retry also fails', async () => {
    const { client, calls } = stubClient(['not json', JSON.stringify({ ...TROPICAL, themes: TROPICAL.themes.slice(0, 2) })])
    const err = await buildLetterPlan(kay, 'tropical', { client, now: NOW, useCache: false }).catch(e => e)
    expect(calls).toHaveLength(2)
    expect(err).toBeInstanceOf(LetterPlanError)
    expect(err.message).toMatch(/themes has 2 entries/)
    expect((err as LetterPlanError).failures.length).toBeGreaterThan(0)
  })
})

// ── Cache key and isolation from the writer ─────────────────────────────────

describe('the plan cache key', () => {
  it('carries the letter version and differs by frame', () => {
    expect(LETTER_PROMPT_VERSION).toBe('letter-v4')
    expect(letterPlanCacheKey(kay, 'tropical', NOW)).toMatch(/^axis:letter-plan:[0-9a-f]{40}$/)
    expect(letterPlanCacheKey(kay, 'tropical', NOW)).not.toBe(letterPlanCacheKey(kay, 'sidereal', NOW))
  })
  it('differs by chart, and by dasha period for the Sidereal frame only', () => {
    const other = calculateDualChart({ ...KAY, minute: 46 })
    expect(letterPlanCacheKey(other, 'tropical', NOW)).not.toBe(letterPlanCacheKey(kay, 'tropical', NOW))
    const nextPeriod = Date.UTC(2027, 11, 1) // past the Rahu antardasha's end (2027-10)
    expect(letterPlanCacheKey(kay, 'sidereal', nextPeriod)).not.toBe(letterPlanCacheKey(kay, 'sidereal', NOW))
    expect(letterPlanCacheKey(kay, 'tropical', nextPeriod)).toBe(letterPlanCacheKey(kay, 'tropical', NOW))
  })
  it('leaves the section cache key unchanged (normalizeBirthForKey refactor)', () => {
    // Pinned before the refactor: a changed hash would orphan every cached section.
    expect(makeCacheKey({ birth: KAY, section: 'tropical', planetSection: 'sun', plutoSource: 'local-meeus', priorDigest: 'x', dasha: '' }))
      .toBe(makeCacheKeyReference())
  })
})

// The pre-refactor makeCacheKey body, inlined, so the test above compares the
// refactored function with the original rather than with itself.
function makeCacheKeyReference(): string {
  const b = KAY
  const normalized = {
    year: b.year, month: b.month, day: b.day,
    hour: b.birthTimeUnknown ? 12 : b.hour, minute: b.birthTimeUnknown ? 0 : b.minute,
    lat: Math.round(b.latitude * 100) / 100, lon: Math.round(b.longitude * 100) / 100, tz: Math.round(b.timezone * 100) / 100,
    birthTimeUnknown: b.birthTimeUnknown === true,
    section: 'tropical', planetSection: 'sun', promptVersion: READING_PROMPT_VERSION,
    ayanamsa: 'lahiri', houseSystem: 'whole-sign', plutoSource: 'local-meeus', plutoLon: '', prior: 'x', dasha: '',
  }
  return 'axis:reading:' + createHash('sha256').update(JSON.stringify(normalized)).digest('hex').slice(0, 40)
}

describe('the analysis instructions', () => {
  it('say what the plan holds with no birth time: no house in evidence, and the Lagna fields null', () => {
    for (const frame of ['tropical', 'sidereal'] as const) {
      expect(LETTER_ANALYSIS_INSTRUCTIONS[frame]).toMatch(/BIRTH TIME UNKNOWN[^\n]*each evidence entry stops before a house number/)
    }
    expect(LETTER_ANALYSIS_INSTRUCTIONS.sidereal).toMatch(/there is no Lagna, and lagnaLord is null/)
    expect(LETTER_ANALYSIS_INSTRUCTIONS.sidereal).toMatch(/With the birth time unknown, nakshatraImage is null/)
  })
  it('state THE LAW without a smoke-detector word (its strings reach the writer)', () => {
    const law = LETTER_ANALYSIS_INSTRUCTIONS.tropical.match(/^LAW\..*$/m)?.[0] ?? ''
    expect(law).toMatch(/same level and at equal weight/)
    expect(law).not.toMatch(/\b(?:resolv|synthes|integrat|merg|reconcil|unif|blend|harmoni|bridg)\w*/i)
  })
})

describe('the analysis instructions never reach the writer', () => {
  it('appear in no generation prompt', () => {
    const marker = 'You are planning a natal reading.'
    for (const prompt of [SHARED_RULES, TROPICAL_SYSTEM_PROMPT, SIDEREAL_SYSTEM_PROMPT]) expect(prompt).not.toContain(marker)
    expect(LETTER_ANALYSIS_INSTRUCTIONS.tropical).toContain(marker)
  })
})
