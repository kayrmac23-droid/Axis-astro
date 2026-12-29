// The main reading's brief and worked examples (lib/main-reading/). Example
// outranks rule on this model, so the examples are held to every check the
// reading itself is, and each fact they rest on is checked against the engine.
import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { MAIN_BRIEF } from '@/lib/main-reading/brief'
import { MAIN_EXAMPLES, MAIN_EXAMPLES_BLOCK } from '@/lib/main-reading/examples'
import { mainReadingFacts } from '@/lib/main-reading/facts'
import { detectWorkingLeaks, antithesisVerdict, scanSectionRules } from '@/lib/reading-rule-scan'
import { countWords, detectBannedPhrasings, detectRescuePhrasings, detectBannedOpeners } from '@/lib/reading-quality-gate'
import { detectSensitiveClaims } from '@/lib/sensitive-subjects-scan'

const facts = mainReadingFacts(calculateDualChart(EXAMPLE_BIRTH))

describe('MAIN_BRIEF', () => {
  it('says what to do where the two charts share a sign or a house', () => {
    expect(MAIN_BRIEF).toContain('Where the sign or the house is the same in both charts')
  })
  it('is at most 600 words', () => {
    expect(countWords(MAIN_BRIEF)).toBeLessThanOrEqual(600)
  })
  it('states every line as a positive instruction', () => {
    const negative = /\b(?:never|not|no|nothing|none|nor|without|avoid|instead|don['’]t|do\s+not|can['’]t|cannot|won['’]t|isn['’]t|aren['’]t|refrain|ban(?:ned)?|forbid(?:den)?)\b/i
    expect(MAIN_BRIEF.split('\n').filter(l => negative.test(l))).toEqual([])
  })
  it('demonstrates nothing the checks reject', () => {
    expect(MAIN_BRIEF).not.toMatch(/you['’]ll/i)
    expect(detectWorkingLeaks(MAIN_BRIEF)).toEqual([])
    expect(antithesisVerdict(MAIN_BRIEF).severity).toBe('clean')
    expect(detectBannedPhrasings(MAIN_BRIEF)).toEqual([])
    expect(detectRescuePhrasings(MAIN_BRIEF)).toEqual([])
    expect(detectBannedOpeners(MAIN_BRIEF)).toEqual([])
  })
  it('asks for what the two placements do together, from the whole placement', () => {
    expect(MAIN_BRIEF).toMatch(/what the planet's two placements do together in this person/)
    expect(MAIN_BRIEF).toMatch(/the signs, the house, the condition, the planet it answers to, and the relationships in the plan/)
    expect(MAIN_BRIEF).toMatch(/both placements are true of them at once, at equal weight/)
  })
})

describe('MAIN_EXAMPLES', () => {
  it('cover a feeling planet, an acting one, an entry opening on the person, and a held sign', () => {
    expect(MAIN_EXAMPLES.map(e => e.body)).toEqual(['moon', 'mars', 'mercury', 'sun'])
    expect(facts.find(b => b.body === 'sun')!.held).toBe(true)
  })
  for (const ex of MAIN_EXAMPLES) {
    describe(ex.body, () => {
      const body = facts.find(b => b.body === ex.body)!
      it('rests on facts the engine gives, from both charts and beyond the signs', () => {
        const cited = ex.facts.map(id => body.facts.find(f => f.id === id))
        expect(cited).not.toContain(undefined)
        expect(new Set(cited.map(f => f!.frame)).size).toBe(2)
        expect(cited.filter(f => f!.kind !== 'sign').length).toBeGreaterThanOrEqual(4)
      })
      it('names only planets and signs its facts hold', () => {
        const held = new Set(body.facts.filter(f => ex.facts.includes(f.id)).flatMap(f => f.names))
        const named = ex.text.match(/\b(?:Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu|Moon|Sun|\d+(?:st|nd|rd|th) house|12th)\b/g) ?? []
        expect(Array.from(new Set(named)).filter(n => !held.has(n) && !held.has(`${n} house`))).toEqual([])
      })
      it('returns nothing from the prose scans', () => {
        expect(detectBannedPhrasings(ex.text)).toEqual([])
        expect(detectRescuePhrasings(ex.text)).toEqual([])
        expect(detectBannedOpeners(ex.text)).toEqual([])
        expect(detectWorkingLeaks(ex.text)).toEqual([])
        expect(detectSensitiveClaims(ex.text)).toEqual([])
        expect(antithesisVerdict(ex.text).severity).toBe('clean')
        expect(scanSectionRules(ex.text, { frame: 'synthesis' } as never).filter(f => f.severity === 'hard')).toEqual([])
      })
      it('is within 15% of the length its entry is given', () => {
        expect(Math.abs(countWords(ex.text) - body.targetWords) / body.targetWords).toBeLessThanOrEqual(0.15)
      })
    })
  }
  it('are fenced, with the line that keeps their facts out of other readings outside the fence', () => {
    for (const ex of MAIN_EXAMPLES) expect(MAIN_EXAMPLES_BLOCK).toContain(ex.text)
    expect(MAIN_EXAMPLES_BLOCK).toMatch(/<worked_examples>[\s\S]*<\/worked_examples>/)
    const outside = MAIN_EXAMPLES_BLOCK.replace(/<worked_examples>[\s\S]*<\/worked_examples>/, '')
    expect(outside).toMatch(/Every placement in your reading comes from this reader's own <chart_facts> and <plan>\./)
  })
})
