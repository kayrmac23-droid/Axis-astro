// lib/main-reading/write.ts
//
// The main reading's writing call: the plan in, the whole reading out, in one
// streamed call. The writer gets its brief, four worked entries, the plan and
// the facts the plan cites, and nothing of the section pipeline's rules or the
// checks' lists.
import Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import { getAnthropicKey } from '@/lib/env'
import { futureHabitualRepairer, repairFutureHabitual } from '@/lib/letter/tense-repair'
import { headingNormaliser, LETTER_THINKING_HEADROOM_TOKENS, LETTER_WRITER_EFFORT, normaliseHeadings, readerBlock } from '@/lib/letter/write'
import { MAIN_BODY_NAME } from '@/lib/main-reading/bodies'
import { MAIN_BRIEF } from '@/lib/main-reading/brief'
import { MAIN_EXAMPLES_BLOCK } from '@/lib/main-reading/examples'
import { formatChartFacts, mainReadingFacts, type BodyFacts } from '@/lib/main-reading/facts'
import { buildMainPlan, type MainEntryPlan, type MainPlan } from '@/lib/main-reading/plan'
import { MODEL, THINKING } from '@/lib/reading-model-config'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage } from '@/lib/usage-log'

/** The reading's target length: the sum of its entries'. */
export function mainTargetWords(facts: BodyFacts[]): number {
  return facts.reduce((n, b) => n + b.targetWords, 0)
}

function entryNotes(b: BodyFacts, e: MainEntryPlan): string {
  return [
    `[${b.body}] ${MAIN_BODY_NAME[b.body]}, about ${b.targetWords} words`,
    `What the two placements do together: ${e.together}`,
    ...e.points.map((p, i) => `Point ${i + 1}: ${p.claim}\n  In daily life: ${p.daily}\n  Evidence: ${p.facts.join(', ')}`),
    ...(e.strength ? [`Strength: ${e.strength}`] : []),
    ...(e.cost ? [`Cost: ${e.cost}`] : []),
  ].join('\n')
}

/** The user turn: the reader, the plan, the facts it cites, the task last. The plan's "test" stays behind. */
export function mainWriterBlocks(facts: BodyFacts[], plan: MainPlan, reader = ''): Anthropic.TextBlockParam[] {
  const cited = new Set(plan.entries.flatMap(e => e.points.flatMap(p => p.facts)))
  const notes = facts.map(b => entryNotes(b, plan.entries.find(e => e.body === b.body)!)).join('\n\n')
  const n = facts.length
  return [
    {
      type: 'text',
      text: [
        ...(reader ? [reader] : []),
        `<plan>\nYour working notes, for you alone.\n\n${notes}\n</plan>`,
        `<chart_facts>\n${formatChartFacts(facts, cited)}\n</chart_facts>`,
      ].join('\n\n'),
    },
    {
      type: 'text',
      text: `<task>\nWrite the reading: ${n} entries, in the order of the plan, about ${mainTargetWords(facts).toLocaleString('en-GB')} words in all. Start on the first entry's heading and finish on the last entry's last sentence. Each point in the plan gets a paragraph, and each entry comes close to its own word count.\n</task>`,
    },
  ]
}

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

/** Less than this left after a slow plan and the reading would be cut off part way. */
const MIN_WRITING_MS = 150_000

export interface WriteMainOptions {
  client?: Anthropic
  now?:    number
  /** When every model call has to have ended. */
  deadlineAt?: number
  onText?: (delta: string) => void
  onPlan?: (plan: MainPlan) => void
}

export async function writeMainReading(chart: DualChartData, options: WriteMainOptions = {}): Promise<{ text: string; stopReason: string | null; truncated: boolean }> {
  const client = options.client ?? getAnthropic()
  const facts = mainReadingFacts(chart)
  const plan = await buildMainPlan(chart, { client, now: options.now })
  options.onPlan?.(plan)

  const started = Date.now()
  if (options.deadlineAt && options.deadlineAt - started < MIN_WRITING_MS) {
    // The plan is kept, so the browser's retry starts here with the full time.
    throw new Error(`letter/main: too little time left to write (${Math.round((options.deadlineAt - started) / 1000)}s)`)
  }
  const stream = client.messages.stream({
    model:         MODEL,
    max_tokens:    mainTargetWords(facts) * 2 + LETTER_THINKING_HEADROOM_TOKENS,
    thinking:      THINKING,
    output_config: { effort: LETTER_WRITER_EFFORT },
    system: [
      { type: 'text', text: MAIN_BRIEF },
      { type: 'text', text: MAIN_EXAMPLES_BLOCK, cache_control: { type: 'ephemeral' } },
    ],
    messages: [{ role: 'user', content: mainWriterBlocks(facts, plan, readerBlock(chart, options.now)) }],
  })
  // As the letter does: the reader gets the repaired text as it streams, and
  // the text returned is the same repairs applied whole.
  let raw = ''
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
  const message = await stream.finalMessage()
  logUsage('letter/main', 'main-write', MODEL, message.usage, { stop: message.stop_reason ?? 'none', ms: Date.now() - started })
  assertNotRefusal(message.stop_reason, 'letter/main')
  const text = normaliseHeadings(repairFutureHabitual(raw))
  if (!text.trim()) throw new Error(`letter/main: empty generation (stop=${message.stop_reason})`)
  return { text, stopReason: message.stop_reason, truncated: message.stop_reason === 'max_tokens' }
}
