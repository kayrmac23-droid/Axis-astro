'use client'
/* ============================================================
   FrameControl — the dossier's TROPICAL / SIDEREAL switch, with
   the live offset between the two. It drives the wheel
   only; positional data never follows it
   (DOCTRINE.md: CO-VISIBILITY).

   The Δ value counts with the wheel's rotation: FrameShiftWheel
   writes the animating value into `deltaRef` each frame.

   Design: AXIS_Standalone, dossier view.
   ============================================================ */
import type { RefObject } from 'react'
import styles from './FrameControl.module.css'

interface FrameControlProps {
  frame: 'tropical' | 'sidereal'
  onFrameChange: (frame: 'tropical' | 'sidereal') => void
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** Receives the live Δ value written by the wheel during the shift. */
  deltaRef?: RefObject<HTMLSpanElement>
  /** Static Δ text for the first paint / no-JS-animation case. */
  delta: string
  /** Drop the offset, the anchors and the status line (synastry's per-chart cards). */
  compact?: boolean
  /** Accessible name for the button group. */
  label?: string
}

export default function FrameControl({
  frame, onFrameChange, ayanamsa, deltaRef, delta, compact = false, label = 'Frame',
}: FrameControlProps) {
  const side = (f: 'tropical' | 'sidereal', from: string, last = false) => (
    <button
      type="button"
      className={`${styles.btn} ${last ? styles.btnLast : ''} ${frame === f ? styles.btnOn : ''}`}
      aria-pressed={frame === f}
      onClick={() => onFrameChange(f)}
    >
      {f.toUpperCase()}
      {!compact && <span className={styles.from}>{from}</span>}
    </button>
  )
  return (
    <div className={`${styles.row} ${compact ? styles.rowCompact : ''}`}>
      <div className={styles.group} role="group" aria-label={label}>
        {side('tropical', 'from the equinox')}
        {!compact && (
          <span className={styles.offset}>
            {/* The animated value follows the wheel and reads 0°00′ in the
                Tropical frame; the saved dossier prints the chart's offset
                instead (audit 2026-12, P2-2). */}
            <span>Δ <span ref={deltaRef} className={styles.screenOnly}>{delta}</span><span className={styles.printOnly}>{ayanamsa}</span></span>
            <small>LAHIRI OFFSET</small>
          </span>
        )}
        {side('sidereal', 'from the stars', true)}
      </div>
      {!compact && (
        <div className={styles.status} role="status" aria-live="polite">
          {frame === 'sidereal'
            ? `Frame: Sidereal. Zodiac turned ${ayanamsa}. The planets have not moved.`
            : 'Frame: Tropical. Zodiac at 0°. The planets have not moved.'}
        </div>
      )}
    </div>
  )
}
