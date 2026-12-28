'use client'
// FrameTurn: the two names above the sky. Each carries its own account of what
// is being looked at, whichever way the ring is turned (DOCTRINE: CO-VISIBILITY).
import type { Frame } from '@/lib/plain-place'
import styles from './axis.module.css'

interface Props {
  frame: Frame
  onFrame: (f: Frame) => void
  /** What each zodiac says of the placements in view; line breaks are kept. */
  tropical?: string
  sidereal?: string
  /** What the sky is on, over the ring's middle. */
  name?: string
}

export default function FrameTurn({ frame, onFrame, tropical = 'by the seasons', sidereal = 'by the stars', name }: Props) {
  return (
    <div className={styles.turn} role="group" aria-label="Turn the zodiac">
      <button type="button" aria-pressed={frame === 'tropical'} onClick={() => onFrame('tropical')}>
        <strong>Tropical</strong><span className={styles.deg}>{tropical}</span>
      </button>
      <button type="button" aria-pressed={frame === 'sidereal'} onClick={() => onFrame('sidereal')}>
        <strong>Sidereal</strong><span className={styles.deg}>{sidereal}</span>
      </button>
      {name && <p className={styles.name}>{name}</p>}
    </div>
  )
}
