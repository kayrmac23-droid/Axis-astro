// The letter writer's style brief (lib/letter/brief.ts). Pins the three
// constraints the brief is held to: length, positive form, and zero findings
// from the scans that govern the prose it asks for.
import { describe, it, expect } from 'vitest'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { detectWorkingLeaks, detectAntithesisTic, antithesisVerdict } from '@/lib/reading-rule-scan'
import { countWords, detectBannedPhrasings, detectRescuePhrasings, detectBannedOpeners } from '@/lib/reading-quality-gate'

const lines = LETTER_STYLE_BRIEF.split('\n').map(l => l.trim()).filter(Boolean)
const instructions = lines.filter(l => l.startsWith('- '))

describe('LETTER_STYLE_BRIEF', () => {
  it('is at most 600 words', () => {
    expect(countWords(LETTER_STYLE_BRIEF)).toBeLessThanOrEqual(600)
  })

  it('states every line as a positive instruction: no negation, no prohibition', () => {
    const negative = /\b(?:never|not|no|nothing|none|nor|without|avoid|instead|don['’]t|do\s+not|can['’]t|cannot|won['’]t|isn['’]t|aren['’]t|refrain|ban(?:ned)?|forbid(?:den)?)\b/i
    expect(lines.filter(l => negative.test(l))).toEqual([])
  })

  it('quotes no failure: the only quoted phrases are forms to use', () => {
    // "you'll" is the habitual-future prediction finding; the brief asks for the
    // simple present instead of naming it.
    expect(LETTER_STYLE_BRIEF).not.toMatch(/you['’]ll/i)
  })

  it('returns zero findings from the working-leak, antithesis and banned-phrase scans', () => {
    expect(detectWorkingLeaks(LETTER_STYLE_BRIEF)).toEqual([])
    expect(detectAntithesisTic(LETTER_STYLE_BRIEF)).toEqual([])
    expect(antithesisVerdict(LETTER_STYLE_BRIEF).severity).toBe('clean')
    expect(detectBannedPhrasings(LETTER_STYLE_BRIEF)).toEqual([])
    expect(detectRescuePhrasings(LETTER_STYLE_BRIEF)).toEqual([])
    expect(detectBannedOpeners(LETTER_STYLE_BRIEF)).toEqual([])
  })

  it('covers every instruction the letter needs', () => {
    const covers: [string, RegExp][] = [
      ['second person, present tense, throughout, The Divergence included', /"you", in the present tense[^\n]*The Divergence included/],
      ['plain words', /plain words/i],
      ['the chart reason inside the sentence', /chart reason inside the sentence/i],
      ['definite about how the reader is made; conditionals for what may happen', /definite about how your reader is made[^\n]*"may", "can" and "if" for what may happen/],
      ['at most one image per theme, used briefly; the theme is the reader\'s life', /Use at most one image per theme, in a sentence or two, then return to the reader's life/],
      ['each aspect worked in the theme that owns it (ledger), a short handle elsewhere', /theme that owns it in the plan's aspect ledger[^\n]*short handle/],
      ['a theme ends where its evidence points: possible, cost, or both', /End each theme where its evidence points: on what the pattern makes possible, on what it costs, or on both/],
      ['the gift is the cost seen from its working side', /gift as the cost's own pattern seen from its working side/],
      ['headings are the plan theme titles', /Head each theme "## " followed by its title from the plan/],
      ['British spelling', /Spell the British way/],
      ['a house named through what happens there', /Name a house through what happens there in the reader's life\./],
      ['each part opens on the reader; the method stays in the reasoning', /Open each part on the reader; the method stays inside your reasoning\./],
      ['a ruler arrives inside a sentence about the reader\'s life', /Let a ruler arrive inside a sentence about the reader's life, as the reason for it\./],
      ['the mahadasha and antardasha read through natal condition, ending on the question', /lords through their natal condition[^\n]*question the sub-period asks/],
    ]
    for (const [name, re] of covers) expect(LETTER_STYLE_BRIEF, name).toMatch(re)
  })

  it('states THE LAW once, in positive form: side by side, own technique and terms, equal weight, distinct', () => {
    const law = instructions.filter(l => /THE LAW/.test(l))
    expect(law).toHaveLength(1)
    expect(law[0]).toMatch(/two accounts side by side/)
    expect(law[0]).toMatch(/at the same level and at equal weight/)
    expect(law[0]).toMatch(/its own technique and its own terms/)
    expect(law[0]).toMatch(/kept whole and distinct/)
  })
})
