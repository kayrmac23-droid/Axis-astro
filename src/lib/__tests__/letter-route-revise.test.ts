// /api/letter runs revision only when AXIS_LETTER_REVISE=true and the rubric
// only when AXIS_LETTER_RUBRIC=true (both default off).
// Evidence: docs/PIPELINE-HISTORY.md, 2026-12-10. The route is driven end to
// end with the writer and the checker stubbed; nothing here spends money.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const afterCallbacks: Array<() => unknown> = vi.hoisted(() => [])

vi.mock('next/server', async importOriginal => {
  const actual = await importOriginal<typeof import('next/server')>()
  return { ...actual, after: (cb: () => unknown) => { afterCallbacks.push(cb) } }
})

vi.mock('@/lib/letter/write', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/letter/write')>()
  return {
    ...actual,
    writeLetterPart: vi.fn(async (_part: unknown, _chart: unknown, _prior: unknown, opts: { onText?: (d: string) => void }) => {
      opts.onText?.('You keep a light on.')
      return { text: 'You keep a light on.', truncated: false, stopReason: 'end_turn' }
    }),
  }
})

vi.mock('@/lib/letter/revise', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/letter/revise')>()
  return {
    ...actual,
    checkLetterPart: vi.fn(async (input: { part: string; text: string }) => ({
      text: input.text, kept: 'first' as const, cacheable: true,
      first: { part: input.part, words: 5, findings: [], rubric: null, usage: null },
    })),
  }
})

import { POST } from '@/app/api/letter/route'
import { checkLetterPart } from '@/lib/letter/revise'
import { _resetLetterMemoryForTests } from '@/lib/letter/thread'

const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 }
const req = () => new NextRequest('http://localhost/api/letter', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' },
  body: JSON.stringify({ birthData: BIRTH, part: 'tropical' }),
})

// Run one tropical part to the end, then the after() work the route queued.
async function runPart(): Promise<void> {
  const res = await POST(req())
  expect(res.status).toBe(200)
  await res.text()
  for (const cb of afterCallbacks.splice(0)) await cb()
}

describe('/api/letter revision flag', () => {
  beforeEach(() => {
    vi.stubEnv('AXIS_LETTER', 'true')
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test-key-0000000000000000')
    vi.stubEnv('AXIS_PAYWALL_ENABLED', 'false')
    // On Vercel the route writes nothing to tmp/letter/, which holds real saved parts off Vercel.
    vi.stubEnv('VERCEL', '1')
    _resetLetterMemoryForTests()
    vi.mocked(checkLetterPart).mockClear()
    afterCallbacks.length = 0
  })
  afterEach(() => { vi.unstubAllEnvs() })

  it('does not revise by default', async () => {
    vi.stubEnv('AXIS_LETTER_REVISE', '')
    await runPart()
    expect(checkLetterPart).toHaveBeenCalledTimes(1)
    expect(vi.mocked(checkLetterPart).mock.calls[0][0].revise).toBe(false)
  })

  it('does not revise on any value but "true"', async () => {
    vi.stubEnv('AXIS_LETTER_REVISE', '1')
    await runPart()
    expect(vi.mocked(checkLetterPart).mock.calls[0][0].revise).toBe(false)
  })

  it('revises when AXIS_LETTER_REVISE=true', async () => {
    vi.stubEnv('AXIS_LETTER_REVISE', 'true')
    await runPart()
    expect(vi.mocked(checkLetterPart).mock.calls[0][0].revise).toBe(true)
  })

  it('runs no rubric by default: the cache is decided by the deterministic checks', async () => {
    vi.stubEnv('AXIS_LETTER_RUBRIC', '')
    await runPart()
    expect(checkLetterPart).toHaveBeenCalledTimes(1)
    expect(vi.mocked(checkLetterPart).mock.calls[0][0].rubric).toBe(false)
  })

  it('runs the rubric only when AXIS_LETTER_RUBRIC=true', async () => {
    vi.stubEnv('AXIS_LETTER_RUBRIC', 'true')
    await runPart()
    expect(vi.mocked(checkLetterPart).mock.calls[0][0].rubric).toBe(true)
  })

  it('a part that finishes after the check deadline is still checked and cached, with no model call', async () => {
    vi.stubEnv('AXIS_LETTER_RUBRIC', 'true')
    vi.stubEnv('AXIS_LETTER_REVISE', 'true')
    const realNow = Date.now
    const t0 = realNow()
    let calls = 0
    // The first reading of the clock is the request's start; every later one is 250s on.
    vi.spyOn(Date, 'now').mockImplementation(() => (calls++ === 0 ? t0 : t0 + 250_000))
    try { await runPart() } finally { vi.mocked(Date.now).mockRestore() }
    expect(checkLetterPart).toHaveBeenCalledTimes(1)
    expect(vi.mocked(checkLetterPart).mock.calls[0][0]).toMatchObject({ rubric: false, revise: false })
  })
})
