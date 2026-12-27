// lib/letter/revise.ts
//
// Critique and revise for one letter part. The reader has the first pass; this
// decides what the cache keeps. One revision at most: a new writer call whose
// request names the faults in plain words and does not include the failed draft
// (v10.41: the draft in the prompt outranks the instruction to leave it behind).
// The version with fewer findings is kept; on a tie, the first (it was written
// without a correction hanging over it).
import type Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import {
  evaluateLetterPart, letterCritiqueContext, type LetterCritique, type LetterFinding, type EvaluateLetterPartOptions,
} from '@/lib/letter/critique'
import { writeLetterPart, letterLengthInputFor, type LetterPart, type PriorPart, type WriteLetterPartOptions } from '@/lib/letter/write'
import type { LetterPlan } from '@/lib/letter/plan'

/** The faults to name to the writer, de-duplicated, in plain words. */
export function faultsFor(findings: LetterFinding[]): string[] {
  return Array.from(new Set(findings.map(f => f.fault)))
}

/** Which of two attempts to keep: fewer findings wins; a tie keeps the first; an empty rewrite never wins. */
export function pickFewerFindings(
  first:  { text: string; findings: LetterFinding[] },
  second: { text: string; findings: LetterFinding[] },
): { text: string; kept: 'first' | 'second' } {
  if (!second.text.trim()) return { text: first.text, kept: 'first' }
  return second.findings.length < first.findings.length
    ? { text: second.text, kept: 'second' }
    : { text: first.text, kept: 'first' }
}

/**
 * Revision is off unless AXIS_LETTER_REVISE is exactly "true". Measured
 * 2026-12-10 (docs/PIPELINE-HISTORY.md): on the reference chart a revision
 * raised the Tropical part's working leaks 4 to 5 and tied the other two, so
 * it costs two calls a part for no deterministic gain. The critique still runs.
 */
export function letterReviseEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AXIS_LETTER_REVISE === 'true'
}

/**
 * The rubric (one evaluation-model call per part) is off on the live route
 * unless AXIS_LETTER_RUBRIC is exactly "true". With revision off it changed
 * nothing the reader saw: its only live effect was a `the_law` score below the
 * bar blocking the cache, from an evaluator no human reading has validated,
 * at about $0.05 a part. The deterministic checks still decide the cache and
 * still log every finding. The comparison script runs the rubric regardless.
 */
export function letterRubricEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AXIS_LETTER_RUBRIC === 'true'
}

/**
 * A finding the cache must not keep: a doctrine breach (THE LAW, a banned
 * phrasing, a shared house read as agreement, a placement weakened by a sign
 * boundary, a house or dasha stated with no birth time, a sensitive subject)
 * or a gendered pronoun for the reader.
 */
export function isDoctrineFinding(f: LetterFinding): boolean {
  return f.check === 'banned-phrasing' || f.check === 'gendered-pronoun' ||
    f.check === 'matching-house' || f.check === 'sign-boundary' || f.check === 'unknown-time' ||
    f.check === 'sensitive-subject' ||
    (f.check === 'rubric' && f.criterion === 'the_law')
}

/**
 * A text is cacheable unless it is truncated (the caller's rule) or carries a
 * doctrine finding. Working leaks, "you'll", length, a re-derived aspect and
 * the other rubric criteria are logged, never blocking: an uncached letter
 * changes on every refresh and is paid for every time.
 */
export function cacheable(findings: LetterFinding[]): boolean {
  return !findings.some(isDoctrineFinding)
}

export interface CheckLetterPartInput {
  part:       LetterPart
  text:       string
  truncated:  boolean
  chartData:  DualChartData
  plan?:      LetterPlan
  priorParts: PriorPart[]
  now?:       number
  client?:    Anthropic
  // Called before each model call (critique or revision) with its kind: the
  // caller reserves the call against the daily budget here.
  beforeCall?: (kind: 'critique' | 'revise') => void
  // Called after each model call with the model's usage, for spend recording.
  afterCall?:  (kind: 'critique' | 'revise', usage: Anthropic.Usage | null) => void
  // False: critique only, never revise (the comparison script).
  revise?:     boolean
  // False: deterministic checks only, no evaluation-model call (the live
  // route's default, letterRubricEnabled). Defaults to true.
  rubric?:     boolean
  // Whether a revision still fits the time left. Defaults to true.
  canRevise?:  () => boolean
  evaluate?:   Pick<EvaluateLetterPartOptions, 'requestOptions'>
  write?:      Pick<WriteLetterPartOptions, 'requestOptions' | 'claims'>
}

