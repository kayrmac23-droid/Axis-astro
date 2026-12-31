import Link from 'next/link'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
import TodayOffset from './TodayOffset'
import styles from './SiteFooter.module.css'

const LINKS = [
  ['/method', 'Method'], ['/sample', 'Sample'], ['/synastry', 'Compatibility'], ['/guides', 'Guides'], ['/privacy', 'Privacy'],
] as const

export default function SiteFooter() {
  // Derived, not typed: the offset widens ~50″ a year. Labelled today because
  // a saved dossier also carries the chart's own offset for its birth year
  // (audit 2026-12, P2-2: two unlabelled values on one page).
  const now = new Date()
  const delta = dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate()))
  return (
    <footer className={styles.footer}>
      <nav className={styles.links} aria-label="Footer navigation">
        {LINKS.map(([href, label]) => <Link key={href} href={href} className={styles.link}>{label}</Link>)}
      </nav>
      <div className={styles.lines}>
        <p>Lahiri offset today: <span className="t-degree"><TodayOffset initial={delta} /></span>. It widens by about 50″ a year.</p>
        <p>Planets from VSOP87, the Moon from ELP2000, checked against JPL DE440.</p>
        <p>No horoscopes, no predictions, no affirmations.</p>
      </div>
    </footer>
  )
}
