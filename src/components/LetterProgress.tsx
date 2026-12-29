'use client'
// What the Reading tab shows while the letter is being written: one line per
// part, filled by the words already on screen, and, in a part that has no words
// yet, what is being done, for how long, and the chart's own positions.
//
// Everything is driven by a real event (request sent, first word, each word,
// last word) or by the clock; no stage is invented (lib/letter-progress.ts), and
// nothing spins (DESIGN.md: Loading). CO-VISIBILITY: positions show both zodiacs.
import { useEffect, useState, type ReactNode } from 'react'
import type { ReadoutRow } from '@/lib/readout'
import { posWords } from '@/lib/readout'
import { formatElapsed, type LetterPartKey, type LetterPartProgress } from '@/lib/letter-progress'
import styles from './LetterProgress.module.css'

export const PART_TITLE: Record<LetterPartKey, string> = {
  tropical: 'TROPICAL',
  sidereal: 'SIDEREAL',
  divergence: 'The Divergence',
}
const ORDER: readonly LetterPartKey[] = ['tropical', 'sidereal', 'divergence']

/** Re-renders its own text once a second; the letter around it does not. */
function Elapsed({ since }: { since: number }) {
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

/** The track: one line per part, live while it is being written. */
export function LetterProgressTrack({ progress, startedAt }: TrackProps) {
  return (
    <div className={styles.track} aria-hidden="true">
      {ORDER.map(id => {
        const p = progress[id]
        const since = startedAt[id]
        let sub: ReactNode = 'Next'
        if (p.phase === 'written') sub = `Written, ${fmt(p.words)} words`
        else if (p.phase === 'writing') sub = `Writing, ${fmt(p.words)} words`
        else if (p.phase === 'preparing') sub = <>Preparing{since ? <>, <Elapsed since={since} /></> : null}</>
        else if (p.phase === 'stopped') sub = 'Stopped'
        return (
          <div key={id} className={styles.cell} data-phase={p.phase}>
            <div className={styles.bar}><span style={{ transform: `scaleX(${p.fraction})` }} /></div>
            <div className={id === 'divergence' ? styles.label : styles.zodiac}>{PART_TITLE[id]}</div>
            <div className={styles.sub}>{sub}</div>
          </div>
        )
      })}
    </div>
  )
}

const WAIT_LINE: Record<LetterPartKey, string> = {
  tropical: 'AXIS is reading your Tropical chart before it writes. The first lines appear here in a minute or so, and the rest follows as you read.',
  sidereal: 'The Sidereal account comes next, written with the first part in view. Its first lines appear here as they are written.',
  divergence: 'The last part sets the two accounts side by side: where they agree, and where they part. Its first lines appear here as they are written.',
}

interface WaitProps {
  part: LetterPartKey
  since?: number
  /** Readout rows; the bodies whose sign is fixed are listed while the reader waits. */
  rows?: ReadoutRow[]
}

/** Shown in a part's body until its first words arrive. */
export function LetterWait({ part, since, rows = [] }: WaitProps) {
  // Angles and any body whose sign the date alone cannot fix (unknown birth
  // time) are left out: this shows positions, never a guess. Sun to Saturn.
  const bodies = rows.filter(r => !r.isAngle && !r.tRange && !r.sRange).slice(0, 7)
  return (
    <div className={styles.wait}>
      <p>{WAIT_LINE[part]}</p>
      {since ? <p className={styles.clock}>Preparing for <Elapsed since={since} />.</p> : null}
      {bodies.length > 0 && (
        <table className={styles.positions}>
          <caption>What it is reading from</caption>
          <thead>
            <tr><td /><th scope="col">TROPICAL</th><th scope="col">SIDEREAL</th></tr>
          </thead>
          <tbody>
            {bodies.map(r => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                <td>{posWords(r, 'tropical')}</td>
                <td data-changed={r.flip || undefined}>{posWords(r, 'sidereal')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
