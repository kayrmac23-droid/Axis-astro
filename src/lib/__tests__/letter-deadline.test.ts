// Every model call behind /api/letter ends by the route's deadline
// (lib/letter/route-guards.ts). The SDK's own timeout stops counting once the
// response headers arrive, so a stream could outlive the function: killed
// mid-sentence, with no failure mark for the reader and its cost unrecorded.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'

const spend = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/route-rate-limiter', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/route-rate-limiter')>(),
  recordModelCalls: async () => {}, recordModelSpend: spend,
}))
import { countingClient } from '@/lib/letter/route-guards'

/** A stream that only ends when it is told to, with the SDK's own events. */
function openStream() {
  const on: Record<string, Array<() => void>> = {}
  const emit = (e: string) => on[e]?.forEach(f => f())
  return {
    on(e: string, f: () => void) { (on[e] ??= []).push(f); return this },
    abort: vi.fn(() => { emit('abort'); emit('end') }),
    finalMessage: vi.fn(async () => ({ usage: null })),
    emit,
  }
}
const clientFor = (s: ReturnType<typeof openStream>, msLeft: number) =>
  countingClient({ messages: { stream: () => s } } as unknown as Anthropic, Date.now() + msLeft, [])

describe('countingClient', () => {
  beforeEach(() => { vi.useFakeTimers(); spend.mockClear() })
  afterEach(() => { vi.useRealTimers() })

  it('stops a stream that is still writing at the deadline, and prices it', () => {
    const s = openStream()
    clientFor(s, 60_000).messages.stream({ model: 'm' } as never)
    vi.advanceTimersByTime(59_000)
    expect(s.abort).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1_500)
    expect(s.abort).toHaveBeenCalledTimes(1)
    expect(spend).toHaveBeenCalledTimes(1)
  })
  it('leaves a stream that ended alone', () => {
    const s = openStream()
    clientFor(s, 60_000).messages.stream({ model: 'm' } as never)
    s.emit('end')
    vi.advanceTimersByTime(120_000)
    expect(s.abort).not.toHaveBeenCalled()
  })
})
