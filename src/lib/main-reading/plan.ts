// lib/main-reading/plan.ts
//
// The main reading's planning call: one plan over both charts, made before any
// prose. It decides what each planet's two placements do together and which
// facts each point rests on. Code checks the plan against the facts, with one
// retry that names the faults. Cached 30 days, so a retry of a failed writing
// call does not pay for the plan twice.
import Anthropic from '@anthropic-ai/sdk'
import { createHash } from 'node:crypto'
import type { DualChartData } from '@/lib/astro-calc'
import { getAnthropicKey } from '@/lib/env'
import { extractJson, LETTER_PLAN_EFFORT, LETTER_PLAN_MAX_TOKENS } from '@/lib/letter/plan'
import { readerBlock } from '@/lib/letter/write'
import { formatChartFacts, mainReadingFacts, type BodyFacts, type MainBody } from '@/lib/main-reading/facts'
import { MAIN_PLAN_PROMPT, mainPlanRetry } from '@/lib/main-reading/plan-prompt'
import { getCachedReading, normalizeBirthForKey, setCachedReading } from '@/lib/reading-cache'
import { MODEL, THINKING } from '@/lib/reading-model-config'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage } from '@/lib/usage-log'

/** In both of the main reading's cache keys. Bump on any change to its facts, prompts, examples or checks. */
export const MAIN_READING_VERSION = 'main-v2'

export interface MainPoint { claim: string; daily: string; facts: string[] }
export interface MainEntryPlan {
  body:     MainBody
  /** What the two placements do in this person at once. */
  together: string
  points:   MainPoint[]
  strength: string | null
  cost:     string | null
  /** A claim a different chart would contradict. Never sent to the writer. */
  test:     string
}
export interface MainPlan { entries: MainEntryPlan[] }

