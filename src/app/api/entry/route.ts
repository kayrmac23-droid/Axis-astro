// app/api/entry/route.ts
//
// A Chart-tab entry: POST { birthData, body } -> { entry: { tropical, sidereal } }.
// One writing call per first open of a body (two when the first fails the scan),
// and one small check per account (lib/claim-gate.ts) before the reader sees it;
// every later open is a cache hit and makes none. 404 unless AXIS_LETTER=true,
// the same flag as /api/letter.
//
// Shares /api/reading's guards and counters as /api/letter does: the per-minute
// IP limit, the per-chart and per-IP daily quotas, the global daily budget,
// [AXIS_USAGE] logging and spend recording. A cache hit is free and bypasses
// every limit.
import { letterEnabled } from '@/lib/letter-flag'
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import { currentDashaKey, isEntryBody, ENTRY_BODIES } from '@/lib/interpretation-engine'
import { makeCacheKey } from '@/lib/reading-cache'
import {
  checkRateLimit, getClientIp, readGlobalDailyBudget, recordModelCalls, recordModelSpend, consumeDailyQuota,
} from '@/lib/route-rate-limiter'
import { callCostMicroUsd } from '@/lib/model-pricing'
import { parseBirthDataInput } from '@/lib/birth-data-validation'
import { readLimitedJsonBody } from '@/lib/request-security'
import { classifyGenerationError, detectStreamError, streamErrorSentinel } from '@/lib/reading-stream'
import { getAnthropicKey, isAnthropicKeyConfigured, intEnv } from '@/lib/env'
import { paywallEnabled, PAYWALL_HEADER, PAYWALL_STATUS } from '@/lib/paywall'
import { MODEL } from '@/lib/reading-model-config'
import { claimGateEnabled, formatClaimGateLog, gateText } from '@/lib/claim-gate'
import { writeBodyEntry, entryFaults, EntryUnavailableError, type BodyEntry } from '@/lib/entries/write-entry'
import { entryCacheKey, getCachedEntry, setCachedEntry } from '@/lib/entries/cache'

export const maxDuration = 60
const MAX_PAYLOAD_BYTES = 16_000
const GENERATION_DEADLINE_MS = (maxDuration - 8) * 1000

// The same limits and buckets as /api/reading and /api/letter.
const READING_RATE_LIMIT = { max: intEnv('AXIS_READING_RATE_LIMIT_MAX', 20, 1), windowSecs: 60, keyPrefix: 'axis:rl:reading:' }
const DAILY_PER_IP    = () => intEnv('AXIS_READING_DAILY_PER_IP', 120, 1)
const DAILY_PER_CHART = () => intEnv('AXIS_READING_DAILY_PER_CHART', 40, 1)

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

