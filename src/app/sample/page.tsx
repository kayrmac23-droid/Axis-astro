import type { Metadata } from 'next'
import Link from 'next/link'
import Glyph from '@/components/Glyph'
import styles from '@/app/pages.module.css'

export const metadata: Metadata = {
  title: 'Sample Reading — AXIS',
  description: 'An excerpt of an AXIS reading: not traits, but the tension between two accounts of one chart.',
}

const ROWS = [
  { id: 'sun', name: 'Sun', trop: 'Leo, 10th house', sid: 'Cancer, 9th house', holds: false },
  { id: 'venus', name: 'Venus', trop: 'Virgo, 11th house', sid: 'Leo, 10th house', holds: false },
  { id: 'mars', name: 'Mars', trop: 'Aquarius, 4th house', sid: 'Capricorn, 3rd house', holds: false },
  { id: 'moon', name: 'Moon', trop: 'Scorpio, 1st house', sid: 'Scorpio, 1st house', holds: true },
  { id: 'saturn', name: 'Saturn', trop: 'Pisces, 5th house', sid: 'Aquarius, 4th house', holds: false },
]

export default function SamplePage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">This is what AXIS looks for: not traits, but tension.</h1>
        <p className="t-standfirst">An excerpt from an illustrative chart, composed to show the format. It is not a real birth. A full reading is one document in three parts: Tropical, Sidereal, The Divergence.</p>
      </section>

      <section className={styles.two}>
        <div className={styles.stack}>
          <h2 className="t-account">The Tropical account builds a self for the stage. The Sidereal account builds one for the shell. Neither gives way to the other.</h2>
        </div>
        <div>
          <table className={styles.table}>
            <caption className="t-label">Where they part</caption>
            <thead><tr><th><span className="sr-only">Placement</span></th><th className="t-chart">TROPICAL</th><th className="t-chart">SIDEREAL</th></tr></thead>
            <tbody>
              {ROWS.map(r => (
                <tr key={r.id}>
                  <th scope="row"><Glyph name={r.id} size={20} /> {r.name}</th>
                  <td>{r.trop}</td>
                  <td className={r.holds ? undefined : styles.changed}>{r.sid}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className={styles.rows} style={{ marginTop: 40 }}>
            <div><dt className="t-label">One sign, two readings</dt><dd className="t-body">The Moon holds Scorpio in both frames. Each frame reads it in its own terms, and the shared sign adds no certainty.</dd></div>
            <div><dt className="t-label">Divergence</dt><dd className="t-body">Public identity and private instinct operate at different temperatures. The Sun leaves Leo for Cancer and moves from the tenth house to the ninth.</dd></div>
          </dl>
        </div>
      </section>

      <section className={styles.two}>
        <h2 className="t-section">From The Divergence</h2>
        <div className={`${styles.prose} ${styles.stack}`}>
          <h3 className="t-chapter">The stage and the shell</h3>
          <p className="t-reading">Your Tropical Sun in Leo in the tenth house builds a self that&apos;s legible from across a room: warm, composed, visibly in charge of its own story. Your Sidereal Sun in Cancer in the ninth is doing something else. It&apos;s guarding what you believe, and it guards it by going quiet. Both accounts stand at once, and they meet at one moment in your life: you&apos;re most visible exactly when you&apos;re most defended.</p>
          <p className="t-reading">Your Moon holds Scorpio in both frames, and each frame reads it separately; the shared sign settles nothing between them. What it does in this tension is concrete. The Leo Sun offers it a stage and the Cancer Sun offers it a shell, and you feel both pulls in a single evening: a confident public statement, then, within hours, the private conviction that you said too much. The reading leaves both accounts standing. The stage and the shell are where you live.</p>
          <div className={styles.ctas}>
            <Link href="/#get-reading" className={styles.solid}>Cast both charts</Link>
            <Link href="/method" className="ax-link">Read the method</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
