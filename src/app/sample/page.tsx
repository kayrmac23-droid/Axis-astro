import type { Metadata } from 'next'
import Link from 'next/link'
import EntryHeading from '@/components/EntryHeading'
import Glyph from '@/components/Glyph'
import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { MAIN_BODIES, MAIN_BODY_NAME } from '@/lib/main-reading/bodies'
import { MAIN_EXAMPLES } from '@/lib/main-reading/examples'
import { buildReadoutRows, SIGN_NAMES } from '@/lib/readout'
import styles from '@/app/pages.module.css'

export const metadata: Metadata = {
  title: 'Sample Reading — AXIS',
  description: 'Two entries from an AXIS reading: what one planet’s two placements do together in one person.',
}

// The entries the writer is taught from, so this page shows the reading as it is
// asked for, and the placements are the engine's own for that chart.
const ROWS = buildReadoutRows(calculateDualChart(EXAMPLE_BIRTH))
const SHOWN = ['moon', 'mars'] as const
const placement = (sign: number, house: number | null) => SIGN_NAMES[sign] + (house ? `, house ${house}` : '')
const rowOf = (id: string) => ROWS.find(r => r.id === id)!

export default function SamplePage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <h1 className="t-page">This is what AXIS looks for: not traits, but tension.</h1>
        <p className="t-standfirst">Two entries from an illustrative chart, written to show the format. It is not a customer’s birth. A full reading has an entry for each planet, from the rising sign to the North node.</p>
      </section>

      <section className={styles.two}>
        <h2 className="t-section">The chart they come from</h2>
        <table className={styles.table}>
          <caption className="sr-only">Placements in both charts</caption>
          <thead><tr><th><span className="sr-only">Placement</span></th><th className="t-chart">TROPICAL</th><th className="t-chart">SIDEREAL</th></tr></thead>
          <tbody>
            {MAIN_BODIES.map(rowOf).map(r => (
              <tr key={r.id}>
                <th scope="row"><Glyph name={r.id} size={20} /> {MAIN_BODY_NAME[r.id as keyof typeof MAIN_BODY_NAME]}</th>
                <td>{placement(r.tSign, r.tHouse)}</td>
                <td className={r.flip ? styles.changed : undefined}>{placement(r.sSign, r.sHouse)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {SHOWN.map(id => (
        <section key={id} className={styles.two}>
          <h2><EntryHeading name={MAIN_BODY_NAME[id]} row={rowOf(id)} /></h2>
          <div className={`${styles.prose} ${styles.stack}`}>
            {MAIN_EXAMPLES.find(e => e.body === id)!.text.split('\n\n').map(p => <p key={p} className="t-reading">{p}</p>)}
          </div>
        </section>
      ))}

      <div className={styles.ctas}>
        <Link href="/#get-reading" className={styles.solid}>Cast both charts</Link>
        <Link href="/method" className="ax-link">Read the method</Link>
      </div>
    </main>
  )
}
