'use client'
// LetterPanel — the READING tab: the letter, streamed from /api/letter as three
// parts in order (Tropical, Sidereal, The Divergence), each written knowing the
// ones before it. Reading-surface rules apply (DOCTRINE.md: READING SURFACE
// EXCEPTION): ~65ch, leading at least 1.6, the raised surface.
//
// Failure handling is /api/reading's, reused from lib/reading-stream.ts: a
// sentinel in the body is retryable once, a fatal one (billing, auth) or a
// quota refusal ends the run, and nothing already shown is thrown away.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { BirthData } from '@/lib/astro-calc'
import type { ReadoutRow } from '@/lib/readout'
import { letterPartProgress, letterOverallFraction, type LetterTargets } from '@/lib/letter-progress'
import { letterTargetWords, DIVERGENCE_MAX_DEPTH } from '@/lib/letter/length'
import { LetterProgressTrack, LetterWait } from '@/components/LetterProgress'
import { detectStreamError, quotaFailure, retryDelayForStatus, ReadingUnavailableError } from '@/lib/reading-stream'
import { isPaywallResponse } from '@/lib/paywall'
import { letterFixtureEnabled } from '@/lib/letter-flag'
import { capture, analyticsActive } from '@/lib/analytics'
import { markTargets, recordLetterMark, type MarkVerdict } from '@/lib/letter-marks'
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
interface PartState { text: string; status: Status; error?: string; writer?: string }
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

const noSubscribe = () => () => {}
const serverFalse = () => false

interface Props {
  birthData: BirthData
  /** The Divergence ends the document and links back to the chart. */
  onSeeRotation: () => void
  /** Readout rows: the wait card shows the chart's positions while a part prepares. */
  rows?: ReadoutRow[]
  /** The whole letter's progress, 0..1, while it is being written; null once
   *  it is finished or has stopped. Feeds the READING tab label. */
  onProgress?: (fraction: number | null) => void
}