export async function POST(req: NextRequest) {
  if (!letterEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const startedAt = Date.now()
  try {
    if (!isAnthropicKeyConfigured()) {
      return NextResponse.json({ error: 'API key not configured' }, { status: 500 })
    }
    if (process.env.AXIS_READINGS_ENABLED === 'false') {
      return NextResponse.json({ error: 'Readings are temporarily unavailable. Please check back shortly.' }, { status: 503 })
    }
    if (paywallEnabled()) {
      return NextResponse.json(
        { error: 'PAYWALL', message: 'The entries are part of the full dossier.' },
        { status: PAYWALL_STATUS, headers: { [PAYWALL_HEADER]: 'locked' } },
      )
    }

    const parsedBody = await readLimitedJsonBody(req, MAX_PAYLOAD_BYTES)
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status })
    if (!parsedBody.value || typeof parsedBody.value !== 'object' || Array.isArray(parsedBody.value)) {
      return NextResponse.json({ error: 'JSON body must be an object' }, { status: 400 })
    }
    const body = parsedBody.value as { birthData?: unknown; body?: unknown }
    if (!isEntryBody(body.body)) {
      return NextResponse.json({ error: `Invalid body. One of: ${ENTRY_BODIES.join(', ')}` }, { status: 400 })
    }
    const entryBody = body.body
    const parsed = parseBirthDataInput(body.birthData, { label: 'birthData', resolveTzName: false })
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const birth = parsed.data

    if (entryBody === 'ascendant' && birth.birthTimeUnknown === true) {
      return NextResponse.json({ error: 'NO_ENTRY', message: 'The Ascendant needs a birth time.' }, { status: 422 })
    }

    // The chart is recomputed here from validated birth data.
    const dual = calculateDualChart(birth)
    const now  = Date.now()
    const key  = entryCacheKey(birth, entryBody, currentDashaKey(dual, now))

    // ── A cached entry is free and ahead of every limit ────────────────────────
    const cached = await getCachedEntry(key)
    if (cached) {
      console.log(`[AXIS_ENTRY] body=${entryBody} outcome=cache-hit`)
      return NextResponse.json({ entry: cached }, { headers: { 'X-Axis-Delivery': 'cached' } })
    }

    // ── Limits, in /api/reading's order ────────────────────────────────────────
    const ip = getClientIp(req)
    const { allowed, retryAfter } = await checkRateLimit(ip, READING_RATE_LIMIT)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait before opening another entry.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
      )
    }
    const chartId    = makeCacheKey({ birth, section: '_quota', planetSection: '_' })
    const chartQuota = await consumeDailyQuota('chart', chartId, DAILY_PER_CHART())
    const ipQuota    = chartQuota.allowed ? await consumeDailyQuota('ip', ip, DAILY_PER_IP()) : null
    if (!chartQuota.allowed || (ipQuota && !ipQuota.allowed)) {
      const which = !chartQuota.allowed ? 'chart' : 'ip'
      console.warn(`[AXIS_QUOTA] refused scope=${which} section=entry/${entryBody}`)
      return NextResponse.json(
        {
          error: 'DAILY_QUOTA',
          message: which === 'chart'
            ? 'This chart has reached its reading limit for today. Anything already generated is saved — come back tomorrow for the rest.'
            : "You've reached today's reading limit from this connection. Anything already generated is saved — come back tomorrow for the rest.",
        },
        { status: 429, headers: { 'Retry-After': '3600', 'X-Axis-Quota': which } },
      )
    }
    const budget = await readGlobalDailyBudget()
    if (!budget.allowed) {
      console.error(budget.reason === 'spend'
        ? `[AXIS] Daily spend ceiling reached: $${budget.spentUsd.toFixed(2)} of $${budget.ceilingUsd}`
        : `[AXIS] Daily reading call cap reached: used ${budget.used} of ${budget.cap}`)
      return NextResponse.json(
        { error: "AXIS has reached today's reading limit. Please try again tomorrow." },
        { status: 503, headers: { 'X-Axis-Quota': 'global' } },
      )
    }

    // Each call is reserved as it is made and priced from its own usage.
    const records: Promise<void>[] = []
    const callOnce = async (faults: string[]): Promise<BodyEntry> => {
      records.push(recordModelCalls(1).catch(() => { /* best-effort */ }))
      return writeBodyEntry(dual, entryBody, {
        client: getAnthropic(),
        now,
        faults,
        timeoutMs: Math.max(5_000, startedAt + GENERATION_DEADLINE_MS - Date.now()),
        onUsage: usage => { records.push(recordModelSpend(callCostMicroUsd(MODEL, usage)).catch(() => { /* best-effort */ })) },
      })
    }

    // Both accounts through the claim gate, reserved as one call and priced one
    // by one. An entry with a passage it could not check is served, never cached.
    let unchecked = 0
    const checked = async (entry: BodyEntry): Promise<BodyEntry> => {
      if (!claimGateEnabled()) return entry
      records.push(recordModelCalls(1).catch(() => { /* best-effort */ }))
      const gate = async (frame: keyof BodyEntry) => {
        const label = `entry/${entryBody}/${frame}`
        const r = await gateText(entry[frame], {
          client: getAnthropic(), label, firstAlone: false, deadline: startedAt + GENERATION_DEADLINE_MS,
          onUsage: (model, usage) => { records.push(recordModelSpend(callCostMicroUsd(model, usage)).catch(() => { /* best-effort */ })) },
        })
        console.log(formatClaimGateLog(label, r))
        return r
      }
      const [tropical, sidereal] = await Promise.all([gate('tropical'), gate('sidereal')])
      unchecked = tropical.unchecked + sidereal.unchecked
      return { tropical: tropical.text, sidereal: sidereal.text }
    }

    try {
      let entry = await checked(await callOnce([]))
      let faults = entryFaults(entry)
      if (faults.length > 0) {
        console.log(`[AXIS_ENTRY] body=${entryBody} outcome=regen faults=${faults.length}`)
        entry = await checked(await callOnce(faults))
        faults = entryFaults(entry)
      }
      await Promise.all(records)
      if (faults.length > 0) {
        console.warn(`[AXIS_ENTRY] body=${entryBody} outcome=unclean faults=${faults.length}`)
        return NextResponse.json({ error: 'ENTRY_FAILED', message: "We couldn't write this entry. Please try again." }, { status: 502 })
      }
      if (unchecked === 0) await setCachedEntry(key, entry)
      console.log(`[AXIS_ENTRY] body=${entryBody} outcome=${unchecked === 0 ? 'written' : 'unchecked'} ms=${Date.now() - startedAt}`)
      return NextResponse.json({ entry }, { headers: { 'X-Axis-Delivery': 'written' } })
    } catch (err) {
      await Promise.all(records)
      if (err instanceof EntryUnavailableError) {
        console.error(`[AXIS_GEN_FAIL] section=entry/${entryBody} —`, err.message)
        return NextResponse.json({ error: 'ENTRY_FAILED', message: "We couldn't write this entry. Please try again." }, { status: 502 })
      }
      const failure = classifyGenerationError(err)
      console.error(`[AXIS_GEN_FAIL] section=entry/${entryBody} fatal=${failure.fatal} code=${failure.code} —`,
        err instanceof Error ? err.message : err)
      // The reader-facing wording is the stream protocol's own.
      const shown = detectStreamError(streamErrorSentinel(failure))
      return NextResponse.json(
        { error: failure.fatal ? 'UNAVAILABLE' : 'ENTRY_FAILED', code: failure.code, message: shown?.message ?? "We couldn't write this entry. Please try again." },
        { status: failure.fatal ? 503 : 502 },
      )
    }
  } catch (error: unknown) {
    console.error('Entry generation error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'ENTRY_FAILED', message: "We couldn't write this entry. Please try again." }, { status: 500 })
  }
}
