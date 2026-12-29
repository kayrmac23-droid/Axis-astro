// lib/main-reading/serve.ts
//
// /api/letter's answer for part "main": one request, the whole reading. A
// checked reading is served from the cache, free and ahead of every limit;
// otherwise the same limits, counters and failure sentinels as the letter. The
// reader keeps what streamed. The check runs under after() with no model call,
// and decides only whether the text is kept for 30 days.
import { NextRequest, after } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart, type BirthData } from '@/lib/astro-calc'
import { getMainReading, setMainReading } from '@/lib/letter/cache'
import { countingClient, limitGeneration } from '@/lib/letter/route-guards'
import { checkMainReading, mainCacheable, type MainFinding } from '@/lib/main-reading/check'
import { mainReadingFacts } from '@/lib/main-reading/facts'
import { MAIN_READING_VERSION } from '@/lib/main-reading/plan'
import { mainTargetWords, writeMainReading } from '@/lib/main-reading/write'
import { countWords, TRUNCATION_SENTINEL } from '@/lib/reading-quality-gate'
import { classifyGenerationError, streamErrorSentinel } from '@/lib/reading-stream'

/** One greppable line: what was found, and whether the reading was kept. */
export function formatMainCheckLog(findings: MainFinding[], outcome: 'cached' | 'uncached', truncated: boolean): string {
  const list = findings.map(f => `${f.check}${f.body ? `/${f.body}` : ''}: ${f.detail}`).join(' | ')
  return `[AXIS_MAIN_CHECK] outcome=${outcome}${truncated ? ' truncated' : ''} findings=${findings.length}${list ? ` ${list}` : ''}`
}

export interface ServeMainInput {
  req:        NextRequest
  birth:      BirthData
  startedAt:  number
  /** Every model call ends by here. */
  deadlineAt: number
  anthropic:  Anthropic
}

export async function serveMainReading({ req, birth, startedAt, deadlineAt, anthropic }: ServeMainInput): Promise<Response> {
  // Recomputed from validated birth data; nothing positional comes from the client.
  const chart = calculateDualChart(birth)
  const facts = mainReadingFacts(chart)
  const headers = {
    'Content-Type':        'text/plain; charset=utf-8',
    'X-Axis-Writer':       MAIN_READING_VERSION,
    'X-Axis-Target-Words': String(mainTargetWords(facts)),
  }

  const cached = await getMainReading(chart)
  if (cached) {
    console.log('[AXIS_MAIN_CHECK] outcome=cache-hit')
    return new Response(cached, { headers: { ...headers, 'X-Axis-Delivery': 'cached' } })
  }
  const refused = await limitGeneration(req, birth, 'letter/main')
  if (refused) return refused

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      const send = (text: string) => { try { controller.enqueue(encoder.encode(text)) } catch { /* reader gone */ } }
      const close = () => { try { controller.close() } catch { /* reader gone */ } }
      const records: Promise<void>[] = []
      try {
        const { text, truncated, stopReason } = await writeMainReading(chart, {
          client: countingClient(anthropic, deadlineAt, records), now: startedAt, deadlineAt, onText: send,
        })
        if (truncated) send(`\n\n${TRUNCATION_SENTINEL}`)
        close()
        console.log(`[AXIS_LEN] section=letter/main words=${countWords(text)} target=${mainTargetWords(facts)} stop=${stopReason} ms=${Date.now() - startedAt}`)
        after(async () => {
          try {
            const findings = checkMainReading(text, facts, { timeKnown: birth.birthTimeUnknown !== true })
            const keep = !truncated && mainCacheable(findings)
            if (keep) await setMainReading(chart, text)
            console.log(formatMainCheckLog(findings, keep ? 'cached' : 'uncached', truncated))
          } catch (err) {
            console.error('[AXIS_MAIN_CHECK] failed:', err instanceof Error ? err.message : err)
          } finally {
            await Promise.all(records)
          }
        })
      } catch (err) {
        const failure = classifyGenerationError(err)
        send(streamErrorSentinel(failure))
        close()
        console.error(`[AXIS_GEN_FAIL] section=letter/main fatal=${failure.fatal} code=${failure.code} —`, err instanceof Error ? err.message : err)
        after(() => Promise.all(records))
      }
    },
  })
  return new Response(readable, { headers: { ...headers, 'Transfer-Encoding': 'chunked', 'X-Axis-Delivery': 'stream' } })
}
