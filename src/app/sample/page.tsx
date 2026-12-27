import type { Metadata } from 'next'
import Link from 'next/link'
import styles from './sample.module.css'

export const metadata: Metadata = {
  title: 'Sample Reading — AXIS',
  description: 'An excerpt of an AXIS reading: not traits, but the tension between two accounts of one chart.',
}

const V = '︎'
const FLIPS = [
  { glyph: '☉' + V, name: 'SUN', trop: 'Leo · H10', sid: 'Cancer · H9', signal: 'SIGN + HOUSE', holds: false },
  { glyph: '♀' + V, name: 'VENUS', trop: 'Virgo · H11', sid: 'Leo · H10', signal: 'SIGN + HOUSE', holds: false },
  { glyph: '♂' + V, name: 'MARS', trop: 'Aquarius · H4', sid: 'Capricorn · H3', signal: 'SIGN + HOUSE', holds: false },
  { glyph: '☽' + V, name: 'MOON', trop: 'Scorpio · H1', sid: 'Scorpio · H1', signal: 'HOLDS', holds: true },
  { glyph: '♄' + V, name: 'SATURN', trop: 'Pisces · H5', sid: 'Aquarius · H4', signal: 'SIGN + HOUSE', holds: false },
]

// "Leo · H10"; on a phone the house drops under the sign.
function Place({ at }: { at: string }) {
  const [sign, house] = at.split(' · ')
  return <span>{sign}<span className={styles.sep}> · </span><span className={styles.house}>{house}</span></span>
}

export default function SamplePage() {
  return (
    <main className={styles.main}>
      {/* Hero */}
      <section className={styles.hero}>
        <div>
          <h1 className={styles.h1}>This is what AXIS looks for: not&nbsp;traits, but&nbsp;tension.</h1>
        </div>
        <div className={styles.heroMeta}>
          ILLUSTRATIVE CHART · COMPOSED TO SHOW THE FORMAT · NOT A REAL BIRTH<br />
          <span className={styles.heroMetaDim}>EXCERPT ONLY. A FULL READING IS ONE DOCUMENT IN THREE PARTS: TROPICAL, SIDEREAL, THE DIVERGENCE.</span>
        </div>
      </section>

      {/* Axis tension */}
      <section className={styles.tensionSection}>
        <div>
          <div className={styles.ritualRule} />
          <div className={styles.axisTension}>AXIS TENSION</div>
          <h2 className={styles.h2}>The Tropical account builds a self for the stage. The Sidereal account builds one for the shell. Neither gives way to the other.</h2>
          <dl className={styles.defList}>
            <div className={styles.defRow}>
              <dt className={styles.defTermWhite}>ONE SIGN, TWO READINGS</dt>
              <dd className={styles.defDesc}>The Moon holds Scorpio in both frames. Each frame reads it in its own terms, and the shared sign adds no certainty.</dd>
            </div>
            <div className={`${styles.defRow} ${styles.defRowRules}`}>
              <dt className={styles.defTermViolet}><span className={styles.dot} />DIVERGENCE</dt>
              <dd className={styles.defDesc}>Public identity and private instinct operate at different temperatures. The Sun leaves Leo for Cancer and moves from the tenth house to the ninth.</dd>
            </div>
          </dl>
        </div>

        <div className={styles.flipTable}>
          <div className={styles.flipHead}>
            <span>WHERE THEY PART</span><span>TROPICAL</span><span>SIDEREAL</span><span className={styles.right}>SIGNAL</span>
          </div>
          {FLIPS.map(f => (
            <div key={f.name} className={styles.flipRow}>
              <span><span className={styles.flipGlyph}>{f.glyph}</span>{f.name}</span>
              <Place at={f.trop} />
              <Place at={f.sid} />
              {f.holds ? (
                <span className={`${styles.right} ${styles.holds}`}>HOLDS</span>
              ) : (
                <span className={`${styles.right} ${styles.signal}`}><span className={styles.dot} />{f.signal}</span>
              )}
            </div>
          ))}
          <div className={styles.flipFoot}>4 OF THE 5 BODIES SHOWN CHANGE SIGN · VIOLET MARKS UNRESOLVED TENSION</div>
        </div>
      </section>

      {/* Divergence excerpt band */}
      <div className={styles.divBand}>
        <div className={styles.divInner}>
          <div className={styles.divHeadRow}>
            <span className={styles.divName}>THE DIVERGENCE</span>
            <span>EXCERPT · PART 3 OF 3</span>
          </div>
          <div className={styles.divBody}>
            <div className={styles.prose}>
              <h2 className={styles.proseKicker}>The stage and the shell</h2>
              <p className={styles.para}>Your Tropical Sun in Leo in the tenth house builds a self that&apos;s legible from across a room: warm, composed, visibly in charge of its own story. Your Sidereal Sun in Cancer in the ninth is doing something else. It&apos;s guarding what you believe, and it guards it by going quiet. Both accounts stand at once, and they meet at one moment in your life: you&apos;re most visible exactly when you&apos;re most defended.</p>
              <p className={styles.para}>Your Moon holds Scorpio in both frames, and each frame reads it separately; the shared sign settles nothing between them. What it does in this tension is concrete. The Leo Sun offers it a stage and the Cancer Sun offers it a shell, and you feel both pulls in a single evening: a confident public statement, then, within hours, the private conviction that you said too much. The reading leaves both accounts standing. The stage and the shell are where you live.</p>
            </div>
            {/* Prose left, the reading's three parts right. The Divergence is
                the last part of the one document and is read after both. */}
            <aside className={styles.rail}>
              <div className={styles.railHead}>THE READING</div>
              <div className={styles.railWhite}>PART 1 · TROPICAL</div>
              <div className={styles.railWhite}>PART 2 · SIDEREAL</div>
              <div className={styles.railViolet}>PART 3 · THE DIVERGENCE</div>
            </aside>
          </div>
        </div>
      </div>

      {/* CTAs */}
      <div className={styles.ctas}>
        <Link href="/#get-reading" className={`${styles.btn} ${styles.btnSolid}`}>BEGIN YOUR OWN READING</Link>
        <Link href="/method" className={`${styles.btn} ${styles.btnOutline}`}>READ THE METHOD</Link>
      </div>
    </main>
  )
}
