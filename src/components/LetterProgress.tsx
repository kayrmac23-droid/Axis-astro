'use client'
// What the READING tab shows while the letter is being written: a three-cell
// track under the panel head (one cell per part, filled by the words already
// on screen), and, in the body of a part that has no words yet, a wait card
// with an elapsed count and the chart's own positions in both frames.
//
// Everything that moves is driven by a real event (request sent, first word,
// each word, last word) or by the clock; no stage is invented
// (lib/letter-progress.ts). CO-VISIBILITY: every position shows both frames,
// side by side, Tropical first as everywhere else in the app.
import { useEffect, useState, type ReactNode } from 'react'
import type { ReadoutRow } from '@/lib/readout'
import { lonStr, SIGN_NAMES } from '@/lib/readout'
import { formatElapsed, type LetterPartKey, type LetterPartProgress } from '@/lib/letter-progress'
import styles from './LetterProgress.module.css'

export const PART_LABEL: Record<LetterPartKey, { n: string; title: string }> = {
  tropical:   { n: '01', title: 'TROPICAL' },
  sidereal:   { n: '02', title: 'SIDEREAL' },
  divergence: { n: '03', title: 'THE DIVERGENCE' },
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

/** The track: three cells, copper when written, cyan while live. */
export function LetterProgressTrack({ progress, startedAt }: TrackProps) {
  return (
    <div className={styles.track} aria-hidden="true">
      {ORDER.map(id => {
        const p = progress[id]
        const since = startedAt[id]
        let sub: ReactNode = 'NEXT'
        if (p.phase === 'written') sub = `WRITTEN · ${fmt(p.words)} WORDS`
        else if (p.phase === 'writing') sub = `WRITING · ${fmt(p.words)} WORDS`
        else if (p.phase === 'preparing') sub = <>PREPARING{since ? <> · <Elapsed since={since} /></> : null}</>
        else if (p.phase === 'stopped') sub = 'STOPPED'
        return (
          <div key={id} className={styles.cell} data-phase={p.phase}>
            <div className={styles.bar}>
              {p.phase === 'preparing'
                ? <span className={styles.sweep} />
                : <span className={styles.fill} style={{ transform: `scaleX(${p.fraction})` }} />}
            </div>
            <div className={styles.n}>{PART_LABEL[id].n}</div>
            <div className={styles.label}>{PART_LABEL[id].title}</div>
            <div className={styles.sub}>{sub}</div>
          </div>
        )
      })}
    </div>
  )
}

const WAIT_LINE: Record<LetterPartKey, string> = {
  tropical:
    'AXIS reads your chart in the Tropical frame before it writes. The first lines appear here as they are written, and the rest follows as you read.',
  sidereal:
    'Part 2 is the Sidereal account, written with Part 1 in view. Its first lines appear here as they are written.',
  divergence:
    'The Divergence sets the two accounts side by side: where they agree, and where they part. Its first lines appear here as they are written.',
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
      <div className={styles.waitHead}>
        <div className={styles.orb} aria-hidden="true">
          <div className={styles.ring} />
          <div className={styles.dashed} />
          <div className={styles.hand} />
          <div className={styles.core} />
        </div>
        <div className={styles.waitKicker}>
          <span>{`// PREPARING PART ${PART_LABEL[part].n.replace(/^0/, '')} · ${PART_LABEL[part].title}`}</span>
          {since ? <span className={styles.clock}><Elapsed since={since} /></span> : null}
        </div>
      </div>
      <p className={styles.waitLine}>{WAIT_LINE[part]}</p>
      {body && (
        <div className={styles.fact} aria-hidden="true">
          <div className={styles.factKicker}>YOUR CHART IN BOTH FRAMES</div>
          <div key={body.id} className={styles.factRow}>
            <div className={styles.factBody}>
              <span className={styles.glyph}>{body.glyph}</span>
              <span>{body.name.toUpperCase()}</span>
            </div>
            <div className={styles.factFrame}>
              <span className={styles.frameName}>TROPICAL</span>
              <span className={styles.pos}>{lonStr(body.tLon)}</span>
              <span className={styles.sign}>{SIGN_NAMES[body.tSign]}</span>
            </div>
            <div className={styles.factFrame}>
              <span className={styles.frameName}>SIDEREAL</span>
              <span className={styles.pos}>{lonStr(body.sLon)}</span>
              <span className={styles.sign}>{SIGN_NAMES[body.sSign]}</span>
            </div>
          </div>
          {body.flip && <div className={styles.shift}>CHANGES SIGN BETWEEN THE FRAMES</div>}
        </div>
      )}
    </div>
  )
}
