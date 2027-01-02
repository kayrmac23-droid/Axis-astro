'use client'
/* ============================================================
   FrameControl — the dossier's TROPICAL / SIDEREAL switch, the
   Δ pill, and the frame status line. It drives the wheel
   AND the reading prose; positional data never follows it
   (DOCTRINE.md: CO-VISIBILITY).

   The Δ is the chart's Lahiri offset and holds still in both
   frames (DOCTRINE.md: FRAME-SHIFT WHEEL 3). It used to count
   with the rotation, which put 0°00′ and every value on the way
   under the words LAHIRI OFFSET.

   Design: AXIS_Standalone, dossier view.
   ============================================================ */
import styles from './FrameControl.module.css'

interface FrameControlProps {
  frame: 'tropical' | 'sidereal'
  onFrameChange: (frame: 'tropical' | 'sidereal') => void
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** Drop the Δ pill and status line (synastry's per-chart cards). */
  compact?: boolean
  /** Accessible name for the button group. */
  label?: string
}

export default function FrameControl({
  frame, onFrameChange, ayanamsa, compact = false, label = 'Frame',
}: FrameControlProps) {
  return (
    <div className={`${styles.row} ${compact ? styles.rowCompact : ''}`}>
      <div className={styles.left}>
        <div className={styles.group} role="group" aria-label={label}>
          <button
            type="button"
            className={`${styles.btn} ${frame === 'tropical' ? styles.btnOn : ''}`}
            aria-pressed={frame === 'tropical'}
            onClick={() => onFrameChange('tropical')}
          >TROPICAL</button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnLast} ${frame === 'sidereal' ? styles.btnOn : ''}`}
            aria-pressed={frame === 'sidereal'}
            onClick={() => onFrameChange('sidereal')}
          >SIDEREAL</button>
        </div>
        {!compact && (
          <span className={styles.pill}>Δ {ayanamsa} · LAHIRI OFFSET</span>
        )}
      </div>
      {!compact && (
        <div className={styles.status} role="status" aria-live="polite">
          {'// FRAME: '}
          <span className={styles.live}>{frame === 'sidereal' ? 'SIDEREAL' : 'TROPICAL'}</span>
          {frame === 'sidereal'
            ? ` · BAND ROTATED −${ayanamsa} · PLANETS FIXED`
            : ' · BAND AT 0° · PLANETS FIXED'}
        </div>
      )}
    </div>
  )
}
