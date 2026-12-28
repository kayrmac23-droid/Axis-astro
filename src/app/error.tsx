'use client'
// Route-level error boundary. Without it a render error anywhere in a page
// replaced the whole site with Next's bare default error screen. Each results
// tab has its own, tighter boundary (ReadingErrorBoundary); this one catches
// the rest.
// Inside the root layout, so the site chrome and global styles still apply.
import { useEffect } from 'react'
import Link from 'next/link'
import styles from '@/components/axis/axis.module.css'

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[AXIS_CLIENT_ERROR]', error)
  }, [error])

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <h1>This page hit an error</h1>
        <p>Your chart isn’t the problem. Try the page again. If it keeps failing, go back to the start.</p>
        <div className={`${styles.row} ${styles.end}`}>
          <button type="button" onClick={() => retry()} className={styles.btn}>Try again</button>
          <Link href="/" className={`${styles.btn} ${styles.ghost}`}>Go to the start</Link>
        </div>
      </div>
    </main>
  )
}