export class MainPlanError extends Error {
  constructor(public readonly failures: string[]) {
    super(`Main reading plan failed its checks twice:\n- ${failures.join('\n- ')}`)
    this.name = 'MainPlanError'
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const filled = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/** Points per entry: fewer where the sign is the same in both charts. */
const pointRange = (held: boolean): [number, number] => held ? [2, 3] : [3, 5]
const MIN_FACTS_BEYOND_SIGNS = 2

/** Every fault, in words the retry can act on. An empty list is a valid plan. */
export function validateMainPlan(raw: unknown, facts: BodyFacts[]): string[] {
  if (!isObject(raw) || !Array.isArray(raw.entries)) return ['the reply is not a JSON object with an "entries" list']
  const out: string[] = []
  const entries = raw.entries.filter(isObject)
  if (entries.length < raw.entries.length) out.push('"entries" holds something that is not an object')

  const known = new Map(facts.map(b => [b.body as string, b]))
  const factById = new Map(facts.flatMap(b => b.facts).map(f => [f.id, f]))
  for (const b of facts) {
    const n = entries.filter(e => e.body === b.body).length
    if (n === 0) out.push(`there is no entry for ${b.body}`)
    if (n > 1) out.push(`${b.body} has ${n} entries; give it one`)
  }

  const pairOwner = new Map<string, { body: string; id: string }>()
  for (const e of entries) {
    const body = known.get(String(e.body))
    if (!body) { out.push(`"${String(e.body)}" is not a planet in <chart_facts>`); continue }
    const name = body.body
    if (!filled(e.together)) out.push(`${name}: "together" is empty`)
    if (!filled(e.test)) out.push(`${name}: "test" is empty`)
    for (const k of ['strength', 'cost'] as const) {
      if (e[k] != null && typeof e[k] !== 'string') out.push(`${name}: "${k}" must be a sentence or null`)
    }

    const listed = Array.isArray(e.points) ? e.points : []
    const points = listed.filter(isObject)
    if (points.length < listed.length) out.push(`${name}: "points" holds something that is not an object`)
    const [min, max] = pointRange(body.held)
    if (points.length < min || points.length > max) out.push(`${name}: has ${points.length} points; give ${min} to ${max}`)

    const beyondSigns = new Set<string>()
    let paired = false
    for (const p of points) {
      if (!filled(p.claim) || !filled(p.daily)) out.push(`${name}: a point has an empty "claim" or "daily"`)
      const frames = new Set<string>()
      const ids = Array.isArray(p.facts) ? p.facts.filter(filled) : []
      if (ids.length === 0 || ids.length < (p.facts as unknown[]).length) out.push(`${name}: a point has no "facts"; give the ids it rests on`)
      for (const id of ids) {
        const f = factById.get(id)
        if (!f) { out.push(`${name}: "${id}" is not a fact id in <chart_facts>`); continue }
        if (f.body !== name) { out.push(`${name}: "${f.id}" belongs to ${f.body}`); continue }
        frames.add(f.frame)
        if (f.kind !== 'sign') beyondSigns.add(f.id)
        if (f.pair) {
          const owner = pairOwner.get(f.pair)
          if (!owner) pairOwner.set(f.pair, { body: name, id: f.id })
          else if (owner.body !== name) out.push(`${owner.body} and ${name} both use the same relationship (${owner.id}, ${f.id}): give it to one of them`)
        }
      }
      if (frames.size === 2) paired = true
    }
    if (beyondSigns.size < MIN_FACTS_BEYOND_SIGNS) out.push(`${name}: rests on ${beyondSigns.size} facts beyond the signs; use at least ${MIN_FACTS_BEYOND_SIGNS}`)
    if (points.length > 0 && !paired) out.push(`${name}: no point rests on both charts; at least one must`)
  }
  return Array.from(new Set(out))
}

/**
 * Drops the ids a point can do without: another planet's fact, a repeat, or a
 * relationship an earlier entry already owns. A point left with nothing keeps
 * what it had, so validation names the fault. Changes `raw` in place.
 */
function dropSpareIds(raw: unknown, facts: BodyFacts[]): void {
  if (!isObject(raw) || !Array.isArray(raw.entries)) return
  const factById = new Map(facts.flatMap(b => b.facts).map(f => [f.id, f]))
  const pairOwner = new Map<string, unknown>()
  for (const e of raw.entries.filter(isObject)) {
    for (const p of (Array.isArray(e.points) ? e.points : []).filter(isObject)) {
      if (!Array.isArray(p.facts)) continue
      const ids: unknown[] = p.facts
      const kept = ids.filter((id, i) => {
        const f = factById.get(String(id))
        if (!f) return true   // not a fact at all: the claim may rest on it, so the retry hears about it
        return f.body === e.body && ids.indexOf(id) === i && (!f.pair || (pairOwner.get(f.pair) ?? e.body) === e.body)
      })
      if (kept.length > 0) p.facts = kept
      for (const id of p.facts as unknown[]) {
        const pair = factById.get(String(id))?.pair
        if (pair && !pairOwner.has(pair)) pairOwner.set(pair, e.body)
      }
    }
  }
}

/** The points with no Tropical-only one beside a Sidereal-only one: those that rest on both charts go between. */
function interleave(points: MainPoint[]): MainPoint[] {
  const frames = (p: MainPoint) => {
    const t = p.facts.some(id => id.includes('.t.')), s = p.facts.some(id => id.includes('.s.'))
    return t && s ? 'both' : t ? 't' : 's'
  }
  const kinds = points.map(frames)
  if (!kinds.some((k, i) => i > 0 && k !== 'both' && kinds[i - 1] !== 'both' && k !== kinds[i - 1])) return points
  const first = kinds.find(k => k !== 'both')
  const of = (want: (k: string) => boolean) => points.filter((_, i) => want(kinds[i]))
  return [...of(k => k === first), ...of(k => k === 'both'), ...of(k => k !== first && k !== 'both')]
}

/** A valid plan with its entries in reading order, its points interleaved and an absent strength or cost as null. */
function normalise(raw: MainPlan, facts: BodyFacts[]): MainPlan {
  return {
    entries: facts.map(b => {
      const e = raw.entries.find(x => x.body === b.body)!
      return { ...e, points: interleave(e.points), strength: e.strength ?? null, cost: e.cost ?? null }
    }),
  }
}

/** What both of the main reading's rows are keyed on. No dasha: the facts hold none. */
export function mainFingerprint(chart: DualChartData): string {
  const pluto = chart.tropical.planets.find(p => p.name === 'Pluto')
  const key = {
    ...normalizeBirthForKey(chart.birthData),
    version:     MAIN_READING_VERSION,
    plutoSource: chart.plutoSource ?? 'local-meeus',
    plutoLon:    pluto ? Math.round(pluto.longitude * 100) / 100 : '',
  }
  return createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 40)
}
export const mainPlanCacheKey = (chart: DualChartData): string => `axis:main-plan:${mainFingerprint(chart)}`

// Upstash parses a stored JSON object back into an object, and getCachedReading
// takes only strings, so a bare JSON row would never be read. The prefix keeps it text.
const ROW_PREFIX = 'main-plan\n'

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

async function callOnce(client: Anthropic, context: string, failures: string[]): Promise<{ text: string; stop: string | null }> {
  const content: Anthropic.TextBlockParam[] = [{ type: 'text', text: context }]
  if (failures.length > 0) content.push({ type: 'text', text: mainPlanRetry(failures) })
  const started = Date.now()
  const msg = await client.messages.stream({
    model:         MODEL,
    max_tokens:    LETTER_PLAN_MAX_TOKENS,
    thinking:      THINKING,
    output_config: { effort: LETTER_PLAN_EFFORT },
    system:        [{ type: 'text', text: MAIN_PLAN_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages:      [{ role: 'user', content }],
  }).finalMessage()
  logUsage('letter/main', 'main-plan', MODEL, msg.usage, { stop: msg.stop_reason ?? 'none', attempt: failures.length > 0 ? 2 : 1, ms: Date.now() - started })
  assertNotRefusal(msg.stop_reason, 'main-plan')
  const text = msg.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map(b => b.text).join('')
  return { text, stop: msg.stop_reason }
}

function parse(text: string, stop: string | null, facts: BodyFacts[]): { plan?: MainPlan; failures: string[] } {
  if (stop === 'max_tokens') return { failures: ['the reply was cut off before the JSON ended; keep every string short'] }
  let raw: unknown
  try { raw = extractJson(text) } catch (err) {
    return { failures: [`the reply is not valid JSON (${err instanceof Error ? err.message : String(err)})`] }
  }
  dropSpareIds(raw, facts)
  const failures = validateMainPlan(raw, facts)
  return failures.length === 0 ? { plan: normalise(raw as MainPlan, facts), failures } : { failures }
}

/** The chart's plan: from the cache, or one call and at most one retry. Throws MainPlanError after two failures. */
export async function buildMainPlan(chart: DualChartData, options: { client?: Anthropic; now?: number } = {}): Promise<MainPlan> {
  const facts = mainReadingFacts(chart)
  const key = mainPlanCacheKey(chart)
  const row = await getCachedReading(key)
  if (row?.startsWith(ROW_PREFIX)) {
    // Checked again on read: a row that no longer passes is a miss, not a plan.
    const hit = parse(row.slice(ROW_PREFIX.length), 'end_turn', facts)
    if (hit.plan) return hit.plan
  }

  const client = options.client ?? getAnthropic()
  const reader = readerBlock(chart, options.now)
  const context = `<chart_facts>\n${formatChartFacts(facts)}\n</chart_facts>${reader ? `\n\n${reader}` : ''}`
  let failures: string[] = []
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { text, stop } = await callOnce(client, context, failures)
    const result = parse(text, stop, facts)
    if (result.plan) {
      await setCachedReading(key, ROW_PREFIX + JSON.stringify(result.plan))
      return result.plan
    }
    failures = result.failures
    console.log(`[AXIS_MAIN_PLAN] attempt=${attempt} failures=${failures.length} first=${failures[0]?.slice(0, 160)}`)
  }
  throw new MainPlanError(failures)
}
