// lib/letter/plan.ts
//
// The letter's analysis pass (DOCTRINE: THE READING AS ONE DOCUMENT). Before any
// prose is written, one model call per frame reads that frame's whole context
// and chooses the themes the letter is organised by. The reader never sees a
// plan; the writer will receive it in place of the rubric. Nothing here is wired
// to a route or the UI yet: the letter is to be built behind AXIS_LETTER, and the
// section pipeline stays live until Kay rules on a side-by-side comparison.
//
// The Divergence gets no plan of its own: it keeps buildDivergencePlan.
import Anthropic from '@anthropic-ai/sdk'
import { createHash } from 'node:crypto'
import type { DualChartData } from '@/lib/astro-calc'
import {
  buildInterpretationContext, currentDashaKey, formatEliteChartBlock,
} from '@/lib/interpretation-engine'
import { NATAL_SECTION_ORDER } from '@/lib/reading-order'
import { MODEL, THINKING, THINKING_HEADROOM_TOKENS } from '@/lib/reading-model-config'
import {
  READING_PROMPT_VERSION, getCachedReading, normalizeBirthForKey, setCachedReading,
} from '@/lib/reading-cache'
import { getAnthropicKey } from '@/lib/env'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage } from '@/lib/usage-log'
import { LETTER_ANALYSIS_INSTRUCTIONS, retryClause } from '@/lib/letter/analysis-prompt'
import { validatePlan } from '@/lib/letter/validate-plan'
import { filterLetterContext } from '@/lib/letter/context-filter'
import { formatSectBlock } from '@/lib/letter/sect'

// Bump on any change to LETTER_ANALYSIS_INSTRUCTIONS, the plan shapes or the
// validation rules: it is in every plan's cache key.
export const LETTER_PROMPT_VERSION = 'letter-v5'

export type LetterFrame = 'tropical' | 'sidereal'

// ── Plan shapes ──────────────────────────────────────────────────────────────
// `evidence` is always a list of strings copied verbatim from the context the
// plan was built from; validatePlan rejects any that do not appear in it.

export interface PlanTheme {
  id:       string
  // Plain words: no planet, sign, house or aspect name.
  title:    string
  // One sentence.
  claim:    string
  // A claim most people would say is untrue of them. The analysis pass's own
  // test of the theme: planForWriter leaves it out.
  contrast: string
  gift:     string
  // Where the evidence establishes no cost, this says so (VALENCE FOLLOWS EVIDENCE).
  cost:     string
  // The one governing image.
  image:    string
  evidence: string[]
}

export interface ShapeStructure {
  structure: string
  evidence:  string[]
}

export interface AspectLedgerEntry {
  // "<Body> <conjunction|sextile|square|trine|opposition> <Body>", as the context names it.
  aspect: string
  // A theme id, or "none" for a wide aspect no theme needs.
  owner:  string
}

export interface TropicalPlan {
  frame:           'tropical'
  centralSentence: string
  shape:           ShapeStructure[]
  themes:          PlanTheme[]
  aspectLedger:    AspectLedgerEntry[]
}

export interface DashaLordPlan {
  lord:           string
  natalCondition: string
  rules:          number[]
  occupies:       number
}

export interface SiderealChapter {
  mahadasha:  DashaLordPlan & { until: string }
  antardasha: DashaLordPlan & { from: string; until: string }
  // Present tense, no events, no forecasts.
  foreground: string
  question:   string
  evidence:   string[]
}

export interface SiderealPlan {
  frame:           'sidereal'
  centralSentence: string
  // null only when the birth time is unknown (no Lagna to have a lord).
  lagnaLord: { lord: string; condition: string; carries: string; evidence: string[] } | null
  themes:    PlanTheme[]
  indications: {
    direction: 'same' | 'tilt'
    // Which way it tilts; empty when direction is "same".
    toward:    string
    summary:   string
    evidence:  string[]
  }
  // The Moon's or the Lagna's nakshatra, as a source of imagery. null only when
  // the birth time is unknown.
  nakshatraImage: { nakshatra: string; of: 'Moon' | 'Lagna'; image: string; evidence: string[] } | null
  // null only when computeVimshottariDasha returns null (unknown birth time).
  chapter: SiderealChapter | null
}

