'use client'
// MainReadingPanel — the READING tab when the main reading is on
// (NEXT_PUBLIC_AXIS_MAIN_READING): both charts read together, one entry per
// planet, streamed from /api/letter as one part.
//
// The headings come from the chart, so they are on the page before a word is
// written, and each paragraph is filed under its planet as it arrives. A
// request that fails is retried once (lib/letter-fetch.ts); what the reader has
// already seen stays on the page either way.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { BirthData } from '@/lib/astro-calc'
import { SIGN_NAMES, type ReadoutRow } from '@/lib/readout'
import { analyticsActive, capture } from '@/lib/analytics'
import { fetchLetterPart } from '@/lib/letter-fetch'
import { letterFixtureEnabled } from '@/lib/letter-flag'
import { recordLetterMark, type MarkVerdict } from '@/lib/letter-marks'
import { countLetterWords, STREAMING_CEILING } from '@/lib/letter-progress'
import { MAIN_BODIES, MAIN_BODY_NAME, mainHeading, type MainBody } from '@/lib/main-reading/bodies'
import { splitEntries } from '@/lib/main-reading/entries'
import { ReadingUnavailableError } from '@/lib/reading-stream'
import { Elapsed } from '@/components/LetterProgress'
import letter from './LetterPanel.module.css'
import styles from './MainReadingPanel.module.css'

type Status = 'streaming' | 'done' | 'failed' | 'stopped'

export interface MainReadingViewProps {
  rows:      ReadoutRow[]
  timeKnown: boolean
  /** Everything streamed so far. */
  text:      string
  status:    Status
  /** Why it failed (retry offered) or stopped (none). */
  error?:    string
  /** When the request went out, for the elapsed count before the first word. */
  since?:    number
  onRetry:   () => void
  onSeeRotation: () => void
  /** Present only where a mark can be recorded. Keyed by paragraph, counted across the reading. */
  marks?:    Record<number, MarkVerdict>
  onMark?:   (body: MainBody, paragraph: number, text: string, verdict: MarkVerdict) => void
}

const unfixed = (r: ReadoutRow) => !!(r.tRange || r.sRange)

const IN_A_SENTENCE: Partial<Record<MainBody, string>> = { sun: 'the Sun', moon: 'the Moon', rahu: 'the north node' }

/** What an unknown birth time takes out of this reading. */
function omissionNote(rows: ReadoutRow[]): string {
  const first = 'Your birth time is unknown, so this reading leaves out the rising sign and the houses.'
  const names = MAIN_BODIES.filter(b => rows.some(r => r.id === b && unfixed(r))).map(b => IN_A_SENTENCE[b] ?? MAIN_BODY_NAME[b])
  if (names.length === 0) return first
  const one = names.length === 1
  const list = one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${first} ${list[0].toUpperCase()}${list.slice(1)} ${one ? 'changes' : 'change'} sign on your birth day, so ${one ? 'it is' : 'they are'} left out too.`
}

/** The tab's contents, from its state alone. */
export function MainReadingView({ rows, timeKnown, text, status, error, since, onRetry, onSeeRotation, marks, onMark }: MainReadingViewProps) {
  const prose = text.split('[AXIS_STREAM_ERROR:')[0]
  const written = splitEntries(prose)
  const live = status === 'streaming' ? written[written.length - 1]?.body : undefined
  const entries = MAIN_BODIES.flatMap(body => {
    const row = rows.find(r => r.id === body)
    if (!row || unfixed(row)) return []
    return [{ body, heading: mainHeading(MAIN_BODY_NAME[body], SIGN_NAMES[row.tSign], SIGN_NAMES[row.sSign]), paragraphs: written.find(e => e.body === body)?.paragraphs ?? [] }]
  })
  // A mark names its paragraph by its place in the whole reading.
  const offset = (i: number) => entries.slice(0, i).reduce((n, e) => n + e.paragraphs.length, 0)

  return (
    <section className={letter.panel} aria-label="Your reading">
      <div className={letter.surface}>
        <div className={letter.inner}>
          <div className={letter.head}>
            <span>{'// YOUR READING'}</span>
            <span className={letter.live} role="status" aria-live="polite">
              {status === 'streaming' ? (written.length ? 'WRITING' : 'PREPARING') : ''}
            </span>
          </div>
          <div className={styles.intro}>
            <p>One entry for each planet, read in both of your charts at once.</p>
            {!timeKnown && <p>{omissionNote(rows)}</p>}
            {status === 'streaming' && written.length === 0 && (
              <p className={styles.wait}>
                AXIS works out how the two charts meet before it writes. The first lines appear here as they are written, and the rest follows as you read.
                {since ? <span className={styles.clock}><Elapsed since={since} /></span> : null}
              </p>
            )}
            {onMark && <p className={letter.markNote}>Under each paragraph, mark whether it describes you. Your marks are how AXIS learns which readings land.</p>}
          </div>

          {entries.map((e, i) => (
            <article key={e.body} className={styles.entry} data-body={e.body} data-empty={e.paragraphs.length === 0}>
              <h2 className={styles.heading}>{e.heading}</h2>
              {e.paragraphs.map((p, n) => {
                const at = offset(i) + n
                const last = live === e.body && n === e.paragraphs.length - 1
                const body = <p className={letter.paragraph}>{p}{last && <span className={letter.cursor} aria-hidden="true" />}</p>
                if (!onMark || status !== 'done') return <div key={n}>{body}</div>
                return (
                  <div key={n} className={letter.markable}>
                    {body}
                    <div className={letter.marks} role="group" aria-label="Does this paragraph describe you?">
                      {(['yes', 'no'] as const).map(v => (
                        <button key={v} type="button" className={letter.markBtn} aria-pressed={marks?.[at] === v} onClick={() => onMark(e.body, at, p, v)}>
                          {v === 'yes' ? "THAT'S ME" : 'NOT ME'}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </article>
          ))}

          {(status === 'failed' || status === 'stopped') && (
            <div className={letter.error} role="alert">
              <span className={letter.errorLabel}>{status === 'failed' ? 'THE READING DID NOT FINISH' : 'THE READING STOPPED'}</span>
              <span>{error}</span>
              {status === 'failed' && <button type="button" className={letter.retry} onClick={onRetry}>RETRY</button>}
            </div>
          )}
          {status === 'done' && (
            <div className={letter.end}>
              <button type="button" className={letter.rotation} onClick={onSeeRotation}>SEE THE ROTATION</button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

const noSubscribe = () => () => {}
const serverFalse = () => false
/** Until the response says otherwise: close to a full chart's nine entries. */
const DEFAULT_TARGET_WORDS = 3000

/** Layout text for previews (NEXT_PUBLIC_AXIS_LETTER_FIXTURE), so the switch still makes no call. */
async function fixtureText(): Promise<string> {
  const { LETTER_FIXTURE } = await import('@/lib/__tests__/fixtures/letter-placeholder')
  const paragraphs = LETTER_FIXTURE.tropical.split('\n\n').filter(p => !p.startsWith('#')).join('\n\n')
  return MAIN_BODIES.map(b => `## ${MAIN_BODY_NAME[b]}\n\n${paragraphs}`).join('\n\n')
}

