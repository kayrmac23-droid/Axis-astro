'use client'
// LetterPanel — the READING tab: the letter, streamed from /api/letter as three
// parts in order (Tropical, Sidereal, The Divergence), each written knowing the
// ones before it. Reading-surface rules apply (DOCTRINE.md: READING SURFACE
// EXCEPTION): ~65ch, leading at least 1.6, the raised surface.
//
// Failure handling is /api/reading's, reused from lib/reading-stream.ts: a
// sentinel in the body is retryable once, a fatal one (billing, auth) or a
// quota refusal ends the run, and nothing already shown is thrown away.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BirthData } from '@/lib/astro-calc'
import { detectStreamError, quotaFailure, retryDelayForStatus, ReadingUnavailableError } from '@/lib/reading-stream'
import { isPaywallResponse } from '@/lib/paywall'
import { letterFixtureEnabled } from '@/lib/letter-flag'
import { capture } from '@/lib/analytics'
import styles from './LetterPanel.module.css'

export type LetterPartId = 'tropical' | 'sidereal' | 'divergence'
const PARTS: readonly LetterPartId[] = ['tropical', 'sidereal', 'divergence']
const LABEL: Record<LetterPartId, { kicker: string; title: string }> = {
  tropical:   { kicker: 'PART 1', title: 'TROPICAL' },
  sidereal:   { kicker: 'PART 2', title: 'SIDEREAL' },
  divergence: { kicker: 'PART 3', title: 'THE DIVERGENCE' },
}

// Above the route's maxDuration (300s), as ReadingPanel's is above its own.
const PART_TIMEOUT_MS = 305_000

type Status = 'queued' | 'streaming' | 'done' | 'failed'
interface PartState { text: string; status: Status; error?: string }
const INITIAL: Record<LetterPartId, PartState> = {
  tropical: { text: '', status: 'queued' },
  sidereal: { text: '', status: 'queued' },
  divergence: { text: '', status: 'queued' },
}

export interface Block { kind: 'heading' | 'paragraph'; text: string }

