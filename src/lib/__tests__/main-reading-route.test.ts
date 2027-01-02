// /api/letter with part "main": the main reading, behind its own flag. The
// writer is stubbed and everything else is real; nothing here spends money.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const afterCallbacks: Array<() => unknown> = vi.hoisted(() => [])
const rows = vi.hoisted(() => new Map<string, string>())

vi.mock('next/server', async importOriginal => ({
  ...await importOriginal<typeof import('next/server')>(),
  after: (cb: () => unknown) => { afterCallbacks.push(cb) },
}))
vi.mock('@/lib/reading-cache', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/reading-cache')>(),
  getCachedReading: async (k: string) => rows.get(k) ?? null,
  setCachedReading: async (k: string, v: string) => { rows.set(k, v) },
}))
vi.mock('@/lib/route-rate-limiter', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/route-rate-limiter')>()
  return { ...actual, consumeDailyQuota: vi.fn(actual.consumeDailyQuota), checkRateLimit: vi.fn(actual.checkRateLimit) }
})
vi.mock('@/lib/main-reading/write', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/main-reading/write')>(),
  writeMainReading: vi.fn(),
}))

import { POST } from '@/app/api/letter/route'
import { calculateDualChart } from '@/lib/astro-calc'
import { mainReadingEnabled } from '@/lib/letter-flag'
import { MAIN_BODY_NAME } from '@/lib/main-reading/bodies'
import { mainReadingFacts } from '@/lib/main-reading/facts'
import { MAIN_READING_VERSION } from '@/lib/main-reading/plan'
import { mainTargetWords, writeMainReading } from '@/lib/main-reading/write'
import { checkRateLimit, consumeDailyQuota } from '@/lib/route-rate-limiter'

const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 }
const FACTS = mainReadingFacts(calculateDualChart(BIRTH))
const CLEAN = FACTS.map(b => `## ${MAIN_BODY_NAME[b.body]}\n\nYou notice things early, and you keep your word.`).join('\n\n')

let ip = 0
const post = (part: string) => POST(new NextRequest('http://localhost/api/letter', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${ip}` },
  body: JSON.stringify({ birthData: BIRTH, part }),
}))
const settle = async () => { for (const cb of afterCallbacks.splice(0)) await cb() }
const writes = (text: string, truncated = false) => vi.mocked(writeMainReading).mockImplementation(async (_chart, o) => {
  o?.onText?.(text)
  return { text, truncated, stopReason: truncated ? 'max_tokens' : 'end_turn' }
})

describe('mainReadingEnabled', () => {
  it('needs the letter as well as its own flag', () => {
    expect(mainReadingEnabled({ letter: 'true', mainReading: 'true' })).toBe(true)
    expect(mainReadingEnabled({ letter: 'true' })).toBe(false)
    expect(mainReadingEnabled({ mainReading: 'true' })).toBe(false)
    expect(mainReadingEnabled({ letter: 'true', mainReading: '1' })).toBe(false)
  })
})

describe('/api/letter, part "main"', () => {
  beforeEach(() => {
    ip++
    rows.clear()
    afterCallbacks.length = 0
    vi.mocked(writeMainReading).mockReset()
    vi.mocked(consumeDailyQuota).mockClear()
    vi.mocked(checkRateLimit).mockClear()
    for (const [k, v] of Object.entries({
      AXIS_LETTER: 'true', NEXT_PUBLIC_AXIS_LETTER: 'true', NEXT_PUBLIC_AXIS_MAIN_READING: 'true',
      ANTHROPIC_API_KEY: 'sk-ant-test-key-0000000000000000', AXIS_PAYWALL_ENABLED: 'false', VERCEL: '1',
    })) vi.stubEnv(k, v)
    writes(CLEAN)
  })
  afterEach(() => { vi.unstubAllEnvs() })

  it('is an invalid part with its flag off, and not found with the letter off', async () => {
    vi.stubEnv('NEXT_PUBLIC_AXIS_MAIN_READING', '')
    const off = await post('main')
    expect(off.status).toBe(400)
    expect(await off.json()).toEqual({ error: 'Invalid part' })
    vi.stubEnv('AXIS_LETTER', '')
    expect((await post('main')).status).toBe(404)
    expect(writeMainReading).not.toHaveBeenCalled()
  })

  it('streams the reading with no earlier part stored', async () => {
    const res = await post('main')
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Axis-Writer')).toBe(MAIN_READING_VERSION)
    expect(res.headers.get('X-Axis-Target-Words')).toBe(String(mainTargetWords(FACTS)))
    expect(res.headers.get('X-Axis-Delivery')).toBe('stream')
    expect(await res.text()).toBe(CLEAN)
    expect(consumeDailyQuota).toHaveBeenCalled()
  })

  it('is served with the paywall on, while the letter stays locked', async () => {
    vi.stubEnv('AXIS_PAYWALL_ENABLED', 'true')
    expect((await post('main')).status).toBe(200)
    expect((await post('tropical')).status).toBe(402)
  })

  it('keeps a clean reading, and serves it again with no call and no quota', async () => {
    await (await post('main')).text()
    await settle()
    expect(rows.size).toBe(1)
    vi.mocked(writeMainReading).mockClear()
    vi.mocked(consumeDailyQuota).mockClear()
    vi.mocked(checkRateLimit).mockClear()
    const again = await post('main')
    expect(again.headers.get('X-Axis-Delivery')).toBe('cached')
    expect(again.headers.get('X-Axis-Writer')).toBe(MAIN_READING_VERSION)
    expect(await again.text()).toBe(CLEAN)
    expect(writeMainReading).not.toHaveBeenCalled()
    expect(consumeDailyQuota).not.toHaveBeenCalled()
    expect(checkRateLimit).not.toHaveBeenCalled()
  })

  it('does not keep a reading with a staged scene, or one that was cut off', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    writes(`${CLEAN}\n\n"Are you free on Friday?" she asks.`)
    await (await post('main')).text()
    await settle()
    expect(rows.size).toBe(0)
    const line = log.mock.calls.map(c => String(c[0])).find(l => l.startsWith('[AXIS_MAIN_CHECK]'))
    log.mockRestore()
    expect(line).toMatch(/staged-scene/)
    expect(line).toMatch(/uncached/)

    writes(CLEAN, true)
    expect(await (await post('main')).text()).toBe(`${CLEAN}\n\n[AXIS_TRUNCATED]`)
    await settle()
    expect(rows.size).toBe(0)
  })

  it('writes the existing error marker when the model fails', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(writeMainReading).mockRejectedValue(new Error('boom'))
    expect(await (await post('main')).text()).toContain('[AXIS_STREAM_ERROR: generation failed]')
    await settle()
    err.mockRestore()
    expect(rows.size).toBe(0)
  })
})
