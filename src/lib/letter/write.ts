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
import { writerFactsFor, planForWriter, divergenceFactsForWriter, timeKnownFor } from '@/lib/letter/writer-facts'
import { MODEL, THINKING } from '@/lib/reading-model-config'
import { getAnthropicKey } from '@/lib/env'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage, type ModelCallKind } from '@/lib/usage-log'
import { claimGate, formatClaimGateLog, type ClaimGateOptions, type ClaimGateResult } from '@/lib/claim-gate'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'
import { buildLetterPlan, type LetterPlan, type SiderealPlan, type BuildLetterPlanOptions } from '@/lib/letter/plan'
import { repairFutureHabitual, futureHabitualRepairer } from '@/lib/letter/tense-repair'
import { formatSectBlock, readerAge } from '@/lib/letter/sect'
import { LETTER_PART_TARGET_WORDS, FULL_CHART_LENGTH, letterTargetWords, type LetterLengthInput } from '@/lib/letter/length'
import { buildDivergencePlan } from '@/lib/interpretation-engine'

export { LETTER_PART_TARGET_WORDS, letterTargetWords, type LetterLengthInput } from '@/lib/letter/length'

export type LetterPart = 'tropical' | 'sidereal' | 'divergence'

// Bump on any change to the writer's inputs (brief, examples, facts, plan
// cleaning, part shapes, length): it binds the stored parts (thread.ts), so a
// later part is never written after a part from an older writer.
export const LETTER_WRITER_VERSION = 'letter-writer-v13'
export const LETTER_PARTS: readonly LetterPart[] = ['tropical', 'sidereal', 'divergence']

export interface PriorPart { part: LetterPart; text: string }

// What this chart can give each part (DOCTRINE: LENGTH FOLLOWS EVIDENCE,
// lib/letter/length.ts): whether the birth time is known, and how many
// divergences The Divergence reads in depth.
export function letterLengthInputFor(chartData: DualChartData): LetterLengthInput {
  return { timeKnown: timeKnownFor(chartData), divergenceDepth: buildDivergencePlan(chartData).allocation.diverge.length }
}

// The hard length instruction: the chart's target, and a band of ±10% around it.
export function letterWordBand(part: LetterPart, input: LetterLengthInput = FULL_CHART_LENGTH): { target: number; min: number; max: number } {
  const target = letterTargetWords(part, input)
  return { target, min: Math.round(target * 0.9 / 50) * 50, max: Math.round(target * 1.1 / 50) * 50 }
}

// The writer plans at `medium`, one step above the section pipeline's EFFORT.
// A part is about 3,000 words written in one pass, so how far the model plans
// before it writes decides whether the themes hold together; low effort widens
// the spread between samples of the same request (reading-model-config.ts, the
// v10.59 opening section), and that spread is what a reader meets as an uneven
// letter. Cost: on the section pipeline medium ran ~40% dearer than low
// (Chicago, 2026-11-12). The visible price is the first part's first words: the
// later parts are written while the reader reads the one before.
// Unmeasured on the letter: check `out=`, `stop=` and `ms=` on the three
// letter-write [AXIS_USAGE] lines of the first real run.
export const LETTER_WRITER_EFFORT: Anthropic.OutputConfig['effort'] = 'medium'

// Thinking counts against max_tokens and medium thinks more than low (the
// `diverge` section thought ~10k tokens at medium), so the writer gets its own
// headroom above the shared 14k. The headroom is a cap, not a target: raising
// it turns a part that would have been cut off into a finished one. A part cut
// off reaches the reader marked incomplete with no retry; a part that overruns
// the route's 292s deadline gets the retryable sentinel, and the page retries it
// once (lib/reading-parts.ts) with the plan already cached (plan.ts caches before the write), so
// the cap errs high. Worst case, a first visit's Tropical request is the plan
// (63s measured, 2026-12-09) plus 5,265 + 20,000 tokens at the plan pass's
// ~130 tokens/s: ~257s of the 292s. The writer streams, so the SDK's 10-minute
// limit on non-streaming calls does not apply.
export const LETTER_THINKING_HEADROOM_TOKENS = 20000

