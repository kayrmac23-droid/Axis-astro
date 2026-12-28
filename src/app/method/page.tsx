import type { Metadata } from 'next'
import Link from 'next/link'
import EpochScrubber from '@/components/EpochScrubber'
import styles from '@/components/axis/axis.module.css'

export const metadata: Metadata = {
  title: 'How it works — AXIS',
  description: 'How AXIS casts one birth in two zodiacs, Tropical and Sidereal, reads each in its own technique, and reads how the two accounts live together.',
}

const STEPS = [
  ['The place', 'Suggestions come from Photon as you type, and from OpenStreetMap’s Nominatim when you search. The place becomes a latitude and a longitude.'],
  ['The moment', 'The time zone is looked up from the place, with the daylight saving that applied on that date. Your local time becomes one instant.'],
  ['The planets', 'Planets come from VSOP87, the Moon from ELP2000, and the node is the true node. Pluto comes from Meeus, or from JPL Horizons for births outside 1885 to 2099.'],
  ['The two zodiacs', 'Tropical positions are as computed. Sidereal positions subtract the Lahiri offset for your date. Houses are whole sign in both.'],
]

export default function MethodPage() {
  return (
    <main className={styles.split}>
      <div className={`${styles.sky} ${styles.skyFree}`}>
        {/* No chart on it: the two zodiacs agreed around 285 CE, and the year turns the ring. */}
        <EpochScrubber />
      </div>
      <div className={styles.txt}>
        <h1>One birth, two zodiacs</h1>
        <p>
          Every planet was in one place when you were born. Where that place falls in the zodiac depends on where you
          start counting, and there are two long-lived answers. Axis casts both.
        </p>

        <section className={styles.s}>
          <h2>Why there are two</h2>
          <p className={styles.p}>
            The Tropical zodiac starts from the March equinox, so it’s tied to the seasons. The Sidereal zodiac starts
            from the stars. Around the year 285 the two agreed. The equinox has drifted against the stars ever since, and
            they now sit about twenty-four degrees apart, which is most of a sign.
          </p>
          <p className={styles.p}>
            Drag the year and the ring turns. The stars stay where they are. That offset is why most people’s Sun changes sign
            from one chart to the other.
          </p>
        </section>

        <section className={styles.s}>
          <h2>What each one reads</h2>
          <div className={styles.two}>
            <div><b>TROPICAL</b><span>The Western tradition: signs, houses, and the angles planets make to each other.</span></div>
            <div><b>SIDEREAL</b><span>Jyotish, the Indian tradition: sign status, house rulers, drishti, the nakshatras and the dasha periods.</span></div>
          </div>
          <p className={styles.p}>
            Each chart is read with its own tradition’s tools and never with the other’s. They come out as two different
            accounts of one person, and both are about you.
          </p>
        </section>

        <section className={styles.s}>
          <h2>How they’re read together</h2>
          <p className={styles.p}>
            Your reading is about how the two get on. One starts something and the other finishes it. They take turns, they
            get in each other’s way, and between them they manage things neither would alone. Both accounts are you, at the same
            level, and nothing is averaged.
          </p>
          <p className={styles.p}>
            It goes chapter by chapter: how you arrive, the two planets in your closest contact, then each of the others,
            and last the thing that keeps happening across all of it. Under every chapter you can open where it comes from,
            and see the exact placements in both charts. Each account can also be read on its own.
          </p>
          <p className={styles.p}>
            The chart is calculated first, and the calculation decides what the reading may talk about. The words are
            written by an AI model from those placements, and checked before you see them for claims a chart can’t support,
            such as illness, death or a diagnosis.
          </p>
        </section>

        <section className={styles.s}>
          <h2>How your chart is worked out</h2>
          <dl className={styles.steps}>
            {STEPS.map(([name, what]) => <div key={name}><dt>{name}</dt><dd>{what}</dd></div>)}
          </dl>
        </section>

        <section className={styles.s}>
          <h2>No horoscopes, no predictions, no affirmations</h2>
          <p className={styles.p}>
            A reading says what your chart describes: a cost where the evidence shows one, a strength where it shows one. It
            doesn’t tell you what will happen, and it doesn’t tell you that you’re fine.
          </p>
          {/* DOCTRINE: SENSITIVE SUBJECTS 8 — one generic line, no hotline numbers, never inside the reading. */}
          <p className={styles.p}>
            Axis isn’t a substitute for medical, psychological or crisis care. If you’re in danger, contact your local
            emergency services.
          </p>
          <div className={`${styles.row} ${styles.end}`}>
            <Link href="/cast" className={styles.btn}>Cast your chart</Link>
            <Link href="/sample" className={`${styles.btn} ${styles.ghost}`}>Read a sample</Link>
          </div>
        </section>
      </div>
    </main>
  )
}
