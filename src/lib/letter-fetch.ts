// lib/letter-fetch.ts
//
// One request to /api/letter, streamed to the READING tab: used by the letter's
// three parts and by the main reading. Failure handling is /api/reading's,
// reused from lib/reading-stream.ts: a sentinel in the body is retried once; a
// fatal one (billing, auth), a quota refusal, the paywall or a 404 throws
// ReadingUnavailableError, which ends the run. Client-safe.
import type { BirthData } from '@/lib/astro-calc'
import { capture } from '@/lib/analytics'
import { isPaywallResponse } from '@/lib/paywall'
import { detectStreamError, quotaFailure, retryDelayForStatus, ReadingUnavailableError } from '@/lib/reading-stream'

// Above the route's maxDuration (300s), as ReadingPanel's is above its own.
const PART_TIMEOUT_MS = 305_000

export interface FetchLetterPartInput {
  birthData: BirthData
  part:      string
  /** The text so far, never the sentinel. '' when an attempt failed and its text is void. */
  onText:    (text: string) => void
  /** The response, before its first word: the writer version and the target are in its headers. */
  onResponse: (res: Response) => void
}

export async function fetchLetterPart({ birthData, part, onText, onResponse }: FetchLetterPartInput): Promise<string> {
  let lastError = 'This part could not be written. Please try again.'
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('/api/letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birthData, part }),
        signal: AbortSignal.timeout(PART_TIMEOUT_MS),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as Record<string, unknown>))
        const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), typeof body.message === 'string' ? body.message : undefined)
        if (quota) throw new ReadingUnavailableError(quota)
        if (isPaywallResponse(res)) {
          throw new ReadingUnavailableError({ fatal: true, code: 'paywall', message: 'This reading is part of the full dossier.' })
        }
        if (res.status === 404) {
          throw new ReadingUnavailableError({ fatal: true, code: 'off', message: 'The reading is not available right now. Your chart is unaffected.' })
        }
        lastError = typeof body.message === 'string' && body.message ? body.message : `This part failed (${res.status}).`
        const wait = attempt === 0 ? retryDelayForStatus(res.status, res.headers.get('Retry-After')) : null
        if (wait == null) break
        await new Promise(r => setTimeout(r, wait))
        continue
      }
      if (!res.body) { lastError = 'No response body.'; break }
      onResponse(res)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let text = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        text += decoder.decode(value, { stream: true })
        // Never show the sentinel itself, even for the instant it streams.
        onText(text.split('[AXIS_STREAM_ERROR:')[0])
      }
      text += decoder.decode()
      const failure = detectStreamError(text)
      if (failure) {
        if (failure.fatal) throw new ReadingUnavailableError(failure)
        lastError = failure.message
        onText('')
        if (attempt === 0) continue
        break
      }
      if (text.includes('[AXIS_TRUNCATED]')) {
        text = text.replace('[AXIS_TRUNCATED]', '').trimEnd() + '\n\n[This part reached its generation limit and may be incomplete.]'
        capture('letter_truncated', { part })
      }
      return text
    } catch (err) {
      if (err instanceof ReadingUnavailableError) throw err
      lastError = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
        ? 'This part timed out. Please try again.'
        : err instanceof Error ? err.message : String(err)
      if (attempt === 0) await new Promise(r => setTimeout(r, 1500))
    }
  }
  throw new Error(lastError)
}
