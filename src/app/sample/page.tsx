import type { Metadata } from 'next'
import Link from 'next/link'
import styles from './sample.module.css'

export const metadata: Metadata = {
  title: 'Sample reading, AXIS',
  description: 'An excerpt of an AXIS reading: not traits, but the tension between two accounts of one chart.',
}

const ROWS = [
  { name: 'Sun', trop: 'Leo', tHouse: '10th house', sid: 'Cancer', sHouse: '9th house', holds: false },
  { name: 'Moon', trop: 'Scorpio', tHouse: '1st house', sid: 'Scorpio', sHouse: '1st house', holds: true },
  { name: 'Venus', trop: 'Virgo', tHouse: '11th house', sid: 'Leo', sHouse: '10th house', holds: false },
  { name: 'Mars', trop: 'Aquarius', tHouse: '4th house', sid: 'Capricorn', sHouse: '3rd house', holds: false },
  { name: 'Saturn', trop: 'Pisces', tHouse: '5th house', sid: 'Aquarius', sHouse: '4th house', holds: false },
]

export default function SamplePage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1>What a reading sounds like</h1>
        <p>
          An excerpt from the last part, The Divergence. The chart was composed to show the format and is not
          a real birth. A full reading is one document in three parts: Tropical, Sidereal, The Divergence.
        </p>
      </section>

      <section className={styles.body}>
        <aside className={styles.chart} aria-label="The chart it is read from">
          <table>
            <caption>Four of the five placements shown change sign.</caption>
            <thead>
              <tr><th><span className="ax-sr">Placement</span></th><th>TROPICAL</th><th>SIDEREAL</th></tr>
            </thead>
            <tbody>
              {ROWS.map(r => (
                <tr key={r.name}>
                  <th scope="row">{r.name}</th>
                  <td>{r.trop}<span>{r.tHouse}</span></td>
                  <td data-changed={!r.holds || undefined}>{r.sid}<span>{r.sHouse}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>

        <article className={styles.prose}>
          <h2>The stage and the shell</h2>
          <p>Your Tropical Sun in Leo in the tenth house builds a self that&apos;s legible from across a room: warm, composed, visibly in charge of its own story. Your Sidereal Sun in Cancer in the ninth is doing something else. It&apos;s guarding what you believe, and it guards it by going quiet. Both accounts stand at once, and they meet at one moment in your life: you&apos;re most visible exactly when you&apos;re most defended.</p>
          <p>Your Moon holds Scorpio in both frames, and each frame reads it separately; the shared sign settles nothing between them. What it does in this tension is concrete. The Leo Sun offers it a stage and the Cancer Sun offers it a shell, and you feel both pulls in a single evening: a confident public statement, then, within hours, the private conviction that you said too much. The reading leaves both accounts standing. The stage and the shell are where you live.</p>
          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.primary}>Cast your chart</Link>
            <Link href="/method" className={styles.link}>How it works</Link>
          </div>
        </article>
      </section>
    </main>
  )
}