export interface CheckLetterPartResult {
  text:    string
  kept:    'first' | 'second'
  first:   LetterCritique
  second?: LetterCritique
  // Why no revision ran, when there were findings.
  skipped?: 'disabled' | 'no-time' | 'revise-failed' | 'truncated' | 'unchecked'
  // The revised draft, kept or not, and why the kept version won: the revision
  // had fewer findings ("fewer"), as many ("tie": the first stays) or more
  // ("more": the first stays), or came back empty ("empty").
  revised?: string
  why?: 'fewer' | 'tie' | 'more' | 'empty'
  cacheable: boolean
}

export function whyKept(firstCount: number, second: { text: string; count: number }): 'fewer' | 'tie' | 'more' | 'empty' {
  if (!second.text.trim()) return 'empty'
  return second.count < firstCount ? 'fewer' : second.count === firstCount ? 'tie' : 'more'
}

export async function checkLetterPart(input: CheckLetterPartInput): Promise<CheckLetterPartResult> {
  const { part, chartData, plan, priorParts, client } = input
  const now = input.now ?? Date.now()
  const context = letterCritiqueContext(chartData, part, now)
  const timeKnown = chartData.birthData.birthTimeUnknown !== true
  const length = letterLengthInputFor(chartData)
  const run = async (text: string) => {
    // No model call, so nothing to reserve or price.
    if (input.rubric === false) return evaluateLetterPart(part, text, plan, context, { deterministicOnly: true, timeKnown, length })
    input.beforeCall?.('critique')
    return evaluateLetterPart(part, text, plan, context, {
      client, timeKnown, length, ...input.evaluate, onUsage: u => input.afterCall?.('critique', u),
    })
  }

  // A truncated part is never checked, revised or cached.
  if (input.truncated) {
    const first = await evaluateLetterPart(part, input.text, plan, context, { deterministicOnly: true, timeKnown, length })
    return { text: input.text, kept: 'first', first, skipped: 'truncated', cacheable: false }
  }

  const first = await run(input.text)
  if (first.findings.length === 0) return { text: input.text, kept: 'first', first, cacheable: true }
  const done = (skipped: CheckLetterPartResult['skipped']): CheckLetterPartResult =>
    ({ text: input.text, kept: 'first', first, skipped, cacheable: cacheable(first.findings) })

  if (input.revise === false) return done('disabled')
  if (input.canRevise && !input.canRevise()) return done('no-time')

  let revised: Awaited<ReturnType<typeof writeLetterPart>>
  try {
    input.beforeCall?.('revise')
    revised = await writeLetterPart(part, chartData, priorParts, {
      client, now, plan, revision: faultsFor(first.findings), ...input.write,
      onUsage: u => input.afterCall?.('revise', u),
    })
  } catch {
    return done('revise-failed')
  }
  if (revised.truncated) return done('truncated')
  // A rewrite the claim gate could not check in full never replaces the first.
  if (revised.claims?.unchecked) return done('unchecked')

  const second = await run(revised.text)
  const pick = pickFewerFindings({ text: input.text, findings: first.findings }, { text: revised.text, findings: second.findings })
  const kept = pick.kept === 'second' ? second : first
  return {
    text: pick.text, kept: pick.kept, first, second, revised: revised.text,
    why: whyKept(first.findings.length, { text: revised.text, count: second.findings.length }),
    cacheable: cacheable(kept.findings),
  }
}

/** One greppable line: what the critique found and what the cache kept. */
export function formatLetterCheckLog(part: LetterPart, r: CheckLetterPartResult, outcome: string): string {
  const one = (f: LetterFinding) => {
    const n = f.count && f.count > 1 ? `×${f.count}` : ''
    const p = f.patterns ? `[${Object.entries(f.patterns).map(([k, v]) => `${k}:${v}`).join(',')}]` : ''
    return f.check === 'rubric' && f.criterion ? `rubric:${f.criterion}` : `${f.check}${n}${p}`
  }
  const checks = (c?: LetterCritique) => c ? (c.findings.map(one).join(',') || '-') : '-'
  return `[AXIS_LETTER_CHECK] part=${part} outcome=${outcome} kept=${r.kept} first=${r.first.findings.length}(${checks(r.first)})` +
    (r.second ? ` second=${r.second.findings.length}(${checks(r.second)})` : '') + (r.why ? ` why=${r.why}` : '') + (r.skipped ? ` skipped=${r.skipped}` : '')
}
