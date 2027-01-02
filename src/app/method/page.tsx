import type { Metadata } from 'next'
import Link from 'next/link'
import EpochScrubber from '@/components/EpochScrubber'
import styles from '@/app/pages.module.css'

export const metadata: Metadata = {
  title: 'The Method — AXIS',
  description: 'How AXIS casts one birth in two zodiacs, Tropical and Sidereal, reads each in its own technique, and says what the two do together in one person.',
}

const STEPS = [
  ['Place', 'Suggestions from Photon as you type; the place resolved to coordinates by Nominatim when you search, from our server. Results cached 30 days.'],
  ['Time', 'IANA zone from the coordinates, DST-aware for the birth date. Local time becomes one UT instant.'],
  ['Positions', 'VSOP87 planets, ELP2000 Moon, True Node, all in Terrestrial Time. Pluto by Meeus (matches JPL DE440 to ~2″), from JPL Horizons outside 1885–2099.'],
  ['Two zodiacs', 'Tropical as computed. Sidereal by subtracting the Lahiri ayanamsa — one sky, the band rotated. Whole Sign houses in both.'],
  ['The sky you see', 'Every star is where it really is, from the Yale Bright Star Catalogue. The Milky Way and the Moon are from NASA’s Scientific Visualization Studio, and the planets are NASA spacecraft photographs (NASA/JPL-Caltech and partners).'],
  ['One reading', 'One entry for each planet, from the rising sign to the North node, planned from both charts before any of it is written. Each names its placements in plain words. The rest of the working is on the Chart tab; tap a body to see it.'],
]

export default function MethodPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">Two maps of one birth.</h1>
        <p className="t-standfirst">
          Most astrology tools flatten you into one system. AXIS does not. It computes one birth
          against two zodiacs, reads each in its own technique, then says what the two do
          together in you. Nothing is averaged.
        </p>
      </section>

      <section className={`${styles.two} ${styles.even}`}>
        <div className={styles.stack}>
          <h2 className={`t-chart ${styles.zodiac}`}>TROPICAL</h2>
          <p className="t-account">Anchored to the equinox. Read with psychological astrology.</p>
          <p className="t-body">Personality, patterning, identity, read psychologically: ego structure, relational habits, cognitive style, the shape of the defences. It works from a planet’s sign and house, how well placed it is there, the planet it answers to, and the aspects it makes.</p>
        </div>
        <div className={styles.stack}>
          <h2 className={`t-chart ${styles.zodiac}`}>SIDEREAL</h2>
          <p className="t-account">Anchored to the fixed stars. Read with Jyotish.</p>
          <p className="t-body">A recalibrated sky, read with Jyotish technique only: sign status, house lordship, graha drishti, the nakshatras, and the dasha period in effect. A second account of the same planets, and one that often moves a placement by a whole sign.</p>
        </div>
      </section>

      <section className={styles.two}>
        <div className={styles.stack}>
          <h2 className="t-section">The Divergence</h2>
          <p className="t-body">How the two charts differ in one life. It is what the reading is about, from the first entry.</p>
        </div>
        <dl className={styles.rows}>
          <div><dt className="t-label">One entry, both placements</dt><dd className="t-body">Every heading gives a planet’s two signs. The entry under it says what the two do together in you. It never describes one chart and then the other.</dd></div>
          <div><dt className="t-label">Where they part</dt><dd className="t-body">Most planets change sign between the charts. Where the two pull apart, the entry says how you live with both, and what that costs you or makes possible. The tension is left open. It is not an error to fix.</dd></div>
          <div><dt className="t-label">Where the sign is the same</dt><dd className="t-body">A planet in one sign in both charts gets a shorter entry, built from what still differs. A shared sign adds no certainty.</dd></div>
          <div><dt className="t-label">Never settled</dt><dd className="t-body">The reading never says which chart is true, and never blends them into one.</dd></div>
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
