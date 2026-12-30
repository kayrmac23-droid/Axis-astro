import type { Metadata } from 'next'
import Link from 'next/link'
import styles from '@/app/pages.module.css'

// Guides used to restate the Method (Tropical, Sidereal, The Divergence, reading
// order). It now does the job the Method does not: how to read the results page
// (DOCTRINE.md: READING AND CHART). What each frame MEANS lives on /method only.
export const metadata: Metadata = {
  title: 'Guides — Reading your AXIS results',
  description: 'How to read your AXIS results: the Chart tab (the wheel, the placements, the entry for each body) and the Reading tab, one document in three parts.',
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
          the Chart tab with its wheel, table and entries, and the Reading tab, one document
          in three parts.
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
              aspects, nakshatras. Reading keeps that working out of the prose, so each
              sentence says what the chart does in your life and the placement behind it
              sits inside the sentence as its reason.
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
              the body the passage is about, or to two bodies and the sky between them, and it
              takes the zodiac of the part you are in.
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
            <h2 className="t-chapter">One reading, three parts, written in sequence</h2>
            <p className="t-body">
              The reading is one continuous document. Part 1 is Tropical: it opens on the shape
              of your whole chart, then follows three to five themes, each under a plain title
              of its own. Part 2 is Sidereal and is built on its own technique: it opens on
              your Lagna lord, follows its own themes, and ends on the chapter you are in now,
              the dasha period, with its dates given once. The two parts are not given the
              same skeleton, because neither frame is the template for the other.
            </p>
            <p className="t-body">
              Part 3 is The Divergence. It reads the signs both frames hold, each in its own
              terms, then where the two accounts part, the leading shifts first, then one
              tension between them, and it ends on how you live with both. Each part is
              written knowing the ones before it, so read them in order. An aspect is read
              once, in the theme it belongs to, and named in a few words wherever it returns.
              The tension between the two is left open. It is not an error to fix.
              For what each frame means, read <Link href="/method">the Method</Link>.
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
