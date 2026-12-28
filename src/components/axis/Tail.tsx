'use client'
// What stands at the end of a reading while it is written, and if it stops.
import type { ReadingRun } from './useReadingParts'
import styles from './axis.module.css'

export default function Tail({ run, waiting }: { run: ReadingRun; waiting: string }) {
  if (run.error) return (
    <div className={styles.stop} role="alert">
      <h2>The reading stopped here</h2>
      <p>{run.error.message}</p>
      {run.error.canRetry && <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={run.retry}>Try again</button>}
    </div>
  )
  if (run.writing) return <p className={styles.wait} role="status"><i aria-hidden="true" />{waiting}</p>
  return run.cutShort ? <p className={styles.small}>Part of this reading ran out of room and may stop early.</p> : null
}
