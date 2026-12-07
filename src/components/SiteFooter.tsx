import Link from 'next/link'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
import TodayOffset from './TodayOffset'
import styles from './SiteFooter.module.css'

export default function SiteFooter() {
  // Derived, not typed: the offset widens ~50″ a year. Labelled TODAY because
  // a saved dossier also carries the chart's own offset for its birth year
  // (audit 2026-12, P2-2: two unlabelled values on one page).
  const now = new Date()
  const delta = dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate()))
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.col}>
          Δ <TodayOffset initial={delta} /> · LAHIRI TODAY<br />
          WIDENING 50.2564″ / YR<br />
          ZERO POINT · c. 285 CE
        </div>
        <nav className={styles.links} aria-label="Footer navigation">
          <Link href="/method" className={styles.link}>METHOD</Link>
          <Link href="/sample" className={styles.link}>SAMPLE</Link>
          <Link href="/synastry" className={styles.link}>SYNASTRY</Link>
          <Link href="/guides" className={styles.link}>GUIDES</Link>
          <Link href="/privacy" className={styles.link}>PRIVACY</Link>
        </nav>
        <div className={styles.col}>
          <span className={styles.brand}>AXIS — DUAL-SYSTEM ASTROLOGY</span><br />
          NO HOROSCOPES · NO PREDICTIONS · NO AFFIRMATIONS<br />
          VSOP87 · ELP2000 · ≈ JPL DE440 · TRUE NODE
        </div>
      </div>
    </footer>
  )
}
