// The letter's frame-technique guards (lib/letter/critique.ts): a house number
// both frames share read as agreement (DOCTRINE: FRAME TECHNIQUE 2) and a
// placement weakened for sitting near a sign boundary (SIGN-BOUNDARY CUSPS —
// DEREGISTERED). Both are doctrine findings, so a part carrying one is not
// cached. The positives are the sentences the reference chart's letter
// produced on 2026-12-11; false positives are first-class cases, because each
// one costs a cache miss.
import { describe, it, expect } from 'vitest'
import { sharedHouseSentences, boundaryQualifierSentences, deterministicLetterFindings } from '@/lib/letter/critique'
import { cacheable, isDoctrineFinding } from '@/lib/letter/revise'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'

describe('a shared house number read as agreement', () => {
  it.each([
    'Both accounts put your brightest self in the fifth house, in making, playing and loving.',
    'In the Sidereal account, your Mars is in Libra, a neutral sign, still in your eighth house, in Swati.',
    'Both frames place your Moon in the same house, so the arena never changes.',
    'In both accounts the house stays the same, and only the sign moves.',
    'The Tropical account puts your Mars in Libra and the Sidereal one puts it in Virgo, in the same house.',
    'Your Mars changes sign in the Sidereal account but keeps to the same house.',
  ])('fires on: %s', s => {
    expect(sharedHouseSentences(s)).toHaveLength(1)
  })

  it.each([
    // The second house doing work inside one frame.
    'The Sidereal account has your footing rise or fall with the balance, because Jupiter in Aries in the second house holds the whole Lagna together.',
    // Two houses, one per frame: the divergence itself.
    'In the Tropical account your Mars is in your eighth house; in the Sidereal account it rules your second and ninth.',
    // One frame, two planets sharing a house.
    'Jupiter and Saturn sit in the same house in your chart, and they share the weight of it.',
    // One frame named, two planets in one of its houses. This left a delivered
    // part uncached on 2026-12-27.
    'In the Sidereal account the Moon is in a neutral sign, and its ruler Jupiter sits beside it in its own sign, so the same porous feeling has a strong planet keeping it company in the same house.',
    'The Tropical Venus stands alone, and in the Sidereal account Saturn keeps it company in the same house.',
    // A house named in each frame's own sentence.
    'In the Sidereal account, Mars sits in Libra in your eighth house, a guest in Venus\'s sign.',
  ])('stays quiet on: %s', s => {
    expect(sharedHouseSentences(s)).toEqual([])
  })
})

describe('a placement weakened for its distance from a sign boundary', () => {
  it.each([
    "Your Sun sits at Leo 0°17', only just across the boundary from Cancer, so this placement is a narrow one in its own frame.",
    'Because your Moon is on the cusp, its Sagittarian side is weaker than most.',
    'With Venus barely into Virgo, the placement holds only loosely.',
    'Mars at 29° Leo sits close to the boundary, so you read it as weaker.',
    'Your Moon sits near the boundary between Gemini and Cancer, so it reads as unstable.',
    'Your Sun is only just in Leo, so its fire is weaker than it looks.',
    'Jupiter at the edge of the sign is a tentative placement.',
    'Your Mars is on the cusp of Scorpio, and its force is weakened.',
  ])('fires on: %s', s => {
    expect(boundaryQualifierSentences(s)).toHaveLength(1)
  })

  it.each([
    // A position named as a position, as the Divergence instruction allows.
    'Your Sun sits at the start of Leo in one account and well inside Cancer in the other.',
    // "narrow" about something else, with no boundary in the sentence.
    'The difference between the two accounts is narrow here.',
    // "boundary" about people, not signs, with no qualifier.
    'You hold a boundary with people long after it has been crossed.',
    // Boundaries between people, with a qualifier (PR #311 review).
    'You feel fragile when someone crosses a boundary.',
    'Your Moon in Cancer makes you fragile when someone crosses the boundary you set.',
    'You set firm boundaries with your family, and they feel less secure for a while.',
    // "only just" about time, with a qualifier and no placement.
    'You are only just beginning to trust people when the connection starts to feel unstable.',
    // A body in the sentence, a qualifier, and a boundary that is not a sign's.
    'Your Moon feels fragile at the boundary of what you can tolerate.',
    'Saturn in your seventh makes you tentative at the boundary between work and home.',
    'Your Mars is on the cusp of a decision, and your confidence feels shaky.',
    'With Venus in Libra, you feel less secure at the edge of a crowd.',
    'Your Sun is only just learning to rest, and the old drive still feels unstable.',
  ])('stays quiet on: %s', s => {
    expect(boundaryQualifierSentences(s)).toEqual([])
  })
})

describe('both are doctrine findings: a part carrying one is not cached', () => {
  const text = 'You start things quickly. Both accounts put your brightest self in the fifth house.'
  const findings = deterministicLetterFindings('divergence', text)

  it('the shared house blocks the cache', () => {
    const f = findings.find(x => x.check === 'matching-house')!
    expect(f).toBeDefined()
    expect(isDoctrineFinding(f)).toBe(true)
    expect(cacheable(findings)).toBe(false)
  })

  it('the boundary qualifier blocks the cache', () => {
    const b = deterministicLetterFindings('divergence', "You start things quickly. Your Sun is only just across the boundary, so the claim is a narrow one.")
    expect(b.some(x => x.check === 'sign-boundary' && isDoctrineFinding(x))).toBe(true)
    expect(cacheable(b)).toBe(false)
  })

  it('the fault is named in plain words, without quoting the draft', () => {
    for (const f of findings.filter(x => x.check === 'matching-house' || x.check === 'sign-boundary')) {
      expect(f.fault).not.toContain('brightest self')
    }
  })
})

describe('the writer is told both rules, and neither the brief nor the examples trip them', () => {
  it('the brief and the examples are clean', () => {
    expect(sharedHouseSentences(LETTER_STYLE_BRIEF)).toEqual([])
    expect(boundaryQualifierSentences(LETTER_STYLE_BRIEF)).toEqual([])
    expect(sharedHouseSentences(LETTER_EXAMPLES)).toEqual([])
    expect(boundaryQualifierSentences(LETTER_EXAMPLES)).toEqual([])
  })
})
