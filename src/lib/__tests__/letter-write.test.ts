// The letter's writer and route (DOCTRINE: THE READING AS ONE DOCUMENT).
// Pins: the route is invisible without AXIS_LETTER; the writer's prompt carries
// the frame's plan and exact facts, and nothing from SHARED_RULES or the rubric.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest } from 'next/server'
import { calculateDualChart } from '@/lib/astro-calc'
import { SHARED_RULES } from '@/lib/prompts'
import { EVAL_SYSTEM_PROMPT } from '@/lib/reading-quality-gate'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'
import {
  letterSystemBlocks, letterUserBlocks, DIVERGENCE_RULES, letterMaxTokens, letterProseTokens, letterWordBand,
  LETTER_WRITER_EFFORT, LETTER_THINKING_HEADROOM_TOKENS, writeLetterPart,
  normaliseHeadings, headingNormaliser, LETTER_PART_TARGET_WORDS, partShape, earlierPartBlock, readerBlock,
} from '@/lib/letter/write'
import {
  formatWriterFactsBlock, stripOrbWorking, planForWriter, divergenceFactsForWriter, writerFactsFor, stripHouseNumbers,
  trimDivergenceSummary,
} from '@/lib/letter/writer-facts'
import { SYNTHESIS_SYSTEM_PROMPT } from '@/lib/prompts'
import { buildDivergencePlan } from '@/lib/interpretation-engine'
import { THINKING_HEADROOM_TOKENS, EFFORT } from '@/lib/reading-model-config'
import type Anthropic from '@anthropic-ai/sdk'
import type { TropicalPlan, SiderealPlan } from '@/lib/letter/plan'
import { POST } from '@/app/api/letter/route'

const REFERENCE = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}
const dual = calculateDualChart(REFERENCE)

const TROPICAL_PLAN: TropicalPlan = {
  frame: 'tropical',
  centralSentence: 'PLAN-MARKER-CENTRAL: you keep the lamp lit for the house.',
  shape: [{ structure: 'PLAN-MARKER-SHAPE', evidence: [] }],
  themes: [{
    id: 't1', title: 'The Lamp Left On', claim: 'You keep watch.', contrast: 'Not a sleeper.',
    gift: 'Constancy.', cost: 'Fatigue.', image: 'a lamp', evidence: [],
  }],
  aspectLedger: [{ aspect: 'Sun trine Moon', owner: 't1' }],
}
const SIDEREAL_PLAN: SiderealPlan = {
  frame: 'sidereal', centralSentence: 'PLAN-MARKER-SIDEREAL', lagnaLord: null, themes: [],
  indications: { direction: 'same', toward: '', summary: '', evidence: [] },
  nakshatraImage: null, chapter: null,
}

function promptText(blocks: { text: string }[]): string { return blocks.map(b => b.text).join('\n') }

// Every substantial line of a long prompt: a shared line means shared text.
function substantialLines(text: string): string[] {
  return text.split('\n').map(l => l.trim()).filter(l => l.length >= 50)
}

