// lib/letter/writer-facts.ts
//
// What the letter writer is given in place of the analysis context. The
// writer states what a placement or an aspect does in a life; the working that
// weighed it (orb figures, orb classes, applying and separating) stays with the
// analysis pass. That working reached the writer by two routes, and both are
// cleaned here: the plan's evidence strings, which are copied verbatim from the
// analysis context, and the Divergence plan block. The chart facts themselves
// come from formatWriterFactsBlock (interpretation-engine.ts).
//
// The analysis pass (plan.ts) keeps the full context: validatePlan checks each
// evidence string against it, so the plan is cleaned only on its way to the
// writer, never before validation or caching.
import type { DualChartData } from '@/lib/astro-calc'
import { buildDivergencePlan, formatWriterFactsBlock } from '@/lib/interpretation-engine'
import { uncertainSigns } from '@/lib/sign-range'
import type { LetterPlan } from '@/lib/letter/plan'

export { formatWriterFactsBlock }

/** Whether the reader gave a birth time. */
export function timeKnownFor(chartData: DualChartData): boolean {
  return chartData.birthData.birthTimeUnknown !== true
}

/**
 * One frame's facts for the writer. With no birth time the Ascendant, the
 * Midheaven, the houses and the chart ruler are left out, and a body whose sign
 * changes during the day shows both signs (formatWriterFactsBlock).
 */
export function writerFactsFor(chartData: DualChartData, frame: 'tropical' | 'sidereal'): string {
  return formatWriterFactsBlock(chartData[frame], frame, {
    timeKnown: timeKnownFor(chartData),
    uncertain: uncertainSigns(chartData).filter(u => u.frame === frame),
  })
}

const ORB_CLASS = '(?:tight|close|moderate|wide)'
const MOTION    = '(?:applying|separating)'
const ORB_FIG   = '(?:orb\\s*)?\\d+(?:\\.\\d+)?°'
const ASPECT    = '(?:major\\s+)?(?:aspects?|conjunctions?|sextiles?|squares?|trines?|oppositions?)'

// A comma-separated item inside a parenthesis that is orb working.
const WORKING_ITEM = new RegExp(`^(?:orb\\s*\\d+(?:\\.\\d+)?°|\\d+(?:\\.\\d+)?°|${ORB_CLASS}|${MOTION}|${ORB_CLASS} and ${ORB_CLASS} only|tightest first)$`, 'i')

/** Remove orb figures, orb classes and applying/separating from text the writer reads. */
export function stripOrbWorking(text: string): string {
  let out = text
  // "(orb 0.3°, tight, separating, Jupiter H2, Neptune H11)" → "(Jupiter H2, Neptune H11)";
  // "(separating)" → ""
  out = out.replace(/\s*\(([^()]*)\)/g, (whole, inner: string) => {
    const items = inner.split(',').map(s => s.trim())
    const kept  = items.filter(s => !WORKING_ITEM.test(s))
    if (kept.length === items.length) return whole
    return kept.length ? ` (${kept.join(', ')})` : ''
  })
  // ", orb 0.3°" / "orb 2.5°" outside a parenthesis
  out = out.replace(new RegExp(`,?\\s*\\borb\\s*\\d+(?:\\.\\d+)?°`, 'gi'), '')
  // "4 tight major aspects", "a close square" → class word dropped
  out = out.replace(new RegExp(`\\b${ORB_CLASS}\\s+(${ASPECT})\\b`, 'gi'), '$1')
  // "close fusion", "close and applying"
  out = out.replace(new RegExp(`\\b${ORB_CLASS}\\s+(?:and\\s+${MOTION}\\s+)?(fusion)\\b`, 'gi'), '$1')
  // Bare motion words, with a joining comma or "and", only on a line about an
  // aspect: "applying" in a sentence about a life is left alone.
  const aspectLine = new RegExp(`[☌□△⚹☍]|\\b(?:${ASPECT}|conjunct|opposite)\\b`, 'i')
  const motion = new RegExp(`(?:,\\s*|\\s+and\\s+)?\\b${MOTION}\\b`, 'gi')
  out = out.split('\n').map(line => aspectLine.test(line) ? line.replace(motion, '') : line).join('\n')
  // A leftover "°" orb figure in a list: ", 5.1°," → ","
  out = out.replace(new RegExp(`,\\s*${ORB_FIG}(?=,|\\))`, 'g'), '')
  return out.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1')
}

const ORDINAL = '(?:\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)'
// Words that start the next clause: a gloss ends before one of them.
const CLAUSE_WORD = '(?:so|which|but|where|that|because|forming|with|as|while|then|it|they|this|these|those|the|a|an|your|its|his|her|their|is|are|was|and\\s+(?:the|it|they|this|is|are|your|its))'
const GLOSS_WORD = `(?!${CLAUSE_WORD}\\b)[a-z][a-z'’-]*`
const HOUSE_GLOSS = new RegExp(
  `\\b(the\\s+${ORDINAL}\\s+house|your\\s+${ORDINAL}\\s+house|the\\s+house)\\s*,?\\s+of\\s+${GLOSS_WORD}(?:(?:\\s+(?:and|&)\\s+|,\\s+|\\s+)${GLOSS_WORD}){0,7}`,
  'gi',
)

/**
 * Remove a house's topic gloss ("the 6th house of work and daily routine" ->
 * "the 6th house"; "the house of money and values" -> "that house"), so the
 * writer is handed a number and not a topic to copy (the brief: "call a house
 * by its number"). Bounded to the gloss: a clause that follows stays.
 */