export type LetterPlan = TropicalPlan | SiderealPlan

// ── Context ──────────────────────────────────────────────────────────────────

export interface LetterContextOptions {
  // Clock for the dasha; the same value must reach validatePlan.
  now?: number
}

/**
 * The context one frame's plan is built from: that frame's chart block, then
 * buildInterpretationContext for every section of the frame in reading order.
 * The section pipeline gives each section only its own slice; a plan has to
 * see the whole frame to choose themes across it.
 */
export function buildLetterContext(chartData: DualChartData, frame: LetterFrame, options: LetterContextOptions = {}): string {
  // The facts without the section pipeline's stock glosses (context-filter.ts).
  return filterLetterContext(buildRawLetterContext(chartData, frame, options))
}

/** The frame's context as the section pipeline formats it, glosses and all. Exported for the filter's tests. */
export function buildRawLetterContext(chartData: DualChartData, frame: LetterFrame, options: LetterContextOptions = {}): string {
  const now = options.now ?? Date.now()
  const parts = [formatEliteChartBlock(chartData[frame], frame)]
  // Sect is Hellenistic technique: Tropical frame only (lib/letter/sect.ts).
  const sect = frame === 'tropical' ? formatSectBlock(chartData) : ''
  if (sect) parts.push(`\n${sect}`)
  for (const planetSection of NATAL_SECTION_ORDER[frame]) {
    parts.push(`\n### CONTEXT — ${frame}/${planetSection}\n${buildInterpretationContext(chartData, frame, planetSection, { now })}`)
  }
  return parts.join('\n')
}

// ── Cache ────────────────────────────────────────────────────────────────────

/**
 * Chart fingerprint + frame + LETTER_PROMPT_VERSION. Also keyed on:
 *  - READING_PROMPT_VERSION, because the plan is built from the engine's context
 *    and that version is bumped whenever the context format changes (CLAUDE.md,
 *    prompt rule 1). Without it a context change would leave 30 days of plans
 *    built from the old format.
 *  - the Pluto source and longitude, for the Tropical frame's aspects.
 *  - the current dasha period, for the Sidereal frame: the chapter names it, and
 *    a plan cached before a boundary must not name an ended period.
 */
export function letterPlanCacheKey(chartData: DualChartData, frame: LetterFrame, now: number = Date.now()): string {
  const pluto = chartData.tropical.planets.find(p => p.name === 'Pluto')
  const key = {
    ...normalizeBirthForKey(chartData.birthData),
    frame,
    letterVersion:  LETTER_PROMPT_VERSION,
    contextVersion: READING_PROMPT_VERSION,
    ayanamsa:       'lahiri',
    houseSystem:    'whole-sign',
    plutoSource:    chartData.plutoSource ?? 'local-meeus',
    plutoLon:       pluto ? Math.round(pluto.longitude * 100) / 100 : '',
    dasha:          frame === 'sidereal' ? currentDashaKey(chartData, now) : '',
  }
  return 'axis:letter-plan:' + createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 40)
}

// ── The model call ───────────────────────────────────────────────────────────

// A plan is the spine of an 8,000-word reading and is written once per chart,
// so it gets more planning than a section does (sections run at `low`).
export const LETTER_PLAN_EFFORT: Anthropic.OutputConfig['effort'] = 'medium'
// JSON plan budget; thinking headroom on top, as for the sections.
export const LETTER_PLAN_MAX_TOKENS = 8000 + THINKING_HEADROOM_TOKENS

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

export class LetterPlanError extends Error {
  constructor(public readonly frame: LetterFrame, public readonly failures: string[]) {
    super(`Letter plan (${frame}) failed validation twice:\n- ${failures.join('\n- ')}`)
    this.name = 'LetterPlanError'
  }
}