describe('letter writer prompt', () => {
  const system = promptText(letterSystemBlocks())
  const parts = {
    tropical:   promptText(letterUserBlocks({ part: 'tropical', chartData: dual, priorParts: [], plan: TROPICAL_PLAN })),
    sidereal:   promptText(letterUserBlocks({ part: 'sidereal', chartData: dual, priorParts: [{ part: 'tropical', text: 'You read the tropical part.' }], plan: SIDEREAL_PLAN })),
    divergence: promptText(letterUserBlocks({ part: 'divergence', chartData: dual, priorParts: [{ part: 'tropical', text: 'T.' }, { part: 'sidereal', text: 'S.' }] })),
  }

  it('the system is the brief and the examples, nothing else', () => {
    expect(system).toBe(`${LETTER_STYLE_BRIEF}\n\n${LETTER_EXAMPLES}`)
  })

  for (const [part, user] of Object.entries(parts)) {
    it(`${part}: contains no SHARED_RULES text`, () => {
      const whole = `${system}\n${user}`
      const shared = substantialLines(SHARED_RULES).filter(l => whole.includes(l))
      expect(shared).toEqual([])
      expect(whole).not.toContain('THE SCENE REQUIREMENT')
      expect(whole).not.toContain('PROSE FAILURE MODES')
    })

    it(`${part}: contains no rubric text`, () => {
      const whole = `${system}\n${user}`
      const rubric = substantialLines(EVAL_SYSTEM_PROMPT).filter(l => whole.includes(l))
      expect(rubric).toEqual([])
      expect(whole).not.toMatch(/MIN_PASS_AVERAGE|voice_quality|chart_evidence|contradiction_handling/)
    })
  }

  it('tropical: carries the tropical plan and the tropical chart block', () => {
    expect(parts.tropical).toContain('PLAN-MARKER-CENTRAL')
    expect(parts.tropical).toContain('"title": "The Lamp Left On"')
    expect(parts.tropical).toContain('Sun trine Moon')
    expect(parts.tropical).toContain('<chart_facts frame="tropical">')
    expect(parts.tropical).toContain('<plan frame="tropical">')
    expect(parts.tropical).toContain('write 3,000 words')
  })

  it('sidereal: carries the sidereal plan, the parts already written and its target', () => {
    expect(parts.sidereal).toContain('PLAN-MARKER-SIDEREAL')
    expect(parts.sidereal).not.toContain('PLAN-MARKER-CENTRAL')
    expect(parts.sidereal).toContain('You read the tropical part.')
    expect(parts.sidereal).toContain('write 2,800 words')
  })

  it('divergence: carries the divergence evidence and its own rules, and nothing of the section prompt', () => {
    expect(parts.divergence).toContain('<divergence_evidence>\nRANKED DIVERGENCES')
    expect(parts.divergence).toContain(DIVERGENCE_RULES)
    expect(parts.divergence).toContain('write 1,700 words')
    const synthesis = substantialLines(SYNTHESIS_SYSTEM_PROMPT).filter(l => parts.divergence.includes(l))
    expect(synthesis).toEqual([])
    expect(parts.divergence).not.toMatch(/SHARED DIVERGENCE PLAN|SECTION ALLOCATION|PLAN WEIGHT|the Lagna section/)
  })

  it('data sits in tags and the task comes last', () => {
    for (const [part, user] of Object.entries(parts)) {
      expect(user.trimEnd(), part).toMatch(/<\/task>$/)
      expect(user.indexOf('<task>'), part).toBeGreaterThan(user.indexOf('</reader>'))
    }
    expect(parts.sidereal.indexOf('</earlier_part>')).toBeLessThan(parts.sidereal.indexOf('<reader>'))
  })

  it('a frame part without its own plan is refused', () => {
    expect(() => letterUserBlocks({ part: 'tropical', chartData: dual, priorParts: [] })).toThrow()
    expect(() => letterUserBlocks({ part: 'sidereal', chartData: dual, priorParts: [], plan: TROPICAL_PLAN })).toThrow()
  })

  it('targets total about 7,500 words', () => {
    const total = Object.values(LETTER_PART_TARGET_WORDS).reduce((a, b) => a + b, 0)
    expect(total).toBe(7500)
  })
})

