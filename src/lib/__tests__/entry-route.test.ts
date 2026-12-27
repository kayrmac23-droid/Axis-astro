// /api/entry: one model call on the first open of a body, none on a repeat; the
// route's limits and spend recording are the letter route's. SDK stubbed.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/entry/route'
import { clearEntryMemoryCache } from '@/lib/entries/cache'
import { CLAIM_GATE_BRIEF } from '@/lib/claim-gate'

const events: string[] = []
const spend: number[] = []
let replies: string[] = []
// The claim gate's reply (lib/claim-gate.ts): one check per account.
const CLEAN = '{"findings":[]}'
let verdict: (passage: string) => string = () => CLEAN

vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    messages = {
      create: async (p: { system: unknown; messages: { content: string }[] }) => {
        const checking = p.system === CLAIM_GATE_BRIEF
        events.push(checking ? 'check' : 'create')
        const text = checking ? verdict(p.messages[0].content) : replies.shift() ?? ''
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
    events.length = 0; spend.length = 0; replies = [GOOD]; verdict = () => CLEAN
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

  it('makes one reserved, priced writing call on the first open, checks each account, and returns both frames', async () => {
    const res = await post({ birthData: BIRTH, body: 'sun' })
    expect(res.status).toBe(200)
    const { entry } = await res.json()
    expect(entry.tropical).toMatch(/fifth house/)
    expect(entry.sidereal).toMatch(/Pushya/)
    // The write, then both checks, reserved as one call and priced one by one.
    expect(events).toEqual(['reserve:1', 'create', 'reserve:1', 'check', 'check'])
    expect(spend).toHaveLength(3)
    expect(Math.min(...spend)).toBeGreaterThan(0)
  })

  it('shows and caches the checked entry', async () => {
    replies = ['TROPICAL\nYou hold the Sun in your fifth house. A bad diagnosis in the family steadies you.\nSIDEREAL\nYou hold the Sun in Cancer.']
    verdict = p => (p.includes('diagnosis') ? '{"findings":[{"n":2,"rule":"event","rewrite":"A hard week steadies you."}]}' : CLEAN)
    const first = await (await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.4')).json()
    expect(first.entry).toEqual({ tropical: 'You hold the Sun in your fifth house. A hard week steadies you.', sidereal: 'You hold the Sun in Cancer.' })
    const again = await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.4')
    expect(again.headers.get('X-Axis-Delivery')).toBe('cached')
    expect(await again.json()).toEqual(first)
  })

  it('serves an entry it could not check, and does not cache it', async () => {
    verdict = () => 'no verdict'
    expect((await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.5')).status).toBe(200)
    replies = [GOOD]; events.length = 0
    await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.5')
    expect(events.filter(e => e === 'create')).toHaveLength(1)
  })

  it('writes the entry again when the check leaves an account empty', async () => {
    replies = ['TROPICAL\nA bad diagnosis in the family steadies you.\nSIDEREAL\nYou hold the Sun in Cancer.', GOOD]
    verdict = p => (p.includes('diagnosis') ? '{"findings":[{"n":1,"rule":"event","rewrite":""}]}' : CLEAN)
    const { entry } = await (await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.6')).json()
    expect(entry.tropical).toMatch(/fifth house/)
    expect(events.filter(e => e === 'create')).toHaveLength(2)
  })

  it('AXIS_CLAIM_GATE=false makes no check', async () => {
    vi.stubEnv('AXIS_CLAIM_GATE', 'false')
    try { await post({ birthData: BIRTH, body: 'sun' }, '10.2.0.7') } finally { vi.unstubAllEnvs() }
    expect(events).toEqual(['reserve:1', 'create'])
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
