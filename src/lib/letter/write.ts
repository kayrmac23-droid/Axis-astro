// lib/letter/write.ts
//
// The letter's writer (DOCTRINE: THE READING AS ONE DOCUMENT). One streaming
// call per part on the generation model. The writer receives the style brief,
// the two worked examples, the frame's theme plan and its exact chart facts,
// and the parts already written. It never receives SHARED_RULES or the
// evaluator's rubric: the rubric checks finished prose only. Behind AXIS_LETTER
// (app/api/letter/route.ts); the section pipeline stays live.
import Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import { formatWriterFactsBlock, planForWriter, divergenceFactsForWriter } from '@/lib/letter/writer-facts'
import { SYNTHESIS_SYSTEM_PROMPT } from '@/lib/prompts'
import { MODEL, THINKING, EFFORT, THINKING_HEADROOM_TOKENS } from '@/lib/reading-model-config'
import { getAnthropicKey } from '@/lib/env'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage } from '@/lib/usage-log'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'
import { buildLetterPlan, type LetterPlan, type BuildLetterPlanOptions } from '@/lib/letter/plan'
import { repairFutureHabitual, futureHabitualRepairer } from '@/lib/letter/tense-repair'
import { formatSectBlock, readerAge } from '@/lib/letter/sect'

export type LetterPart = 'tropical' | 'sidereal' | 'divergence'

// Bump on any change to the writer's inputs (brief, examples, facts, plan
// cleaning, part shapes, length): it binds the stored parts (thread.ts), so a
// later part is never written after a part from an older writer.
export const LETTER_WRITER_VERSION = 'letter-writer-v5'
export const LETTER_PARTS: readonly LetterPart[] = ['tropical', 'sidereal', 'divergence']

export interface PriorPart { part: LetterPart; text: string }

// Target words per part, about 7,500 in all.
export const LETTER_PART_TARGET_WORDS: Record<LetterPart, number> = {
  tropical:   3000,
  sidereal:   2800,
  divergence: 1700,
}

// The hard length instruction: the target, and a band of ±10% around it.
export function letterWordBand(part: LetterPart): { target: number; min: number; max: number } {
  const target = LETTER_PART_TARGET_WORDS[part]
  return { target, min: Math.round(target * 0.9 / 50) * 50, max: Math.round(target * 1.1 / 50) * 50 }
}

// Prose tokens per English word in this voice. The prose budget is 1.3× the
// target in tokens: room for the band above and little more. Thinking counts
// against max_tokens, so THINKING_HEADROOM_TOKENS goes on top, as for the
// sections (CLAUDE.md: size prose in the prose budget, never by trimming the
// headroom). A part that runs past the prose budget is cut off and arrives
// truncated, so the budget is a backstop: the instruction sets the length.
export const LETTER_TOKENS_PER_WORD = 1.35
export const LETTER_PROSE_BUDGET_FACTOR = 1.3
export function letterProseTokens(part: LetterPart): number {
  return Math.ceil(LETTER_PART_TARGET_WORDS[part] * LETTER_TOKENS_PER_WORD * LETTER_PROSE_BUDGET_FACTOR)
}
export function letterMaxTokens(part: LetterPart): number {
  return letterProseTokens(part) + THINKING_HEADROOM_TOKENS
}

