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
  letterSystemBlocks, letterUserBlocks, divergenceEvidenceRules, letterMaxTokens, letterProseTokens, letterWordBand,
  normaliseHeadings, headingNormaliser, LETTER_PART_TARGET_WORDS,
} from '@/lib/letter/write'
import { formatWriterFactsBlock, stripOrbWorking, planForWriter, divergenceFactsForWriter } from '@/lib/letter/writer-facts'
import { THINKING_HEADROOM_TOKENS } from '@/lib/reading-model-config'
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
    expect(parts.tropical).toContain('EXACT CHART FACTS — TROPICAL')
    expect(parts.tropical).toContain('write 3,000 words')
  })

  it('sidereal: carries the sidereal plan, the parts already written and its target', () => {
    expect(parts.sidereal).toContain('PLAN-MARKER-SIDEREAL')
    expect(parts.sidereal).not.toContain('PLAN-MARKER-CENTRAL')
    expect(parts.sidereal).toContain('You read the tropical part.')
    expect(parts.sidereal).toContain('write 2,800 words')
  })

  it('divergence: carries the divergence plan and the evidence rules', () => {
    expect(parts.divergence).toContain('SHARED DIVERGENCE PLAN')
    expect(parts.divergence).toContain(divergenceEvidenceRules())
    expect(divergenceEvidenceRules()).toMatch(/^EVIDENCE DISCIPLINE/)
    expect(parts.divergence).toContain('write 1,700 words')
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
    expect(block).toContain('[A-JUPITER-NEPTUNE-SQUARE] (aspect/complicating) Tropical aspect: Jupiter □ Neptune. Tropical evidence only')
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
    const facts = prompt.slice(prompt.indexOf('THE TROPICAL PLAN'), prompt.indexOf('LENGTH, a hard requirement'))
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
      expect(letterMaxTokens(part)).toBe(letterProseTokens(part) + THINKING_HEADROOM_TOKENS)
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
