import type { Metadata } from 'next'
import Link from 'next/link'
import EpochScrubber from '@/components/EpochScrubber'
import styles from './method.module.css'

export const metadata: Metadata = {
  title: 'The Method — AXIS',
  description: 'How AXIS casts one birth in two zodiacs, Tropical and Sidereal, reads each in its own technique, and reads where they diverge.',
}

const STEPS = [
  { n: '01', label: 'GEOCODE', desc: 'Suggestions from Photon as you type; the place resolved to coordinates by Nominatim when you search, from our server. Results cached 30 days.' },
  { n: '02', label: 'TIMEZONE', desc: 'IANA zone from the coordinates, DST-aware for the birth date. Local time becomes one UT instant.' },
  { n: '03', label: 'EPHEMERIS', desc: 'VSOP87 planets, ELP2000 Moon, True Node, all in Terrestrial Time. Pluto by Meeus (matches JPL DE440 to ~2″), from JPL Horizons outside 1885–2099.' },
  { n: '04', label: 'TWO FRAMES', desc: 'Tropical as computed. Sidereal by subtracting the Lahiri ayanamsa — one sky, the band rotated. Whole Sign houses in both.' },
  { n: '05', label: 'ONE READING', desc: 'One document in three parts: Tropical, Sidereal, then The Divergence, each written knowing the parts before it. The working stays out of the prose; tap a body on the Chart tab to see it.' },
]

export default function MethodPage() {
  return (
    <main className={styles.main}>
      {/* Hero */}
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}>{'// THE METHOD'}</div>
          <h1 className={styles.h1}>Two maps. One pressure point.</h1>
        </div>
        <p className={styles.heroBody}>
          Most astrology tools flatten you into one system. AXIS does not. It computes one birth
          against two zodiacs, reads each on its own terms, then reads where they diverge.
          Nothing is averaged.
        </p>
      </section>

      {/* Two maps + divergence */}
      <section className={styles.mapsSection}>
        <div className={styles.twoMaps}>
          <div className={styles.mapCol}>
            <div className={styles.mapHead}>
              <span className={styles.mapTitle}>TROPICAL</span>
              <span className={styles.readTag}>01 · READ FIRST</span>
            </div>
            <div className={styles.mapAnchor}>ANCHOR · EQUINOX · PSYCHOLOGICAL ASTROLOGY</div>
            <p className={styles.mapBody}>Personality, patterning, identity, read psychologically: ego structure, relational habits, cognitive style, the shape of the defences. It opens on the shape of the whole chart, then follows three to five themes with plain titles. It is never organised planet by planet.</p>
          </div>
          <div className={styles.neq}>≠</div>
          <div className={`${styles.mapCol} ${styles.mapColRight}`}>
            <div className={styles.mapHead}>
              <span className={styles.mapTitle}>SIDEREAL</span>
              <span className={styles.readTag}>02 · READ SECOND</span>
            </div>
            <div className={styles.mapAnchor}>ANCHOR · FIXED STARS · JYOTISH</div>
            <p className={styles.mapBody}>A recalibrated sky, read with Jyotish technique only: sign status, house lordship, graha drishti, the nakshatras, and the dasha period in effect. It is built around the Lagna lord and ends on the chapter you are in now. A second account, with its own structure, that often moves a placement by a whole sign.</p>
          </div>
        </div>

        <div className={styles.ritualRule} />

        <div className={styles.divGrid}>
          <div>
            <div className={styles.divHead}>
              <span className={styles.divTitle}>THE DIVERGENCE</span>
              <span className={styles.readTag}>03 · READ LAST</span>
            </div>
            <div className={styles.divSub}>FRAME-INDEPENDENT · THE READING THAT DOESN&apos;T CLOSE</div>
            <h2 className={styles.h2}>Not a third column. What happens between the two.</h2>
          </div>
          <dl className={styles.defList}>
            <div className={styles.defRow}>
              <dt className={styles.defTermCopper}>ONE SIGN, TWO READINGS</dt>
              <dd className={styles.defDesc}>A planet in the same sign in both zodiacs, read once by each frame in its own terms. A shared sign adds no certainty. Where no sign is held, the reading says so and moves on.</dd>
            </div>
            <div className={styles.defRow}>
              <dt className={styles.defTermViolet}><span className={styles.dot} />WHERE THEY PART</dt>
              <dd className={styles.defDesc}>Every body that changes sign between frames, ranked by weight: the leading shifts read in depth, the rest named. Violet marks unresolved tension. It is not an error to fix.</dd>
            </div>
            <div className={styles.defRow}>
              <dt className={styles.defTermViolet}>CENTRAL TENSION</dt>
              <dd className={styles.defDesc}>One tension, the one the evidence linking the leading shifts supports. Stated as something that happens in your life, not as a trait.</dd>
            </div>
            <div className={`${styles.defRow} ${styles.defRowLast}`}>
              <dt className={styles.defTermMuted}>LIVING THE DIVERGENCE</dt>
              <dd className={styles.defDesc}>How you live with the two accounts side by side. Never which one is true.</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Calculation standard band */}
      <div className={styles.calcBand}>
        <div className={styles.calcInner}>
          <div className={styles.calcHeadRow}>
            <span>{'// CALCULATION STANDARD'}</span>
            <span>ONE INSTANT · TWO FRAMES · ONE READING</span>
          </div>
          <div className={styles.steps}>
            {STEPS.map(s => (
              <div key={s.n} className={styles.step}>
                <div className={styles.stepN}>{s.n}</div>
                <div className={styles.stepLabel}>{s.label}</div>
                <div className={styles.stepDesc}>{s.desc}</div>
              </div>
            ))}
          </div>
          <div className={styles.epochBlock}>
            <div className={styles.epochHead}>{'// THE OFFSET ACROSS THE EPOCHS'}</div>
            <EpochScrubber />
          </div>
          <div className={styles.chips}>
            <span className={styles.chipCopper}>DUAL-MAP COMPARISON</span>
            <span className={styles.chip}>WHOLE SIGN HOUSES</span>
            <span className={styles.chip}>LAHIRI AYANAMSA</span>
            <span className={styles.chip}>VSOP87 / ELP2000</span>
            <span className={styles.chip}>PLUTO ≈ JPL DE440</span>
            <span className={styles.chip}>TRUE NODE</span>
          </div>
        </div>
      </div>

      {/* Refusals closer */}
      <section className={styles.closer}>
        <div>
          <div className={styles.kicker}>{'// WHAT AXIS REFUSES'}</div>
          <h2 className={styles.h2Closer}>No horoscopes. No predictions. No affirmations.</h2>
        </div>
        <div className={styles.closerRight}>
          <p className={styles.closerBody}>A reading names what your chart does: a cost where the evidence shows one, a capacity where it shows one, and the divergence left standing. It does not tell you what will happen, and it does not tell you that you are fine.</p>
          {/* DOCTRINE: SENSITIVE SUBJECTS 8 — one generic line, no hotline numbers, never inside the reading. */}
          <p className={styles.closerBody}>AXIS is not a substitute for medical, psychological or crisis care. If you are in danger, contact your local emergency services.</p>
          <div className={styles.ctas}>
            <Link href="/#get-reading" className={`${styles.btn} ${styles.btnSolid}`}>CAST YOUR CHART</Link>
            <Link href="/sample" className={`${styles.btn} ${styles.btnOutline}`}>SAMPLE DOSSIER</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
