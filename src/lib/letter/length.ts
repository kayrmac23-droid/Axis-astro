// lib/letter/length.ts
//
// How long each part of the letter is asked to be. DOCTRINE: LENGTH FOLLOWS
// EVIDENCE (ratified 19 December 2026) and THE READING WITHOUT A BIRTH TIME 5.
//
// About 8,000 words is a ceiling, not a quota: a part's target is set by the
// requirements its chart can meet. The figures live here and move with
// measurement without a new ruling (DOCTRINE point 6); the principle is law.
//  - A chart that meets every requirement gets LETTER_PART_TARGET_WORDS.
//  - Without a birth time the Tropical part loses its angles, houses and chart
//    ruler, and the Sidereal part its Lagna-lord spine, house lords and chapter
//    (point 4): LETTER_UNKNOWN_TIME_TARGET_WORDS.
//  - The Divergence scales with its evidence (point 3): a base for the held
//    signs and the divergences named in one clause, plus an allowance for each
//    divergence read in depth, at most four. Four in depth is today's 1,700.
// The band's floor sits below the scaled target (letterWordBand, ±10%; the
// check's tolerance, critique.ts), so a part that meets its evidence below the
// target is complete (point 5).
//
// Pure and client-safe (no SDK, no engine): the READING tab's progress bar
// reads the same figures (lib/letter-progress.ts).

export type LetterPartName = 'tropical' | 'sidereal' | 'divergence'

/** A chart that meets every requirement: the ceiling, about 7,500 in all. */
export const LETTER_PART_TARGET_WORDS: Record<LetterPartName, number> = {
  tropical:   3000,
  sidereal:   2800,
  divergence: 1700,
}

/** Starting values for a chart with no birth time (DOCTRINE point 4). */
export const LETTER_UNKNOWN_TIME_TARGET_WORDS: Record<'tropical' | 'sidereal', number> = {
  tropical: 2600,
  sidereal: 1800,
}

/** The Divergence: a base, plus an allowance per divergence read in depth (DOCTRINE point 3). */
export const DIVERGENCE_BASE_WORDS = 500
export const DIVERGENCE_WORDS_PER_DEPTH = 300
export const DIVERGENCE_MAX_DEPTH = 4

/** What a chart can give each part. `divergenceDepth` is the number of
 *  divergences buildDivergencePlan reads in depth (allocation.diverge). */
export interface LetterLengthInput {
  timeKnown: boolean
  divergenceDepth: number
}

/** A chart that meets every requirement. */
export const FULL_CHART_LENGTH: LetterLengthInput = { timeKnown: true, divergenceDepth: DIVERGENCE_MAX_DEPTH }

export function letterTargetWords(part: LetterPartName, input: LetterLengthInput = FULL_CHART_LENGTH): number {
  if (part === 'divergence') {
    const depth = Math.max(0, Math.min(DIVERGENCE_MAX_DEPTH, Math.floor(input.divergenceDepth)))
    return DIVERGENCE_BASE_WORDS + DIVERGENCE_WORDS_PER_DEPTH * depth
  }
  return input.timeKnown ? LETTER_PART_TARGET_WORDS[part] : LETTER_UNKNOWN_TIME_TARGET_WORDS[part]
}
