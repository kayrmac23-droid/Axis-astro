// lib/letter/compare.ts
//
// The measures scripts/compare-letter.mjs prints for each version of a reading
// (the checked letter, the current section reading): plain counts over text.
// Pure, so each is tested on fixture text (letter-compare.test.ts).
import { countWords } from '@/lib/reading-quality-gate'
import { detectWorkingLeaks } from '@/lib/letter/leak-scan'
import { mostRepeatedAspect, splitSections, type AspectRef } from '@/lib/letter/critique'

export interface VersionMetrics {
  words:             number
  workingLeaks:      number
  thisPerson:        number
  mahadasha:         number
  // The aspect named in the most sentences, and how many.
  topAspect:         { key: string; count: number } | null
}

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length

export function versionMetrics(text: string, aspects: AspectRef[]): VersionMetrics {
  return {
    words:        countWords(text),
    workingLeaks: detectWorkingLeaks(text).length,
    thisPerson:   count(text, /\bthis person\b/gi),
    mahadasha:    count(text, /\bmaha-?dasha\b/gi),
    topAspect:    mostRepeatedAspect(text, aspects),
  }
}

/** The mean of each criterion's score over the critiques that have one. */
export function meanScores(verdicts: Array<Partial<Record<string, number>> | null>): Record<string, number> {
  const sums: Record<string, { n: number; total: number }> = {}
  for (const v of verdicts) if (v) for (const [k, x] of Object.entries(v)) {
    if (typeof x !== 'number') continue
    const s = (sums[k] ??= { n: 0, total: 0 }); s.n++; s.total += x
  }
  return Object.fromEntries(Object.entries(sums).map(([k, s]) => [k, Math.round(s.total / s.n * 100) / 100]))
}

/** The first `n` words of the text, headings and all, with an ellipsis when cut. */
export function firstWords(text: string, n: number): string {
  const words = text.trim().split(/\s+/)
  return words.length <= n ? words.join(' ') : words.slice(0, n).join(' ') + ' …'
}

/** The last "## " section of a part: for the Sidereal part, the dasha chapter. */
export function lastSection(text: string): string {
  const sections = splitSections(text)
  const last = sections[sections.length - 1]
  return last ? (last.heading ? `## ${last.heading}\n\n` : '') + last.body.trim() : ''
}

/**
 * The Divergence of a section reading saved as text: from the line that
 * names it ("The Divergence", "Part 3", with any heading marks) to the end.
 * Null when no such line exists.
 */
export function extractDivergence(text: string): string | null {
  const lines = text.split('\n')
  const i = lines.findIndex(l => /^\s*(?:#{1,6}\s*)?(?:part\s*3\b.*|the divergence\b.*)$/i.test(l) && l.trim().length < 80)
  return i < 0 ? null : lines.slice(i).join('\n').trim()
}
