// The pieces the two section readings (ReadingPanel, SynastryReadingPanel) share.
import type { ReactNode } from 'react'
import styles from './ReadingPanel.module.css'

export type SectionState = 'pending' | 'loading' | 'done' | 'failed'

/** What a part holds. A written section (or a failed one) links to its heading;
 *  the rest are plain words, since there is nothing to go to yet. */
export function Contents({ label, items }: { label: string; items: { href: string; label: string; state: SectionState }[] }) {
  return (
    <nav className={styles.contents} aria-label={label}>
      {items.map(({ href, label: text, state }) => (
        state === 'done' || state === 'failed'
          ? <a key={href} href={href} data-state={state}>{text}</a>
          : <span key={href} data-state={state}>{text}{state === 'loading' && <span className="sr-only">, being written</span>}</span>
      ))}
    </nav>
  )
}

/** The section's heading, with what it looks at one tap away. */
export function SectionHeading({ id, bodies, title, about }: {
  id?: string
  bodies?: string
  title: string
  about?: { keywords?: string; description?: string } | null
}) {
  return (
    <div id={id} className={styles.heading} data-bodies={bodies}>
      <h3 className="t-chapter">{title}</h3>
      {about?.description && (
        <details className={styles.about}>
          <summary>What this looks at</summary>
          <p className="t-body">{about.description}</p>
        </details>
      )}
    </div>
  )
}

export function Failed({ id, children, onRetry, retry = 'Try again' }: { id?: string; children: ReactNode; onRetry: () => void; retry?: string }) {
  return (
    <p id={id} className={styles.failed} role="alert">
      {children} <button type="button" className="ax-link" onClick={onRetry}>{retry}</button>
    </p>
  )
}

export function Waiting({ children }: { children: ReactNode }) {
  return <p className={`t-note ${styles.waiting}`}>{children}<span className={styles.cursor} aria-hidden="true" /></p>
}
