import Link from 'next/link'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
import TodayOffset from './TodayOffset'
import styles from './SiteFooter.module.css'

export default function SiteFooter() {
  // Derived, not typed: the offset widens about 50″ a year. It says "today"
  // because a saved dossier also carries the chart's own offset for its birth
  // year (audit 2026-12, P2-2: two unlabelled values on one page).
  const now = new Date()
  const today = dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate()))
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.offset}>
          The two zodiacs are <span className={styles.figure}><TodayOffset initial={today} /></span> apart today, by the
          Lahiri ayanamsa, and the offset grows by about 50 arcseconds a year.
        </p>
        <nav className={styles.links} aria-label="Footer navigation">
          <Link href="/method">Method</Link>
          <Link href="/sample">Sample</Link>
          <Link href="/synastry">Synastry</Link>
          <Link href="/guides">Guides</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <p className={styles.sources}>
          Planets from VSOP87, the Moon from ELP2000, checked against JPL DE440. True node, whole sign houses.
        </p>
      </div>
    </footer>
  )
}
