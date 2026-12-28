import Link from 'next/link'
import styles from '@/components/axis/axis.module.css'

export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <h1>There’s nothing at this address</h1>
        <p>The page you followed doesn’t exist, or it has moved.</p>
        <div className={`${styles.row} ${styles.end}`}>
          <Link href="/" className={styles.btn}>Go to the start</Link>
          <Link href="/cast" className={`${styles.btn} ${styles.ghost}`}>Cast your chart</Link>
        </div>
      </div>
    </main>
  )
}
