// DOCTRINE: NO SHOWN WORKING, second pass (v10.68). The residual forms the
// 2026-12-08 eval measured after v10.67: lordship-first sentences, the deity as
// an appositive, house glosses in other shapes, the dasha in every Sidereal
// section, and no deterministic scan for any of it.
import { describe, it, expect } from 'vitest'
import { detectWorkingLeaks, scanSectionRules, type WorkingLeakPattern } from '@/lib/reading-rule-scan'
import {
  SHARED_RULES, SIDEREAL_SYSTEM_PROMPT, SYNTHESIS_SYSTEM_PROMPT,
  OPENER_MODES, CLOSER_MODES, SECTION_INSTRUCTIONS, renderSectionInstruction,
} from '@/lib/prompts'
import { EVAL_SYSTEM_PROMPT } from '@/lib/reading-quality-gate'

const patterns = (text: string): WorkingLeakPattern[] => detectWorkingLeaks(text).map(l => l.pattern)

describe('detectWorkingLeaks — one failing and one passing case per pattern', () => {
  const cases: { pattern: WorkingLeakPattern; fails: string; passes: string }[] = [
    {
      pattern: 'aspect-motion',
      fails:  'Your Venus takes a square from Saturn that is still applying, so you hold back.',
      passes: 'You keep applying for roles you already know you will turn down, and separating work from rest costs you.',
    },
    {
      pattern: 'orb-class',
      fails:  'A close square from Saturn means you check every offer twice.',
      passes: 'You stay close to the people who check every offer twice, and the square table at work is where you do it.',
    },
    {
      pattern: 'orb-figure',
      fails:  'The Moon meets Mars within two degrees, and you feel anger before you can name it.',
      passes: 'Your Sun sits at 14 degrees of Leo, and you feel the room before you speak.',
    },
    {
      pattern: 'house-gloss',
      fails:  'Mars in your tenth house of career makes you the one who pushes first.',
      passes: 'Mars in your tenth house makes you the one who pushes first when a project stalls.',
    },
    {
      pattern: 'nakshatra-aside',
      fails:  'Your Moon in Hasta, presided over by Savitar, gives you hands that fix things before you ask.',
      passes: 'Your Moon in Hasta gives you hands that fix things before you ask, because Savitar, its deity, is the craftsman of the gods.',
    },
    {
      pattern: 'reason-sentence',
      fails:  'You go quiet when a plan changes. That\'s because Mercury is peregrine in Aries.',
      passes: 'You go quiet when a plan changes, because Mercury is peregrine in Aries, and that is why a meeting runs long.',
    },
    {
      pattern: 'lordship-opener',
      fails:  'Mars rules your second and seventh houses and carries both into the twelfth, so you spend in private.',
      passes: 'You spend in private on the people you love, because Mars rules your second and seventh houses from the twelfth.',
    },
  ]

  for (const c of cases) {
    it(`${c.pattern}: catches the form`, () => {
      expect(patterns(c.fails)).toContain(c.pattern)
    })
    it(`${c.pattern}: stays silent on ordinary prose`, () => {
      expect(patterns(c.passes)).not.toContain(c.pattern)
    })
  }

  it('also catches the other named variants', () => {
    expect(patterns('You know the house of belief from the inside.')).toContain('house-gloss')
    expect(patterns('Saturn sits at a moderate orb from your Sun, and you wait.')).toContain('orb-class')
    expect(patterns('That comes from the Moon in Scorpio.')).toContain('reason-sentence')
    expect(patterns('That’s why you leave early.')).toContain('reason-sentence')
    expect(patterns('Shravana, ruled by the Moon, makes you listen first.')).toContain('nakshatra-aside')
    expect(patterns('The Moon rules your fourth, so home is where you work.')).toContain('lordship-opener')
  })

  it('reports line numbers and ignores headings', () => {
    const text = '## Mars\n\n### Mars in the house of war\n\nYou start fights.\n\nThat\'s because Mars is in Aries.'
    const leaks = detectWorkingLeaks(text)
    expect(leaks).toEqual([{ pattern: 'reason-sentence', match: "That's because", line: 7 }])
  })

  it('is wired into scanSectionRules as a soft finding', () => {
    const findings = scanSectionRules('You hesitate. That\'s because Mercury is peregrine.', { frame: 'tropical' })
      .filter(f => f.rule === 'working-leak')
    expect(findings).toHaveLength(1)
    expect(findings[0].severity).toBe('soft')
    expect(findings[0].match).toMatch(/^reason-sentence: /)
  })
})

