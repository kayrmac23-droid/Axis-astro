'use client'
/* EpochScrubber — the offset between the two zodiacs against the year, from the
   same formula as the chart and the footer (lib/ayanamsa.ts). */
import { useEffect, useState } from 'react'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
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
  const offsetStr = dms(offsetFor(epoch, today))

  return (
    <div className={styles.root}>
      <p className={styles.read} aria-live="off">
        <span className={styles.offset}>{offsetStr}</span>
        <span>apart in the year {epoch}</span>
      </p>
      <input
        type="range" min={EPOCH_MIN} max={EPOCH_MAX} step={1} value={epoch}
        onChange={e => setEpoch(parseInt(e.target.value, 10))}
        aria-label="Year"
        aria-valuetext={`${epoch}, ${offsetStr} apart`}
        className={styles.slider}
      />
      <div className={styles.ends}><span>{EPOCH_MIN}</span><span>{EPOCH_MAX}</span></div>
    </div>
  )
}
