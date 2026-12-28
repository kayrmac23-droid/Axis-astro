'use client'
// One chapter: its heading, a line from each account, the prose, the line to
// keep, and where it comes from. `data-at` tells the sky where to look.
import type { ReactNode } from 'react'
import type { Chapter } from '@/lib/chapters'
import type { Frame } from '@/lib/plain-place'
import SourceCard, { type ChartProps } from './SourceCard'
import styles from './axis.module.css'

interface Props extends ChartProps { chapter: Chapter; id?: string; onFrame: (f: Frame) => void; children?: ReactNode }

export default function ChapterView({ chapter: c, id, onFrame, data, rows, children }: Props) {
  return (
    <section className={styles.s} id={id} data-at={c.bodies.join(' ')}>
      <h2>{c.heading}</h2>
      {(c.tropical || c.sidereal) && (
        <div className={styles.two}>
          <button type="button" onClick={() => onFrame('tropical')}><b>TROPICAL</b><span>{c.tropical}</span></button>
          <button type="button" onClick={() => onFrame('sidereal')}><b>SIDEREAL</b><span>{c.sidereal}</span></button>
        </div>
      )}
      {c.paragraphs.map((p, i) => <p key={i} className={styles.p}>{p}</p>)}
      {c.keep && <p className={styles.keep}>{c.keep}</p>}
      {c.question && <p className={styles.q}>{c.question}</p>}
      {c.source && <SourceCard source={c.source} data={data} rows={rows} />}
      {children}
    </section>
  )
}

/** Scrolls to a chapter, clear of the sky where it sits on top (a phone). */
export function goToChapter(id: string, small: boolean) {
  const el = document.getElementById(id)
  if (!el) return
  const sky = small ? el.closest(`.${styles.split}`)?.querySelector<HTMLElement>(`.${styles.sky}`)?.offsetHeight ?? 0 : 0
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - sky - 26 })
}

export function Contents({ chapters, idOf, summary, onGo }: { chapters: readonly { heading: string }[]; idOf: (i: number) => string; summary: string; onGo: (id: string) => void }) {
  return (
    <details className={styles.toc}>
      <summary>{summary}</summary>
      <ol>
        {chapters.map((c, i) => (
          <li key={i}>
            <button type="button" onClick={e => { const d = e.currentTarget.closest('details'); if (d) d.open = false; onGo(idOf(i)) }}>{c.heading}</button>
          </li>
        ))}
      </ol>
    </details>
  )
}
