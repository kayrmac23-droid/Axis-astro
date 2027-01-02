// app/api/letter/route.ts
//
// The letter (DOCTRINE: THE READING AS ONE DOCUMENT), one part per request:
// POST { birthData, part } with part = tropical | sidereal | divergence, in that
// order. 404 unless AXIS_LETTER=true; off in production until Kay rules on the
// side-by-side comparison with the section pipeline.
//
// Shares /api/reading's guards and counters: the per-minute IP limit, the
// per-chart and per-IP daily quotas (same buckets, so a letter spends the same
// allowance a reading does), the global daily budget, [AXIS_USAGE] logging,
// spend recording and the in-band failure sentinel. Every model call (plan,
// write, critique, revision) is reserved with recordModelCalls as it is made.
//
// The check runs under after(), as /api/reading's cache scan does: the reader
// gets the first pass, and the cache keeps it unless it is truncated or carries
// a doctrine finding (lib/letter/revise.ts, cache.ts). The check is the
// deterministic one, no model call: the rubric is off unless
// AXIS_LETTER_RUBRIC=true and revision unless AXIS_LETTER_REVISE=true. A cache
// hit is free and bypasses every limit.
//
// Part "main" is the main reading, both charts together (lib/main-reading/),
// and is what the page asks for unless NEXT_PUBLIC_AXIS_MAIN_READING=false. It
// needs no earlier part.
import { NextRequest, NextResponse, after } from 'next/server'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import { currentDashaKey } from '@/lib/interpretation-engine'
import { parseBirthDataInput } from '@/lib/birth-data-validation'
import { readLimitedJsonBody } from '@/lib/request-security'
import { countWords } from '@/lib/reading-quality-gate'
import { classifyGenerationError, streamErrorSentinel } from '@/lib/reading-stream'
import { getAnthropicKey, isAnthropicKeyConfigured } from '@/lib/env'
import { paywallEnabled, PAYWALL_HEADER, PAYWALL_STATUS } from '@/lib/paywall'
import { writeLetterPart, letterLengthInputFor, letterTargetWords, LETTER_PARTS, LETTER_WRITER_VERSION, type LetterPart } from '@/lib/letter/write'
import type { LetterPlan } from '@/lib/letter/plan'
import { loadLetterParts, storeLetterPart } from '@/lib/letter/thread'
import { getCheckedLetterPart, setCheckedLetterPart } from '@/lib/letter/cache'
import { countingClient, limitGeneration } from '@/lib/letter/route-guards'
import { mainReadingEnabled } from '@/lib/letter-flag'
import { serveMainReading } from '@/lib/main-reading/serve'
import { checkLetterPart, formatLetterCheckLog, letterReviseEnabled, letterRubricEnabled } from '@/lib/letter/revise'

// Measured worst case on the reference chart (plan not cached, longest part):
// see the PR that introduced this route. Covers the plan call(s) plus the write.
export const maxDuration = 300

const MAX_PAYLOAD_BYTES = 16_000

// Every model call must END by here, leaving a few seconds for the thread write.
const GENERATION_HARD_DEADLINE_MS = (maxDuration - 8) * 1000

// No critique starts after this many ms from the request's start; a revision
// starts only if a second write (as long as the first, plus a margin) still fits.
const CHECK_START_DEADLINE_MS = 200_000
const CHECK_MARGIN_MS = 15_000

