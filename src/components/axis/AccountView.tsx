'use client'
// One account on its own: a heading, then sections, each about a placement.
import type { Frame } from '@/lib/plain-place'
import styles from './axis.module.css'

export interface AccountSection { bodies: readonly string[]; heading: string; paragraphs: readonly string[] }

export function AccountSections({ sections }: { sections: readonly AccountSection[] }) {
  return sections.map((s, i) => (
    <section key={i} className={styles.s} data-at={s.bodies.join(' ')}>
      {s.heading && <h2>{s.heading}</h2>}
      {s.paragraphs.map((p, n) => <p key={n} className={styles.p}>{p}</p>)}
    </section>
  ))
}

export function AccountEnd({ frame, onTogether }: { frame: Frame; onTogether: () => void }) {
  return (
    <div className={`${styles.alt} ${styles.end}`}>
      <p>This is the {frame === 'tropical' ? 'Tropical' : 'Sidereal'} account alone. For how the two live together, open{' '}
        <button type="button" className={styles.lk} onClick={onTogether}>You</button>.</p>
    </div>
  )
}
