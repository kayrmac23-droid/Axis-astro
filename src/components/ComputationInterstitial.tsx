'use client'
import { useEffect, useRef, useState } from 'react'
import OffsetWheel from './OffsetWheel'
import styles from './ComputationInterstitial.module.css'

const STAGES = ['RESOLVING COORDINATES', 'CALCULATING HOUSES', 'ALIGNING DUAL MAP', 'PREPARING BOTH FRAMES', 'OPENING DOSSIER']
const STAGES_SYN = ['RESOLVING TWO PLACES', 'CASTING BOTH CHARTS', 'INTER-CHART ASPECTS', 'COMPOSITE MIDPOINTS', 'OPENING READING']

interface Props {
  /** Under the title: usually the cast line. */
  line: string
  /** ayanamsa string, e.g. "24°13′", shown as stage-3 sub-label. */
  ayanamsa?: string
  /** The same offset in degrees: the ring turns by it as the maps align. */
  offset?: number
  variant?: 'chart' | 'synastry'
  /** advance one real stage past whatever the timed cadence has reached
   *  (kept ≥ this so the orb reflects true progress, never regresses). */
  minStage?: number
  /** The real work has finished. The remaining stages light at a quick
   *  cadence, every cell reads DONE for a beat, then `onComplete` fires and
   *  the parent shows the result. Until then the last stage waits on it. */
  complete?: boolean
  onComplete?: () => void
}

const CADENCE_MS = 650
const FINISH_CADENCE_MS = 140
const HOLD_DONE_MS = 360

/**
 * Computation interstitial — the wheel with no chart on it yet, beside five
 * stages that light in sequence (650 ms cadence). The ring makes its turn when
 * the stage that aligns the two maps is reached. Cyan marks the running stage;
 * copper marks a finished one.
 *
 * The cast itself usually takes about a second, so the parent keeps this up
 * until it has played through (`complete` → `onComplete`). Unmounting it the
 * moment data arrived cut it off at stage 2 (Kay, December 2026).
 */
export default function ComputationInterstitial({ line, ayanamsa, offset, variant = 'chart', minStage = 0, complete = false, onComplete }: Props) {
  const labels = variant === 'synastry' ? STAGES_SYN : STAGES
  const [stage, setStage] = useState(0)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  // The cadence stops on the last cell until the real work completes; then the
  // rest light quickly, all read DONE for a beat, and the parent takes over.
  useEffect(() => {
    if (stage >= labels.length) {
      const id = setTimeout(() => onCompleteRef.current?.(), HOLD_DONE_MS)
      return () => clearTimeout(id)
    }
    if (stage >= labels.length - 1 && !complete) return
    const id = setTimeout(() => setStage(s => s + 1), complete ? FINISH_CADENCE_MS : CADENCE_MS)
    return () => clearTimeout(id)
  }, [stage, labels.length, complete])

  const active = Math.max(stage, minStage)
  const pair = variant === 'synastry'

  return (
    <div className={styles.wrap}>
      <div className={styles.grid}>
        <OffsetWheel
          className={styles.wheel}
          ayanamsa={offset}
          turned={active >= 2}
          label="The zodiac ring over the stars, before any planet is placed."
        />
        <div>
          <p className={styles.title}>{pair ? 'Casting two charts' : 'Casting your chart'}</p>
          <p className={styles.line}>{line}</p>
          <div className={styles.stages} role="status" aria-live="polite">
            {labels.map((label, i) => {
              const done = i < active
              const live = i === active
              const state = done ? styles.done : live ? styles.live : styles.pending
              return (
                <div key={label} className={`${styles.stage} ${state}`}>
                  <div className={styles.n}>{String(i + 1).padStart(2, '0')}</div>
                  <div className={styles.label}>{label}</div>
                  <div className={styles.sub}>
                    {done ? 'DONE' : live ? (i === 2 && ayanamsa ? `Δ ${ayanamsa} · LAHIRI` : 'RUNNING') : ''}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