/** The letter's markdown: "## " headings, paragraphs between blank lines. */
export function parseLetterBlocks(text: string): Block[] {
  return text
    .split(/\n{2,}/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => (/^#{1,3}\s/.test(s)
      ? { kind: 'heading' as const, text: s.replace(/^#{1,3}\s+/, '') }
      : { kind: 'paragraph' as const, text: s }))
}

interface Props {
  birthData: BirthData
  /** The Divergence ends the document and links back to the chart. */
  onSeeRotation: () => void
}

export default function LetterPanel({ birthData, onSeeRotation }: Props) {
  const [parts, setParts] = useState<Record<LetterPartId, PartState>>(INITIAL)
  const [fatal, setFatal] = useState<string | null>(null)
  const alive = useRef(true)
  const started = useRef(false)
  const running = useRef(false)

  const patch = useCallback((id: LetterPartId, next: Partial<PartState>) => {
    if (!alive.current) return
    setParts(prev => ({ ...prev, [id]: { ...prev[id], ...next } }))
  }, [])

  const fetchPart = useCallback(async (id: LetterPartId): Promise<string> => {
    if (letterFixtureEnabled()) {
      const { LETTER_FIXTURE } = await import('@/lib/__tests__/fixtures/letter-placeholder')
      return LETTER_FIXTURE[id]
    }
    let lastError = 'This part could not be written. Please try again.'
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('/api/letter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ birthData, part: id }),
          signal: AbortSignal.timeout(PART_TIMEOUT_MS),
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({} as Record<string, unknown>))
          const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), typeof body.message === 'string' ? body.message : undefined)
          if (quota) throw new ReadingUnavailableError(quota)
          if (isPaywallResponse(res)) {
            throw new ReadingUnavailableError({ fatal: true, code: 'paywall', message: 'The letter is part of the full dossier.' })
          }
          if (res.status === 404) {
            throw new ReadingUnavailableError({ fatal: true, code: 'off', message: 'The letter is not available right now. Your chart is unaffected.' })
          }
          lastError = typeof body.message === 'string' && body.message ? body.message : `This part failed (${res.status}).`
          const wait = attempt === 0 ? retryDelayForStatus(res.status, res.headers.get('Retry-After')) : null
          if (wait == null) break
          await new Promise(r => setTimeout(r, wait))
          continue
        }
        if (!res.body) { lastError = 'No response body.'; break }
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let text = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          text += decoder.decode(value, { stream: true })
          // Never show the sentinel itself, even for the instant it streams.
          patch(id, { text: text.split('[AXIS_STREAM_ERROR:')[0], status: 'streaming' })
        }
        text += decoder.decode()
        const failure = detectStreamError(text)
        if (failure) {
          if (failure.fatal) throw new ReadingUnavailableError(failure)
          lastError = failure.message
          patch(id, { text: '', status: 'streaming' })
          if (attempt === 0) continue
          break
        }
        if (text.includes('[AXIS_TRUNCATED]')) {
          text = text.replace('[AXIS_TRUNCATED]', '').trimEnd() + '\n\n[This part reached its generation limit and may be incomplete.]'
          capture('letter_truncated', { part: id })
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
  }, [birthData, patch])

  // Runs the parts in order from `from`, stopping at the first that fails: a
  // later part is written knowing the earlier ones, so it cannot go on without.
  const run = useCallback(async (from: number) => {
    if (running.current) return
    running.current = true
    setFatal(null)
    try {
      for (let i = from; i < PARTS.length; i++) {
        if (!alive.current) return
        const id = PARTS[i]
        patch(id, { text: '', status: 'streaming', error: undefined })
        try {
          const text = await fetchPart(id)
          patch(id, { text, status: 'done' })
          capture('letter_part_complete', { part: id })
        } catch (err) {
          if (err instanceof ReadingUnavailableError) {
            patch(id, { text: '', status: 'queued' })
            if (alive.current) setFatal(err.message)
            capture('letter_unavailable', { part: id })
            return
          }
          patch(id, { text: '', status: 'failed', error: err instanceof Error ? err.message : String(err) })
          capture('letter_part_failed', { part: id })
          return
        }
      }
    } finally {
      running.current = false
    }
  }, [fetchPart, patch])

  useEffect(() => {
    alive.current = true
    if (!started.current) {
      started.current = true
      void run(0)
    }
    return () => { alive.current = false }
  }, [run])

  const retryFrom = (id: LetterPartId) => void run(PARTS.indexOf(id))
  const writing = PARTS.find(p => parts[p].status === 'streaming')
  const divergenceDone = parts.divergence.status === 'done'

  return (
    <section className={styles.panel} aria-label="Your reading">
      <div className={styles.surface}>
        <div className={styles.inner}>
          <div className={styles.head}>
            <span>{'// YOUR READING'}</span>
            <span className={styles.live} role="status" aria-live="polite">
              {writing ? `WRITING ${LABEL[writing].kicker} · ${LABEL[writing].title}` : ''}
            </span>
          </div>

          {PARTS.map(id => {
            const s = parts[id]
            const blocks = parseLetterBlocks(s.text)
            const hidden = s.status === 'queued' && !s.text
            return (
              <article key={id} className={styles.part} data-part={id} hidden={hidden && !!fatal}>
                <header className={styles.partHead}>
                  <div className={styles.kicker}>{LABEL[id].kicker}</div>
                  <h2 className={styles.partTitle}>{LABEL[id].title}</h2>
                </header>
                <div className={styles.body}>
                  {blocks.map((b, i) => b.kind === 'heading'
                    ? <h3 key={i} className={styles.theme}>{b.text}</h3>
                    : <p key={i} className={styles.paragraph}>{b.text}</p>)}
                  {s.status === 'streaming' && <span className={styles.cursor} aria-hidden="true" />}
                  {s.status === 'queued' && !fatal && <p className={styles.queued}>QUEUED</p>}
                  {s.status === 'failed' && (
                    <div className={styles.error} role="alert">
                      <span className={styles.errorLabel}>THIS PART DID NOT LOAD</span>
                      <span>{s.error}</span>
                      <button type="button" className={styles.retry} onClick={() => retryFrom(id)}>RETRY</button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}

          {fatal && (
            <div className={styles.error} role="alert">
              <span className={styles.errorLabel}>THE READING STOPPED</span>
              <span>{fatal}</span>
            </div>
          )}

          {divergenceDone && (
            <div className={styles.end}>
              <button type="button" className={styles.rotation} onClick={onSeeRotation}>SEE THE ROTATION</button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
