// lib/together/check.ts
//
// What decides whether a part of the combined reading is kept for 30 days.
// Deterministic, after delivery, as the letter's check is (lib/letter/revise.ts).
import { proseFindings, type LetterFinding } from '@/lib/letter/critique'
import { isDoctrineFinding } from '@/lib/letter/revise'
import { countWords } from '@/lib/reading-quality-gate'
import { SAMPLE_CHAPTERS, SAMPLE_LINE, SAMPLE_OPENING } from '@/lib/sample-reading'
import type { ChapterSpec } from './chapters'
import { parseTogether } from './format'

const wordsOf = (t: string) => t.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? []
const RUN = 7
const runs = (t: string) => { const w = wordsOf(t); return w.slice(RUN - 1).map((_, i) => w.slice(i, i + RUN).join(' ')) }
let sample: Set<string> | null = null
const sampleRuns = () => (sample ??= new Set([SAMPLE_LINE, ...SAMPLE_OPENING, ...SAMPLE_CHAPTERS.flatMap(c => [c.heading, c.tropical, c.sidereal, ...c.paragraphs, c.keep ?? '', c.question ?? ''])].flatMap(runs)))

const TECHNIQUE = /\b(?:Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu|Ascendant|Lagna|Midheaven|nakshatra|Aries|Taurus|Gemini|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b|\b(?:your|the) (?:Sun|Moon)\b|\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+(?:st|nd|rd|th)) house\b(?= (?:holds|of your chart)|[.,;])/g

export function checkTogetherPart(text: string, specs: readonly ChapterSpec[], o: { timeKnown: boolean; target: number; first: boolean }): LetterFinding[] {
  const out = proseFindings(text, { timeKnown: o.timeKnown })
  const t = parseTogether(text)

  const got = t.chapters.map(c => c.bodies.join('-') || 'whole').join(' '), want = specs.map(c => c.key).join(' ')
  const bare = t.chapters.filter(c => !c.tropical || !c.sidereal || c.paragraphs.length < 3)
  if (got !== want || bare.length || (o.first && (!t.line || !t.opening.length))) out.push({
    check: 'shape', detail: `chapters "${got}", asked for "${want}"${bare.length ? `; ${bare.length} incomplete` : ''}`,
    fault: 'Write every chapter that was asked for, in order, in the layout given.',
  })

  const echo = runs(text).filter(r => sampleRuns().has(r))
  if (echo.length) out.push({ check: 'sample-echo', count: echo.length, detail: `repeats the worked example: "${echo[0]}"`, fault: 'Write new moments and new sentences for this reader.' })

  const technique = text.match(TECHNIQUE) ?? []
  if (technique.length) out.push({ check: 'technique', count: technique.length, detail: `chart terms in the prose: ${Array.from(new Set(technique)).slice(0, 6).join(', ')}`, fault: 'Write what the placements look like in a life. The page prints the placements.' })

  const words = countWords(text)
  if (words < o.target * .8 || words > o.target * 1.25) out.push({ check: 'length', detail: `${words} words, asked for ${o.target}`, fault: `Write about ${o.target} words.` })
  return out
}

/** Findings a part is not cached with: a doctrine breach, a missing chapter, the sample's own words. */
export const isTogetherDoctrineFinding = (f: LetterFinding): boolean => isDoctrineFinding(f) || f.check === 'shape' || f.check === 'sample-echo'