/** The JSON object in a reply, with any code fence or stray prose around it removed. */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{')
  const end   = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('the reply contains no JSON object')
  return JSON.parse(text.slice(start, end + 1))
}

export interface BuildLetterPlanOptions extends LetterContextOptions {
  client?:   Anthropic
  // Read and write the Redis cache (default true). Without Redis it is a no-op.
  useCache?: boolean
}

async function callOnce(client: Anthropic, frame: LetterFrame, context: string, failures: string[]): Promise<{ text: string; stop: string | null }> {
  const content: Anthropic.TextBlockParam[] = [{ type: 'text', text: context }]
  if (failures.length > 0) content.push({ type: 'text', text: retryClause(failures) })
  const msg = await client.messages.stream({
    model:         MODEL,
    max_tokens:    LETTER_PLAN_MAX_TOKENS,
    thinking:      THINKING,
    output_config: { effort: LETTER_PLAN_EFFORT },
    system:        [{ type: 'text', text: LETTER_ANALYSIS_INSTRUCTIONS[frame], cache_control: { type: 'ephemeral' } }],
    messages:      [{ role: 'user', content }],
  }).finalMessage()
  logUsage(`letter/${frame}`, 'letter-plan', MODEL, msg.usage, { stop: msg.stop_reason ?? 'none', attempt: failures.length > 0 ? 2 : 1 })
  assertNotRefusal(msg.stop_reason, `letter-plan/${frame}`)
  const text = msg.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map(b => b.text).join('')
  return { text, stop: msg.stop_reason }
}

function parseAndValidate(chartData: DualChartData, frame: LetterFrame, context: string, now: number, text: string, stop: string | null): { plan?: LetterPlan; failures: string[] } {
  if (stop === 'max_tokens') return { failures: ['the reply was cut off at max_tokens; the JSON is incomplete — keep every string short'] }
  let raw: unknown
  try { raw = extractJson(text) } catch (err) {
    return { failures: [`the reply is not valid JSON (${err instanceof Error ? err.message : String(err)})`] }
  }
  const failures = validatePlan(raw, { chartData, frame, context, now })
  return failures.length === 0 ? { plan: raw as LetterPlan, failures } : { failures }
}

export function buildLetterPlan(chartData: DualChartData, frame: 'tropical', options?: BuildLetterPlanOptions): Promise<TropicalPlan>
export function buildLetterPlan(chartData: DualChartData, frame: 'sidereal', options?: BuildLetterPlanOptions): Promise<SiderealPlan>
export function buildLetterPlan(chartData: DualChartData, frame: LetterFrame, options?: BuildLetterPlanOptions): Promise<LetterPlan>
/**
 * One frame's theme plan: one model call on the generation model, validated
 * deterministically. On a failure, one retry whose request names the failures
 * (and does not include the failed reply). A second failure throws
 * LetterPlanError listing them. A validated plan is cached for 30 days.
 */
export async function buildLetterPlan(chartData: DualChartData, frame: LetterFrame, options: BuildLetterPlanOptions = {}): Promise<LetterPlan> {
  const now      = options.now ?? Date.now()
  const useCache = options.useCache ?? true
  const context  = buildLetterContext(chartData, frame, { now })
  const key      = letterPlanCacheKey(chartData, frame, now)

  if (useCache) {
    const row = await getCachedReading(key)
    if (row) {
      // Re-validated on read: a row that no longer passes is a miss, not a plan.
      const hit = parseAndValidate(chartData, frame, context, now, row, 'end_turn')
      if (hit.plan) return hit.plan
    }
  }

  const client = options.client ?? getAnthropic()
  let failures: string[] = []
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { text, stop } = await callOnce(client, frame, context, failures)
    const result = parseAndValidate(chartData, frame, context, now, text, stop)
    if (result.plan) {
      if (useCache) await setCachedReading(key, JSON.stringify(result.plan))
      return result.plan
    }
    failures = result.failures
    console.log(`[AXIS_LETTER_PLAN] frame=${frame} attempt=${attempt} failures=${failures.length}`)
  }
  throw new LetterPlanError(frame, failures)
}
