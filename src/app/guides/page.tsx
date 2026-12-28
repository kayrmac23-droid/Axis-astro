import type { Metadata } from 'next'
import Link from 'next/link'
import styles from '@/components/axis/axis.module.css'

// How to use the results page. What the two zodiacs are lives on /method only.
export const metadata: Metadata = {
  title: 'Guides — AXIS',
  description: 'How to use your results: the reading, each account on its own, the wheel, the chart, and reading yourself with someone.',
}

export default function GuidesPage() {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <h1>Finding your way around your results</h1>
        <p>Your results have four tabs: You, Tropical, Sidereal and Chart. For what the two zodiacs are, read <Link href="/method" className={styles.lk}>how it works</Link>.</p>

        <section className={styles.s}>
          <h2>You</h2>
          <p className={styles.p}>
            This is the reading: how your two accounts live together, in chapters. Each chapter opens with a line from the
            Tropical account and a line from the Sidereal one, then follows the two of them into ordinary life. It’s written
            as you wait, a few chapters at a time, and each part knows what the earlier ones said, so it reads best in
            order.
          </p>
          <p className={styles.p}>
            Under a chapter, open “Where this comes from” to see the placements it was written from. The strip shows the same
            piece of sky measured both ways.
          </p>
        </section>

        <section className={styles.s}>
          <h2>Tropical and Sidereal</h2>
          <p className={styles.p}>
            Each account on its own, whole, in the terms of its own tradition. Here the astrology is in the sentences. Each
            is written the first time you open its tab.
          </p>
        </section>

        <section className={styles.s}>
          <h2>The wheel</h2>
          <p className={styles.p}>
            It’s a map of the real sky, with the planets where they stood when you were born. The copper ring around it is
            the zodiac. Choose Sidereal and the ring turns by the offset between the two zodiacs, while the stars and planets
            stay put. As you read, the sky moves to whatever the chapter is about.
          </p>
        </section>

        <section className={styles.s}>
          <h2>Chart</h2>
          <p className={styles.p}>
            Every placement in both zodiacs, side by side. Violet marks a sign that changes. Pick a placement and the sky
            turns to it, with a short account of what it means in each chart. Lower down are the exact positions, and your
            dasha periods, which belong to the Sidereal chart.
          </p>
          <p className={styles.p}>
            If you don’t know your birth time, there’s no rising sign and there are no houses or dasha periods, and the
            reading leaves them out. If a planet changed sign on the day you were born, you’ll see both signs.
          </p>
        </section>

        <section className={styles.s}>
          <h2>With someone</h2>
          <p className={styles.p}>
            Add a second birth and the two charts share one wheel. The hollow violet marks are the other person’s planets, and
            a line joins the two placements being read.
          </p>
        </section>

        <section className={styles.s}>
          <h2>Keeping it</h2>
          <p className={styles.p}>
            “Save as PDF” keeps every tab you’ve opened. This browser also remembers the last chart you cast for 30 days, and
            the reading stays available for as long. <Link href="/privacy" className={styles.lk}>What’s kept, and where</Link>.
          </p>
        </section>

        <div className={`${styles.row} ${styles.end}`}><Link href="/cast" className={styles.btn}>Cast your chart</Link></div>
      </div>
    </main>
  )
}
