// app/api/letter/route.ts
//
// The reading, one part per request: POST { birthData, part }. 404 unless
// AXIS_LETTER=true. Two readings share this route, its guards and its caches:
//  - the combined reading (lib/together/), part = together-1 | -2 | -3, in order:
//    how the two accounts live together. One call a part, no plan.
//  - each account on its own (lib/letter/), part = tropical | sidereal, and the
//    letter's third part, divergence, which is written after both.
//
// Shares /api/reading's guards and counters: the per-minute IP limit, the
// per-chart and per-IP daily quotas (same buckets, so a letter spends the same
// allowance a reading does), the global daily budget, [AXIS_USAGE] logging,
// spend recording and the in-band failure sentinel. Every model call (plan,
// write, critique, revision) is reserved with recordModelCalls as it is made.
//
// The claim gate (lib/claim-gate.ts) checks each passage before the reader sees
// it; a part with a passage it could not check is delivered and not cached.
//
// The letter check runs under after(), as /api/reading's cache scan does: the reader
// gets the first pass, and the cache keeps it unless it is truncated or carries
// a doctrine finding (lib/letter/revise.ts, cache.ts). The check is the
// deterministic one, no model call: the rubric is off unless
// AXIS_LETTER_RUBRIC=true and revision unless AXIS_LETTER_REVISE=true. A cache
// hit is free and bypasses every limit.
import { letterEnabled } from '@/lib/letter-flag'
import { NextRequest, NextResponse, after } from 'next/server'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import { currentDashaKey } from '@/lib/interpretation-engine'
import { makeCacheKey } from '@/lib/reading-cache'
import {
  checkRateLimit, getClientIp, readGlobalDailyBudget, recordModelCalls, recordModelSpend, consumeDailyQuota,
} from '@/lib/route-rate-limiter'
import { callCostMicroUsd } from '@/lib/model-pricing'
import { parseBirthDataInput } from '@/lib/birth-data-validation'
import { readLimitedJsonBody } from '@/lib/request-security'
import { countWords } from '@/lib/reading-quality-gate'
import { classifyGenerationError, streamErrorSentinel } from '@/lib/reading-stream'
import { getAnthropicKey, isAnthropicKeyConfigured, intEnv } from '@/lib/env'
import { paywallEnabled, PAYWALL_HEADER, PAYWALL_STATUS } from '@/lib/paywall'
import { writeLetterPart, letterLengthInputFor, letterTargetWords, LETTER_PARTS, LETTER_WRITER_VERSION, type LetterPart, type PriorPart } from '@/lib/letter/write'
import { chaptersOfPart, isTogetherPart, TOGETHER_PARTS } from '@/lib/together/chapters'
import { checkTogetherPart, isTogetherDoctrineFinding } from '@/lib/together/check'
import { chapterPlan, togetherTargetWords, TOGETHER_VERSION, writeTogetherPart, type PriorTogetherPart } from '@/lib/together/write'
import type { LetterPlan } from '@/lib/letter/plan'
import { loadLetterParts, storeLetterPart, type StoredPart } from '@/lib/letter/thread'
import { getCheckedLetterPart, setCheckedLetterPart } from '@/lib/letter/cache'
import { claimGateEnabled, type ClaimGateOptions } from '@/lib/claim-gate'
import { checkLetterPart, formatLetterCheckLog, letterReviseEnabled, letterRubricEnabled } from '@/lib/letter/revise'

// Measured worst case on the reference chart (plan not cached, longest part):
// see the PR that introduced this route. Covers the plan call(s) plus the write.
export const maxDuration = 300

const MAX_PAYLOAD_BYTES = 16_000

// Every model call must END by here, leaving a few seconds for the thread write.
const GENERATION_HARD_DEADLINE_MS = (maxDuration - 8) * 1000

// The same limits and buckets as /api/reading.
const READING_RATE_LIMIT = { max: intEnv('AXIS_READING_RATE_LIMIT_MAX', 20, 1), windowSecs: 60, keyPrefix: 'axis:rl:reading:' }
const DAILY_PER_IP    = () => intEnv('AXIS_READING_DAILY_PER_IP', 120, 1)
const DAILY_PER_CHART = () => intEnv('AXIS_READING_DAILY_PER_CHART', 40, 1)

