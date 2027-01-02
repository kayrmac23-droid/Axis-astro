// The heading of one entry in the reading: the planet, then its sign in each
// zodiac at the same size (DOCTRINE.md: THE MAIN READING, PLANET BY PLANET 3).
// Printed from the chart, never from the model's words.
import { SIGN_NAMES, type ReadoutRow } from '@/lib/readout'
import styles from './MainReadingPanel.module.css'

export default function EntryHeading({ name, row }: { name: string; row: ReadoutRow }) {
  return (
    <>
      <span className={`t-section ${styles.name}`}>{name}<span className="sr-only">: </span></span>
      <span className={styles.signs}>
        <span><span className="t-chart">TROPICAL</span> <i>{SIGN_NAMES[row.tSign]}</i></span>
        <span><span className="t-chart">SIDEREAL</span> <i className={row.flip ? styles.changed : undefined}>{SIGN_NAMES[row.sSign]}</i></span>
      </span>
    </>
  )
}
