'use client'
// Under a placement picked in the chart: its facts and its strip at once, from
// the chart, and what it means in each account when that has been written
// (/api/entry). Each is asked for once; `kept` holds them for the page's life.
import { useEffect, useState } from 'react'
import { capture } from '@/lib/analytics'
import { sourceFor } from '@/lib/chapters'
import { isPaywallResponse } from '@/lib/paywall'
import { quotaFailure } from '@/lib/reading-stream'
import { SourceBody, type ChartProps } from './SourceCard'
import styles from './axis.module.css'

export interface EntryText { tropical: string; sidereal: string }

/** The table's row id as /api/entry names it, or null where it writes nothing. */
export function entryBodyFor(rowId: string | null): string | null {
  if (!rowId) return null
  if (rowId === 'asc') return 'ascendant'
  return ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu', 'ketu'].includes(rowId) ? rowId : null
}

const FAILED = 'This couldn’t be written.'

export default function Entry({ id, kept, data, rows }: ChartProps & { id: string; kept: Map<string, EntryText> }) {
  const body = entryBodyFor(id)
  const [text, setText] = useState<EntryText | null>(kept.get(id) ?? null)
  const [error, setError] = useState<{ message: string; canRetry: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const birthData = data.birthData

  useEffect(() => {
    if (!body || kept.has(id)) return
    const ctl = new AbortController()
    const fail = (message = FAILED, canRetry = true) => { if (!ctl.signal.aborted) setError({ message, canRetry }) }
    ;(async () => {
      try {
        const res = await fetch('/api/entry', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ birthData, body }),
          signal: AbortSignal.any([ctl.signal, AbortSignal.timeout(65_000)]),
        })
        const d = await res.json().catch(() => ({})) as { message?: string; error?: string; entry?: EntryText }
        if (!res.ok) {
          const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), d.message)
          const closed = isPaywallResponse(res) || res.status === 404 || res.status === 422 || d.error === 'UNAVAILABLE'
          return fail(quota?.message ?? d.message, !quota && !closed)
        }
        if (typeof d.entry?.tropical !== 'string' || typeof d.entry.sidereal !== 'string') return fail()
        capture('entry_open', { body })
        kept.set(id, d.entry)
        if (!ctl.signal.aborted) setText(d.entry)
      } catch { fail() }
    })()
    return () => ctl.abort()
  }, [id, body, birthData, attempt, kept])

  return (
    <div className={styles.entry} aria-live="polite">
      <SourceBody source={sourceFor(rows, [id], text ?? {})} data={data} rows={rows} />
      {body && !text && !error && <p className={styles.wait}><i aria-hidden="true" />Writing what this is in each account.</p>}
      {error && (
        <p className={styles.err} role="alert">{error.message}{' '}
          {error.canRetry && <button type="button" className={styles.lk} onClick={() => { setError(null); setAttempt(n => n + 1) }}>Try again</button>}</p>
      )}
    </div>
  )
}
