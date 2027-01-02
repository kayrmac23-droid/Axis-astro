'use client'
// What the READING tab shows while the letter is being written: a three-cell
// track at the top (one cell per part, filled by the words already on screen),
// and, in the body of a part that has no words yet, what it is waiting for,
// an elapsed count, and the chart's own positions in both frames.
//
// Everything that moves is driven by a real event (request sent, first word,
// each word, last word) or by the clock; no stage is invented
// (lib/letter-progress.ts). CO-VISIBILITY: every position shows both frames,
// side by side, Tropical first as everywhere else in the app.
import { useEffect, useState, type ReactNode } from 'react'
import type { ReadoutRow } from '@/lib/readout'
import { lonStr } from '@/lib/readout'
import Glyph from '@/components/Glyph'
import { formatElapsed, type LetterPartKey, type LetterPartProgress } from '@/lib/letter-progress'
import styles from './LetterProgress.module.css'

/** A part's name as a heading: the two zodiacs keep their own lettering. */
export function PartName({ id }: { id: LetterPartKey }) {
  return id === 'divergence' ? <>The Divergence</> : <span className={styles.zodiac}>{id.toUpperCase()}</span>
}
const ORDER: readonly LetterPartKey[] = ['tropical', 'sidereal', 'divergence']

/** Re-renders its own text once a second; the letter around it does not. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(since)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 1000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [since])
  return <>{formatElapsed(now - since)}</>
}

const fmt = (n: number) => n.toLocaleString('en-AU')

interface TrackProps {
  progress: Record<LetterPartKey, LetterPartProgress>
  /** When each part's request went out (ms epoch), for the elapsed count. */
  startedAt: Partial<Record<LetterPartKey, number>>
}

/** The track: three parts, each filled by the words already on screen. */
export function LetterProgressTrack({ progress, startedAt }: TrackProps) {
  return (
    <div className={styles.track} aria-hidden="true">
      {ORDER.map(id => {
        const p = progress[id]
        const since = startedAt[id]
        let sub: ReactNode = 'next'
        if (p.phase === 'written') sub = `${fmt(p.words)} words`
        else if (p.phase === 'writing') sub = `writing, ${fmt(p.words)} words`
        else if (p.phase === 'preparing') sub = <>preparing{since ? <>, <Elapsed since={since} /></> : null}</>
        else if (p.phase === 'stopped') sub = 'stopped'
        return (
          <div key={id} className={styles.cell} data-phase={p.phase}>
            <div className={styles.bar}><span style={{ transform: `scaleX(${p.fraction})` }} /></div>
            <div className={styles.name}><PartName id={id} /></div>
            <div className={styles.sub}>{sub}</div>
          </div>
        )
      })}
    </div>
  )
}

const WAIT_LINE: Record<LetterPartKey, string> = {
  tropical: 'AXIS reads your whole chart before it writes. The first lines appear here as they are written, and the rest follows as you read.',
  sidereal: 'This part is written with the first one in view. Its first lines appear here as they are written.',
  divergence: 'This part sets the two accounts side by side: where they agree, and where they part. Its first lines appear here as they are written.',
}

const CYCLE_MS = 3200

interface WaitProps {
  part: LetterPartKey
  since?: number
  /** Readout rows; the wait card cycles through the bodies whose sign is fixed. */
  rows?: ReadoutRow[]
}

/** The card shown in a part's body until its first words arrive. */
export function LetterWait({ part, since, rows = [] }: WaitProps) {
  // Angles and any body whose sign the date alone cannot fix (unknown birth
  // time) are left out: the card shows positions, never a guess.
  const bodies = rows.filter(r => !r.isAngle && !r.tRange && !r.sRange)
  const [i, setI] = useState(0)
  useEffect(() => {
    if (bodies.length < 2) return
    const id = setInterval(() => setI(n => n + 1), CYCLE_MS)
    return () => clearInterval(id)
  }, [bodies.length])
  const body = bodies.length ? bodies[i % bodies.length] : null

  return (
    <div className={styles.wait}>
      <p className="t-body">{WAIT_LINE[part]}</p>
      {since ? <p className="t-note">Preparing, <Elapsed since={since} /></p> : null}
      {body && (
        <div key={body.id} className={styles.fact} aria-hidden="true">
          <div className={styles.body}><Glyph name={body.id} size={21} /> {body.name}</div>
          <div><span className="t-chart">TROPICAL</span><span className="t-degree">{lonStr(body.tLon)}</span></div>
          <div><span className="t-chart">SIDEREAL</span><span className={`t-degree ${body.flip ? styles.changed : ''}`}>{lonStr(body.sLon)}</span></div>
        </div>
      )}
    </div>
  )
}
