'use client'
/* ============================================================
   FrameControl — the TROPICAL / SIDEREAL switch above the wheel,
   with the offset between them. It turns the ring; positions
   never follow it (DOCTRINE.md: CO-VISIBILITY).

   The Δ is the chart's Lahiri offset and holds still in both
   frames (DOCTRINE.md: FRAME-SHIFT WHEEL 3), never the angle the
   ring happens to be at.
   ============================================================ */
import styles from './FrameControl.module.css'

type Frame = 'tropical' | 'sidereal'

interface FrameControlProps {
  frame: Frame
  onFrameChange: (frame: Frame) => void
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** Accessible name for the button group. */
  label?: string
}

const FRAMES: { id: Frame; name: string; from: string }[] = [
  { id: 'tropical', name: 'TROPICAL', from: 'from the equinox' },
  { id: 'sidereal', name: 'SIDEREAL', from: 'from the stars' },
]

export default function FrameControl({ frame, onFrameChange, ayanamsa, label = 'Which zodiac the ring shows' }: FrameControlProps) {
  const button = (f: typeof FRAMES[number]) => (
    <button
      key={f.id}
      type="button"
      className={styles.frame}
      aria-pressed={frame === f.id}
      onClick={() => onFrameChange(f.id)}
    >
      <span className={styles.name}>{f.name}</span>
      <span className={styles.from}>{f.from}</span>
    </button>
  )
  return (
    <div className={styles.row} role="group" aria-label={label}>
      {button(FRAMES[0])}
      <span className={styles.offset}>Δ {ayanamsa} · LAHIRI OFFSET</span>
      {button(FRAMES[1])}
    </div>
  )
}
