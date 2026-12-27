'use client'
/* ============================================================
   FrameControl — the dossier's TROPICAL / SIDEREAL switch, with
   the offset between the two. It drives the wheel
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
  /** Drop the offset, the anchors and the status line (synastry's per-chart cards). */
  compact?: boolean
  /** Accessible name for the button group. */
  label?: string
}

export default function FrameControl({
  frame, onFrameChange, ayanamsa, compact = false, label = 'Frame',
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
            <span>Δ {ayanamsa}</span>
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
