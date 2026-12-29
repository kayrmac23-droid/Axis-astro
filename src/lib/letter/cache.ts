// lib/letter/cache.ts
//
// The checked letter parts, in Redis for 30 days. A part is stored only after
// critique and revise (revise.ts), so a hit is the version the checks kept, not
// a first pass. Keyed on the chart fingerprint, the part and LETTER_PROMPT_VERSION
// (plan.ts), and also on the writer version (a part from an older writer is not
// served) and the current dasha period (the Sidereal chapter and The Divergence
// name it, as the plan cache does). No-op without Redis, as the reading cache is.
import { createHash } from 'node:crypto'
import type { BirthData, DualChartData } from '@/lib/astro-calc'
import { getCachedReading, makeCacheKey, setCachedReading } from '@/lib/reading-cache'
import { LETTER_PROMPT_VERSION } from '@/lib/letter/plan'
import { LETTER_WRITER_VERSION, type LetterPart } from '@/lib/letter/write'
import { mainFingerprint } from '@/lib/main-reading/plan'

export const LETTER_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60

export interface LetterCacheScope { birth: BirthData; dasha: string }

export function letterPartCacheKey({ birth, dasha }: LetterCacheScope, part: LetterPart): string {
  const chart = makeCacheKey({ birth, section: '_letter', planetSection: '_', dasha })
  const bind  = createHash('sha256').update(`${LETTER_PROMPT_VERSION}|${LETTER_WRITER_VERSION}|${chart}|${part}`).digest('hex').slice(0, 40)
  return `axis:letter-checked:${bind}`
}

export const getCheckedLetterPart = (scope: LetterCacheScope, part: LetterPart) =>
  getCachedReading(letterPartCacheKey(scope, part))

export const setCheckedLetterPart = (scope: LetterCacheScope, part: LetterPart, text: string) =>
  text.trim() ? setCachedReading(letterPartCacheKey(scope, part), text, LETTER_CACHE_TTL_SECONDS) : Promise.resolve()

/** The checked main reading. Plain prose, so Upstash hands it back as the string it was. */
export const mainReadingCacheKey = (chart: DualChartData): string => `axis:main-reading:${mainFingerprint(chart)}`
export const getMainReading = (chart: DualChartData) => getCachedReading(mainReadingCacheKey(chart))
export const setMainReading = (chart: DualChartData, text: string) =>
  text.trim() ? setCachedReading(mainReadingCacheKey(chart), text, LETTER_CACHE_TTL_SECONDS) : Promise.resolve()
