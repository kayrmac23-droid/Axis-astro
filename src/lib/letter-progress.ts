// What the READING tab shows while the letter is being written (LetterPanel).
//
// An uncached part is silent before its first word: the analysis pass (Tropical
// and Sidereal), then the writer's thinking, then the stream. The client sees
// only three real events per part (request sent, first word, last word), so the
// progress shown is built from those and from the words already on screen.
// Nothing here guesses at a server phase it cannot see.
//
// Client-safe on purpose: lib/letter/write.ts pulls in the SDK, so the targets
// are restated here and pinned to LETTER_PART_TARGET_WORDS by a test
// (letter-progress.test.ts).

export type LetterPartKey = 'tropical' | 'sidereal' | 'divergence'
export type LetterPartStatus = 'queued' | 'streaming' | 'done' | 'failed'

/** = LETTER_PART_TARGET_WORDS (lib/letter/write.ts). */
export const LETTER_DISPLAY_TARGET_WORDS: Record<LetterPartKey, number> = {
  tropical:   3000,
  sidereal:   2800,
  divergence: 1700,
}

/** A streaming bar stops short of full: a part can end under its target, and
 *  the bar fills only when the part is actually done. */
export const STREAMING_CEILING = 0.96

export type LetterPartPhase = 'next' | 'preparing' | 'writing' | 'written' | 'stopped'

export interface LetterPartProgress {
  phase: LetterPartPhase
  words: number
  /** 0..1, how much of the bar to fill. */
  fraction: number
}

export function countLetterWords(text: string): number {
  const t = text.trim()
  return t ? t.split(/\s+/).length : 0
}

export function letterPartProgress(status: LetterPartStatus, text: string, part: LetterPartKey): LetterPartProgress {
  const words = countLetterWords(text)
  const ratio = Math.min(words / LETTER_DISPLAY_TARGET_WORDS[part], STREAMING_CEILING)
  switch (status) {
    case 'done':      return { phase: 'written', words, fraction: 1 }
    case 'failed':    return { phase: 'stopped', words, fraction: ratio }
    case 'streaming': return words === 0
      ? { phase: 'preparing', words, fraction: 0 }
      : { phase: 'writing', words, fraction: ratio }
    default:          return { phase: 'next', words, fraction: 0 }
  }
}

/** The whole letter, weighted by each part's target: what the READING tab
 *  label shows while the reader is on CHART. */
export function letterOverallFraction(progress: Record<LetterPartKey, LetterPartProgress>): number {
  const keys = Object.keys(LETTER_DISPLAY_TARGET_WORDS) as LetterPartKey[]
  const total = keys.reduce((n, k) => n + LETTER_DISPLAY_TARGET_WORDS[k], 0)
  const done = keys.reduce((n, k) => n + progress[k].fraction * LETTER_DISPLAY_TARGET_WORDS[k], 0)
  return Math.max(0, Math.min(1, done / total))
}

/** m:ss, for the elapsed count beside a part that is preparing. */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
