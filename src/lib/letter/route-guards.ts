// lib/letter/route-guards.ts
//
// What /api/letter does before and around a model call, shared by the letter's
// parts and the main reading: /api/reading's limits, in /api/reading's order
// and buckets, and a client that reserves and prices every call.
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import type { BirthData } from '@/lib/astro-calc'
import { makeCacheKey } from '@/lib/reading-cache'
import {
  checkRateLimit, getClientIp, readGlobalDailyBudget, recordModelCalls, recordModelSpend, consumeDailyQuota,
} from '@/lib/route-rate-limiter'
import { callCostMicroUsd } from '@/lib/model-pricing'
import { intEnv } from '@/lib/env'

// The same limits and buckets as /api/reading.
const READING_RATE_LIMIT = { max: intEnv('AXIS_READING_RATE_LIMIT_MAX', 20, 1), windowSecs: 60, keyPrefix: 'axis:rl:reading:' }
const DAILY_PER_IP    = () => intEnv('AXIS_READING_DAILY_PER_IP', 120, 1)
const DAILY_PER_CHART = () => intEnv('AXIS_READING_DAILY_PER_CHART', 40, 1)

/** The refusal to send, or null when a generation may start. `label` names the section in the log. */
export async function limitGeneration(req: NextRequest, birth: BirthData, label: string): Promise<NextResponse | null> {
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
    console.warn(`[AXIS_QUOTA] refused scope=${which} section=${label} ` +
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
  return null
}

/**
 * Every call through this client is reserved as it is made (a plan retry
 * included, a cached plan costing nothing) and priced from its own usage; a
 * call that never returns usage is priced at the fallback. `records` collects
 * the counter writes for after() to wait on. Every call ends by `deadlineAt`: the
 * SDK's own timeout stops counting once the response starts, so a stream still
 * writing then is aborted, which the route reports as a failure worth retrying.
 */
export function countingClient(base: Anthropic, deadlineAt: number, records: Promise<void>[]): Anthropic {
  return {
    messages: {
      stream: (params: Anthropic.MessageStreamParams, opts?: Anthropic.RequestOptions) => {
        records.push(recordModelCalls(1).catch(() => { /* best-effort */ }))
        const s = base.messages.stream(params, opts ?? {
          timeout:    Math.max(5_000, deadlineAt - Date.now()),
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
        const cutOff = setTimeout(() => s.abort(), Math.max(5_000, deadlineAt - Date.now()))
        cutOff.unref?.()
        s.on('end', () => clearTimeout(cutOff))
        s.on('error', () => price(null))
        s.on('abort', () => price(null))
        return s
      },
    },
  } as unknown as Anthropic
}
