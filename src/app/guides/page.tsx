import type { Metadata } from 'next'
import Link from 'next/link'
import styles from './guides.module.css'

// Guides used to restate the Method (Tropical, Sidereal, The Divergence, reading
// order). It now does the job the Method does not: how to read the results page
// (DOCTRINE.md: READING AND CHART). What each frame MEANS lives on /method only.
export const metadata: Metadata = {
  title: 'Guides — Reading the AXIS Dossier',
  description: 'How to read the AXIS dossier: the Chart tab (the frame-shift wheel, the readout table, the entry for each body) and the Reading tab, one document in three parts.',
}

const RAIL = [
  { n: '01', id: 'tabs', label: 'CHART AND READING' },
  { n: '02', id: 'wheel', label: 'THE WHEEL' },
  { n: '03', id: 'readout', label: 'THE READOUT TABLE' },
  { n: '04', id: 'entry', label: 'THE ENTRY' },
  { n: '05', id: 'parts', label: 'THE READING' },
]

export default function GuidesPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <div className={styles.kicker}>{'// GUIDES'}</div>
        <h1 className={styles.h1}>How to read an AXIS dossier</h1>
        <p className={styles.lede}>
          The Method explains what the two zodiacs are. This page explains the results page:
          the Chart tab with its wheel, table and entries, and the Reading tab, one document
          in three parts.
        </p>
      </section>

      <section className={styles.body}>
        <div className={styles.prose}>
          <div id="tabs" className={styles.entry}>
            <div className={styles.microLabel}>01 · THE RESULTS PAGE</div>
            <h2 className={styles.entryH}>Two tabs: Chart and Reading</h2>
            <p className={styles.para}>
              Your results open on Chart: the wheel, the readout table, and an entry for any
              body you tap. Reading holds the reading itself. The two are kept apart on
              purpose. Chart is where the technique is shown: signs, houses, dignities,
              aspects, nakshatras. Reading keeps that working out of the prose, so each
              sentence says what the chart does in your life and the placement behind it
              sits inside the sentence as its reason.
            </p>
          </div>

          <div id="wheel" className={styles.entry}>
            <div className={styles.microLabel}>02 · THE INSTRUMENT</div>
            <h2 className={styles.entryH}>The wheel: one sky, a band that turns</h2>
            <p className={styles.para}>
              The wheel draws the planets once, where they stood at the moment of birth. They
              do not move when you change frame. What moves is the band of twelve signs behind
              them: choosing Sidereal turns it by the offset between the two zodiacs, a little
              over twenty-four degrees for a birth in this era. A body early in a sign slides
              back into the one before it. A body late in a sign stays where it was.
            </p>
            <p className={styles.para}>
              When your chart arrives, the band turns once from Tropical to Sidereal on its
              own. The toggle above the wheel turns it back and forth after that, and SEE THE
              ROTATION at the end of the reading brings you back here to watch it again.
              Select any body and the wheel dims everything except that body and its aspect
              lines. The lines never change with the frame, because the angles between planets
              are the same in both.
            </p>
          </div>

          <div id="readout" className={styles.entry}>
            <div className={styles.microLabel}>03 · THE TABLE</div>
            <h2 className={styles.entryH}>The readout: both frames, always</h2>
            <p className={styles.para}>
              Beside the wheel is a table that lists every body twice: its Tropical position
              and its Sidereal position, each with its house. It shows both whichever frame the
              wheel is in. The Sidereal column also carries the nakshatra and its pada, and
              ℞ marks a retrograde body.
            </p>
            <p className={styles.para}>
              The last column carries the comparison. An arrow between two sign glyphs means the
              body changes sign between frames. HOLDS, in copper, means it does not, and the
              figure after it is the margin: how far past the boundary it sits. Most bodies
              shift, so a hold is the rare case, and a narrow margin is a body close to the edge.
            </p>
          </div>

          <div id="entry" className={styles.entry}>
            <div className={styles.microLabel}>04 · TAP A BODY</div>
            <h2 className={styles.entryH}>The entry: two accounts of one body</h2>
            <p className={styles.para}>
              Tap a body on the wheel or in the table and its entry opens below: a Tropical
              account and a Sidereal account, side by side, neither marked as the active one.
              This is where the working is shown. The Tropical account names the sign, house,
              dignity, dispositor and the aspects the body receives, with their orbs. The
              Sidereal account names its sign status, nakshatra with its lord and deity, the
              houses it rules and occupies, the drishti it gives and receives, and the dasha
              when the body rules it.
            </p>
            <p className={styles.para}>
              Entries exist for the Ascendant, the Sun through Saturn, and the nodes. The
              Midheaven and the outer planets have none. An entry is written the first time
              you open it and kept after that. With an unknown birth time an entry gives no
              houses and no lordships, and says so.
            </p>
          </div>

          <div id="parts" className={`${styles.entry} ${styles.entryRule}`}>
            <div className={styles.microLabel}>05 · THE ORDER</div>
            <h2 className={styles.entryH}>One reading, three parts, written in sequence</h2>
            <p className={styles.para}>
              The reading is one continuous document. Part 1 is Tropical: it opens on the shape
              of your whole chart, then follows three to five themes, each under a plain title
              of its own. Part 2 is Sidereal and is built on its own technique: it opens on
              your Lagna lord, follows its own themes, and ends on the chapter you are in now,
              the dasha period, with its dates given once. The two parts are not given the
              same skeleton, because neither frame is the template for the other.
            </p>
            <p className={styles.para}>
              Part 3 is The Divergence. It reads the signs both frames hold, each in its own
              terms, then where the two accounts part, the leading shifts first, then one
              tension between them, and it ends on how you live with both. Each part is
              written knowing the ones before it, so read them in order. An aspect is read
              once, in the theme it belongs to, and named in a few words wherever it returns.
              Violet anywhere on the page marks unresolved tension. It is not an error to fix.
              For what each frame means, read <Link href="/method">the Method</Link>.
            </p>
          </div>

          <div className={styles.ctas}>
            <Link href="/#get-reading" className={`${styles.btn} ${styles.btnSolid}`}>CAST YOUR CHART</Link>
            <Link href="/method" className={`${styles.btn} ${styles.btnOutline}`}>THE METHOD</Link>
          </div>
        </div>

        {/* Prose left, narrow index right — the same frame as the reading. */}
        <aside className={styles.rail} aria-label="On this page">
          <div className={styles.railHead}>ON THIS PAGE</div>
          {RAIL.map(item => (
            <a key={item.n} href={`#${item.id}`} className={styles.railItem}>
              <span>{item.label}</span><span className={styles.railNum}>{item.n}</span>
            </a>
          ))}
        </aside>
      </section>
    </main>
  )
}
