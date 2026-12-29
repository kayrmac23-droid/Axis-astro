// lib/letter-marks.ts
//
// The reader's marks on the letter: under each paragraph, "THAT'S ME" or
// "NOT ME". This is how AXIS measures whether a reading lands: the share of
// paragraphs strangers mark true, by part, by theme and by writer version,
// in place of an evaluator no human reading has validated
// (docs/research/whole-chart-synthesis.md, "Accountability").
//
// A mark is one named analytics event (lib/analytics.ts), the channel the
// privacy page already discloses; AXIS stores nothing new of its own (DOCTRINE:
// IDENTITY & STORAGE TIERS, FREE). The event carries the paragraph's text,
// because "which interpretations land" cannot be read from an index alone; it
// never carries birth data. /privacy says so.
import { capture } from '@/lib/analytics'

export type MarkVerdict = 'yes' | 'no'
/** 'main' is the main reading (MainReadingPanel): its theme is the planet's name. */
export type MarkPart = 'tropical' | 'sidereal' | 'divergence' | 'main'

export const LETTER_MARK_EVENT = 'letter_mark'
// Long enough for any paragraph the letter writes; a cap, not a summary.
export const MARK_TEXT_MAX = 1600

export interface LetterMark {
  part:      MarkPart
  // The "## " heading the paragraph sits under ('' before the first one).
  theme:     string
  // The paragraph's position in its part, counting paragraphs only, from 0.
  paragraph: number
  verdict:   MarkVerdict
  text:      string
  // LETTER_WRITER_VERSION, from the route's X-Axis-Writer header.
  writer:    string
}

/** The event's properties: text capped, everything else as given. */
export function letterMarkProperties(m: LetterMark): Record<string, string | number> {
  return {
    part: m.part,
    theme: m.theme.slice(0, 200),
    paragraph: m.paragraph,
    verdict: m.verdict,
    text: m.text.length > MARK_TEXT_MAX ? m.text.slice(0, MARK_TEXT_MAX) : m.text,
    writer: m.writer || 'unknown',
  }
}

export function recordLetterMark(m: LetterMark): void {
  capture(LETTER_MARK_EVENT, letterMarkProperties(m))
}

export interface MarkTarget { theme: string; paragraph: number }

/** For each block of a part, the theme and paragraph index a mark on it carries; null for a heading. */
export function markTargets(blocks: Array<{ kind: 'heading' | 'paragraph'; text: string }>): Array<MarkTarget | null> {
  let theme = ''
  let n = 0
  return blocks.map(b => {
    if (b.kind === 'heading') { theme = b.text; return null }
    return { theme, paragraph: n++ }
  })
}
