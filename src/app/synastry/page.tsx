import styles from './synastry.module.css'

// The locked state, the only state /synastry has until the subscription exists.
// The lock itself is the server's (synastryLocked, lib/paywall.ts). No price,
// purchase button or date until each is real (DOCTRINE: PROOF).
export default function SynastryPage() {
  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}>{'// SYNASTRY · LOCKED'}</div>
          <h1 className={styles.h1}>Two charts. One field.</h1>
        </div>
        <div>
          <p className={styles.heroBody}>Synastry reads the field between two charts: what each of you sets moving in the other. It comes with the AXIS subscription, which is not open yet.</p>
        </div>
      </section>
    </main>
  )
}
