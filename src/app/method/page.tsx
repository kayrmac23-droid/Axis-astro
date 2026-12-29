import type { Metadata } from 'next'
import Link from 'next/link'
import EpochScrubber from '@/components/EpochScrubber'
import styles from './method.module.css'

export const metadata: Metadata = {
  title: 'The Method, AXIS',
  description: 'How AXIS casts one birth in two zodiacs, Tropical and Sidereal, reads each in its own technique, and reads where they diverge.',
}

const STEPS = [
  { label: 'Place', desc: 'Suggestions from Photon as you type; the place resolved to coordinates by Nominatim when you search, from our server.' },
  { label: 'Time', desc: 'The time zone comes from the coordinates and the date, daylight saving included. Local time becomes one instant.' },
  { label: 'Planets', desc: 'VSOP87 for the planets, ELP2000 for the Moon, the true node, all in Terrestrial Time. Pluto by Meeus, within about 2″ of JPL DE440, and from JPL Horizons for births outside 1885 to 2099.' },
  { label: 'Two zodiacs', desc: 'Tropical as computed. Sidereal by subtracting the Lahiri ayanamsa, which turns the signs and leaves the sky alone. Whole sign houses in both.' },
  { label: 'One reading', desc: 'One document in three parts, each written knowing the parts before it. The working stays out of the prose; choose a body on the Chart tab to see it.' },
]

export default function MethodPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1>One birth, cast in two zodiacs</h1>
        <p>
          Most astrology picks one system and reads you through it. AXIS computes one birth
          against two zodiacs, reads each on its own terms, then reads where they diverge.
          Nothing is averaged.
        </p>
      </section>

      <section className={styles.maps}>
        <div>
          <h2 className={styles.zodiac}>TROPICAL</h2>
          <p className={styles.anchor}>Signs measured from the spring equinox. Read first, with psychological astrology.</p>
          <p>Personality, patterning, identity: ego structure, relational habits, cognitive style, the shape of the defences. It opens on the shape of the whole chart, then follows three to five themes with plain titles. It is never organised planet by planet.</p>
        </div>
        <div>
          <h2 className={styles.zodiac}>SIDEREAL</h2>
          <p className={styles.anchor}>Signs measured from the fixed stars. Read second, with Jyotish.</p>
          <p>Sign status, house lordship, graha drishti, the nakshatras, and the dasha period in effect. It is built around the Lagna lord and ends on the chapter you are in now. A second account, with its own structure, that often moves a placement by a whole sign.</p>
        </div>
      </section>

      <section className={styles.offset}>
        <div>
          <h2>The two were once the same</h2>
          <p>
            Around the year 285 the equinox and the first point of the Sidereal zodiac lined up. The Earth&rsquo;s axis
            has been slowly turning since, so the two starting points drift apart by about one degree every
            72 years. Move the year to see the offset.
          </p>
        </div>
        <EpochScrubber />
      </section>

      <section className={styles.split}>
        <div>
          <h2>The Divergence: what happens between the two</h2>
          <p>The last part, read after both. It works from the places where the two charts meet and part.</p>
        </div>
        <dl className={styles.list}>
          <div>
            <dt>One sign, two readings</dt>
            <dd>A planet in the same sign in both zodiacs, read once by each in its own terms. A shared sign adds no certainty. Where no sign is held, the reading says so and moves on.</dd>
          </div>
          <div>
            <dt>Where they part</dt>
            <dd>Every body that changes sign, ranked by weight: the leading shifts read in depth, the rest named.</dd>
          </div>
          <div>
            <dt>Central tension</dt>
            <dd>One tension, the one the evidence linking the leading shifts supports. Stated as something that happens in your life, not as a trait.</dd>
          </div>
          <div>
            <dt>Living the divergence</dt>
            <dd>How you live with the two accounts side by side. Never which one is true.</dd>
          </div>
        </dl>
      </section>

      <section className={styles.split}>
        <div>
          <h2>How it is calculated</h2>
          <p>One instant goes in, and everything on your chart comes from it.</p>
        </div>
        <ol className={styles.list}>
          {STEPS.map(s => (
            <li key={s.label}>
              <span>{s.label}</span>
              <p>{s.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.split}>
        <div>
          <h2>No horoscopes, no predictions, no affirmations</h2>
        </div>
        <div className={styles.close}>
          <p>A reading names what your chart does: a cost where the evidence shows one, a capacity where it shows one, and the divergence left standing. It does not tell you what will happen, and it does not tell you that you are fine.</p>
          {/* DOCTRINE: SENSITIVE SUBJECTS 8 — one generic line, no hotline numbers, never inside the reading. */}
          <p>AXIS is not a substitute for medical, psychological or crisis care. If you are in danger, contact your local emergency services.</p>
          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.primary}>Cast your chart</Link>
            <Link href="/sample" className={styles.link}>See a sample</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
