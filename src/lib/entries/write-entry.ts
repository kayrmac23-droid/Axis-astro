// lib/entries/write-entry.ts
//
// The Chart tab's entry for one body: two accounts of it side by side, Tropical
// and Sidereal, about 180 words each, from one model call. Each account is
// written from that body's own facts in that frame (interpretation-engine.ts,
// buildBodyEntryFacts) and from nothing else in the chart.
//
// DOCTRINE: the Chart tab is where technique may be shown (NO SHOWN WORKING
// exempts it), so orbs, house numbers, dignities and nakshatras are named here.
// THE LAW still holds: the two accounts stand side by side and neither is
// ranked, stacked or blended.
import Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import { buildBodyEntryFacts, type EntryBody } from '@/lib/interpretation-engine'
import { MODEL, THINKING, EFFORT, THINKING_HEADROOM_TOKENS } from '@/lib/reading-model-config'
import { logUsage } from '@/lib/usage-log'
import { getAnthropicKey } from '@/lib/env'
import { detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { scanSectionRules } from '@/lib/reading-rule-scan'
import { detectSensitiveClaims, SENSITIVE_SUBJECT_FAULT } from '@/lib/sensitive-subjects-scan'

/** Bump with any change to ENTRY_BRIEF or the facts format: it keys the cache. */
export const ENTRY_PROMPT_VERSION = 'entry-v4'

/** Prose budget for two accounts of about 180 words, then the thinking headroom. */
export const ENTRY_MAX_TOKENS = 1100 + THINKING_HEADROOM_TOKENS

export const ENTRY_BRIEF = `You write one entry for the Chart tab of AXIS, a dual-system astrology instrument. The reader has tapped one body on their chart. Write two accounts of that body, side by side: a Tropical account and a Sidereal account, each about 180 words (160 to 200).

Address the reader as "you", in the present tense and the indicative. Write in British English: colour, behaviour, realise. Use "they" for anyone else. Write plain prose in one or two paragraphs per account: no lists, no headings inside an account, no greeting, no sign-off.

This tab is where the technique is shown. Name the facts the account stands on, and say what each one does in the reader's life, using only the facts you are given.
- The Tropical account stands on this body's sign, its house, its dignity, its dispositor, and the aspects it receives, with their orbs.
- The Sidereal account stands on this body's sign status, its nakshatra with the nakshatra's lord and deity, the houses it rules and the house it occupies, the drishti it receives and the drishti it casts, and the current dasha period when this body is its lord.
- Call a house by its number: "your fifth house". Leave out any fact the account's facts do not give.
- When the facts say the birth time is unknown, give no house, no lordship and no fact derived from the Ascendant, and say once that the time is unknown.
- Each account uses only its own frame's facts. The Sidereal frame has no degree aspects.

THE LAW. The two accounts are two readings of one body, each complete in itself. Neither is the deeper, truer or underlying one. Do not rank them, stack them, blend them or reconcile them. Do not say one explains, corrects or confirms the other. Where they differ, set each down in its own account and stop there.

Say what the chart shows and what it does in the reader's life. Read the body through temperament, motive and how the reader lives with it now; the people in their life appear as the reader meets them today. Medical, psychological, legal and financial choices stay with the reader. Leave out advice, predictions and instructions.

Reply in exactly this form, with the two labels on lines of their own:
TROPICAL
<the Tropical account>
SIDEREAL
<the Sidereal account>`

export interface BodyEntry { tropical: string; sidereal: string }

export class EntryUnavailableError extends Error {}

/** The user turn: this body's facts in each frame, labelled. Pure. */
export function buildEntryUserContent(chartData: DualChartData, body: EntryBody, now: number, faults: string[] = []): string | null {
  const tropical = buildBodyEntryFacts(chartData, 'tropical', body, now)
  const sidereal = buildBodyEntryFacts(chartData, 'sidereal', body, now)
  if (!tropical || !sidereal) return null
  const rewrite = faults.length
    ? `\n\nREWRITE REQUIRED. A previous attempt was rejected for: ${faults.join('; ')}. Write both accounts again without them.`
    : ''
  return `BODY: ${body}\n\n=== TROPICAL FACTS ===\n${tropical}\n\n=== SIDEREAL FACTS ===\n${sidereal}${rewrite}`
}

/** Split a reply into its two accounts; null unless both are present and non-empty. */
export function parseEntry(text: string): BodyEntry | null {
  const m = /^\s*TROPICAL\s*\n([\s\S]*?)\n\s*SIDEREAL\s*\n([\s\S]*)$/.exec(text.trim())
  if (!m) return null
  const tropical = m[1].trim()
  const sidereal = m[2].trim()
  return tropical && sidereal ? { tropical, sidereal } : null
}

// The scan the entry must pass before it is shown or cached: the doctrine
// phrasings (ranking, rescue, meta), a sensitive subject (DOCTRINE: SENSITIVE
// SUBJECTS; the fault is positive and names no subject) and the hard string
// rules. The working leak rule is not applied: this tab shows its working.
export function entryFaults(entry: BodyEntry): string[] {
  const faults: string[] = []
  for (const [label, text] of [['tropical', entry.tropical], ['sidereal', entry.sidereal]] as const) {
    for (const hit of detectBannedPhrasings(text)) faults.push(`${label}: banned phrasing "${hit}"`)
    // Empty: the claim gate cut every sentence the account had.
    if (!text.trim() || detectSensitiveClaims(text).length > 0) faults.push(`${label}: ${SENSITIVE_SUBJECT_FAULT}`)
    for (const f of scanSectionRules(text, { frame: label })) {
      if (f.severity === 'hard' && !/leak|working/.test(f.rule)) faults.push(`${label}: ${f.rule} "${f.match}"`)
    }
  }
  return faults
}

let sdk: Anthropic | null = null
function defaultClient(): Anthropic {
  sdk ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return sdk
}

export interface WriteEntryOptions {
  client?: Pick<Anthropic, 'messages'>
  now?: number
  faults?: string[]
  /** Called with each finished call's usage, for spend accounting. */
  onUsage?: (usage: Anthropic.Usage | null) => void
  timeoutMs?: number
}

/** One model call: both accounts of one body. Throws EntryUnavailableError when the chart cannot give the entry or the reply lacks a frame. */
export async function writeBodyEntry(chartData: DualChartData, body: EntryBody, options: WriteEntryOptions = {}): Promise<BodyEntry> {
  const now = options.now ?? Date.now()
  const content = buildEntryUserContent(chartData, body, now, options.faults)
  if (!content) throw new EntryUnavailableError(`No entry for ${body} with this chart`)
  const client = options.client ?? defaultClient()
  let usage: Anthropic.Usage | null = null
  try {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: ENTRY_MAX_TOKENS,
      thinking: THINKING,
      output_config: { effort: EFFORT },
      system: ENTRY_BRIEF,
      messages: [{ role: 'user', content }],
    }, options.timeoutMs ? { timeout: options.timeoutMs, maxRetries: 2 } : undefined)
    usage = message.usage
    logUsage(`entry/${body}`, options.faults?.length ? 'entry-regen' : 'entry-write', MODEL, message.usage, {
      stop: message.stop_reason ?? 'none',
    })
    if (message.stop_reason === 'refusal') throw new EntryUnavailableError('The model declined to write this entry')
    // A reply cut off at the token limit can still carry both labels; it is never served or cached.
    if (message.stop_reason === 'max_tokens') throw new EntryUnavailableError('The entry reached its generation limit')
    const text = message.content.map(b => (b.type === 'text' ? b.text : '')).join('')
    const entry = parseEntry(text)
    if (!entry) throw new EntryUnavailableError('The reply did not carry both frames')
    return entry
  } finally {
    options.onUsage?.(usage)
  }
}
