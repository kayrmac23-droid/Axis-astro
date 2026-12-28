// lib/letter/thread.ts
//
// The letter's parts already written, held server-side so a later part can be
// told what the reader has read (write.ts: "the parts already written"). Same
// shape as reading-thread.ts: Redis for 24 hours, a capped per-instance map
// without Redis. Bound to the chart, the letter version and the current dasha
// period. Stores what the reader saw; it is not a response cache.
import { createHash } from 'node:crypto'
import type { BirthData } from '@/lib/astro-calc'
import { getRedis, makeCacheKey } from '@/lib/reading-cache'
import { LETTER_PROMPT_VERSION } from '@/lib/letter/plan'
import { LETTER_WRITER_VERSION, type LetterPart } from '@/lib/letter/write'
import { isTogetherPart, type TogetherPart } from '@/lib/together/chapters'
import { TOGETHER_VERSION } from '@/lib/together/write'

/** A part of the letter, or of the combined reading (lib/together/). */
export type StoredPart = LetterPart | TogetherPart

/** What a stored part is bound to besides its chart: the versions that wrote it. */
export const versionOf = (part: StoredPart): string =>
  isTogetherPart(part) ? TOGETHER_VERSION : `${LETTER_PROMPT_VERSION}|${LETTER_WRITER_VERSION}`

const TTL_SECONDS = 24 * 60 * 60
const MEMORY_CAP = 500
const memory = new Map<string, { text: string; expires: number }>()

export interface LetterScope { birth: BirthData; dasha: string }

function partKey({ birth, dasha }: LetterScope, part: StoredPart): string {
  const chart = makeCacheKey({ birth, section: '_letter', planetSection: '_', dasha })
  const bind  = createHash('sha256').update(`${versionOf(part)}|${chart}`).digest('hex').slice(0, 40)
  return `axis:letter-part:${bind}:${part}`
}

export async function loadLetterParts<P extends StoredPart>(scope: LetterScope, parts: readonly P[]): Promise<{ part: P; text: string }[]> {
  if (parts.length === 0) return []
  const keys = parts.map(p => partKey(scope, p))
  let texts: (string | null)[]
  const redis = getRedis()
  if (redis) {
    try {
      texts = await redis.mget<(string | null)[]>(...keys)
    } catch (err) {
      console.error('[AXIS_LETTER] Redis MGET error:', err instanceof Error ? err.message : err)
      return []
    }
  } else {
    texts = keys.map(k => {
      const hit = memory.get(k)
      if (!hit || hit.expires < Date.now()) { memory.delete(k); return null }
      return hit.text
    })
  }
  const out: { part: P; text: string }[] = []
  parts.forEach((part, i) => {
    const text = texts[i]
    if (typeof text === 'string' && text.trim()) out.push({ part, text })
  })
  return out
}

export async function storeLetterPart(scope: LetterScope, part: StoredPart, text: string): Promise<void> {
  if (!text.trim()) return
  const key = partKey(scope, part)
  const redis = getRedis()
  if (redis) {
    try { await redis.set(key, text, { ex: TTL_SECONDS }) } catch (err) {
      console.error('[AXIS_LETTER] Redis SET error:', err instanceof Error ? err.message : err)
    }
    return
  }
  if (memory.size >= MEMORY_CAP) {
    const oldest = memory.keys().next().value
    if (oldest !== undefined) memory.delete(oldest)
  }
  memory.set(key, { text, expires: Date.now() + TTL_SECONDS * 1000 })
}

export function _resetLetterMemoryForTests(): void { memory.clear() }