interface Props {
  birthData: BirthData
  onSeeRotation: () => void
  rows: ReadoutRow[]
  /** The reading's progress, 0..1, while it is written; null once it has finished or stopped. */
  onProgress?: (fraction: number | null) => void
}

export default function MainReadingPanel({ birthData, onSeeRotation, rows, onProgress }: Props) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<Status>('streaming')
  const [error, setError] = useState<string>()
  const [since, setSince] = useState<number>()
  const [target, setTarget] = useState(DEFAULT_TARGET_WORDS)
  const [marks, setMarks] = useState<Record<number, MarkVerdict>>({})
  const marksOn = useSyncExternalStore(noSubscribe, analyticsActive, serverFalse)
  const alive = useRef(true)
  const started = useRef(false)
  const running = useRef(false)
  const writer = useRef('')

  const run = useCallback(async () => {
    if (running.current) return
    running.current = true
    setStatus('streaming'); setError(undefined); setSince(Date.now())
    try {
      const full = letterFixtureEnabled()
        ? await fixtureText()
        : await fetchLetterPart({
            birthData,
            part: 'main',
            // An empty text means an attempt failed: what is on the page stays
            // until the next attempt has words to put there.
            onText: t => { if (alive.current && t.trim()) setText(t) },
            onResponse: res => {
              writer.current = res.headers.get('X-Axis-Writer') ?? ''
              const words = Number(res.headers.get('X-Axis-Target-Words'))
              if (Number.isInteger(words) && words > 0 && alive.current) setTarget(words)
            },
          })
      if (!alive.current) return
      setText(full); setStatus('done')
      capture('letter_part_complete', { part: 'main' })
    } catch (err) {
      const stopped = err instanceof ReadingUnavailableError
      capture(stopped ? 'letter_unavailable' : 'letter_part_failed', { part: 'main' })
      if (!alive.current) return
      setError(err instanceof Error ? err.message : String(err))
      setStatus(stopped ? 'stopped' : 'failed')
    } finally {
      running.current = false
    }
  }, [birthData])

  useEffect(() => {
    alive.current = true
    if (!started.current) {
      started.current = true
      void run()
    }
    return () => { alive.current = false }
  }, [run])

  // Whole percent only, so the tab label changes at most a hundred times.
  const percent = useMemo(
    () => status === 'streaming' ? Math.floor(Math.min(countLetterWords(text) / target, STREAMING_CEILING) * 100) : null,
    [status, text, target],
  )
  useEffect(() => { onProgress?.(percent === null ? null : percent / 100) }, [percent, onProgress])
  useEffect(() => () => onProgress?.(null), [onProgress])

  const mark = (body: MainBody, paragraph: number, words: string, verdict: MarkVerdict) => {
    if (marks[paragraph] === verdict) return
    setMarks(prev => ({ ...prev, [paragraph]: verdict }))
    recordLetterMark({ part: 'main', theme: MAIN_BODY_NAME[body], paragraph, verdict, text: words, writer: writer.current })
  }

  return (
    <MainReadingView
      rows={rows}
      timeKnown={birthData.birthTimeUnknown !== true}
      text={text}
      status={status}
      error={error}
      since={since}
      onRetry={() => void run()}
      onSeeRotation={onSeeRotation}
      marks={marks}
      onMark={marksOn ? mark : undefined}
    />
  )
}
