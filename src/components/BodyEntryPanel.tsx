'use client'
// BodyEntryPanel — the Chart tab's entry for the selected body, under the
// wheel: two columns, TROPICAL and SIDEREAL, both always visible (DOCTRINE.md:
// CO-VISIBILITY), stacked on a phone. Neither is marked as the active frame.
// The technique is shown here and only here (NO SHOWN WORKING exempts the Chart
// tab). Opens on a tap on a body, closes on deselect; a body opened before is
// shown again without a request.
import { useEffect, useRef, useState } from 'react'
import type { BirthData } from '@/lib/astro-calc'
import { quotaFailure } from '@/lib/reading-stream'
import { isPaywallResponse } from '@/lib/paywall'
import { capture } from '@/lib/analytics'
import Rulers from '@/components/Rulers'
import type { StripBody } from '@/lib/sky/strip'
import styles from './BodyEntryPanel.module.css'

export interface BodyEntry { tropical: string; sidereal: string }

/** The readout row id to the entry route's body, or null where no entry exists (MC, the outer planets). */
export function entryBodyFor(rowId: string | null): string | null {
  if (!rowId) return null
  if (rowId === 'asc') return 'ascendant'
  return ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu', 'ketu'].includes(rowId) ? rowId : null
}

type State = { status: 'loading' } | { status: 'done'; entry: BodyEntry } | { status: 'failed'; message: string; retry: boolean }

interface Props {
  birthData: BirthData
  /** The readout row id the reader tapped, or null for none. */
  rowId: string | null
  /** Its readout name, for the heading. */
  name: string
  /** Where it stands, for the rulers over the entry. Omitted where its sign is not fixed. */
  strip?: Omit<StripBody, 'id'>
}

export default function BodyEntryPanel({ birthData, rowId, name, strip }: Props) {
  const body = entryBodyFor(rowId)
  // One result per body, kept for the life of the chart: a body opened before is
  // shown again without a request. No result yet reads as loading.
  const [results, setResults] = useState<Record<string, State>>({})
  const settled = useRef(new Set<string>())
  const [attempt, setAttempt] = useState(0)
  const setState = (b: string, st: State) => setResults(prev => ({ ...prev, [b]: st }))

  useEffect(() => {
    if (!body || settled.current.has(body)) return
    const ctl = new AbortController()
    ;(async () => {
      try {
        const res = await fetch('/api/entry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ birthData, body }),
          signal: AbortSignal.any([ctl.signal, AbortSignal.timeout(65_000)]),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({} as Record<string, unknown>))
          const msg = typeof data.message === 'string' ? data.message : undefined
          const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), msg)
          if (quota) { setState(body, { status: 'failed', message: quota.message, retry: false }); return }
          if (isPaywallResponse(res) || res.status === 404 || res.status === 422 || data.error === 'UNAVAILABLE') {
            setState(body, { status: 'failed', message: msg ?? 'This entry is not available.', retry: false }); return
          }
          setState(body, { status: 'failed', message: msg ?? "We couldn't write this entry. Please try again.", retry: true }); return
        }
        const data = await res.json() as { entry?: BodyEntry }
        if (!data.entry || typeof data.entry.tropical !== 'string' || typeof data.entry.sidereal !== 'string') {
          setState(body, { status: 'failed', message: "We couldn't write this entry. Please try again.", retry: true }); return
        }
        capture('entry_open', { body })
        settled.current.add(body)
        setState(body, { status: 'done', entry: data.entry })
      } catch (err) {
        if (ctl.signal.aborted) return
        setState(body, { status: 'failed', message: err instanceof Error && err.name === 'TimeoutError' ? 'This entry timed out. Please try again.' : "We couldn't write this entry. Please try again.", retry: true })
      }
    })()
    return () => ctl.abort()
  }, [body, birthData, attempt])

  if (!body) return null
  const state: State = results[body] ?? { status: 'loading' }

  return (
    <section className={styles.entry} aria-label={`${name} entry`} aria-live="polite">
      <h2 className="t-chapter">{name}, in both charts</h2>
      {strip && rowId && <Rulers id={rowId} {...strip} label={`${name} on one strip of sky, between the Tropical ruler above and the Sidereal ruler below.`} />}
      {state.status === 'loading' && (
        <p className="t-note">Writing about your {name}<span className={styles.cursor} aria-hidden="true" /></p>
      )}
      {state.status === 'failed' && (
        <div className={styles.failed} role="alert">
          <span>{state.message}</span>{' '}
          {state.retry && <button type="button" className="ax-link" onClick={() => { setResults(prev => { const next = { ...prev }; delete next[body]; return next }); setAttempt(n => n + 1) }}>Try again</button>}
        </div>
      )}
      {state.status === 'done' && (
        <div className={styles.cols}>
          {(['tropical', 'sidereal'] as const).map(f => (
            <div key={f} className={styles.col} data-frame={f}>
              <h3 className="t-chart">{f.toUpperCase()}</h3>
              {state.entry[f].split(/\n{2,}/).map((p, i) => <p key={i} className="t-body">{p}</p>)}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
