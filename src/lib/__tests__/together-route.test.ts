// /api/letter serves the combined reading's parts behind the letter's guards.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { calculateDualChart } from '@/lib/astro-calc'
import { POST } from '@/app/api/letter/route'
import { _resetLetterMemoryForTests } from '@/lib/letter/thread'
import { SAMPLE_BIRTH } from '@/lib/sample-reading'
import { chaptersOfPart, partWords, type TogetherPart } from '@/lib/together/chapters'
import { chapterPlan } from '@/lib/together/write'

const h = vi.hoisted(() => ({ after: [] as Array<() => unknown>, sent: [] as { messages: { content: { text: string }[] }[] }[], reply: '', reserved: 0, spent: 0, cache: new Map<string, string>() }))
vi.mock('next/server', async o => ({ ...await o<typeof import('next/server')>(), after: (cb: () => unknown) => { h.after.push(cb) } }))
vi.mock('@/lib/route-rate-limiter', async o => ({
  ...await o<typeof import('@/lib/route-rate-limiter')>(),
  checkRateLimit: async () => ({ allowed: true, retryAfter: 0 }),
  readGlobalDailyBudget: async () => ({ allowed: true, used: 0, cap: 2000, spentUsd: 0, ceilingUsd: 0 }),
  recordModelCalls: async (n: number) => { h.reserved += n }, recordModelSpend: async (n: number) => { h.spent += n },
}))
vi.mock('@/lib/reading-cache', async o => ({
  ...await o<typeof import('@/lib/reading-cache')>(),
  getCachedReading: async (k: string) => h.cache.get(k) ?? null, setCachedReading: async (k: string, t: string) => { h.cache.set(k, t) },
}))
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = {
      stream: (p: never) => { h.sent.push(p); return {
        on: () => {}, async *[Symbol.asyncIterator]() { yield { type: 'content_block_delta', delta: { type: 'text_delta', text: h.reply } } },
        finalMessage: async () => ({ content: [], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 1000 } }),
      } },
      create: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"findings":[]}' }], usage: { input_tokens: 10, output_tokens: 10 } }),
    }
    static APIError = class extends Error { status?: number }
  },
}))

const plan = chapterPlan(calculateDualChart(SAMPLE_BIRTH as never))
const filler = ['kettle', 'ladder', 'atlas', 'piano']
const written = (part: TogetherPart) => {
  const each = Math.round(partWords(plan, part) / chaptersOfPart(plan, part).length / 4)
  const para = (k: string, w: string) => `You look at the ${w} for ${k.replace('-', ' and ')} ${'and you put it down again '.repeat(Math.round(each / 6))}by evening.`
  return [...(part === 'together-1' ? ['LINE: You wait, and then you go.', 'You come in late.'] : []),
    ...chaptersOfPart(plan, part).flatMap(c => [`## ${c.key}: You hold on`, 'TROPICAL: You hold.\nSIDEREAL: You look.', ...filler.map(w => para(c.key, w)), c.key === 'whole' ? 'QUESTION: Which is it?' : 'KEEP: You hold it longer.'])].join('\n\n')
}
const ask = async (part: string) => {
  const res = await POST(new NextRequest('https://x/api/letter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ birthData: SAMPLE_BIRTH, part }) }))
  const text = await res.text()
  for (const f of h.after.splice(0)) await f()
  return { res, text }
}

describe('the combined reading over /api/letter', () => {
  const env = { ...process.env }
  beforeEach(() => { process.env.AXIS_LETTER = 'true'; process.env.ANTHROPIC_API_KEY = 'sk-ant-api03-' + 'a1b2c3d4'.repeat(6); delete process.env.AXIS_PAYWALL_ENABLED; Object.assign(h, { sent: [], reserved: 0, spent: 0 }); h.cache.clear(); _resetLetterMemoryForTests(); vi.spyOn(console, 'log').mockImplementation(() => {}) })
  afterEach(() => { process.env = { ...env }; vi.restoreAllMocks() })

  it('writes a part with one reserved, priced call and no plan, and says how long it will be', async () => {
    h.reply = written('together-1')
    const { res, text } = await ask('together-1')
    expect(res.status).toBe(200)
    expect(text).toBe(h.reply)
    expect(res.headers.get('X-Axis-Target-Words')).toBe(String(partWords(plan, 'together-1')))
    expect(h.sent).toHaveLength(1)
    expect(h.reserved).toBe(2)   // the write, and the claim checks as one
    expect(h.spent).toBeGreaterThan(0)
  })
  it('gives a later part the earlier ones, and refuses one without them', async () => {
    expect((await ask('together-2')).res.status).toBe(409)
    h.reply = written('together-1'); await ask('together-1')
    h.reply = written('together-2'); expect((await ask('together-2')).res.status).toBe(200)
    expect(h.sent[1].messages[0].content.some(b => b.text.includes('You wait, and then you go.'))).toBe(true)
  })
  it('keeps a clean part, and serves it again without a call', async () => {
    h.reply = written('together-1'); await ask('together-1')
    const again = await ask('together-1')
    expect(again.res.headers.get('X-Axis-Delivery')).toBe('cached')
    expect(h.sent).toHaveLength(1)
  })
  it('does not keep a part with a chapter missing', async () => {
    h.reply = 'LINE: You wait.\n\nYou come in.'
    await ask('together-1'); await ask('together-1')
    expect(h.sent).toHaveLength(2)
  })
  it('writes the Sidereal account on its own, with nothing before it', async () => {
    h.reply = '{}'
    expect((await ask('sidereal')).res.status).not.toBe(409)
  })
  it('is locked with the letter when the paywall is on', async () => {
    process.env.AXIS_PAYWALL_ENABLED = 'true'
    expect((await ask('together-1')).res.status).toBe(402)
  })
})
