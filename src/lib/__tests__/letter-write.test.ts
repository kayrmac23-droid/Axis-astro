// The letter's writer and route (DOCTRINE: THE READING AS ONE DOCUMENT).
// Pins: the route is invisible without AXIS_LETTER; the writer's prompt carries
// the frame's plan and exact facts, and nothing from SHARED_RULES or the rubric.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { calculateDualChart } from '@/lib/astro-calc'
import { SHARED_RULES } from '@/lib/prompts'
import { EVAL_SYSTEM_PROMPT } from '@/lib/reading-quality-gate'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'
import {
  letterSystemBlocks, letterUserBlocks, divergenceEvidenceRules, letterMaxTokens, LETTER_PART_TARGET_WORDS,
} from '@/lib/letter/write'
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
    expect(parts.tropical).toContain('about 3,000 words')
  })

  it('sidereal: carries the sidereal plan, the parts already written and its target', () => {
    expect(parts.sidereal).toContain('PLAN-MARKER-SIDEREAL')
    expect(parts.sidereal).not.toContain('PLAN-MARKER-CENTRAL')
    expect(parts.sidereal).toContain('You read the tropical part.')
    expect(parts.sidereal).toContain('about 2,800 words')
  })

  it('divergence: carries the divergence plan and the evidence rules', () => {
    expect(parts.divergence).toContain('SHARED DIVERGENCE PLAN')
    expect(parts.divergence).toContain(divergenceEvidenceRules())
    expect(divergenceEvidenceRules()).toMatch(/^EVIDENCE DISCIPLINE/)
    expect(parts.divergence).toContain('about 1,700 words')
  })

  it('a frame part without its own plan is refused', () => {
    expect(() => letterUserBlocks({ part: 'tropical', chartData: dual, priorParts: [] })).toThrow()
    expect(() => letterUserBlocks({ part: 'sidereal', chartData: dual, priorParts: [], plan: TROPICAL_PLAN })).toThrow()
  })

  it('targets total about 7,500 words and fit their token budget', () => {
    const total = Object.values(LETTER_PART_TARGET_WORDS).reduce((a, b) => a + b, 0)
    expect(total).toBe(7500)
    for (const p of ['tropical', 'sidereal', 'divergence'] as const) {
      expect(letterMaxTokens(p)).toBeLessThan(32_000)
    }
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
