import type { Metadata } from 'next'
import Link from 'next/link'
import styles from '@/app/pages.module.css'

export const metadata: Metadata = {
  title: 'Log in — AXIS',
  robots: { index: false },
}

// Where the header's Log in goes until accounts exist (DOCTRINE.md: IDENTITY &
// STORAGE TIERS). It says so plainly and takes no email: collecting one brings
// notice, export and deletion with it.
export default function LoginPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">Accounts aren&rsquo;t open yet</h1>
        <p className="t-standfirst">For now there is nothing to log in to. Your last chart is remembered in this browser for 30 days, and the home page offers to open it again.</p>
        <div className={styles.ctas}>
          <Link href="/#get-reading" className={styles.solid}>Go to your charts</Link>
        </div>
      </section>
    </main>
  )
}
