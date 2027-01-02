'use client'
/* ============================================================
   FrameControl — the TROPICAL / SIDEREAL switch that turns the
   ring, and the Lahiri offset beside it. Positional data never
   follows it (DOCTRINE.md: CO-VISIBILITY).

   The offset is the chart's own and holds still in both frames
   (DOCTRINE.md: FRAME-SHIFT WHEEL 3). It is not a third state.
   ============================================================ */
import styles from './FrameControl.module.css'

interface FrameControlProps {
  frame: 'tropical' | 'sidereal'
  onFrameChange: (frame: 'tropical' | 'sidereal') => void
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** A position to show under each name, e.g. what the wheel is looking at. */
  notes?: { tropical: string; sidereal: string } | null
  /** What the wheel is looking at, named between the two sides. */
  title?: string
  /** Drop the offset line (it is shown elsewhere beside the wheel). */
  compact?: boolean
  /** Accessible name for the button group. */
  label?: string
}

export default function FrameControl({
  frame, onFrameChange, ayanamsa, notes, title, compact = false, label = 'Turn the zodiac',
}: FrameControlProps) {
  return (
    <div className={styles.control}>
      <div className={styles.switch} role="group" aria-label={label}>
        {(['tropical', 'sidereal'] as const).map(f => (
          <button key={f} type="button" className={styles.side} aria-pressed={frame === f} onClick={() => onFrameChange(f)}>
            <span className="t-chart">{f.toUpperCase()}</span>
            {notes && <span className={`t-degree ${styles.note}`}>{notes[f]}</span>}
          </button>
        ))}
        {title && <p className={styles.title} data-notes={!!notes}>{title}</p>}
      </div>
      {!compact && (
        <p className={styles.offset}>Lahiri offset <span className="t-degree">{ayanamsa}</span></p>
      )}
    </div>
  )
}
