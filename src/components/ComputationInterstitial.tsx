'use client'
import { useEffect, useRef, useState } from 'react'
import styles from './ComputationInterstitial.module.css'

const STAGES = {
  chart: [
    'Turning your birth time into one instant',
    'Placing the Sun, the Moon and the planets',
    'Setting the signs from the equinox',
    'Setting the signs from the stars',
    'Finding which placements change sign',
  ],
  synastry: [
    'Turning both birth times into instants',
    'Casting the first chart in both zodiacs',
    'Casting the second chart in both zodiacs',
    'Measuring the aspects between them',
    'Finding the midpoints for the composite',
  ],
}

interface Props {
  /** Whose birth, in words (lib/cast-line). */
  line: string
  title?: string
  variant?: keyof typeof STAGES
  /** The real work has finished. The remaining stages light quickly, then
   *  `onComplete` fires and the parent shows the result. Until then the last
   *  stage waits on it. */
  complete?: boolean
  onComplete?: () => void
}

const CADENCE_MS = 650
const FINISH_CADENCE_MS = 140
const HOLD_DONE_MS = 360

/**
 * The casting screen: what is being computed, in plain words, one line at a
 * time. Nothing on it moves (DESIGN.md: Loading).
 *
 * The cast itself usually takes about a second, so the parent keeps this up
 * until it has played through (`complete` → `onComplete`). Unmounting it the
 * moment data arrived cut it off at stage 2 (Kay, December 2026).
 */
export default function ComputationInterstitial({ line, title = 'Casting your charts', variant = 'chart', complete = false, onComplete }: Props) {
  const stages = STAGES[variant]
  const [stage, setStage] = useState(0)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  useEffect(() => {
    if (stage >= stages.length) {
      const id = setTimeout(() => onCompleteRef.current?.(), HOLD_DONE_MS)
      return () => clearTimeout(id)
    }
    if (stage >= stages.length - 1 && !complete) return
    const id = setTimeout(() => setStage(s => s + 1), complete ? FINISH_CADENCE_MS : CADENCE_MS)
    return () => clearTimeout(id)
  }, [stage, stages.length, complete])

  return (
    <div className={styles.wrap}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.line}>{line}</p>
        <ol className={styles.stages} role="status" aria-live="polite">
          {stages.map((label, i) => (
            <li key={label} data-state={i < stage ? 'done' : i === stage ? 'now' : 'next'}>{label}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