describe('the prompt no longer teaches lordship-first sentences', () => {
  it('the Sidereal lordship example puts the life first and the lordship after "because"', () => {
    expect(SIDEREAL_SYSTEM_PROMPT).not.toContain('ties belief and fortune to what is shared and hidden')
    const example = SIDEREAL_SYSTEM_PROMPT.match(/inside the same sentence: ([^\n]*?because the lord of your 9th sits in your 8th)/)
    expect(example).not.toBeNull()
    expect(example![1]).not.toMatch(/^the lord/i)
  })

  it('the Sidereal evidence clause names the life before the lordship', () => {
    const tail = renderSectionInstruction('sidereal', 'mars') ?? ''
    const life = tail.indexOf("the parts of your reader's life a pattern shows up in")
    const lordship = tail.indexOf('the houses this planet rules from the Lagna')
    expect(life).toBeGreaterThan(-1)
    expect(lordship).toBeGreaterThan(life)
  })

  it('the Sidereal Mercury opener and Venus closer lead with the life', () => {
    expect(OPENER_MODES.sidereal.mercury).not.toMatch(/^house lordship/i)
    expect(OPENER_MODES.sidereal.mercury).toMatch(/as the reason inside that sentence/)
    expect(CLOSER_MODES.sidereal.venus).not.toMatch(/^lordship/i)
    expect(CLOSER_MODES.sidereal.venus).toMatch(/as the reason inside that sentence/)
  })
})

describe('deity as decoration and house glosses in other forms', () => {
  it('states that a lord or deity is never an aside on the nakshatra name', () => {
    expect(SHARED_RULES).toMatch(/never an aside\s+attached to the nakshatra's name/)
    expect(SIDEREAL_SYSTEM_PROMPT).toMatch(/never as an aside attached to the nakshatra's name/)
  })

  it('extends the house-gloss rule to a house with its topics attached', () => {
    expect(SHARED_RULES).toMatch(/house named with its topics attached/)
  })

  it('describes the forms without quoting them (the v10.40 lesson)', () => {
    for (const prompt of [SHARED_RULES, SIDEREAL_SYSTEM_PROMPT]) {
      expect(detectWorkingLeaks(prompt).filter(l => l.pattern === 'house-gloss' || l.pattern === 'nakshatra-aside')).toEqual([])
      expect(prompt).not.toMatch(/presided over by [A-Z]/)
    }
  })
})

describe('the dasha is named once, in the Lagna section', () => {
  it('SHARED_RULES confines it to the Lagna section', () => {
    expect(SHARED_RULES).toMatch(/Name a\s+dasha period as the period in effect in the Lagna section only, once, with its\s+dates/)
    expect(SHARED_RULES).toMatch(/no other section names it/)
  })

  it('the Sidereal frame prompt carries the ruled bullet verbatim', () => {
    expect(SIDEREAL_SYSTEM_PROMPT).toContain('- The Lagna section names the Vimshottari period in effect, once, with its dates. No other section names it.')
    expect(SIDEREAL_SYSTEM_PROMPT).not.toContain('Name the Vimshottari period in effect')
  })

  it('only sidereal.lagna asks for it among the section instructions', () => {
    const asking = Object.entries(SECTION_INSTRUCTIONS).flatMap(([frame, byPlanet]) =>
      Object.entries(byPlanet).filter(([, text]) => /Name the dasha period/.test(text)).map(([p]) => `${frame}.${p}`))
    expect(asking).toEqual(['sidereal.lagna'])
  })

  it('The Divergence names no dasha period', () => {
    expect(SYNTHESIS_SYSTEM_PROMPT).toMatch(/name no dasha period/)
  })
})

describe('the evaluator rewards an aspect weighted without its orb named', () => {
  it('chart_evidence no longer asks to see the orb class', () => {
    expect(EVAL_SYSTEM_PROMPT).not.toMatch(/orb class visibly/)
    expect(EVAL_SYSTEM_PROMPT).toMatch(/orb itself never named, earns full credit/)
  })
})
