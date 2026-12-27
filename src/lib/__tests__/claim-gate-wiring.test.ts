// Where the claim gate sits: in the letter writer (reader, thread and cache hold
// the checked text), in /api/letter (reserved, priced, switchable, and a part
// with an unchecked passage is never cached). No model call: everything stubbed.
// The entry route's wiring is in entry-route.test.ts.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { calculateDualChart } from '@/lib/astro-calc'
import { CLAIM_GATE_BRIEF, CLAIM_GATE_MODEL } from '@/lib/claim-gate'

const h = vi.hoisted(() => ({
  after: [] as Array<() => unknown>,
  reserved: [] as number[], spend: [] as number[],
  cached: [] as string[], threaded: [] as string[],
  reply: '', verdict: (_passage: string): string => '{"findings":[]}',
  checks: [] as string[],
}))

vi.mock('next/server', async importOriginal => {
  const actual = await importOriginal<typeof import('next/server')>()
  return { ...actual, after: (cb: () => unknown) => { h.after.push(cb) } }
})
vi.mock('@/lib/route-rate-limiter', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/route-rate-limiter')>()
  return {
    ...actual,
    checkRateLimit: async () => ({ allowed: true, retryAfter: 0 }),
    readGlobalDailyBudget: async () => ({ allowed: true, used: 0, cap: 2000, spentUsd: 0, ceilingUsd: 0 }),
    recordModelCalls: async (n: number) => { h.reserved.push(n) },
    recordModelSpend: async (micro: number) => { h.spend.push(micro) },
  }
})
vi.mock('@/lib/letter/cache', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/letter/cache')>(),
  getCheckedLetterPart: async () => null,
  setCheckedLetterPart: async (_s: unknown, _p: unknown, text: string) => { h.cached.push(text) },
}))
vi.mock('@/lib/letter/thread', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/letter/thread')>(),
  loadLetterParts: async (_s: unknown, parts: string[]) => parts.map(part => ({ part, text: `## ${part}\n\nYou start things.` })),
  storeLetterPart: async (_s: unknown, _p: unknown, text: string) => { h.threaded.push(text) },
}))
vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    messages = {
      stream: () => ({
        on: () => {},
        async *[Symbol.asyncIterator]() {
          for (let i = 0; i < h.reply.length; i += 9) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: h.reply.slice(i, i + 9) } }
        },
        finalMessage: async () => ({ content: [{ type: 'text', text: h.reply }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 1000 } }),
      }),
      create: async (p: { system: string; model: string; messages: { content: string }[] }) => {
        h.checks.push(p.messages[0].content)
        return { stop_reason: 'end_turn', content: [{ type: 'text', text: h.verdict(p.messages[0].content) }], usage: { input_tokens: 1000, output_tokens: 100 } }
      },
    }
    static APIError = class APIError extends Error { status?: number }
  }
  return { default: Anthropic }
})

import SDK from '@anthropic-ai/sdk'
import { POST } from '@/app/api/letter/route'
import { writeLetterPart, type PriorPart } from '@/lib/letter/write'

const BIRTH = { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.88, longitude: -87.63, timezone: -6 }
const DIAGNOSIS = 'A bad diagnosis in the family puts you on your mettle.'
const SAFE = 'A tangled week puts you on your mettle.'
const LETTER = `### The Two of You\n\nYou'll go quiet when it matters. ${DIAGNOSIS} You keep your promises.\n\nYou measure twice.`
const CHECKED = `## The Two of You\n\nYou go quiet when it matters. ${SAFE} You keep your promises.\n\nYou measure twice.`
const flagIt = (passage: string) => {
  const m = /\[(\d+)\] A bad diagnosis/.exec(passage)
  return JSON.stringify({ findings: m ? [{ n: Number(m[1]), rule: 'event', rewrite: SAFE }] : [] })
}

beforeEach(() => {
  h.after.length = h.reserved.length = h.spend.length = h.cached.length = h.threaded.length = h.checks.length = 0
  h.reply = LETTER; h.verdict = flagIt
  vi.stubEnv('AXIS_LETTER', 'true'); vi.stubEnv('VERCEL', '1'); vi.stubEnv('AXIS_PAYWALL_ENABLED', 'false')
  vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test-key-0000000000000000')
  for (const k of ['log', 'warn', 'error'] as const) vi.spyOn(console, k).mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('writeLetterPart with the claim gate', () => {
  const dual = calculateDualChart({ ...BIRTH, birthTimeUnknown: false } as Parameters<typeof calculateDualChart>[0])
  const prior: PriorPart[] = [{ part: 'tropical', text: '## One\n\nYou start.' }, { part: 'sidereal', text: '## Two\n\nYou finish.' }]
  const client = () => new SDK() as unknown as Anthropic

  it('hands the reader and the caller the same checked text, tense and headings settled first', async () => {
    let seen = ''
    const r = await writeLetterPart('divergence', dual, prior, {
      client: client(), onText: t => { seen += t }, claims: { client: client(), deadline: Date.now() + 60_000 },
    })
    expect(r.text).toBe(CHECKED)
    expect(seen).toBe(CHECKED)
    expect(r.claims).toMatchObject({ rewritten: 1, cut: 0, unchecked: 0 })
    // The checker sees what the reader would have: the repaired text.
    expect(h.checks[0]).toContain('[1] You go quiet when it matters.')
  })

  it('without the gate, makes no check and returns the text as before', async () => {
    const r = await writeLetterPart('divergence', dual, prior, { client: client() })
    expect(h.checks).toHaveLength(0)
    expect(r.text).toContain(DIAGNOSIS)
    expect(r.claims).toBeUndefined()
  })
})

describe('/api/letter with the claim gate', () => {
  const run = async () => {
    const res = await POST(new NextRequest('http://localhost/api/letter', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
      body: JSON.stringify({ birthData: BIRTH, part: 'divergence' }),
    }))
    const text = await res.text()
    for (const cb of h.after.splice(0)) await cb()
    return text
  }

  it('is on by default: reader, thread and cache all hold the checked text', async () => {
    expect(await run()).toBe(CHECKED)
    expect(h.threaded).toEqual([CHECKED])
    expect(h.cached).toEqual([CHECKED])
  })

  it('counts a part\'s checks as one call against the daily cap, and prices each one', async () => {
    await run()
    expect(h.checks.length).toBeGreaterThan(1)
    expect(h.reserved.reduce((a, b) => a + b, 0)).toBe(2)          // the write, and the checks
    expect(h.spend).toHaveLength(1 + h.checks.length)
  })

  it('delivers a part whose check failed, and does not cache it', async () => {
    h.reply = '## A Theme\n\nYou keep your promises.'
    h.verdict = () => 'no verdict'
    expect(await run()).toBe(h.reply)
    expect(h.threaded).toEqual([h.reply])
    expect(h.cached).toEqual([])
  })

  it('AXIS_CLAIM_GATE=false turns it off', async () => {
    vi.stubEnv('AXIS_CLAIM_GATE', 'false')
    expect(await run()).toContain(DIAGNOSIS)
    expect(h.checks).toHaveLength(0)
  })

  it('checks with the checking model and its own brief', () => {
    expect(CLAIM_GATE_MODEL).toBe('claude-sonnet-5-5')
    expect(CLAIM_GATE_BRIEF).toMatch(/JSON/)
  })
})
