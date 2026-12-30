import type { Metadata } from 'next'
import Link from 'next/link'
import EpochScrubber from '@/components/EpochScrubber'
import styles from '@/app/pages.module.css'

export const metadata: Metadata = {
  title: 'The Method — AXIS',
  description: 'How AXIS casts one birth in two zodiacs, Tropical and Sidereal, reads each in its own technique, and reads where they diverge.',
}

const STEPS = [
  ['Place', 'Suggestions from Photon as you type; the place resolved to coordinates by Nominatim when you search, from our server. Results cached 30 days.'],
  ['Time', 'IANA zone from the coordinates, DST-aware for the birth date. Local time becomes one UT instant.'],
  ['Positions', 'VSOP87 planets, ELP2000 Moon, True Node, all in Terrestrial Time. Pluto by Meeus (matches JPL DE440 to ~2″), from JPL Horizons outside 1885–2099.'],
  ['Two zodiacs', 'Tropical as computed. Sidereal by subtracting the Lahiri ayanamsa — one sky, the band rotated. Whole Sign houses in both.'],
  ['One reading', 'One document in three parts: Tropical, Sidereal, then The Divergence, each written knowing the parts before it. The working stays out of the prose; tap a body on the Chart tab to see it.'],
]

export default function MethodPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">Two maps of one birth.</h1>
        <p className="t-standfirst">
          Most astrology tools flatten you into one system. AXIS does not. It computes one birth
          against two zodiacs, reads each on its own terms, then reads where they diverge.
          Nothing is averaged.
        </p>
      </section>

      <section className={`${styles.two} ${styles.even}`}>
        <div className={styles.stack}>
          <h2 className={`t-chart ${styles.zodiac}`}>TROPICAL</h2>
          <p className="t-account">Anchored to the equinox. Read with psychological astrology.</p>
          <p className="t-body">Personality, patterning, identity, read psychologically: ego structure, relational habits, cognitive style, the shape of the defences. It opens on the shape of the whole chart, then follows three to five themes with plain titles. It is never organised planet by planet.</p>
        </div>
        <div className={styles.stack}>
          <h2 className={`t-chart ${styles.zodiac}`}>SIDEREAL</h2>
          <p className="t-account">Anchored to the fixed stars. Read with Jyotish.</p>
          <p className="t-body">A recalibrated sky, read with Jyotish technique only: sign status, house lordship, graha drishti, the nakshatras, and the dasha period in effect. It is built around the Lagna lord and ends on the chapter you are in now. A second account, with its own structure, that often moves a placement by a whole sign.</p>
        </div>
      </section>

      <section className={styles.two}>
        <div className={styles.stack}>
          <h2 className="t-section">The Divergence</h2>
          <p className="t-body">Read last. Not a third column: what happens between the two.</p>
        </div>
        <dl className={styles.rows}>
          <div><dt className="t-label">One sign, two readings</dt><dd className="t-body">A planet in the same sign in both zodiacs, read once by each frame in its own terms. A shared sign adds no certainty. Where no sign is held, the reading says so and moves on.</dd></div>
          <div><dt className="t-label">Where they part</dt><dd className="t-body">Every body that changes sign between frames, ranked by weight: the leading shifts read in depth, the rest named. The tension between the two is left open. It is not an error to fix.</dd></div>
          <div><dt className="t-label">Central tension</dt><dd className="t-body">One tension, the one the evidence linking the leading shifts supports. Stated as something that happens in your life, not as a trait.</dd></div>
          <div><dt className="t-label">Living the Divergence</dt><dd className="t-body">How you live with the two accounts side by side. Never which one is true.</dd></div>
        </dl>
      </section>

      <section className={styles.two}>
        <h2 className="t-section">How it is worked out</h2>
        <dl className={styles.rows}>
          {STEPS.map(([t, d]) => <div key={t}><dt className="t-label">{t}</dt><dd className="t-body">{d}</dd></div>)}
        </dl>
      </section>

      <section className={styles.two}>
        <div className={styles.stack}>
          <h2 className="t-section">The offset, year by year</h2>
          <p className="t-body">The two zodiacs coincided around 285 CE. Drag to see how far apart they have drifted since.</p>
        </div>
        <EpochScrubber />
      </section>

      <section className={styles.two}>
        <h2 className="t-section">No horoscopes. No predictions. No affirmations.</h2>
        <div className={styles.stack}>
          <p className="t-body">A reading names what your chart does: a cost where the evidence shows one, a capacity where it shows one, and the divergence left standing. It does not tell you what will happen, and it does not tell you that you are fine.</p>
          {/* DOCTRINE: SENSITIVE SUBJECTS 8 — one generic line, no hotline numbers, never inside the reading. */}
          <p className="t-body">AXIS is not a substitute for medical, psychological or crisis care. If you are in danger, contact your local emergency services.</p>
          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.solid}>Cast both charts</Link>
            <Link href="/sample" className="ax-link">See a sample chart</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
