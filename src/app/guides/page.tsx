import type { Metadata } from 'next'
import Link from 'next/link'
import styles from '@/app/pages.module.css'

// Guides used to restate the Method (Tropical, Sidereal, The Divergence, reading
// order). It now does the job the Method does not: how to read the results page
// (DOCTRINE.md: READING AND CHART). What each frame MEANS lives on /method only.
export const metadata: Metadata = {
  title: 'Guides — Reading your AXIS results',
  description: 'How to read your AXIS results: the Chart tab (the wheel, the placements, the entry for each body) and the Reading tab, one entry for each planet.',
}

const INDEX = [
  ['tabs', 'Chart and Reading'],
  ['wheel', 'The wheel'],
  ['readout', 'The placements'],
  ['entry', 'One body, two accounts'],
  ['parts', 'The reading'],
]

export default function GuidesPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">How to read your results</h1>
        <p className="t-standfirst">
          The Method explains what the two zodiacs are. This page explains the results page:
          the Chart tab with its wheel, table and entries, and the Reading tab, one entry for
          each planet.
        </p>
      </section>

      <section className={styles.two}>
        <nav className={styles.index} aria-label="On this page">
          {INDEX.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <div className={styles.prose}>
          <div id="tabs" className={styles.entry}>
            <h2 className="t-chapter">Two tabs: Chart and Reading</h2>
            <p className="t-body">
              Your results open on Chart: the wheel, the placements, and an entry for any
              body you tap. Reading holds the reading itself. The two are kept apart on
              purpose. Chart is where the technique is shown: signs, houses, dignities,
              aspects, nakshatras. Reading names a placement in plain words, as the reason for
              what it says about you, and leaves the rest of the working on Chart.
            </p>
          </div>

          <div id="wheel" className={styles.entry}>
            <h2 className="t-chapter">The wheel: one sky, a band that turns</h2>
            <p className="t-body">
              The wheel draws the planets once, where they stood at the moment of birth. They
              do not move when you change frame. What moves is the band of twelve signs behind
              them: choosing Sidereal turns it by the offset between the two zodiacs, a little
              over twenty-four degrees for a birth in this era. A body early in a sign slides
              back into the one before it. A body late in a sign stays where it was.
            </p>
            <p className="t-body">
              When your chart arrives, the band turns once from Tropical to Sidereal on its
              own. The two names above the wheel turn it back and forth after that.
              Select any body and the wheel lights that body and its aspect
              lines. The lines never change with the frame, because the angles between planets
              are the same in both.
            </p>
            <p className="t-body">
              Beside the reading, the wheel follows you. As you scroll, it turns and moves in to
              the planet the entry is about, or to two bodies and the sky between them. The ring
              stays in whichever zodiac you last chose.
            </p>
          </div>

          <div id="readout" className={styles.entry}>
            <h2 className="t-chapter">The placements: both charts, always</h2>
            <p className="t-body">
              Beside the wheel is a table that lists every body twice: its Tropical position
              and its Sidereal position, each with its house. It shows both whichever way the
              wheel is turned. The Sidereal column also carries the nakshatra and its pada, and
              a retrograde body says so.
            </p>
            <p className="t-body">
              The last column carries the comparison. &ldquo;Changes sign&rdquo; means the body falls in
              two different signs, and its Sidereal sign is in violet. &ldquo;Holds&rdquo; means it
              does not, and the figure after it is the margin: how far past the boundary it sits.
              Most bodies shift, so a hold is the rare case, and a narrow margin is a body close
              to the edge.
            </p>
          </div>

          <div id="entry" className={styles.entry}>
            <h2 className="t-chapter">The entry: two accounts of one body</h2>
            <p className="t-body">
              Tap a body on the wheel or in the table and its entry opens below: a Tropical
              account and a Sidereal account, side by side, neither marked as the active one.
              This is where the working is shown. The Tropical account names the sign, house,
              dignity, dispositor and the aspects the body receives, with their orbs. The
              Sidereal account names its sign status, nakshatra with its lord and deity, the
              houses it rules and occupies, the drishti it gives and receives, and the dasha
              when the body rules it.
            </p>
            <p className="t-body">
              Entries exist for the Ascendant, the Sun through Saturn, and the nodes. The
              Midheaven and the outer planets have none. An entry is written the first time
              you open it and kept after that. With an unknown birth time an entry gives no
              houses and no lordships, and says so.
            </p>
          </div>

          <div id="parts" className={styles.entry}>
            <h2 className="t-chapter">One reading, planet by planet</h2>
            <p className="t-body">
              The reading has one entry each for your rising sign, the Sun, the Moon, Mercury,
              Venus, Mars, Jupiter, Saturn and the North node, always in that order, so any planet
              is easy to find. The heading gives its Tropical sign and its Sidereal sign. The
              entry says what the two placements do together in you. It does not read one chart
              and then the other.
            </p>
            <p className="t-body">
              An entry rests on more than the two signs: the house, how well placed the planet
              is, the planet it answers to, and its closest relationships in each chart. The
              planets whose placements differ most get the longest entries. One in the same
              sign in both charts gets a short one. Where the two pull apart, the tension is left
              open. It is not an error to fix.
            </p>
            <p className="t-body">
              With an unknown birth time there is no rising sign and no houses, and a planet that
              changes sign during your birth day is left out. The reading says so at the top.
              For what each zodiac means, read <Link href="/method">the Method</Link>.
            </p>
          </div>

          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.solid}>Cast both charts</Link>
            <Link href="/method" className="ax-link">The method</Link>
          </div>
        </div>

      </section>
    </main>
  )
}
