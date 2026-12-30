'use client'
import { useEffect, useRef, useState } from 'react'
import styles from './ComputationInterstitial.module.css'

const STAGES = ['Finding the place', 'Working out the houses', 'Setting the two zodiacs apart', 'Casting both charts', 'Opening your chart']
const STAGES_SYN = ['Finding both places', 'Casting both charts', 'Measuring the aspects between you', 'Working out the chart you make together', 'Opening the reading']

interface Props {
  /** The birth details being cast. */
  line: string
  /** ayanamsa string, e.g. "24°13′", named on the third stage. */
  ayanamsa?: string
  variant?: 'chart' | 'synastry'
  /** advance one real stage past whatever the timed cadence has reached
   *  (kept ≥ this, so it never goes back). */
  minStage?: number
  /** The real work has finished. The remaining stages light at a quick
   *  cadence, all of them read done for a beat, then `onComplete` fires and
   *  the parent shows the result. Until then the last stage waits on it. */
  complete?: boolean
  onComplete?: () => void
}

const CADENCE_MS = 650
const FINISH_CADENCE_MS = 140
const HOLD_DONE_MS = 360

/**
 * What is being worked out, in five plain lines that light in turn (650 ms
 * apart), with the live line on the current one.
 *
 * The cast itself usually takes about a second, so the parent keeps this up
 * until it has played through (`complete` → `onComplete`). Unmounting it the
 * moment data arrived cut it off at stage 2 (Kay, December 2026).
 */
export default function ComputationInterstitial({ line, ayanamsa, variant = 'chart', minStage = 0, complete = false, onComplete }: Props) {
  const labels = variant === 'synastry' ? STAGES_SYN : STAGES
  const [stage, setStage] = useState(0)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  // The cadence stops on the last cell until the real work completes; then the
  // rest light quickly, all read done for a beat, and the parent takes over.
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

  return (
    <div className={styles.wrap}>
      <div>
        <h1 className="t-section">{variant === 'synastry' ? 'Casting your charts' : 'Casting your chart'}</h1>
        <p className={`t-body ${styles.line}`}>{line}</p>
        <ol aria-live="polite">
          {labels.map((label, i) => (
            <li key={label} className={styles.stage} data-state={i < active ? 'done' : i === active ? 'live' : 'next'}>
              {label}{i === 2 && ayanamsa ? <span className="t-degree"> {ayanamsa}</span> : null}
              {i < active && <span className="sr-only"> done</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