// The parts each part is written after.
const PRIOR_PARTS: Record<LetterPart, LetterPart[]> = {
  tropical:   [],
  sidereal:   ['tropical'],
  divergence: ['tropical', 'sidereal'],
}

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
  if (process.env.AXIS_LETTER !== 'true') {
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

    const parsedBody = await readLimitedJsonBody(req, MAX_PAYLOAD_BYTES)
    if (!parsedBody.ok) return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status })
    if (!parsedBody.value || typeof parsedBody.value !== 'object' || Array.isArray(parsedBody.value)) {
      return NextResponse.json({ error: 'JSON body must be an object' }, { status: 400 })
    }
    const body = parsedBody.value as { birthData?: unknown; part?: unknown }
    const part = body.part
    const main = part === 'main' && mainReadingEnabled()
    if (!main && (typeof part !== 'string' || !(LETTER_PARTS as readonly string[]).includes(part))) {
      return NextResponse.json({ error: 'Invalid part' }, { status: 400 })
    }
    // The main reading is free. No purchase path exists and the letter is not
    // split into free and paid sections, so with the paywall on, the whole
    // letter is locked.
    if (!main && paywallEnabled()) {
      return NextResponse.json(
        { error: 'PAYWALL', message: 'The letter is part of the full dossier.' },
        { status: PAYWALL_STATUS, headers: { [PAYWALL_HEADER]: 'locked' } },
      )
    }
    const parsed = parseBirthDataInput(body.birthData, { label: 'birthData', resolveTzName: false })
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const birth = parsed.data
    if (main) {
      return await serveMainReading({ req, birth, startedAt, deadlineAt: startedAt + GENERATION_HARD_DEADLINE_MS, anthropic: getAnthropic() })
    }
    const letterPart = part as LetterPart

    // The chart is recomputed here from validated birth data; nothing
    // positional is taken from the client.
    const dual  = calculateDualChart(birth)
    const now   = Date.now()
    const scope = { birth, dasha: currentDashaKey(dual, now) }
    // This chart's target for the part (DOCTRINE: LENGTH FOLLOWS EVIDENCE), for
    // the READING tab's progress bar.
    const targetWords = String(letterTargetWords(letterPart, letterLengthInputFor(dual)))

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
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Axis-Delivery': 'cached', 'X-Axis-Writer': LETTER_WRITER_VERSION, 'X-Axis-Target-Words': targetWords },
      })
    }

    // ── Limits, in /api/reading's order ────────────────────────────────────────
    const refused = await limitGeneration(req, birth, `letter/${letterPart}`)
    if (refused) return refused

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        const records: Promise<void>[] = []
        const counted = countingClient(getAnthropic(), startedAt + GENERATION_HARD_DEADLINE_MS, records)

        // What the cache keeps: critique, at most one revision, then the cache
        // write. Runs after the reader has the part; failures here cost the
        // cache, never the reader. Every call goes through `counted`, so each
        // is reserved and priced at its own model's rate.
        const checkAndCache = async (text: string, truncated: boolean, plan: LetterPlan | undefined, writeMs: number) => {
          const elapsed = () => Date.now() - startedAt
          // Past the deadline no model call starts, but the deterministic
          // checks are instant, so the cache is still decided. (Returning here
          // used to leave a slow part uncached, to be paid for again.)
          const late = elapsed() > CHECK_START_DEADLINE_MS
          const result = await checkLetterPart({
            part: letterPart, text, truncated, chartData: dual, plan, priorParts: prior, now, client: counted,
            rubric: letterRubricEnabled() && !late,
            revise: letterReviseEnabled() && !late,
            canRevise: () => elapsed() + writeMs * 1.3 + CHECK_MARGIN_MS < maxDuration * 1000,
          })
          if (result.cacheable) {
            await setCheckedLetterPart(scope, letterPart, result.text)
            records.push(saveLocal(`${letterPart}.checked.md`, result.text))
          }
          console.log(formatLetterCheckLog(letterPart, result, result.cacheable ? 'cached' : 'uncached'))
        }
        const flush = (check?: { text: string; truncated: boolean; plan?: LetterPlan; writeMs: number }) => after(async () => {
          try {
            if (check) await checkAndCache(check.text, check.truncated, check.plan, check.writeMs)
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
          const result = await writeLetterPart(letterPart, dual, prior, {
            client: counted,
            now,
            onPlan: savePlan,
            onText: delta => { try { controller.enqueue(encoder.encode(delta)) } catch { /* closed */ } },
          })
          if (result.truncated) {
            try { controller.enqueue(encoder.encode('\n\n[AXIS_TRUNCATED]')) } catch { /* closed */ }
          }
          // Before close: the client asks for the next part the moment this ends.
          await storeLetterPart(scope, letterPart, result.text)
          records.push(saveLocal(`${letterPart}.md`, result.text))
          try { controller.close() } catch { /* reader gone */ }
          console.log(`[AXIS_LEN] section=letter/${letterPart} words=${countWords(result.text)} ` +
            `stop=${result.stopReason} prior=${prior.length} ms=${Date.now() - startedAt}`)
          flush({ text: result.text, truncated: result.truncated, plan: letterPlan, writeMs: Date.now() - writeStarted })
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
        'X-Axis-Writer': LETTER_WRITER_VERSION,
        'X-Axis-Target-Words': targetWords,
      },
    })
  } catch (error: unknown) {
    console.error('Letter generation error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'LETTER_FAILED', message: "We couldn't write this letter. Please try again." }, { status: 500 })
  }
}
