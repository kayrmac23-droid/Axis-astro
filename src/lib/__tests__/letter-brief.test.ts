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
      ['second person, present tense, throughout, The Divergence included', /"you" from the first line of the letter to the last, The Divergence included/],
      ['plain words', /plain words/i],
      ['the chart reason inside the sentence', /chart reason inside the sentence/i],
      ['everything about the reader in the present tense and the indicative', /Write everything about your reader in the present tense and the indicative: how they are made, what they do, and what the current chapter brings to the foreground\./],
      ['images kept for where a plain sentence falls short', /Keep images for where a plain sentence falls short\./],
      ['each theme its own shape (no shared template)', /Vary each theme's shape: open one on a moment, one on a plain claim, one on the chart\./],
      ['a moment starts inside the action, unannounced', /Start a moment inside the action:/],
      ['the reader\'s age sets the scenes, in the present: no guess at what those years held (SENSITIVE SUBJECTS 4)', /Set every moment in the present life of a person your reader's age\./],
      ['description, with every choice left to the reader, licensed fields included (SENSITIVE SUBJECTS 3)', /Leave every choice, medical, legal or financial, to your reader\./],
      ['others as the reader meets them today (SENSITIVE SUBJECTS 4)', /Show others as your reader meets them today\./],
      ['an aspect the ledger leaves out stays out', /Mention only the aspects the ledger gives to a theme\./],
      ['sect first in the Tropical part', /Hellenistic technique, sect first/],
      ['a shared house number is arithmetic, read in each frame', /A house number both frames share is arithmetic: read each frame's house in its own sentence, from that frame's sign and condition\./],
      ['a placement near a sign edge carries the sign\'s full weight', /A placement in the first or last degrees of a sign carries that sign's full weight\./],
      ['each aspect worked in the theme that owns it (ledger), a short handle elsewhere', /theme that owns it in the plan's aspect ledger[^\n]*short handle/],
      ['a theme ends where its evidence points: possible, cost, or both', /End each theme where its evidence points: on what the pattern makes possible, on what it costs, or on both/],
      ['gift and cost each get their own sentence and evidence; the theme closes on its most specific line', /each with its own sentence and evidence\. Close on the theme's most specific line\./],
      ['headings are the plan theme titles', /Head each theme "## " followed by its title from the plan/],
      ['contractions in the present tense, shown by form', /Use contractions in the present tense: you're, you've, it's\./],
      ['British spelling', /Spell the British way/],
      ['a house called by its number, shown through what the reader does there, never what befalls them (SENSITIVE SUBJECTS 1)', /Call a house by its number, "your tenth house", and show what your reader does there in an ordinary situation\./],
      ['the evidence tags named as the only source', /comes from <chart_facts>, <plan> or <divergence_evidence>, exactly as given\./],
      ['each part opens on the reader; the method stays in the reasoning', /Open each part on the reader; the method stays inside your reasoning\./],
      ['a lordship by house number, inside a sentence about the reader', /Give a lordship by house number, "Jupiter, ruler of your second and seventh", inside a sentence whose subject is your reader\./],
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

  it('asks for present-tense contractions by form, and the open-ended licence is gone', () => {
    expect(LETTER_STYLE_BRIEF).toContain("- Use contractions in the present tense: you're, you've, it's.")
    expect(LETTER_STYLE_BRIEF).not.toContain('where speech would use them')
  })

  it('the old template lines are gone: one image per theme, the scene formula, the gift as the cost seen from its working side', () => {
    expect(LETTER_STYLE_BRIEF).not.toContain('at most one image per theme')
    expect(LETTER_STYLE_BRIEF).not.toContain('what you notice afterwards')
    expect(LETTER_STYLE_BRIEF).not.toContain('seen from its working side')
  })

  it('the handle example is "the second look", and the old example is gone', () => {
    expect(LETTER_STYLE_BRIEF).toContain('"the second look"')
    expect(LETTER_STYLE_BRIEF).not.toContain('open harbour mouth')
  })
})
