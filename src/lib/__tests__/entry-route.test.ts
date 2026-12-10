// /api/entry: one model call on the first open of a body, none on a repeat; the
// route's limits and spend recording are the letter route's. SDK stubbed.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/entry/route'
import { clearEntryMemoryCache } from '@/lib/entries/cache'

const events: string[] = []
const spend: number[] = []
let replies: string[] = []

vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    messages = {
      create: async () => {
        events.push('create')
        const text = replies.shift() ?? ''
        return {
          stop_reason: 'end_turn',
          content: [{ type: 'text', text }],
          usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        }
      },
    }
    static APIError = class APIError extends Error { status?: number }
  }
  return { default: Anthropic }
})

vi.mock('@/lib/route-rate-limiter', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/route-rate-limiter')>()
  return {
    ...actual,
    checkRateLimit: async () => ({ allowed: true, retryAfter: 0 }),
    readGlobalDailyBudget: async () => ({ allowed: true, used: 0, cap: 2000, spentUsd: 0, ceilingUsd: 0 }),
    recordModelCalls: async (n: number) => { events.push(`reserve:${n}`) },
    recordModelSpend: async (micro: number) => { spend.push(micro) },
  }
})

const GOOD = 'TROPICAL\nYou hold the Sun in your fifth house, in its own sign. That placement shows up as warmth you give freely.\nSIDEREAL\nYou hold the Sun in Cancer, in a friendly sign, in Pushya. That placement shows up as care that stays.'
const BAD = 'TROPICAL\nYou will meet someone soon.\nSIDEREAL\nYou hold the Sun in Cancer.'
const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 }

const post = (body: unknown, ip = '10.2.0.1') => POST(new NextRequest('https://x/api/entry', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
  body: JSON.stringify(body),
}))

describe('/api/entry', () => {
  const priorKey = process.env.ANTHROPIC_API_KEY
  beforeAll(() => { process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-a-real-key'; process.env.AXIS_LETTER = 'true' })
  afterAll(() => {
    delete process.env.AXIS_LETTER
    if (priorKey === undefined) delete process.env.ANTHROPIC_API_KEY
    else process.env.ANTHROPIC_API_KEY = priorKey
  })
  beforeEach(() => {
    events.length = 0; spend.length = 0; replies = [GOOD]
    clearEntryMemoryCache()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('is a 404 unless AXIS_LETTER=true', async () => {
    process.env.AXIS_LETTER = 'false'
    try { expect((await post({ birthData: BIRTH, body: 'sun' })).status).toBe(404) }
    finally { process.env.AXIS_LETTER = 'true' }
    expect(events).toEqual([])
  })

  it('makes one reserved, priced model call on the first open and returns both frames', async () => {
    const res = await post({ birthData: BIRTH, body: 'sun' })
    expect(res.status).toBe(200)
    const { entry } = await res.json()
    expect(entry.tropical).toMatch(/fifth house/)
    expect(entry.sidereal).toMatch(/Pushya/)
    expect(events).toEqual(['reserve:1', 'create'])
    expect(spend).toHaveLength(1)
    expect(spend[0]).toBeGreaterThan(0)
  })

  it('makes no model call on a repeat open (cache hit)', async () => {
    await post({ birthData: BIRTH, body: 'sun' })
    events.length = 0
    const res = await post({ birthData: BIRTH, body: 'sun' })
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Axis-Delivery')).toBe('cached')
    expect(events).toEqual([])
  })

  it('caches per body', async () => {
    await post({ birthData: BIRTH, body: 'sun' })
    replies = [GOOD]
    events.length = 0
    await post({ birthData: BIRTH, body: 'moon' })
    expect(events.filter(e => e === 'create')).toHaveLength(1)
  })

  it('regenerates once when the scan finds a fault, and caches only the clean one', async () => {
    replies = [BAD, GOOD]
    const res = await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.2')
    expect(res.status).toBe(200)
    expect(events.filter(e => e === 'create')).toHaveLength(2)
    events.length = 0
    await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.2')
    expect(events).toEqual([])
  })

  it('serves nothing and caches nothing when both attempts fail the scan', async () => {
    replies = [BAD, BAD]
    const res = await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.3')
    expect(res.status).toBe(502)
    expect(events.filter(e => e === 'create')).toHaveLength(2)
    replies = [GOOD]; events.length = 0
    await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.3')
    expect(events.filter(e => e === 'create')).toHaveLength(1)
  })

  it('rejects a body the instrument does not read, and a missing birth time for the Ascendant', async () => {
    expect((await post({ birthData: BIRTH, body: 'pluto' })).status).toBe(400)
    expect((await post({ birthData: { ...BIRTH, birthTimeUnknown: true }, body: 'ascendant' })).status).toBe(422)
    expect(events).toEqual([])
  })
})
