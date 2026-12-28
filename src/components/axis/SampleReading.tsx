'use client'
// The sample: the whole reading on a test birth, written by hand
// (lib/sample-reading.ts) and laid out by the components a real one uses.
import { useMemo, useState } from 'react'
import Link from 'next/link'
import type { DualChartData } from '@/lib/astro-calc'
import type { Frame } from '@/lib/plain-place'
import { buildReadoutRows } from '@/lib/readout'
import {
  SAMPLE_CHAPTERS, SAMPLE_LINE, SAMPLE_OPENING, SAMPLE_OTHER_NAME, SAMPLE_PAIR, SAMPLE_PAIR_OPENING, SAMPLE_PAIR_QUESTION,
  SAMPLE_SIDEREAL, SAMPLE_TROPICAL,
} from '@/lib/sample-reading'
import { AccountEnd, AccountSections } from './AccountView'
import ChapterView, { Contents, goToChapter } from './ChapterView'
import ChartPane from './ChartPane'
import SkySplit, { useSmall } from './SkySplit'
import { SourceBody } from './SourceCard'
import Tabs, { panelId, tabId } from './Tabs'
import styles from './axis.module.css'

const TABS = [
  { key: 'you', name: 'You' }, { key: 'tropical', name: 'Tropical' }, { key: 'sidereal', name: 'Sidereal' },
  { key: 'chart', name: 'Chart' }, { key: 'with', name: 'With someone' },
] as const
type Key = typeof TABS[number]['key']

const WORDS = [...SAMPLE_OPENING, ...SAMPLE_CHAPTERS.flatMap(c => [c.tropical, c.sidereal, ...c.paragraphs, c.keep ?? c.question ?? ''])]
  .join(' ').split(/\s+/).length
/** At an easy pace for prose, 230 words a minute. */
const MINUTES = Math.round(WORDS / 230)
const SOURCES = SAMPLE_CHAPTERS.flatMap(c => (c.source ? [c.source] : []))
const chapterId = (i: number) => `chapter-${i + 1}`

export default function SampleReading({ data, other }: { data: DualChartData; other: DualChartData }) {
  const [tab, setTab] = useState<Key>('you')
  const [frame, setFrame] = useState<Frame>('tropical')
  const small = useSmall()
  const rows = useMemo(() => buildReadoutRows(data), [data])
  const chart = { data, rows }
  const sky = { ...chart, frame, onFrame: setFrame }

  const open = (k: Key) => {
    setTab(k)
    // An account opens with the ring turned to it.
    if (k === 'tropical' || k === 'sidereal') setFrame(k)
    window.scrollTo(0, 0)
  }

  return (
    <main>
      <Tabs tabs={TABS} current={tab} onPick={open} label="The sample reading" />
      <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} key={tab}>
        {tab === 'you' && (
          <SkySplit {...sky}>
            <p className={styles.small} style={{ marginBottom: 14 }}>A sample, on a test birth: 2 November 1987, 06:15, Chicago.</p>
            <h1>{SAMPLE_LINE}</h1>
            <p>Two charts of one birth, and two accounts of you. This is how they live together.</p>
            <Contents chapters={SAMPLE_CHAPTERS} idOf={chapterId} summary={`${SAMPLE_CHAPTERS.length} chapters, about ${MINUTES} minutes`} onGo={id => goToChapter(id, small)} />
            <article>
              <section className={`${styles.s} ${styles.first}`} data-at="">
                {SAMPLE_OPENING.map((p, i) => <p key={i} className={i ? styles.p : `${styles.p} ${styles.lede}`}>{p}</p>)}
              </section>
              {SAMPLE_CHAPTERS.map((c, i) => <ChapterView key={i} id={chapterId(i)} chapter={c} onFrame={setFrame} {...chart} />)}
              <div className={`${styles.alt} ${styles.end}`}>
                <p>To read either account on its own, open <button type="button" className={styles.lk} onClick={() => open('tropical')}>Tropical</button> or{' '}
                  <button type="button" className={styles.lk} onClick={() => open('sidereal')}>Sidereal</button>.</p>
                <div className={styles.row} style={{ marginTop: 26 }}><Link href="/cast" className={styles.btn}>Cast your chart</Link></div>
              </div>
            </article>
          </SkySplit>
        )}
        {(tab === 'tropical' || tab === 'sidereal') && (() => {
          const a = tab === 'tropical' ? SAMPLE_TROPICAL : SAMPLE_SIDEREAL
          return (
            <SkySplit {...sky}>
              <h1>{a.heading}</h1>
              <p>{a.note}</p>
              <AccountSections sections={a.sections} />
              <AccountEnd frame={tab} onTogether={() => open('you')} />
            </SkySplit>
          )
        })()}
        {tab === 'chart' && (
          <ChartPane {...sky} detail={id => {
            const source = SOURCES.find(s => s.bodies.length === 1 && s.bodies[0] === id)
              ?? SOURCES.find(s => s.bodies.includes(id))
            return source && <SourceBody source={{ ...source, bodies: [id] }} {...chart} />
          }} />
        )}
        {tab === 'with' && (
          <SkySplit {...sky} guest={other}>
            <h1>You and {SAMPLE_OTHER_NAME}</h1>
            <p>Friends, with both birth times known. {SAMPLE_OTHER_NAME} is made up. The hollow violet marks on the wheel are {SAMPLE_OTHER_NAME}’s planets.</p>
            <section className={`${styles.s} ${styles.first}`} data-at=""><p className={`${styles.p} ${styles.lede}`}>{SAMPLE_PAIR_OPENING}</p></section>
            {SAMPLE_PAIR.map(c => (
              <section key={c.heading} className={styles.s} data-at={c.yours.join(' ')} data-with={c.theirs.join(' ')} data-tie={c.tie.join(' ')}>
                <h2>{c.heading}</h2>
                <div className={styles.two}>
                  <div><b>YOU</b><span>{c.you}</span></div>
                  <div><b>{SAMPLE_OTHER_NAME.toUpperCase()}</b><span>{c.them}</span></div>
                </div>
                {c.paragraphs.map((p, i) => <p key={i} className={styles.p}>{p}</p>)}
                <p className={styles.keep}>{c.keep}</p>
              </section>
            ))}
            <p className={`${styles.q} ${styles.end}`}>{SAMPLE_PAIR_QUESTION}</p>
            <div className={styles.alt}><div className={styles.row}><Link href="/synastry" className={styles.btn}>Read yourself with someone</Link></div></div>
          </SkySplit>
        )}
      </div>
    </main>
  )
}
