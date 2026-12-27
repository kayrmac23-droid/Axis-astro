'use client'
/* ============================================================
   EpochScrubber — the Lahiri offset against the year, on the
   Method page. The year turns the bare wheel: at 285 CE the two
   zero points meet, and the offset opens from there. Its EPOCH /
   OFFSET readout comes from the same formula as the chart, the dossier
   and the footer (lib/ayanamsa.ts).
   ============================================================ */
import { useEffect, useState } from 'react'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
import OffsetWheel from './OffsetWheel'
import styles from './EpochScrubber.module.css'

type Day = { y: number; m: number; d: number }

// The server render and the first client render must agree, so both paint a
// fixed day; after mount the scrubber moves to the visitor's own year and day.
const FIRST_PAINT: Day = { y: 2026, m: 7, d: 2 }

const EPOCH_MIN = 285
const EPOCH_MAX = 2100

// The visitor's current year reads at today's date; any other year at
// mid-year. Clamped ≥ 0 before the c. 285 CE zero point.
function offsetFor(epoch: number, today: Day): number {
  const [m, d] = epoch === today.y ? [today.m, today.d] : [7, 2]
  return Math.max(0, lahiriAyanamsaForDate(epoch, m, d))
}

export default function EpochScrubber() {
  const [today, setToday] = useState<Day>(FIRST_PAINT)
  const [epoch, setEpoch] = useState(FIRST_PAINT.y)
  useEffect(() => {
    const id = setTimeout(() => {
      const now = new Date()
      const t = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() }
      setToday(t)
      // Only if the visitor has not already moved the scrubber.
      setEpoch(e => (e === FIRST_PAINT.y ? t.y : e))
    }, 0)
    return () => clearTimeout(id)
  }, [])
  const offset = offsetFor(epoch, today)
  const offsetStr = dms(offset)
  const epochPct = ((epoch - EPOCH_MIN) / (EPOCH_MAX - EPOCH_MIN)) * 100

  return (
    <div className={styles.root}>
      <OffsetWheel
        className={styles.wheel}
        ayanamsa={offset}
        turned
        anchors
        label={`The two zodiacs in ${epoch} CE, ${offsetStr} apart: the Tropical set by the equinox, the Sidereal by the stars.`}
      />
      <div className={styles.epoch}>
        <span className={styles.eLab}>285 CE</span>
        <div className={styles.track}>
          <div className={styles.trackBase} />
          <div className={styles.trackFill} style={{ width: `${epochPct}%` }} />
          <input
            type="range" min={EPOCH_MIN} max={EPOCH_MAX} step={1} value={epoch}
            onChange={e => setEpoch(parseInt(e.target.value, 10))}
            aria-label="Epoch year"
            className={styles.slider}
          />
          <div className={styles.knob} style={{ left: `calc(${epochPct}% - 6px)` }} />
        </div>
        <span className={styles.eLab}>2100 CE</span>
      </div>
      <div className={styles.epochRead}>
        <span>YEAR <b>{epoch} CE</b></span>
        <span>OFFSET <b className={styles.epochOffset}>{offsetStr}</b></span>
      </div>
    </div>
  )
}