// ── Writer facts: no orb working ─────────────────────────────────────────────
// The words the writer's facts must not carry. The class words are matched in
// the position an orb class takes (before an aspect noun, or as a list item);
// as bare English ("draw what it values close") they are not orb working.
const ORB_WORDS = /\b(?:orbs?|applying|separating)\b/i
const ORB_CLASS_IN_POSITION = /\b(?:tight|close|moderate|wide)\b(?=\s+(?:major\s+)?(?:aspects?|conjunctions?|sextiles?|squares?|trines?|oppositions?)\b|\s*[,)])/i
const ORB_FIGURE = /\(\s*(?:orb\s*)?\d+(?:\.\d+)?°/i

describe('the writer\'s facts', () => {
  for (const frame of ['tropical', 'sidereal'] as const) {
    it(`${frame}: formatWriterFactsBlock contains no orb figure, orb class or applying/separating`, () => {
      const facts = formatWriterFactsBlock(dual[frame], frame)
      expect(facts).not.toMatch(ORB_WORDS)
      expect(facts).not.toMatch(/\b(?:tight|close|moderate|wide)\b/i)
      expect(facts).not.toMatch(ORB_FIGURE)
    })
  }

  it('keeps placements, signs, houses, dignities, the ruler and the aspect names', () => {
    const facts = formatWriterFactsBlock(dual.tropical, 'tropical')
    expect(facts).toMatch(/Sun: Leo \d+°\d+' · House 5 · Domicile/)
    expect(facts).toMatch(/CHART RULER: Ascendant Aries · Ruler: Mars/)
    expect(facts).toMatch(/ASPECTS \(strongest first\): Moon trine Mercury; Jupiter square Neptune;/)
  })

  it('the Sidereal facts carry no Western aspects', () => {
    expect(formatWriterFactsBlock(dual.sidereal, 'sidereal')).not.toMatch(/ASPECTS|\b(?:trine|square|sextile|opposition)\b/i)
  })

  it('the Divergence block the writer reads is clean, and keeps its evidence ids and aspects', () => {
    const block = divergenceFactsForWriter(dual)
    expect(block).not.toMatch(ORB_WORDS)
    expect(block).not.toMatch(ORB_CLASS_IN_POSITION)
    expect(block).toContain('[A-JUPITER-NEPTUNE-SQUARE] (aspect/complicating) Tropical aspect: Jupiter □ Neptune.')
    expect(block).toMatch(/\[D-RAHU\] Rahu — sign changes \(Leo → Cancer\)/)
    expect(block).toMatch(/2 major aspects/)
  })

  it('the plan the writer reads is cleaned; the plan itself is left as validated', () => {
    const plan: TropicalPlan = {
      ...TROPICAL_PLAN,
      themes: [{ ...TROPICAL_PLAN.themes[0], evidence: [
        'Jupiter square Neptune (orb 0.3°, tight, separating, Jupiter H2, Neptune H11)',
        '• Conjunction Pluto (2.5°, close, applying, intensifying) | Pluto H9',
        '• Mercury conjunct Rahu (orb 7.6°, wide, separating): close fusion with a natural malefic',
        'TIGHTEST ASPECT IN THE CHART: Moon trine Mercury (orb 0°).',
      ] }],
    }
    const clean = planForWriter(plan)
    expect(clean.themes[0].evidence).toEqual([
      'Jupiter square Neptune (Jupiter H2, Neptune H11)',
      '• Conjunction Pluto (intensifying) | Pluto H9',
      '• Mercury conjunct Rahu: fusion with a natural malefic',
      'TIGHTEST ASPECT IN THE CHART: Moon trine Mercury.',
    ])
    expect(plan.themes[0].evidence[0]).toContain('orb 0.3°')
    const prompt = promptText(letterUserBlocks({ part: 'tropical', chartData: dual, priorParts: [], plan }))
    const facts = prompt.slice(prompt.indexOf('<plan frame="tropical">'), prompt.indexOf('<task>'))
    expect(facts.length).toBeGreaterThan(100)
    expect(facts).not.toMatch(ORB_WORDS)
    expect(facts).not.toMatch(ORB_CLASS_IN_POSITION)
    expect(facts).not.toMatch(ORB_FIGURE)
  })

  it('false-positive controls: a life sentence keeps its words', () => {
    for (const line of [
      'You keep applying for the post you were promised.',
      'the capacity to draw what it values close; warmth offered with discernment',
      'Sun: Leo 0°17\' · House 5 · Domicile ✓ · direct',
      'Mars — sign changes (Scorpio → Libra)',
    ]) expect(stripOrbWorking(line)).toBe(line)
  })
})

// ── The Divergence evidence the writer reads ─────────────────────────────────
const CHARTS = [
  REFERENCE,
  { year: 1987, month: 3, day: 2, hour: 6, minute: 10, latitude: 41.88, longitude: -87.63, timezone: -6, tzName: 'America/Chicago' },
  { year: 1990, month: 6, day: 15, hour: 12, minute: 0, latitude: 41.88, longitude: -87.63, timezone: -5, tzName: 'America/Chicago', birthTimeUnknown: true },
  { year: 2001, month: 11, day: 30, hour: 18, minute: 5, latitude: 51.5, longitude: -0.12, timezone: 0, tzName: 'Europe/London' },
].map(b => calculateDualChart(b as never))

describe('the Divergence evidence the writer reads', () => {
  it('states each rule once, in the task: no entry repeats one, and no sign carries a "core need" gloss', () => {
    for (const chart of CHARTS) {
      const block = divergenceFactsForWriter(chart)
      expect(block).not.toMatch(/evidence only —|not proof of conflict|agreement adds no certainty|available for comparison|core need/i)
      expect(block).not.toMatch(/\b(?:Do not|NOTHING ALLOCATED|STILL UNRESOLVED|section)\b/)
    }
  })

  it('every boilerplate sentence the engine writes is one the trim knows (the wording has not drifted)', () => {
    for (const chart of CHARTS) for (const e of buildDivergencePlan(chart).evidence) {
      expect(trimDivergenceSummary(e.summary)).not.toMatch(/evidence only|held open, not proof|adds no certainty|core need/i)
    }
  })

  it('keeps every evidence id and the allocation, and leaves the dasha to the Sidereal part', () => {
    const plan = buildDivergencePlan(dual)
    const block = divergenceFactsForWriter(dual)
    for (const e of plan.evidence) {
      if (e.kind === 'timing') expect(block).not.toContain(`[${e.id}]`)
      else expect(block).toContain(`[${e.id}]`)
    }
    expect(block).not.toMatch(/mahadasha|antardasha/i)
    expect(block).toMatch(/^IN DEPTH, in rank order: D-MARS, D-ASC, D-SUN, D-MOON$/m)
    expect(block).toMatch(/^HELD SIGNS: none$/m)
    expect(block).toMatch(/^NAMED IN ONE CLAUSE: Jupiter \[D-JUPITER\]/m)
  })
})

// ── Unknown birth time (DOCTRINE, FRAME TECHNIQUE 6) ─────────────────────────
const UNKNOWN = calculateDualChart({ ...REFERENCE, birthTimeUnknown: true } as never)
const NOW = Date.UTC(2026, 11, 9)
const SIDEREAL_KNOWN: SiderealPlan = {
  ...SIDEREAL_PLAN,
  lagnaLord: { lord: 'Jupiter', condition: 'c', carries: 'k', evidence: [] },
  nakshatraImage: { of: 'Moon', nakshatra: 'Anuradha', image: 'i', evidence: [] },
  chapter: { mahadasha: 'Ketu', antardasha: 'Rahu', until: '2027-10', reading: 'r', question: 'q', evidence: [] },
} as unknown as SiderealPlan

describe('unknown birth time', () => {
  for (const frame of ['tropical', 'sidereal'] as const) {
    it(`${frame}: the facts carry no Ascendant, Midheaven, house or ruler`, () => {
      const facts = writerFactsFor(UNKNOWN, frame)
      expect(facts).not.toMatch(/^Ascendant:|^MC \(Midheaven\)|· House \d|CHART RULER|LAGNA LORD/m)
      expect(facts).toMatch(/^Birth time unknown:/m)
      expect(writerFactsFor(dual, frame)).toMatch(/· House \d/)
    })
  }

  it('a body whose sign changes during the day shows both signs and nothing that depends on which', () => {
    const chart = calculateDualChart({ year: 1990, month: 6, day: 15, hour: 12, minute: 0, latitude: 41.88, longitude: -87.63, timezone: -5, tzName: 'America/Chicago', birthTimeUnknown: true } as never)
    const facts = writerFactsFor(chart, 'sidereal')
    expect(facts).toMatch(/^Moon: Aquarius or Pisces · sign uncertain without a birth time$/m)
    // A Tropical body with no fixed sign leaves the aspect list too.
    const trop = formatWriterFactsBlock(chart.tropical, 'tropical', { timeKnown: false, uncertain: [{ name: 'Moon', signs: ['Pisces', 'Aries'] }] })
    expect(trop).toMatch(/^Moon: Pisces or Aries · sign uncertain without a birth time$/m)
    expect(trop).not.toMatch(/ASPECTS[^\n]*\bMoon\b/)
    expect(formatWriterFactsBlock(chart.tropical, 'tropical', { timeKnown: false })).toMatch(/ASPECTS[^\n]*\bMoon\b/)
  })

  it('the reader block says the birth time is unknown', () => {
    expect(readerBlock(UNKNOWN, NOW)).toBe('<reader>\nAge: 27.\nBirth time: unknown. The Ascendant, the houses, the lordships and the dasha depend on it, so the facts you are given leave them out.\n</reader>')
    expect(readerBlock(dual, NOW)).toBe('<reader>\nAge: 27.\n</reader>')
  })

  it('the Sidereal shape asks for a Lagna lord and a chapter only when the plan holds them', () => {
    const known = partShape('sidereal', SIDEREAL_KNOWN, true)
    expect(known).toMatch(/Open on the Lagna lord/)
    expect(known).toMatch(/End on the chapter/)
    expect(known).toMatch(/nakshatra image/)
    const unknown = partShape('sidereal', SIDEREAL_PLAN, false)
    expect(unknown).not.toMatch(/Lagna lord|chapter|dasha|nakshatra image/)
    expect(unknown).toMatch(/birth time is unknown/)
    expect(partShape('tropical', TROPICAL_PLAN, false)).toMatch(/birth time is unknown/)
    expect(partShape('tropical', TROPICAL_PLAN, true)).not.toMatch(/birth time/)
  })

  it('the whole Sidereal request names no house, Lagna lord or dasha', () => {
    const user = promptText(letterUserBlocks({ part: 'sidereal', chartData: UNKNOWN, priorParts: [], plan: SIDEREAL_PLAN, now: NOW }))
    expect(user).not.toMatch(/House \d|LAGNA LORD:|Open on the Lagna lord|mahadasha|End on the chapter/i)
  })

  it('house numbers the plan quotes are stripped; prose and the known-time plan are left alone', () => {
    expect(stripHouseNumbers('Saturn: Capricorn 24°01\' · House 10 · DOMICILE · retrograde')).toBe('Saturn: Capricorn 24°01\' · DOMICILE · retrograde')
    expect(stripHouseNumbers('Jupiter square Neptune (Jupiter H2, Neptune H11)')).toBe('Jupiter square Neptune (Jupiter, Neptune)')
    expect(stripHouseNumbers('Mars in House 8, Scorpio')).toBe('Mars, Scorpio')
    const plan = { ...TROPICAL_PLAN, centralSentence: 'Sun · House 5 and Mars H8' }
    expect(planForWriter(plan, { timeKnown: false }).centralSentence).toBe('Sun and Mars')
    expect(planForWriter(plan).centralSentence).toBe('Sun · House 5 and Mars H8')
  })
})

// ── Caching ──────────────────────────────────────────────────────────────────
describe('earlier parts are cached one block each', () => {
  it('the Tropical block is byte-identical in the Sidereal and the Divergence request, and each carries a breakpoint', () => {
    const t = { part: 'tropical' as const, text: 'You read the tropical part.' }
    const s = { part: 'sidereal' as const, text: 'You read the sidereal part.' }
    const sid = letterUserBlocks({ part: 'sidereal', chartData: dual, priorParts: [t], plan: SIDEREAL_PLAN })
    const div = letterUserBlocks({ part: 'divergence', chartData: dual, priorParts: [t, s] })
    expect(sid[0]).toEqual(div[0])
    expect(sid[0].text).toBe(earlierPartBlock(t))
    expect(div[1].text).toBe(earlierPartBlock(s))
    expect([div[0], div[1]].every(b => b.cache_control?.type === 'ephemeral')).toBe(true)
    // At most four breakpoints in a request: the system block and two parts.
    expect(div.filter(b => b.cache_control).length + letterSystemBlocks().filter(b => b.cache_control).length).toBeLessThanOrEqual(4)
    expect(div.slice(2).some(b => b.cache_control)).toBe(false)
  })
})

// ── Length ────────────────────────────────────────────────────────────────────
describe('length', () => {
  for (const part of ['tropical', 'sidereal', 'divergence'] as const) {
    it(`${part}: the target is a hard instruction with a band, and max_tokens sits at 1.3× it plus the thinking headroom`, () => {
      const { target, min, max } = letterWordBand(part)
      expect(min).toBeLessThan(target)
      expect(max).toBeGreaterThan(target)
      const user = promptText(letterUserBlocks({
        part, chartData: dual, priorParts: [],
        plan: part === 'tropical' ? TROPICAL_PLAN : part === 'sidereal' ? SIDEREAL_PLAN : undefined,
      }))
      const n = (x: number) => x.toLocaleString('en-GB')
      expect(user).toContain(`LENGTH, a hard requirement: write ${n(target)} words, and keep the part between ${n(min)} and ${n(max)} words.`)
      expect(letterProseTokens(part)).toBe(Math.ceil(target * 1.35 * 1.3))
      expect(letterMaxTokens(part)).toBe(letterProseTokens(part) + LETTER_THINKING_HEADROOM_TOKENS)
    })
  }
})

// ── Headings ──────────────────────────────────────────────────────────────────
const SAVED = join(process.cwd(), 'tmp', 'letter')
const savedParts = (['tropical', 'sidereal', 'divergence'] as const)
  .map(part => ({ part, file: join(SAVED, `${part}.md`) }))
  .filter(p => existsSync(p.file))
  .map(p => ({ part: p.part, text: readFileSync(p.file, 'utf8') }))

// Splits text into chunks of varying size, as a stream delivers it.
function chunks(text: string): string[] {
  const out: string[] = []
  for (let i = 0, k = 0; i < text.length; k++) { const n = 1 + (k * 7) % 23; out.push(text.slice(i, i + n)); i += n }
  return out
}
function streamed(text: string): string {
  let got = ''
  const n = headingNormaliser(t => { got += t })
  for (const c of chunks(text)) n.push(c)
  n.flush()
  return got
}
function checkHeadings(raw: string): void {
  const out = normaliseHeadings(raw)
  const headings = (t: string) => t.split('\n').filter(l => /^\s*#/.test(l))
  expect(headings(out).length).toBe(headings(raw).length)
  for (const h of headings(out)) expect(h).toMatch(/^## \S/)
  expect(headings(out).map(h => h.replace(/^## /, ''))).toEqual(headings(raw).map(h => h.replace(/^\s*#+\s+/, '')))
  // Body lines are untouched.
  expect(out.split('\n').filter(l => !/^\s*#/.test(l))).toEqual(raw.split('\n').filter(l => !/^\s*#/.test(l)))
  // The stream gives the same text as the whole.
  expect(streamed(raw)).toBe(out)
}

describe('headings: every part normalised to "## "', () => {
  it('a fixture with every heading level, and a # inside a line', () => {
    const raw = '# The Opening\n\nYou start here. Issue #3 stays.\n\n### A Sub-Theme\n\n  ## Indented\n\n#### Deep\nBody line.'
    checkHeadings(raw)
    expect(normaliseHeadings(raw)).toContain('You start here. Issue #3 stays.')
  })

  // The three parts saved by the last live run (tmp/letter/, gitignored, so
  // absent in CI and on a fresh clone): each part's headings normalised to "## ".
  it.skipIf(savedParts.length === 0)(`the saved parts in tmp/letter/ (${savedParts.map(p => p.part).join(', ') || 'none present'})`, () => {
    for (const { text } of savedParts) checkHeadings(text)
    // Normalised on the way out: every heading is "## ", none is a single "# ".
    for (const { text } of savedParts) { expect(text).toMatch(/^## /m); expect(text).not.toMatch(/^#(?!#) /m) }
  })
})

describe('/api/letter', () => {
  afterEach(() => { vi.unstubAllEnvs() })

  const req = () => new NextRequest('http://localhost/api/letter', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ birthData: REFERENCE, part: 'tropical' }),
  })

  it('returns 404 with AXIS_LETTER unset', async () => {
    vi.stubEnv('AXIS_LETTER', '')
    delete process.env.AXIS_LETTER
    const res = await POST(req())
    expect(res.status).toBe(404)
  })

  it('returns 404 with AXIS_LETTER set to anything but "true"', async () => {
    vi.stubEnv('AXIS_LETTER', '1')
    expect((await POST(req())).status).toBe(404)
  })
})

// ── House glosses are stripped from the plan the writer reads ───────────────
import { stripHouseGloss } from '@/lib/letter/writer-facts'
describe('stripHouseGloss', () => {
  it('drops the topic after a house, keeps the number and the rest of the clause', () => {
    expect(stripHouseGloss('sits confined in the 6th house of work and daily routine, forming Sarala Yoga'))
      .toBe('sits confined in the 6th house, forming Sarala Yoga')
    expect(stripHouseGloss('handed to the house of money and values, so this person measures themselves'))
      .toBe('handed to that house, so this person measures themselves')
    expect(stripHouseGloss('your tenth house, of career and standing, is empty')).toBe('your tenth house, is empty')
    expect(stripHouseGloss('the house of money, savings, speech and family, which holds the vocation')).toBe('that house, which holds the vocation')
  })
  it('leaves a house without a gloss, and "house" in other senses, alone', () => {
    const ok = 'Jupiter sits in House 2 and the second house is quiet; a house of cards; the house of your chart'
    expect(stripHouseGloss(ok)).toBe(ok)
  })
  it('planForWriter applies it to every string, after the orb working', () => {
    const plan = {
      frame: 'sidereal', centralSentence: 'The 6th house of work and daily routine, with a close square (orb 2.1°).',
      lagnaLord: null, themes: [], indications: { direction: 'same', toward: '', summary: 'handed to the house of money and values', evidence: [] },
      nakshatraImage: null, chapter: null,
    } as unknown as SiderealPlan
    const out = planForWriter(plan)
    expect(out.centralSentence).not.toMatch(/house of|orb/i)
    expect(out.centralSentence).toContain('6th house')
    expect(out.indications.summary).toBe('handed to that house')
  })
  it('the saved-plan shapes the first run produced come out clean', () => {
    for (const s of ['and the vocation are both lodged in the house of resources and values. The person is known', 'in the 6th house of work and daily routine, forming'])
      expect(stripHouseGloss(s)).not.toMatch(/house of/)
  })
})

// ── Request shape: effort and thinking room ──────────────────────────────────
describe('the writer request', () => {
  const dual = calculateDualChart({ year: 1990, month: 4, day: 15, hour: 14, minute: 30, latitude: 41.8781, longitude: -87.6298, timezone: -5 })

  it('plans at medium, above the section pipeline, with more thinking room than the shared headroom', async () => {
    expect(LETTER_WRITER_EFFORT).toBe('medium')
    expect(EFFORT).toBe('low')
    expect(LETTER_THINKING_HEADROOM_TOKENS).toBeGreaterThan(THINKING_HEADROOM_TOKENS)
    const reply = '## A Theme\n\nYou start things.\n'
    const stream = vi.fn(() => ({
      async *[Symbol.asyncIterator]() { yield { type: 'content_block_delta', delta: { type: 'text_delta', text: reply } } },
      finalMessage: async () => ({ content: [{ type: 'text', text: reply }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }),
    }))
    const client = { messages: { stream } } as unknown as Anthropic
    await writeLetterPart('divergence', dual, [
      { part: 'tropical', text: '## One\n\nYou start things.' },
      { part: 'sidereal', text: '## Two\n\nYou finish them.' },
    ], { client })
    const req = (stream.mock.calls[0] as unknown as [Record<string, unknown>])[0]
    expect(req.output_config).toEqual({ effort: 'medium' })
    expect(req.thinking).toEqual({ type: 'adaptive' })
    expect(req.max_tokens).toBe(letterProseTokens('divergence') + LETTER_THINKING_HEADROOM_TOKENS)
    expect(req).not.toHaveProperty('temperature')
  })

  it('keeps a first visit\'s worst case, plan included, inside the route deadline', () => {
    // The plan runs in the same request on a first visit: the Tropical plan took
    // 63s for 8.2k output tokens (2026-12-09), ~130 tokens/s.
    const deadlineS = 300 - 8
    const planS = { tropical: 63, sidereal: 63, divergence: 0 } as const
    for (const part of ['tropical', 'sidereal', 'divergence'] as const) {
      expect(planS[part] + letterMaxTokens(part) / 130).toBeLessThan(deadlineS)
    }
  })
})