/** Every heading line, whatever its level, as "## ". */
export function normaliseHeadingLine(line: string): string {
  return line.replace(/^[ \t]*#{1,6}[ \t]+/, '## ')
}
export function normaliseHeadings(text: string): string {
  return text.split('\n').map(normaliseHeadingLine).join('\n')
}

/**
 * Normalises headings on a stream: holds the current line until it ends, so a
 * heading is rewritten before any of it reaches the reader. Text after the last
 * newline is held only until the next delta or flush().
 */
export function headingNormaliser(emit: (text: string) => void) {
  // `held` is text at the start of a line that could still become a heading;
  // once a line is known not to be one, the rest of it streams straight through.
  let held = ''
  let midLine = false
  const feed = (chunk: string) => {
    for (const piece of chunk.split(/(?<=\n)/)) {
      if (midLine) {
        emit(piece)
        midLine = !piece.endsWith('\n')
        continue
      }
      held += piece
      if (held.endsWith('\n')) { emit(normaliseHeadingLine(held)); held = ''; continue }
      // Still possibly a heading: only spaces and #s so far, or a # line.
      if (/^[ \t]*#/.test(held) || /^[ \t]*$/.test(held)) continue
      emit(held); held = ''; midLine = true
    }
  }
  return {
    push: feed,
    flush() { if (held) { emit(normaliseHeadingLine(held)); held = '' } },
  }
}

// What each part opens and closes on. Plain positive form, as the brief is.
const PART_SHAPE: Record<LetterPart, string> = {
  tropical:
    'Write the Tropical part. Open on the shape of the whole chart, about 500 words, under a plain-language heading of your own: the plan\'s central sentence and its shape structures, read as one system. Then write one theme per entry in the plan, in the plan\'s order, each under "## " and its title word for word.',
  sidereal:
    'Write the Sidereal part. Open on the Lagna lord, under a plain-language heading of your own: where it sits, its condition, and what it carries through the chart. Then write one theme per entry in the plan, in the plan\'s order, each under "## " and its title word for word, using the plan\'s indications and the nakshatra image where they belong. End on the chapter, under a plain-language heading of your own: the dasha read through its lords, with its dates given once, closing on the question the plan gives for the sub-period.',
  divergence:
    'Write The Divergence: one continuous part, under "## " headings of your own in plain language. Read the signs both frames agree on, then the ranked divergences in their order with the fullest room going to the first, then the tension between the leading ones, and close on how your reader lives with the two accounts side by side.',
}

/** The evidence rules of the Divergence frame prompt, sliced from the one source. */
export function divergenceEvidenceRules(): string {
  const start = SYNTHESIS_SYSTEM_PROMPT.indexOf('EVIDENCE DISCIPLINE')
  const end   = SYNTHESIS_SYSTEM_PROMPT.indexOf('THE DIVERGENCE — VOICE')
  if (start < 0 || end <= start) throw new Error('SYNTHESIS_SYSTEM_PROMPT: EVIDENCE DISCIPLINE block not found')
  return SYNTHESIS_SYSTEM_PROMPT.slice(start, end).trim()
}

const PART_TITLE: Record<LetterPart, string> = {
  tropical: 'THE TROPICAL PART', sidereal: 'THE SIDEREAL PART', divergence: 'THE DIVERGENCE',
}

export interface LetterRequestInput {
  part:       LetterPart
  chartData:  DualChartData
  priorParts: PriorPart[]
  // Required for tropical and sidereal; ignored for divergence. Given as built:
  // it is cleaned of orb working here (planForWriter).
  plan?:      LetterPlan
  // A rewrite turn (critique.ts → revise.ts): the faults of an earlier attempt,
  // each in plain words. The attempt itself is never included (v10.41: the
  // failed draft in the prompt outranks the instruction to leave it behind).
  revision?:  string[]
  // The clock the reader's age is computed at. Defaults to now.
  now?:       number
}

/** The reader block: their age, so every moment is set in a life of that age. Empty if the date is unusable. */
export function readerBlock(chartData: DualChartData, now: number = Date.now()): string {
  const age = readerAge(chartData, now)
  return age === null ? '' : `YOUR READER: ${age} years old.`
}

/** The rewrite turn: faults named in plain words, no draft, no rubric. */
export function letterRevisionBlock(faults: string[]): string {
  const items = faults.map(f => `· ${f}`).join('\n')
  return `REWRITE REQUIRED\n\nAn earlier attempt at this part fell short in ${faults.length === 1 ? 'one way' : 'these ways'}:\n\n${items}\n\nWrite the part again, in full, from the plan and the chart facts, keeping the plan's order, the voice and the length band, and correcting ${faults.length === 1 ? 'that' : 'each'} fault without adding new ones. Your reply is the part and nothing else: the reader never sees this note, so the prose never mentions a rewrite.`
}

/** The system blocks: the brief and the examples, nothing else. Identical for every part. */
export function letterSystemBlocks(): Anthropic.TextBlockParam[] {
  return [{ type: 'text', text: `${LETTER_STYLE_BRIEF}\n\n${LETTER_EXAMPLES}`, cache_control: { type: 'ephemeral' } }]
}

/** The user content for one part. Pure: no model call. */
export function letterUserBlocks({ part, chartData, priorParts, plan, revision, now }: LetterRequestInput): Anthropic.TextBlockParam[] {
  const blocks: Anthropic.TextBlockParam[] = []

  // The letter so far, first and cached, so a later part reuses the prefix.
  const prior = priorParts.filter(p => p.part !== part && p.text.trim())
  if (prior.length > 0) {
    const text = prior.map(p => `──── ${PART_TITLE[p.part]} (already written; your reader has read it) ────\n\n${p.text.trim()}`).join('\n\n')
    blocks.push({ type: 'text', text: `THE LETTER SO FAR\n\n${text}\n\n──── END OF THE LETTER SO FAR ────`, cache_control: { type: 'ephemeral' } })
  }

  let evidence: string
  if (part === 'divergence') {
    evidence = [
      'EVIDENCE RULES FOR THE DIVERGENCE',
      divergenceEvidenceRules(),
      '',
      divergenceFactsForWriter(chartData),
    ].join('\n')
  } else {
    if (!plan || plan.frame !== part) throw new Error(`writeLetterPart(${part}): a ${part} plan is required`)
    // Sect is Hellenistic technique: the Tropical facts only (lib/letter/sect.ts).
    const sect = part === 'tropical' ? formatSectBlock(chartData) : ''
    evidence = [
      `THE ${part.toUpperCase()} PLAN (the themes, their order and the aspect ledger; the reader never sees it)`,
      JSON.stringify(planForWriter(plan), null, 2),
      '',
      `EXACT CHART FACTS — ${part.toUpperCase()}`,
      formatWriterFactsBlock(chartData[part], part),
      ...(sect ? ['', sect] : []),
    ].join('\n')
  }
  const reader = readerBlock(chartData, now)
  if (reader) evidence = `${reader}\n\n${evidence}`
  blocks.push({ type: 'text', text: evidence })

  const { target, min, max } = letterWordBand(part)
  const n = (x: number) => x.toLocaleString('en-GB')
  const continuity = prior.length > 0
    ? ' Your reader has read the letter so far: refer back to it by handle and spend your words on what is new.'
    : ''
  blocks.push({ type: 'text', text: `${PART_SHAPE[part]}${continuity}\n\nLENGTH, a hard requirement: write ${n(target)} words, and keep the part between ${n(min)} and ${n(max)} words. Give the space to the strongest themes and finish the part inside that band.` })
  if (revision && revision.length > 0) blocks.push({ type: 'text', text: letterRevisionBlock(revision) })
  return blocks
}

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

export interface WriteLetterPartOptions {
  client?: Anthropic
  // Clock for the dasha; also passed to buildLetterPlan.
  now?: number
  // A plan already in hand (skips buildLetterPlan).
  plan?: LetterPlan
  // Passed to buildLetterPlan (useCache etc.).
  planOptions?: Omit<BuildLetterPlanOptions, 'client' | 'now'>
  // Called with each text delta as it arrives, headings already normalised and
  // "you'll" already in the present (tense-repair.ts).
  onText?: (delta: string) => void
  // Called with the frame's plan once it is in hand (tropical and sidereal).
  onPlan?: (plan: LetterPlan) => void
  // Called once per finished call with its usage, for spend accounting.
  onUsage?: (usage: Anthropic.Usage | null) => void
  // SDK request options for the writing call (timeout, retries).
  requestOptions?: Anthropic.RequestOptions
  // Faults of an earlier attempt, in plain words: this call is a rewrite.
  revision?: string[]
}

export interface LetterPartResult {
  text:      string
  stopReason: string | null
  truncated: boolean
  usage:     Anthropic.Usage | null
}

/**
 * Write one part of the letter. Builds (or reads from the cache) the frame's
 * plan for tropical and sidereal, then streams the part on the generation model.
 * Throws ModelRefusalError on a refusal and an Error on an empty reply.
 */
export async function writeLetterPart(
  part: LetterPart,
  chartData: DualChartData,
  priorParts: PriorPart[],
  options: WriteLetterPartOptions = {},
): Promise<LetterPartResult> {
  const now    = options.now ?? Date.now()
  const client = options.client ?? getAnthropic()
  const plan = part === 'divergence'
    ? undefined
    : options.plan ?? await buildLetterPlan(chartData, part, { ...options.planOptions, client, now })
  if (plan) options.onPlan?.(plan)

  const started = Date.now()
  let usage: Anthropic.Usage | null = null
  try {
    const stream = client.messages.stream({
      model:         MODEL,
      max_tokens:    letterMaxTokens(part),
      thinking:      THINKING,
      output_config: { effort: EFFORT },
      system:        letterSystemBlocks(),
      messages:      [{ role: 'user', content: letterUserBlocks({ part, chartData, priorParts, plan, revision: options.revision, now }) }],
    }, options.requestOptions)
    let raw = ''
    // Model text → present-tense repair → heading normaliser → the reader. The
    // returned text is the same pipeline applied whole, so the reader, the
    // thread and the cache hold the same words.
    const headings = headingNormaliser(t => options.onText?.(t))
    const out = futureHabitualRepairer(t => headings.push(t))
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        raw += event.delta.text
        out.push(event.delta.text)
      }
    }
    out.flush()
    headings.flush()
    const text = normaliseHeadings(repairFutureHabitual(raw))
    const message = await stream.finalMessage()
    usage = message.usage
    logUsage(`letter/${part}`, options.revision ? 'letter-revise' : 'letter-write', MODEL, message.usage, {
      stop: message.stop_reason ?? 'none', prior: priorParts.length, ms: Date.now() - started,
    })
    assertNotRefusal(message.stop_reason, `letter/${part}`)
    if (!text.trim()) throw new Error(`letter/${part}: empty generation (stop=${message.stop_reason})`)
    return { text, stopReason: message.stop_reason, truncated: message.stop_reason === 'max_tokens', usage }
  } finally {
    options.onUsage?.(usage)
  }
}