export function stripHouseGloss(text: string): string {
  return text.replace(HOUSE_GLOSS, (_m, head: string) => /^the\s+house$/i.test(head.trim()) ? 'that house' : head)
}

/**
 * Remove the structured house numbers the plan quotes from its context
 * ("· House 10", "Jupiter H2", "(H5)", "in House 8"), for a chart with no birth
 * time: they come from the noon placeholder. A house in running prose is left
 * to the critique (critique.ts, unknown-time-house).
 */
export function stripHouseNumbers(text: string): string {
  return text
    .replace(/\s*[·|,]\s*House \d{1,2}\b/g, '')
    .replace(/\s+in House \d{1,2}\b/g, '')
    .replace(/\s*\(H\d{1,2}\)/g, '')
    .replace(/\b([A-Z][a-z]+) H\d{1,2}\b/g, '$1')
}

/**
 * A copy of the plan with every string cleaned of orb working and house
 * glosses, and with no birth time, of house numbers. A theme's `contrast` is
 * left out: it is the analysis pass's test of its own claim, and its wording
 * ("a neighbouring chart") reached a delivered letter six times (2026-12-27).
 */
export function planForWriter<T extends LetterPlan>(plan: T, options: { timeKnown?: boolean } = {}): T {
  const timeKnown = options.timeKnown !== false
  const clean = (s: string) => {
    const out = stripHouseGloss(stripOrbWorking(s))
    return timeKnown ? out : stripHouseNumbers(out)
  }
  const walk = (v: unknown): unknown =>
    typeof v === 'string' ? clean(v)
      : Array.isArray(v) ? v.map(walk)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'contrast').map(([k, x]) => [k, walk(x)]))
          : v
  return walk(plan) as T
}

// Sentences buildDivergencePlan repeats on every entry of a kind, and the
// "core need" gloss on an angle. Each sentence is a rule, and the writer gets
// the rules once, in the Divergence task (write.ts DIVERGENCE_RULES); repeated
// on 30-odd entries they cost about a thousand uncached tokens a letter and set
// "conflict", "suffering" and "coping" in front of the writer as the words to
// avoid. letter-write.test.ts fails if the engine's wording drifts past these.
const DIVERGENCE_BOILERPLATE: readonly RegExp[] = [
  /\s*This is a divergence to be held open, not proof of conflict, suffering, or a coping history\./g,
  /\s*Tropical evidence only — part of the Tropical account; the Sidereal account does not use degree aspects\./g,
  /\s*Sidereal evidence only — part of the Sidereal account\./g,
  /\s*Each frame reads it in its own terms; agreement adds no certainty\./g,
  /\s*Birth time is known, so this angular sign change is available for comparison\./g,
]

// The engine's note on a held sign whose house number also matches. Its reason
// ("is arithmetic") was repeated to a reader on 2026-12-27; the rule is kept.
const MATCHING_HOUSE_NOTE = /\s*The matching house number \(H\d{1,2}\) is arithmetic — the Ascendant kept its sign too — and carries no meaning\./g

/** One Divergence evidence summary without the repeated rule sentences or a sign's "core need" gloss. */
export function trimDivergenceSummary(summary: string): string {
  let out = summary
  for (const re of DIVERGENCE_BOILERPLATE) out = out.replace(re, '')
  out = out.replace(MATCHING_HOUSE_NOTE, ' The house number is the same in both frames and carries no meaning.')
  return out.replace(/,\s*core need:[^)]*\)/g, ')').trim()
}

/**
 * The Divergence evidence the writer reads: the ranked divergences, the
 * evidence, and what each stretch of the part works from, in plain labels. Built
 * from buildDivergencePlan, the one evidence source, without the section
 * pipeline's per-section instructions (formatSynthesisBlock, still the
 * sections' block). The dasha is left out: the Sidereal part ends on it, and
 * the Divergence leaves it there. Cleaned of orb working.
 */
export function divergenceFactsForWriter(chartData: DualChartData): string {
  const plan = buildDivergencePlan(chartData)
  const isTiming = new Set(plan.evidence.filter(e => e.kind === 'timing').map(e => e.id))
  const ids = (xs: string[]) => xs.filter(id => !isTiming.has(id)).join(', ') || 'none'
  const subjectOf = (id: string) => plan.candidates.find(c => c.id === id)?.subject ?? id
  const lines: string[] = ['RANKED DIVERGENCES (by the weight of the body and the size of the shift; the first carries the most):']
  if (!plan.candidates.length) lines.push('  None: every compared body keeps its placement and condition in both frames, and they differ by degree only.')
  plan.candidates.forEach((c, i) => lines.push(`  ${i + 1}. [${c.id}] ${c.subject} — ${c.reasons.join('; ')}. Evidence: ${ids(c.evidenceIds)}`))
  lines.push('', 'EVIDENCE:')
  for (const e of plan.evidence) if (!isTiming.has(e.id)) lines.push(`  [${e.id}] (${e.kind}/${e.role}) ${trimDivergenceSummary(e.summary)}`)
  lines.push(
    '',
    `HELD SIGNS: ${ids(plan.allocation.agree)}`,
    `IN DEPTH, in rank order: ${ids(plan.allocation.diverge)}`,
    `THE TENSION: ${ids(plan.allocation.tension)}`,
    `FOR THE CLOSE: ${ids(plan.allocation.closing)}`,
  )
  if (plan.remaining.length) lines.push(`NAMED IN ONE CLAUSE: ${plan.remaining.map(id => `${subjectOf(id)} [${id}]`).join(', ')}`)
  return stripOrbWorking(lines.join('\n'))
}
