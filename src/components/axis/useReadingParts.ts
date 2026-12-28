'use client'
// Runs a reading's parts in order, from the moment it is mounted. A later part
// may be written knowing the earlier ones, so the run stops at the first that fails.
import { useCallback, useEffect, useRef, useState } from 'react'
import { capture } from '@/lib/analytics'
import type { PartHooks, PartText } from '@/lib/reading-parts'
import { ReadingUnavailableError } from '@/lib/reading-stream'

export interface ReadingRun {
  /** Each part's text so far, in order. */
  texts: string[]
  done: boolean
  /** Text is on its way: nothing at the end of it is final. */
  writing: boolean
  /** A part ran out of room. */
  cutShort: boolean
  error: { message: string; canRetry: boolean } | null
  writer: string
  retry: () => void
}

/** `ask` fetches one part. It and `parts` must keep their identity between
 *  renders: a change of either starts the reading again. */
export function useReadingParts(parts: readonly string[], ask: (part: string, hooks: PartHooks) => Promise<PartText>): ReadingRun {
  const [texts, setTexts] = useState<string[]>(() => parts.map(() => ''))
  const [at, setAt] = useState(0)
  const [cutShort, setCutShort] = useState(false)
  const [error, setError] = useState<ReadingRun['error']>(null)
  const [writer, setWriter] = useState('')
  const alive = useRef(true)
  const running = useRef(false)

  const run = useCallback(async (from: number) => {
    if (running.current) return
    running.current = true
    try {
      for (let i = from; i < parts.length && alive.current; i++) {
        const part = parts[i]
        const put = (text: string) => { if (alive.current) setTexts(t => t.map((x, n) => (n === i ? text : x))) }
        try {
          const r = await ask(part, { onText: put, onStart: s => { if (alive.current) setWriter(s.writer) } })
          put(r.text)
          capture('letter_part_complete', { part })
          if (r.cutShort) { capture('letter_truncated', { part }); if (alive.current) setCutShort(true) }
          if (alive.current) setAt(i + 1)
        } catch (err) {
          const fatal = err instanceof ReadingUnavailableError
          put('')
          capture(fatal ? 'letter_unavailable' : 'letter_part_failed', { part })
          if (alive.current) setError({ message: err instanceof Error ? err.message : String(err), canRetry: !fatal })
          return
        }
      }
    } finally { running.current = false }
  }, [ask, parts])

  useEffect(() => {
    alive.current = true
    const id = setTimeout(() => void run(0), 0)
    return () => { alive.current = false; clearTimeout(id) }
  }, [run])

  return {
    texts, cutShort, error, writer, done: at >= parts.length, writing: at < parts.length && !error,
    retry: () => { setError(null); void run(at) },
  }
}