export default function LetterPanel({ birthData, onSeeRotation, rows, onProgress }: Props) {
  const [parts, setParts] = useState<Record<LetterPartId, PartState>>(INITIAL)
  const [fatal, setFatal] = useState<string | null>(null)
  // When each part's request went out, for the elapsed count while it prepares.
  const [startedAt, setStartedAt] = useState<Partial<Record<LetterPartId, number>>>({})
  const alive = useRef(true)
  const started = useRef(false)
  const running = useRef(false)
  // The writer version each part came from (X-Axis-Writer), for the marks.
  const writers = useRef<Partial<Record<LetterPartId, string>>>({})
  // Marks are shown only where an event can be recorded (lib/analytics.ts).
  // False in the server render, so hydration agrees; it never changes after.
  const marksOn = useSyncExternalStore(noSubscribe, analyticsActive, serverFalse)
  const [marks, setMarks] = useState<Record<string, MarkVerdict>>({})
  // Each part's target for the progress bar: from the birth time until the
  // route sends the chart's own (X-Axis-Target-Words) with the part.
  const [targets, setTargets] = useState<LetterTargets>(() => {
    const input = { timeKnown: birthData.birthTimeUnknown !== true, divergenceDepth: DIVERGENCE_MAX_DEPTH }
    return { tropical: letterTargetWords('tropical', input), sidereal: letterTargetWords('sidereal', input), divergence: letterTargetWords('divergence', input) }
  })

  const mark = (id: LetterPartId, theme: string, paragraph: number, text: string, verdict: MarkVerdict) => {
    const key = `${id}:${paragraph}`
    if (marks[key] === verdict) return
    setMarks(prev => ({ ...prev, [key]: verdict }))
    recordLetterMark({ part: id, theme, paragraph, verdict, text, writer: writers.current[id] ?? '' })
  }

  const patch = useCallback((id: LetterPartId, next: Partial<PartState>) => {
    if (!alive.current) return
    setParts(prev => ({ ...prev, [id]: { ...prev[id], ...next } }))
  }, [])

  const fetchPart = useCallback(async (id: LetterPartId): Promise<string> => {
    if (letterFixtureEnabled()) {
      const { LETTER_FIXTURE } = await import('@/lib/__tests__/fixtures/letter-placeholder')
      writers.current[id] = 'fixture'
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
        writers.current[id] = res.headers.get('X-Axis-Writer') ?? ''
        const target = Number(res.headers.get('X-Axis-Target-Words'))
        if (Number.isInteger(target) && target > 0 && alive.current) setTargets(prev => prev[id] === target ? prev : { ...prev, [id]: target })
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
        if (alive.current) setStartedAt(prev => ({ ...prev, [id]: Date.now() }))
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

  // Progress from real events only: request sent, words on screen, part done.
  const progress = useMemo(() => ({
    tropical:   letterPartProgress(parts.tropical.status, parts.tropical.text, 'tropical', targets),
    sidereal:   letterPartProgress(parts.sidereal.status, parts.sidereal.text, 'sidereal', targets),
    divergence: letterPartProgress(parts.divergence.status, parts.divergence.text, 'divergence', targets),
  }), [parts, targets])
  const stopped = !!fatal || PARTS.some(p => parts[p].status === 'failed')
  const showTrack = !divergenceDone && !fatal
  const overall = divergenceDone || stopped ? null : letterOverallFraction(progress, targets)
  // Whole percent only, so the tab label changes at most a hundred times.
  const overallPct = overall === null ? null : Math.floor(overall * 100)
  useEffect(() => {
    onProgress?.(overallPct === null ? null : overallPct / 100)
  }, [overallPct, onProgress])
  useEffect(() => () => onProgress?.(null), [onProgress])

  return (
    <section className={styles.panel} aria-label="Your reading">
      <div className={styles.surface}>
        <div className={styles.inner}>
          <div className={styles.head}>
            <span>{'// YOUR READING'}</span>
            <span className={styles.live} role="status" aria-live="polite">
              {writing
                ? `${progress[writing].phase === 'preparing' ? 'PREPARING' : 'WRITING'} ${LABEL[writing].kicker} · ${LABEL[writing].title}`
                : ''}
            </span>
          </div>
          {showTrack && <LetterProgressTrack progress={progress} startedAt={startedAt} />}
          {marksOn && (
            <p className={styles.markNote}>
              Under each paragraph, mark whether it describes you. Your marks are how AXIS learns which readings land.
            </p>
          )}

          {PARTS.map(id => {
            const s = parts[id]
            const blocks = parseLetterBlocks(s.text)
            const targets = markTargets(blocks)
            const markable = marksOn && s.status === 'done'
            const hidden = s.status === 'queued' && !s.text
            return (
              <article key={id} className={styles.part} data-part={id} hidden={hidden && !!fatal}>
                <header className={styles.partHead}>
                  <div className={styles.kicker}>{LABEL[id].kicker}</div>
                  <h2 className={styles.partTitle}>{LABEL[id].title}</h2>
                </header>
                <div className={styles.body}>
                  {blocks.map((b, i) => {
                    if (b.kind === 'heading') return <h3 key={i} className={styles.theme}>{b.text}</h3>
                    const t = targets[i]
                    if (!markable || !t) return <p key={i} className={styles.paragraph}>{b.text}</p>
                    const current = marks[`${id}:${t.paragraph}`]
                    return (
                      <div key={i} className={styles.markable}>
                        <p className={styles.paragraph}>{b.text}</p>
                        <div className={styles.marks} role="group" aria-label="Does this paragraph describe you?">
                          {(['yes', 'no'] as const).map(v => (
                            <button
                              key={v}
                              type="button"
                              className={styles.markBtn}
                              aria-pressed={current === v}
                              onClick={() => mark(id, t.theme, t.paragraph, b.text, v)}
                            >
                              {v === 'yes' ? "THAT'S ME" : 'NOT ME'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                  {s.status === 'streaming' && !s.text.trim() && (
                    <LetterWait part={id} since={startedAt[id]} rows={rows} />
                  )}
                  {s.status === 'streaming' && !!s.text.trim() && <span className={styles.cursor} aria-hidden="true" />}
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