// No critique starts after this many ms from the request's start; a revision
// starts only if a second write (as long as the first, plus a margin) still fits.
const CHECK_START_DEADLINE_MS = 200_000
const CHECK_MARGIN_MS = 15_000

// The parts each part is written after.
const PRIOR_PARTS: Record<StoredPart, StoredPart[]> = {
  // Each account stands on its own: a reader may open either first.
  tropical:   [],
  sidereal:   [],
  divergence: ['tropical', 'sidereal'],
  'together-1': [],
  'together-2': ['together-1'],
  'together-3': ['together-1', 'together-2'],
}
const PARTS: readonly StoredPart[] = [...LETTER_PARTS, ...TOGETHER_PARTS]

// Off Vercel (local runs), every plan and part this route produces is also
// written to tmp/letter/ (gitignored: the repo is public), so a later
// comparison can read them without generating again. Never on a deployment,
// whose filesystem is read-only. Best-effort: a failed write is logged only.
const LETTER_SAVE_DIR = join(process.cwd(), 'tmp', 'letter')
function letterSaveEnabled(): boolean { return !process.env.VERCEL }
async function saveLocal(name: string, text: string): Promise<void> {
  if (!letterSaveEnabled()) return
  try {
    await mkdir(LETTER_SAVE_DIR, { recursive: true })
    await writeFile(join(LETTER_SAVE_DIR, name), text)
  } catch (err) {
    console.error(`[AXIS_LETTER] could not save ${name}:`, err instanceof Error ? err.message : err)
  }
}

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
    // No purchase path exists and the letter is not split into free and paid
    // sections, so with the paywall on, the whole letter is locked.
    if (paywallEnabled()) {
      return NextResponse.json(
        { error: 'PAYWALL', message: 'The letter is part of the full dossier.' },
        { status: PAYWALL_STATUS, headers: { [PAYWALL_HEADER]: 'locked' } },
      )
    }

    const parsedBody = await readLimitedJsonBody(req, MAX_PAYLOAD_BYTES)
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status })
    if (!parsedBody.value || typeof parsedBody.value !== 'object' || Array.isArray(parsedBody.value)) {
      return NextResponse.json({ error: 'JSON body must be an object' }, { status: 400 })
    }
    const body = parsedBody.value as { birthData?: unknown; part?: unknown }
    const part = body.part
    if (typeof part !== 'string' || !(PARTS as readonly string[]).includes(part)) {
      return NextResponse.json({ error: 'Invalid part' }, { status: 400 })
    }
    const letterPart = part as StoredPart
    const together = isTogetherPart(letterPart) ? letterPart : null
    const version = together ? TOGETHER_VERSION : LETTER_WRITER_VERSION
    const parsed = parseBirthDataInput(body.birthData, { label: 'birthData', resolveTzName: false })
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const birth = parsed.data

    // The chart is recomputed here from validated birth data; nothing
    // positional is taken from the client.
    const dual  = calculateDualChart(birth)
    const now   = Date.now()
    // The combined reading names no period, so it outlives one.
    const scope = { birth, dasha: together ? '' : currentDashaKey(dual, now) }
    // This chart's target for the part (DOCTRINE: LENGTH FOLLOWS EVIDENCE), for
    // the READING tab's progress bar.
    const targetWords = String(together ? togetherTargetWords(together, dual) : letterTargetWords(letterPart as LetterPart, letterLengthInputFor(dual)))

    const needed = PRIOR_PARTS[letterPart]
    const prior  = await loadLetterParts(scope, needed)
    if (prior.length < needed.length) {
      const missing = needed.filter(p => !prior.some(x => x.part === p))
      return NextResponse.json({ error: 'PRIOR_PART_MISSING', missing }, { status: 409 })
    }

    // ── The checked version, if one is cached: free, and ahead of every limit ──
    const cached = await getCheckedLetterPart(scope, letterPart)
    if (cached) {
      await storeLetterPart(scope, letterPart, cached)
      console.log(`[AXIS_LETTER_CHECK] part=${letterPart} outcome=cache-hit`)
      return new Response(cached, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Axis-Delivery': 'cached', 'X-Axis-Writer': version, 'X-Axis-Target-Words': targetWords },
      })
    }

    // ── Limits, in /api/reading's order ────────────────────────────────────────
    const ip = getClientIp(req)
    const { allowed, retryAfter } = await checkRateLimit(ip, READING_RATE_LIMIT)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait before generating another reading.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
      )
    }
    const chartId    = makeCacheKey({ birth, section: '_quota', planetSection: '_' })
    const chartQuota = await consumeDailyQuota('chart', chartId, DAILY_PER_CHART())
    const ipQuota    = chartQuota.allowed ? await consumeDailyQuota('ip', ip, DAILY_PER_IP()) : null
    if (!chartQuota.allowed || (ipQuota && !ipQuota.allowed)) {
      const which = !chartQuota.allowed ? 'chart' : 'ip'
      console.warn(`[AXIS_QUOTA] refused scope=${which} section=letter/${letterPart} ` +
        `chart=${chartQuota.used}/${chartQuota.max} ip=${ipQuota ? `${ipQuota.used}/${ipQuota.max}` : '-'}`)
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

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        const records: Promise<void>[] = []
        // Every call through this client is reserved as it is made (a plan
        // retry included, a cached plan costing nothing) and priced from its
        // own usage; a call that never returns usage is priced at the fallback.
        const base = getAnthropic()
        const counted = {
          messages: {
            stream: (params: Anthropic.MessageStreamParams, opts?: Anthropic.RequestOptions) => {
              records.push(recordModelCalls(1).catch(() => { /* best-effort */ }))
              const s = base.messages.stream(params, opts ?? {
                timeout:    Math.max(5_000, startedAt + GENERATION_HARD_DEADLINE_MS - Date.now()),
                maxRetries: 3,
              })
              let priced = false
              const price = (usage: Anthropic.Usage | null) => {
                if (priced) return
                priced = true
                records.push(recordModelSpend(callCostMicroUsd(params.model, usage)).catch(() => { /* best-effort */ }))
              }
              const finalMessage = s.finalMessage.bind(s)
              s.finalMessage = async () => {
                try { const m = await finalMessage(); price(m.usage); return m } catch (e) { price(null); throw e }
              }
              s.on('error', () => price(null))
              return s
            },
          },
        } as unknown as Anthropic

        // The claim gate's checks: eight or nine small calls a part, reserved
        // together as ONE call against the daily cap (which counts readings, not
        // requests) and each priced from its own usage.
        let claimsReserved = false
        const claims: Omit<ClaimGateOptions, 'label'> | undefined = claimGateEnabled() ? {
          client: {
            messages: {
              create: (params: Anthropic.MessageCreateParamsNonStreaming, opts?: Anthropic.RequestOptions) => {
                if (!claimsReserved) records.push(recordModelCalls(1).catch(() => { /* best-effort */ }))
                claimsReserved = true
                return base.messages.create(params, opts)
              },
            },
          } as unknown as Anthropic,
          deadline: startedAt + GENERATION_HARD_DEADLINE_MS,
          onUsage: (model, usage) => { records.push(recordModelSpend(callCostMicroUsd(model, usage)).catch(() => { /* best-effort */ })) },
        } : undefined

        // What the cache keeps: critique, at most one revision, then the cache
        // write. Runs after the reader has the part; failures here cost the
        // cache, never the reader. Every call goes through `counted`, so each
        // is reserved and priced at its own model's rate.
        const checkAndCache = async (text: string, truncated: boolean, unchecked: number, plan: LetterPlan | undefined, writeMs: number) => {
          if (together) {
            const findings = checkTogetherPart(text, chaptersOfPart(chapterPlan(dual), together), {
              timeKnown: birth.birthTimeUnknown !== true, target: Number(targetWords), first: together === TOGETHER_PARTS[0],
            })
            const keep = !truncated && unchecked === 0 && !findings.some(isTogetherDoctrineFinding)
            if (keep) await setCheckedLetterPart(scope, together, text)
            console.log(`[AXIS_LETTER_CHECK] part=${together} outcome=${keep ? 'cached' : 'uncached'} ` +
              `findings=${findings.map(f => f.check + (f.count && f.count > 1 ? `×${f.count}` : '')).join(',') || '-'}`)
            return
          }
          const elapsed = () => Date.now() - startedAt
          // Past the deadline no model call starts, but the deterministic
          // checks are instant, so the cache is still decided. (Returning here
          // used to leave a slow part uncached, to be paid for again.)
          const late = elapsed() > CHECK_START_DEADLINE_MS
          const result = await checkLetterPart({
            part: letterPart as LetterPart, text, truncated, chartData: dual, plan, priorParts: prior as PriorPart[], now, client: counted,
            rubric: letterRubricEnabled() && !late,
            revise: letterReviseEnabled() && !late,
            canRevise: () => elapsed() + writeMs * 1.3 + CHECK_MARGIN_MS < maxDuration * 1000,
            write: { claims },
          })
          // The first pass holds a passage the gate could not check: the next
          // visit writes and checks it again. A kept rewrite was checked in full.
          const keep = result.cacheable && (unchecked === 0 || result.kept === 'second')
          if (keep) {
            await setCheckedLetterPart(scope, letterPart, result.text)
            records.push(saveLocal(`${letterPart}.checked.md`, result.text))
          }
          console.log(formatLetterCheckLog(letterPart as LetterPart, result, keep ? 'cached' : 'uncached'))
        }
        const flush = (check?: { text: string; truncated: boolean; unchecked: number; plan?: LetterPlan; writeMs: number }) => after(async () => {
          try {
            if (check) await checkAndCache(check.text, check.truncated, check.unchecked, check.plan, check.writeMs)
          } catch (err) {
            console.error(`[AXIS_LETTER_CHECK] part=${letterPart} failed:`, err instanceof Error ? err.message : err)
          } finally {
            await Promise.all(records)
          }
        })
        let letterPlan: LetterPlan | undefined
        const savePlan = (plan: LetterPlan) => {
          letterPlan = plan
          records.push(saveLocal(`plan-${plan.frame}.json`, JSON.stringify(plan, null, 2) + '\n'))
        }
        try {
          const writeStarted = Date.now()
          const onText = (delta: string) => { try { controller.enqueue(encoder.encode(delta)) } catch { /* closed */ } }
          const result = together
            ? await writeTogetherPart(together, dual, prior as PriorTogetherPart[], { client: counted, now, claims, onText })
            : await writeLetterPart(letterPart as LetterPart, dual, prior as PriorPart[], { client: counted, now, onPlan: savePlan, claims, onText })
          if (result.truncated) {
            try { controller.enqueue(encoder.encode('\n\n[AXIS_TRUNCATED]')) } catch { /* closed */ }
          }
          // Before close: the client asks for the next part the moment this ends.
          await storeLetterPart(scope, letterPart, result.text)
          records.push(saveLocal(`${letterPart}.md`, result.text))
          try { controller.close() } catch { /* reader gone */ }
          console.log(`[AXIS_LEN] section=letter/${letterPart} words=${countWords(result.text)} ` +
            `stop=${result.stopReason} prior=${prior.length} ms=${Date.now() - startedAt}`)
          flush({ text: result.text, truncated: result.truncated, unchecked: result.claims?.unchecked ?? 0, plan: letterPlan, writeMs: Date.now() - writeStarted })
        } catch (err) {
          const failure = classifyGenerationError(err)
          try {
            controller.enqueue(encoder.encode(streamErrorSentinel(failure)))
            controller.close()
          } catch { /* already closed */ }
          console.error(`[AXIS_GEN_FAIL] section=letter/${letterPart} fatal=${failure.fatal} code=${failure.code} —`,
            err instanceof Error ? err.message : err)
          flush()
        }
      },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'X-Axis-Delivery': 'stream',
        // Which writer produced the part: the reader's paragraph marks carry it
        // (lib/letter-marks.ts), so a version is judged by its own marks.
        'X-Axis-Writer': version,
        'X-Axis-Target-Words': targetWords,
      },
    })
  } catch (error: unknown) {
    console.error('Letter generation error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'LETTER_FAILED', message: "We couldn't write this letter. Please try again." }, { status: 500 })
  }
}
