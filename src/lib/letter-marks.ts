// lib/letter-marks.ts
//
// The reader's marks on the reading: under each chapter, "That's me" or
// "Not me". This is how AXIS measures whether a reading lands: the share of
// chapters strangers mark true, by part, by chapter and by writer version,
// in place of an evaluator no human reading has validated
// (docs/research/whole-chart-synthesis.md, "Accountability").
//
// A mark is one named analytics event (lib/analytics.ts), the channel the
// privacy page already discloses; AXIS stores nothing new of its own (DOCTRINE:
// IDENTITY & STORAGE TIERS, FREE). The event carries the chapter's text,
// because "which interpretations land" cannot be read from an index alone; it
// never carries birth data. /privacy says so.
import { capture } from '@/lib/analytics'

export type MarkVerdict = 'yes' | 'no'
export type MarkPart = 'together' | 'tropical' | 'sidereal'

export const LETTER_MARK_EVENT = 'letter_mark'
// Long enough for any chapter; a cap, not a summary.
export const MARK_TEXT_MAX = 4000

export interface LetterMark {
  part:      MarkPart
  // The chapter's heading.
  theme:     string
  // The chapter's position in its part, from 0.
  paragraph: number
  verdict:   MarkVerdict
  text:      string
  // The writer's version, from the route's X-Axis-Writer header.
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
