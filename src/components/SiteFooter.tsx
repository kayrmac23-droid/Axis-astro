import Link from 'next/link'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
import TodayOffset from './TodayOffset'
import styles from './SiteFooter.module.css'

export default function SiteFooter() {
  // Derived, not typed: the offset widens ~50″ a year. It says "today" because
  // a saved reading also carries the chart's own offset for its birth year.
  const now = new Date()
  const delta = dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate()))
  return (
    <footer className={styles.footer}>
      <nav className={styles.links} aria-label="Footer navigation">
        <Link href="/method">How it works</Link>
        <Link href="/sample">Sample reading</Link>
        <Link href="/synastry">With someone</Link>
        <Link href="/guides">Guides</Link>
        <Link href="/privacy">Privacy</Link>
      </nav>
      <p>
        The two zodiacs sit <span className={styles.num}><TodayOffset initial={delta} /></span> apart today (Lahiri).
        No horoscopes, no predictions, no affirmations.
      </p>
    </footer>
  )
}
