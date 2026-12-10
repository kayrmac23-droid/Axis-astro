// lib/entries/cache.ts
//
// Chart-tab entries, cached 30 days. Keyed on the chart fingerprint, the body,
// ENTRY_PROMPT_VERSION and the current dasha period (the Sidereal account names
// it when the body is its lord). Redis when configured; without Redis a capped
// per-instance map, so a repeat tap on one instance still makes no model call.
import { createHash } from 'node:crypto'
import type { BirthData } from '@/lib/astro-calc'
import { getCachedReading, getRedis, makeCacheKey, setCachedReading } from '@/lib/reading-cache'
import { ENTRY_PROMPT_VERSION, parseEntry, type BodyEntry } from '@/lib/entries/write-entry'

export const ENTRY_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60
const MEMORY_CAP = 500
const memory = new Map<string, string>()

export function entryCacheKey(birth: BirthData, body: string, dasha: string): string {
  const chart = makeCacheKey({ birth, section: '_entry', planetSection: body, dasha })
  const bind = createHash('sha256').update(`${ENTRY_PROMPT_VERSION}|${chart}|${body}`).digest('hex').slice(0, 40)
  return `axis:entry:${bind}`
}

const serialise = (e: BodyEntry) => `TROPICAL\n${e.tropical}\nSIDEREAL\n${e.sidereal}`

export async function getCachedEntry(key: string): Promise<BodyEntry | null> {
  if (getRedis()) {
    const text = await getCachedReading(key)
    return text ? parseEntry(text) : null
  }
  const hit = memory.get(key)
  return hit ? parseEntry(hit) : null
}

export async function setCachedEntry(key: string, entry: BodyEntry): Promise<void> {
  if (getRedis()) return setCachedReading(key, serialise(entry), ENTRY_CACHE_TTL_SECONDS)
  if (memory.size >= MEMORY_CAP) memory.delete(memory.keys().next().value as string)
  memory.set(key, serialise(entry))
}

/** Test seam: forget the per-instance map. */
export function clearEntryMemoryCache(): void { memory.clear() }