// Prose tokens per English word in this voice. The prose budget is 1.3× the
// target in tokens: room for the band above and little more. The thinking
// headroom goes on top (CLAUDE.md: size prose in the prose budget, never by
// trimming the headroom). A part that runs past the prose budget is cut off and
// arrives truncated, so the budget is a backstop: the instruction sets the length.
export const LETTER_TOKENS_PER_WORD = 1.35
export const LETTER_PROSE_BUDGET_FACTOR = 1.3
// Sized on the full-chart target, the ceiling: a cap, never the instruction, so
// a scaled-down part keeps the same backstop (LENGTH FOLLOWS EVIDENCE 1).
export function letterProseTokens(part: LetterPart): number {
  return Math.ceil(LETTER_PART_TARGET_WORDS[part] * LETTER_TOKENS_PER_WORD * LETTER_PROSE_BUDGET_FACTOR)
}
export function letterMaxTokens(part: LetterPart): number {
  return letterProseTokens(part) + LETTER_THINKING_HEADROOM_TOKENS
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

// What each part opens and closes on. Plain positive form, as the brief is. A
// part's shape follows what its plan and facts hold: with no birth time there
// is no Lagna lord and no chapter to open or end on (DOCTRINE, FRAME TECHNIQUE
// 6), and asking for them made the writer reach for the noon placeholder.
const SHAPE_TROPICAL =
  'Write the Tropical part. Open on the shape of the whole chart, about 500 words, under a plain-language heading of your own: the plan\'s central sentence and its shape structures, read as one system. Then write one theme per entry in the plan, in the plan\'s order, each under "## " and its title word for word.'
const TROPICAL_UNKNOWN_TIME =
  ' Your reader\'s birth time is unknown, so this part reads signs, dignities and the aspects between planets; say so once, in the opening. Name a planet whose sign is uncertain in <chart_facts> with both of its possible signs, and read only what the two signs share.'
const SIDEREAL_UNKNOWN_TIME =
  ' Your reader\'s birth time is unknown, so this part reads each graha by its sign, its sign status and the drishti and same-sign conjunctions between signs; say so once, in the opening. Name a graha whose sign is uncertain in <chart_facts> with both of its possible signs, and read only what the two signs share.'
const SHAPE_DIVERGENCE =
  'Write The Divergence: one continuous part, under "## " headings of your own in plain language. Read each held sign in <divergence_evidence> once in each frame\'s own terms, or, when every compared body changes sign, say so in one plain sentence. Then read the ranked divergences in their order, with the fullest room going to the first. Then read the one tension <divergence_evidence> gives, where it gives one. Close on how your reader lives with the two accounts side by side.'

// The Divergence's evidence rules, written for the letter. Until v6 the writer
// was handed a slice of SYNTHESIS_SYSTEM_PROMPT written for four sections (it
// named "the Lagna section" and "a section"), in negative form ("Do not
// compute", "NOT … evidence of conflict, suffering"), and it repeated what the
// evidence entries already said 30-odd times (writer-facts.ts).
export const DIVERGENCE_RULES = [
  'EVIDENCE FOR THE DIVERGENCE',
  '· Everything you say about either frame comes from <divergence_evidence>, exactly as given there: the ranked divergences, the held signs, each placement and its condition, each relationship and each reliability limit.',
  '· Each relationship belongs to the frame it is listed under: a Tropical aspect sits in the Tropical account, and a drishti or a same-sign conjunction sits in the Sidereal account.',
  '· A held sign is one sign read twice, once in each frame\'s terms, and the two readings stand side by side at equal weight.',
  '· A changed placement shows where the two accounts part. Give each divergence the size its evidence gives it: a narrow one takes a sentence or two and stays open, and struggle or inner division enter only where the evidence names them.',
  '· Read the divergences under IN DEPTH fully, the first with the most room, and give each one under NAMED IN ONE CLAUSE a single clause.',
  '· The dasha chapter closed the Sidereal part, and it stays there.',
].join('\n')

/** The part's shape, from what its plan and facts hold. */
export function partShape(part: LetterPart, plan: LetterPlan | undefined, timeKnown: boolean): string {
  if (part === 'divergence') return SHAPE_DIVERGENCE
  if (part === 'tropical') return SHAPE_TROPICAL + (timeKnown ? '' : TROPICAL_UNKNOWN_TIME)
  const p = plan?.frame === 'sidereal' ? plan as SiderealPlan : undefined
  const open = p?.lagnaLord
    ? 'Open on the Lagna lord, under a plain-language heading of your own: where it sits, its condition, and what it carries through the chart.'
    : 'Open on the plan\'s central sentence, under a plain-language heading of your own.'
  const uses = p?.nakshatraImage ? 'the plan\'s indications and the nakshatra image' : 'the plan\'s indications'
  const close = p?.chapter
    ? 'End on the chapter, under a plain-language heading of your own: the dasha read through its lords, with its dates given once, closing on the question the plan gives for the sub-period.'
    : 'Close on the theme the plan puts last.'
  return `Write the Sidereal part. ${open}${timeKnown ? '' : SIDEREAL_UNKNOWN_TIME} Then write one theme per entry in the plan, in the plan's order, each under "## " and its title word for word, using ${uses} where they belong. ${close}`
}

const PART_NAME: Record<LetterPart, string> = {
  tropical: 'The Tropical part', sidereal: 'The Sidereal part', divergence: 'The Divergence',
}

/**
 * One earlier part, as its own block. Byte-identical in every later request,
 * so the Divergence call reads the Tropical part from the cache the Sidereal
 * call wrote (until v6 the parts shared one block, whose text changed as the
 * letter grew, and nothing carried over).
 */
export function earlierPartBlock(p: PriorPart): string {
  return `<earlier_part name="${PART_NAME[p.part]}">\n${p.text.trim()}\n</earlier_part>`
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

/**
 * The reader block: their age, so every moment is set in a life of that age,
 * and an unknown birth time, so the writer knows why the facts hold no houses.
 * Empty when there is nothing to say.
 */
export function readerBlock(chartData: DualChartData, now: number = Date.now()): string {
  const age = readerAge(chartData, now)
  const lines: string[] = []
  if (age !== null) lines.push(`Age: ${age}.`)
  if (!timeKnownFor(chartData)) lines.push('Birth time: unknown. The Ascendant, the houses, the lordships and the dasha depend on it, so the facts you are given leave them out.')
  return lines.length ? `<reader>\n${lines.join('\n')}\n</reader>` : ''
}

/** The rewrite turn: faults named in plain words, no draft, no rubric. */
export function letterRevisionBlock(faults: string[]): string {
  const items = faults.map(f => `· ${f}`).join('\n')
  return `REWRITE REQUIRED\n\nAn earlier attempt at this part fell short in ${faults.length === 1 ? 'one way' : 'these ways'}:\n\n${items}\n\nWrite the part again, in full, from the evidence above, keeping the plan's order, the voice and the length band, and correcting ${faults.length === 1 ? 'that' : 'each'} fault without adding new ones. Your reply is the part and nothing else: the reader never sees this note, so the prose never mentions a rewrite.`
}

/** The system blocks: the brief and the examples, nothing else. Identical for every part. */
export function letterSystemBlocks(): Anthropic.TextBlockParam[] {
  return [{ type: 'text', text: `${LETTER_STYLE_BRIEF}\n\n${LETTER_EXAMPLES}`, cache_control: { type: 'ephemeral' } }]
}

/**
 * The user content for one part. Pure: no model call. Data in tags, the task
 * last: each earlier part (cached, one block each), then <reader>, the
 * evidence (<plan> and <chart_facts>, or <divergence_evidence>), then <task>.
 */
export function letterUserBlocks({ part, chartData, priorParts, plan, revision, now }: LetterRequestInput): Anthropic.TextBlockParam[] {
  const blocks: Anthropic.TextBlockParam[] = []
  const timeKnown = timeKnownFor(chartData)

  // The letter so far, first and cached, so a later part reuses the prefix.
  const prior = priorParts.filter(p => p.part !== part && p.text.trim())
  for (const p of prior) blocks.push({ type: 'text', text: earlierPartBlock(p), cache_control: { type: 'ephemeral' } })

  const evidence: string[] = []
  const reader = readerBlock(chartData, now)
  if (reader) evidence.push(reader)
  if (part === 'divergence') {
    evidence.push(`<divergence_evidence>\n${divergenceFactsForWriter(chartData)}\n</divergence_evidence>`)
  } else {
    if (!plan || plan.frame !== part) throw new Error(`writeLetterPart(${part}): a ${part} plan is required`)
    // Sect is Hellenistic technique: the Tropical facts only (lib/letter/sect.ts).
    const sect = part === 'tropical' ? formatSectBlock(chartData) : ''
    evidence.push(
      `<plan frame="${part}">\nYour working notes for this part, for you alone.\n${JSON.stringify(planForWriter(plan, { timeKnown }), null, 2)}\n</plan>`,
      `<chart_facts frame="${part}">\n${writerFactsFor(chartData, part)}${sect ? `\n\n${sect}` : ''}\n</chart_facts>`,
    )
  }
  blocks.push({ type: 'text', text: evidence.join('\n\n') })

  const { target, min, max } = letterWordBand(part, letterLengthInputFor(chartData))
  const n = (x: number) => x.toLocaleString('en-GB')
  const continuity = prior.length > 0
    ? ' Your reader has read each earlier part: refer back to it by a short handle and spend your words on what is new.'
    : ''
  const task = [
    `${partShape(part, plan, timeKnown)}${continuity}`,
    ...(part === 'divergence' ? ['', DIVERGENCE_RULES] : []),
    '',
    `LENGTH, a hard requirement: write ${n(target)} words, and keep the part between ${n(min)} and ${n(max)} words. Give the space to the strongest themes and finish the part inside that band.`,
  ].join('\n')
  blocks.push({ type: 'text', text: `<task>\n${task}\n</task>` })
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
  // The claim gate (lib/claim-gate.ts). Given, every passage is checked before
  // onText sees it, and the returned text is the checked one.
  claims?: Omit<ClaimGateOptions, 'label'>
}

export interface LetterPartResult {
  text:      string
  stopReason: string | null
  truncated: boolean
  usage:     Anthropic.Usage | null
  // What the claim gate did, when it ran. A text with an unchecked passage must
  // not be cached.
  claims?:   ClaimGateResult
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

  return streamProse({
    label: `letter/${part}`, kind: options.revision ? 'letter-revise' : 'letter-write', prior: priorParts.length,
    maxTokens: letterMaxTokens(part), system: letterSystemBlocks(),
    content: letterUserBlocks({ part, chartData, priorParts, plan, revision: options.revision, now }),
  }, { ...options, client })
}

export interface ProseRequest {
  /** For the log lines, for example "letter/sidereal". */
  label:     string
  kind:      ModelCallKind
  prior:     number
  maxTokens: number
  system:    Anthropic.TextBlockParam[]
  content:   Anthropic.TextBlockParam[]
}

/**
 * One streamed writing call, for the letter and the combined reading
 * (lib/together/write.ts): model text → present-tense repair → heading
 * normaliser → claim gate → the reader. The returned text is the same pipeline
 * applied whole, so the reader, the thread and the cache hold the same words.
 */
export async function streamProse(
  req: ProseRequest,
  options: Pick<WriteLetterPartOptions, 'onText' | 'onUsage' | 'requestOptions' | 'claims'> & { client: Anthropic },
): Promise<LetterPartResult> {
  const started = Date.now()
  let usage: Anthropic.Usage | null = null
  try {
    const stream = options.client.messages.stream({
      model:         MODEL,
      max_tokens:    req.maxTokens,
      thinking:      THINKING,
      output_config: { effort: LETTER_WRITER_EFFORT },
      system:        req.system,
      messages:      [{ role: 'user', content: req.content }],
    }, options.requestOptions)
    let raw = ''
    const toReader = (t: string) => options.onText?.(t)
    const gate = options.claims ? claimGate(toReader, { ...options.claims, label: req.label }) : null
    const headings = headingNormaliser(t => (gate ? gate.push(t) : toReader(t)))
    const out = futureHabitualRepairer(t => headings.push(t))
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        raw += event.delta.text
        out.push(event.delta.text)
      }
    }
    out.flush()
    headings.flush()
    const message = await stream.finalMessage()
    usage = message.usage
    logUsage(req.label, req.kind, MODEL, message.usage, {
      stop: message.stop_reason ?? 'none', prior: req.prior, ms: Date.now() - started,
    })
    assertNotRefusal(message.stop_reason, req.label)
    const claims = gate ? await gate.finish() : undefined
    if (claims) console.log(formatClaimGateLog(req.label, claims))
    const text = claims ? claims.text : normaliseHeadings(repairFutureHabitual(raw))
    if (!text.trim()) throw new Error(`${req.label}: empty generation (stop=${message.stop_reason})`)
    return { text, stopReason: message.stop_reason, truncated: message.stop_reason === 'max_tokens', usage, ...(claims ? { claims } : {}) }
  } finally {
    options.onUsage?.(usage)
  }
}
