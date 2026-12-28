// lib/reading-parts.ts
//
// The page's side of a reading: ask for one part (/api/letter, or a section of
// the reading of two people from /api/reading), hand over the text as it
// arrives, try once more after a failure that can pass, and stop for good on
// one that cannot (a quota, billing, the paywall). The failure rules are in
// lib/reading-stream.ts.
import type { AccountSection } from '@/components/axis/AccountView'
import type { BirthData } from '@/lib/astro-calc'
import { isPaywallResponse } from '@/lib/paywall'
import { bodiesIn } from '@/lib/reading-focus'
import { detectStreamError, quotaFailure, retryDelayForStatus, ReadingUnavailableError } from '@/lib/reading-stream'
import type { SynastryData } from '@/lib/synastry-calc'

// Above each route's maxDuration (300s and 120s), so the server decides when a
// part has failed; cut off sooner, a slow one is written and paid for twice
// (scripts/verify-state.sh compares them).
const PART_TIMEOUT_MS = 305_000
const PAIR_TIMEOUT_MS = 125_000
const FAILED = 'This part couldn’t be written.'
const CUT = '[AXIS_TRUNCATED]'
const pause = (ms: number) => new Promise(r => setTimeout(r, ms))

export interface PartText { text: string; cutShort: boolean }

export interface PartHooks {
  onText: (text: string) => void
  /** Who writes it (X-Axis-Writer) and about how many words are coming. */
  onStart?: (info: { writer: string; target: number }) => void
}

export const fetchPart = ({ birthData, part, ...hooks }: PartHooks & { birthData: BirthData; part: string }): Promise<PartText> =>
  fetchText('/api/letter', { birthData, part }, PART_TIMEOUT_MS, hooks)

export const fetchPairSection = ({ pair: { personA: a, personB: b }, section, ...hooks }: PartHooks & { pair: SynastryData; section: string }): Promise<PartText> =>
  fetchText('/api/reading', {
    birthA: a.birthData, birthB: b.birthData, section: 'synastry', planetSection: section,
    plutoLongitudeA: a.plutoLongitude, plutoSourceA: a.plutoSource, plutoLongitudeB: b.plutoLongitude, plutoSourceB: b.plutoSource,
  }, PAIR_TIMEOUT_MS, hooks)

async function fetchText(url: string, body: unknown, timeoutMs: number, { onText, onStart }: PartHooks): Promise<PartText> {
  let lastError = FAILED
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
      })
      if (!res.ok || !res.body) {
        const failed = await res.json().catch(() => ({} as Record<string, unknown>))
        const said = typeof failed.message === 'string' ? failed.message : undefined
        const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), said)
        if (quota) throw new ReadingUnavailableError(quota)
        if (isPaywallResponse(res)) throw new ReadingUnavailableError({ fatal: true, code: 'paywall', message: 'This part of the reading isn’t open yet.' })
        if (res.status === 404) throw new ReadingUnavailableError({ fatal: true, code: 'off', message: 'Readings aren’t available right now. Your chart is unaffected.' })
        lastError = said ?? FAILED
        const wait = attempt === 0 ? retryDelayForStatus(res.status, res.headers.get('Retry-After')) : null
        if (wait == null) break
        await pause(wait)
        continue
      }
      onStart?.({ writer: res.headers.get('X-Axis-Writer') ?? '', target: Number(res.headers.get('X-Axis-Target-Words')) || 0 })
      const reader = res.body.getReader(), decoder = new TextDecoder()
      let text = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        text += decoder.decode(value, { stream: true })
        // Every marker opens on "[AXIS_": none is shown, even for an instant.
        onText(text.split('[AXIS_')[0])
      }
      text += decoder.decode()
      const failure = detectStreamError(text)
      if (failure) {
        if (failure.fatal) throw new ReadingUnavailableError(failure)
        lastError = failure.message
        continue
      }
      return { text: text.replace(CUT, '').trimEnd(), cutShort: text.includes(CUT) }
    } catch (err) {
      if (err instanceof ReadingUnavailableError) throw err
      lastError = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError') ? 'This part took too long.' : FAILED
      if (attempt === 0) await pause(1500)
    }
  }
  throw new Error(lastError)
}

/** One account's text as the page lays it out: its first heading is the title. */
export function parseAccount(text: string): { heading: string; sections: AccountSection[] } {
  const sections: { heading: string; paragraphs: string[] }[] = []
  for (const block of text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean)) {
    const h = /^#{1,3}\s+(.*)$/.exec(block)
    if (h) sections.push({ heading: h[1], paragraphs: [] })
    else { if (!sections.length) sections.push({ heading: '', paragraphs: [] }); sections[sections.length - 1].paragraphs.push(block) }
  }
  const heading = sections[0]?.heading ?? ''
  return { heading, sections: sections.map((s, i) => ({ bodies: bodiesIn(s.paragraphs.join(' ')), heading: i ? s.heading : '', paragraphs: s.paragraphs })) }
}
