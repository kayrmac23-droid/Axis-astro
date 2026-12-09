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
import { formatSynthesisBlock, formatWriterFactsBlock } from '@/lib/interpretation-engine'
import type { LetterPlan } from '@/lib/letter/plan'

export { formatWriterFactsBlock }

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

/** A copy of the plan with every string cleaned of orb working. */
export function planForWriter<T extends LetterPlan>(plan: T): T {
  const walk = (v: unknown): unknown =>
    typeof v === 'string' ? stripOrbWorking(v)
      : Array.isArray(v) ? v.map(walk)
        : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
          : v
  return walk(plan) as T
}

/** The Divergence plan block, cleaned of orb working. */
export function divergenceFactsForWriter(chartData: DualChartData): string {
  return stripOrbWorking(formatSynthesisBlock(chartData))
}
