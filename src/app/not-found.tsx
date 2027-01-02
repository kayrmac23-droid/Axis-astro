import Link from 'next/link'
import styles from '@/app/pages.module.css'

export default function NotFound() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">Nothing at this address</h1>
        <p className="t-standfirst">The page you followed does not exist, or has moved.</p>
        <div className={styles.ctas}>
          <Link href="/" className={styles.solid}>Cast both charts</Link>
          <Link href="/method" className="ax-link">The method</Link>
        </div>
      </section>
    </main>
  )
}
