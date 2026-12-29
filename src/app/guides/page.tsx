import type { Metadata } from 'next'
import Link from 'next/link'
import styles from './guides.module.css'

// Guides used to restate the Method (Tropical, Sidereal, The Divergence, reading
// order). It now does the job the Method does not: how to read the results page
// (DOCTRINE.md: READING AND CHART). What each frame MEANS lives on /method only.
export const metadata: Metadata = {
  title: 'Guides: How to read your AXIS results',
  description: 'How to read your AXIS results: the wheel, the table of both zodiacs, the entry for each body, the dasha periods, and the reading in three parts.',
}

const INDEX = [
  { id: 'tabs', label: 'Chart and Reading' },
  { id: 'wheel', label: 'The wheel' },
  { id: 'readout', label: 'The table' },
  { id: 'entry', label: 'The entries' },
  { id: 'dasha', label: 'The periods' },
  { id: 'parts', label: 'The reading' },
]

export default function GuidesPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className={styles.h1}>How to read your results</h1>
        <p className={styles.lede}>
          <Link href="/method">The Method</Link> explains what the two zodiacs are. This page explains what
          is on the results page and how to use it.
        </p>
      </section>

      <section className={styles.body}>
        <nav className={styles.rail} aria-label="On this page">
          {INDEX.map(item => <a key={item.id} href={`#${item.id}`} className={styles.railItem}>{item.label}</a>)}
        </nav>

        <div className={styles.prose}>
          <div id="tabs" className={styles.entry}>
            <h2 className={styles.entryH}>Two tabs: Chart and Reading</h2>
            <p className={styles.para}>
              Your results open on Chart: the wheel, a table of every placement, and an entry for any
              body you choose. Reading holds the reading itself. The two are kept apart on
              purpose. Chart is where the technique is shown: signs, houses, dignities,
              aspects, nakshatras. Reading keeps that working out of the prose, so each
              sentence says what the chart does in your life and the placement behind it
              sits inside the sentence as its reason.
            </p>
          </div>

          <div id="wheel" className={styles.entry}>
            <h2 className={styles.entryH}>The wheel: one sky, a ring that turns</h2>
            <p className={styles.para}>
              Inside the ring is the sky at the moment of birth: the stars, the Milky Way, and each
              planet where it stood. That sky does not move when you change zodiac. What moves is the
              copper ring of twelve signs around it. Sidereal turns the ring by the offset between the two
              zodiacs, a little over twenty-four degrees for a birth in this era, and the arc outside the
              ring marks how far. Tropical starts the signs at the equinox. Sidereal starts them from the
              stars, and the star Spica is marked because the Lahiri zodiac is set by its position.
            </p>
            <p className={styles.para}>
              When your chart arrives, the ring turns once from Tropical to Sidereal on its
              own. After that the two names above the wheel turn it back and forth. A body early in a sign
              slides back into the one before it. A body late in a sign stays where it was. Choose any body
              and the wheel dims everything except that body and its aspect lines. The lines never change with
              the zodiac, because the angles between planets are the same in both. Look closer brings the
              chosen body near.
            </p>
          </div>

          <div id="readout" className={styles.entry}>
            <h2 className={styles.entryH}>The table: both zodiacs, always</h2>
            <p className={styles.para}>
              Beside the wheel, every placement is listed twice: its Tropical position
              and its Sidereal position, each with its house. Both stay on the page whichever way the ring
              is turned. The Sidereal column also gives the nakshatra and its pada.
            </p>
            <p className={styles.para}>
              A Sidereal position <span className={styles.changed}>in this colour</span> is in a different sign from the
              Tropical one, and the last column shows the move. Where the sign holds, the last column says
              so and gives the margin: how far past the boundary the body sits. Most placements move, so
              a hold is the rare case, and a small margin is a body close to the edge.
            </p>
          </div>

          <div id="entry" className={styles.entry}>
            <h2 className={styles.entryH}>The entries: two accounts of one body</h2>
            <p className={styles.para}>
              Choose a body on the wheel or in the table and its entry opens below: a Tropical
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

          <div id="dasha" className={styles.entry}>
            <h2 className={styles.entryH}>The periods: where you are in the Sidereal timeline</h2>
            <p className={styles.para}>
              The Sidereal tradition divides a life into long periods, each under one planet, and each of
              those into nine shorter ones. The timeline lists yours by month and marks the one you are in.
              It needs a birth time, so without one it is left out.
            </p>
          </div>

          <div id="parts" className={styles.entry}>
            <h2 className={styles.entryH}>The reading: three parts, written in sequence</h2>
            <p className={styles.para}>
              The reading is one continuous document. Part one is Tropical: it opens on the shape
              of your whole chart, then follows three to five themes, each under a plain title
              of its own. Part two is Sidereal and is built on its own technique: it opens on
              your Lagna lord, follows its own themes, and ends on the chapter you are in now,
              the dasha period, with its dates given once. The two parts are not given the
              same skeleton, because neither zodiac is the template for the other.
            </p>
            <p className={styles.para}>
              Part three is The Divergence. It reads the signs both zodiacs hold, each in its own
              terms, then where the two accounts part, the leading shifts first, then one
              tension between them, and it ends on how you live with both. Each part is
              written knowing the ones before it, so read them in order.
            </p>
          </div>

          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.primary}>Cast your chart</Link>
            <Link href="/method" className={styles.link}>The Method</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
