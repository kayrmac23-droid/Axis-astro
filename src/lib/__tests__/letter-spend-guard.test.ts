import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { usageLineUsd, estimateCallUsd, guardClient, BudgetStop, SPEND_CEILING_USD } from '@/lib/letter/spend-guard'
import { formatUsageLine } from '@/lib/usage-log'

describe('usageLineUsd', () => {
  it('prices a line the pipeline logs, per model', () => {
    const usage = { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } as Anthropic.Usage
    const opus   = usageLineUsd(formatUsageLine('letter/tropical', 'letter-write', 'claude-opus-5-5', usage)!)
    const sonnet = usageLineUsd(formatUsageLine('letter/tropical', 'letter-critique', 'claude-sonnet-5-5', usage)!)
    expect(opus?.usd).toBeCloseTo(4)
    expect(sonnet?.usd).toBeCloseTo(2)
  })
  it('counts output, cache writes and cache reads at their rates', () => {
    const usage = { input_tokens: 0, output_tokens: 1_000_000, cache_read_input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000 } as Anthropic.Usage
    expect(usageLineUsd(formatUsageLine('x', 'letter-write', 'claude-opus-5-5', usage)!)?.usd).toBeCloseTo(20 + 0.4 + 5)
  })
  it('ignores other lines and unknown models', () => {
    expect(usageLineUsd('[AXIS_LEN] section=x words=1')).toBeNull()
    expect(usageLineUsd('[AXIS_USAGE] section=x call=y model=gpt-9 in=1 cache_read=0 cache_write=0 out=1')).toBeNull()
  })
})

describe('guardClient', () => {
  const params = { model: 'claude-opus-5-5', max_tokens: 10_000, system: 'x', messages: [{ role: 'user', content: 'y' }] } as unknown as Anthropic.MessageStreamParams
  const inner = () => { const stream = vi.fn(() => ({ ok: true })); return { stream, client: { messages: { stream } } as unknown as Anthropic } }

  it('estimates a call from its max_tokens and input', () => {
    expect(estimateCallUsd(params)).toBeGreaterThan(0.1)
    expect(estimateCallUsd({ ...params, model: 'claude-sonnet-5-5' })).toBeLessThan(estimateCallUsd(params))
  })
  it('passes a call that fits under the ceiling', () => {
    const { stream, client } = inner()
    guardClient(client, () => 0.5).messages.stream(params)
    expect(stream).toHaveBeenCalledTimes(1)
  })
  it('refuses, without calling, a call that would pass the ceiling', () => {
    const { stream, client } = inner()
    expect(() => guardClient(client, () => SPEND_CEILING_USD - 0.01).messages.stream(params)).toThrow(BudgetStop)
    expect(stream).not.toHaveBeenCalled()
  })
  it('reads the total afresh at every call', () => {
    const { stream, client } = inner()
    let spent = 0
    const guarded = guardClient(client, () => spent)
    guarded.messages.stream(params)
    spent = SPEND_CEILING_USD
    expect(() => guarded.messages.stream(params)).toThrow(BudgetStop)
    expect(stream).toHaveBeenCalledTimes(1)
  })
})
