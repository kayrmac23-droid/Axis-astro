// lib/letter/spend-guard.ts
//
// A hard stop for the comparison script's spend. The running total is summed
// from the [AXIS_USAGE] lines the pipeline already logs (priceUsd); before
// every model call the next call's estimated cost is added, and a call that
// would take the total past the ceiling is not made. Pure: the script owns the
// ledger file and the clock.
import type Anthropic from '@anthropic-ai/sdk'
import { priceUsd } from '@/lib/model-pricing'

// Kay's credit is about $6 and the ledger (tmp/comparison/spend.json) holds $1.80 from
// the first runs: 3.80 leaves the rest of the credit untouched. Never raise it further.
export const SPEND_CEILING_USD = 3.8

/** The dollar cost of one [AXIS_USAGE] line, or null for any other line. */
export function usageLineUsd(line: string): { model: string; usd: number } | null {
  const m = line.match(/^\[AXIS_USAGE\] .*\bmodel=(\S+) in=(\d+) cache_read=(\d+) cache_write=(\d+) out=(\d+)/)
  if (!m) return null
  const usd = priceUsd(m[1], { input: +m[2], cache_read: +m[3], cache_write: +m[4], output: +m[5] })
  return usd === null ? null : { model: m[1], usd }
}

const CHARS_PER_TOKEN = 3.6
// Output is budgeted at 60% of max_tokens: thinking and prose rarely fill it.
const OUTPUT_FRACTION = 0.6

/**
 * A cautious dollar estimate for a call about to be made: every input token
 * priced as a cache write (the dear case) and 60% of max_tokens as output.
 * An unknown model estimates at 0.4.
 */
export function estimateCallUsd(params: { model: string; max_tokens: number; system?: unknown; messages?: unknown }): number {
  const inTokens = Math.ceil(JSON.stringify([params.system ?? '', params.messages ?? '']).length / CHARS_PER_TOKEN)
  const usd = priceUsd(params.model, {
    input: 0, cache_read: 0, cache_write: inTokens, output: Math.ceil(params.max_tokens * OUTPUT_FRACTION),
  })
  return usd ?? 0.4
}

export class BudgetStop extends Error {
  constructor(public readonly spentUsd: number, public readonly estimateUsd: number, public readonly ceilingUsd: number) {
    super(`budget stop: $${spentUsd.toFixed(3)} spent + ~$${estimateUsd.toFixed(3)} for the next call would pass the $${ceilingUsd.toFixed(2)} ceiling`)
    this.name = 'BudgetStop'
  }
}

/**
 * The client, with `messages.stream` refusing any call that would take the
 * running total past the ceiling. `spent` reads the total at call time.
 */
export function guardClient(client: Anthropic, spent: () => number, ceilingUsd: number = SPEND_CEILING_USD): Anthropic {
  return {
    messages: {
      stream: (params: Anthropic.MessageStreamParams, opts?: Anthropic.RequestOptions) => {
        const total = spent()
        const estimate = estimateCallUsd(params)
        if (total + estimate > ceilingUsd) throw new BudgetStop(total, estimate, ceilingUsd)
        return client.messages.stream(params, opts)
      },
    },
  } as unknown as Anthropic
}
