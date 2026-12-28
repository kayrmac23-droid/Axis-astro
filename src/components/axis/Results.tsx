'use client'
// A cast chart: the combined reading, each account on its own, and the chart,
// in tabs. A tab is asked for the first time it is opened and stays in the page
// after, hidden, so nothing is written twice and the PDF carries all of it.
import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import DashaTimeline from '@/components/DashaTimeline'
import ReadoutRail from '@/components/ReadoutRail'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import { analyticsActive, capture } from '@/lib/analytics'
import type { BirthData, DualChartData } from '@/lib/astro-calc'
import { sourcesLine } from '@/lib/cast-line'
import { sourceFor, type Chapter } from '@/lib/chapters'
import { recordLetterMark, type MarkVerdict } from '@/lib/letter-marks'
import type { Frame } from '@/lib/plain-place'
import { fetchPart, parseAccount, type PartHooks } from '@/lib/reading-parts'
import type { ReadoutRow } from '@/lib/readout'
import { chaptersFor, partWords, TOGETHER_PARTS } from '@/lib/together/chapters'
import { parseTogether } from '@/lib/together/format'
import { AccountEnd, AccountSections } from './AccountView'
import ChapterView, { Contents, goToChapter } from './ChapterView'
import ChartPane from './ChartPane'
import Entry, { type EntryText } from './Entry'
import SkySplit, { useSmall } from './SkySplit'
import Tabs, { panelId, tabId } from './Tabs'
import Tail from './Tail'
import { useReadingParts } from './useReadingParts'
import styles from './axis.module.css'

const TABS = [{ key: 'you', name: 'You' }, { key: 'tropical', name: 'Tropical' }, { key: 'sidereal', name: 'Sidereal' }, { key: 'chart', name: 'Chart' }] as const
type Key = typeof TABS[number]['key']

interface Sky { data: DualChartData; rows: readonly ReadoutRow[]; frame: Frame; onFrame: (f: Frame) => void }

const noChange = () => () => {}
/** Marks are offered only where one can be recorded. */
const useMarks = () => useSyncExternalStore(noChange, analyticsActive, () => false)

function Mark({ part, theme, at, text, writer }: { part: 'together' | Frame; theme: string; at: number; text: string; writer: string }) {
  const [said, setSaid] = useState<MarkVerdict | null>(null)
  const say = (verdict: MarkVerdict) => { if (verdict !== said) { setSaid(verdict); recordLetterMark({ part, theme, paragraph: at, verdict, text, writer }) } }
  return (
    <p className={`${styles.small} ${styles.mark}`} role="group" aria-label={`Is “${theme}” you?`}>
      Is this you?{' '}
      {(['yes', 'no'] as const).map(v => <button key={v} type="button" aria-pressed={said === v} onClick={() => say(v)}>{v === 'yes' ? 'That’s me' : 'Not me'}</button>)}
    </p>
  )
}

/** One part of this birth's reading. */
const useAsk = (birthData: BirthData) => useCallback((part: string, hooks: PartHooks) => fetchPart({ birthData, part, ...hooks }), [birthData])

const chapterId = (i: number) => `chapter-${i + 1}`

function You({ sky, line, end }: { sky: Sky; line: string; end: ReactNode }) {
  const run = useReadingParts(TOGETHER_PARTS, useAsk(sky.data.birthData))
  const small = useSmall(), marks = useMarks()
  const plan = useMemo(() => chaptersFor(sky.rows), [sky.rows])
  const minutes = Math.round(TOGETHER_PARTS.reduce((n, p) => n + partWords(plan, p), 0) / 230)
  const text = run.texts.filter(Boolean).join('\n\n')
  const t = useMemo(() => {
    const parsed = parseTogether(text, { open: run.writing })
    return { ...parsed, chapters: parsed.chapters.map((c): Chapter => (c.bodies.length ? { ...c, source: sourceFor(sky.rows, c.bodies, {}) } : c)) }
  }, [text, run.writing, sky.rows])
  const last = t.chapters.length - 1

  return (
    <SkySplit {...sky}>
      <p className={styles.small} style={{ marginBottom: 14 }}>{line}</p>
      <h1>{t.line || (run.error ? 'Your two charts' : 'Reading your two charts')}</h1>
      <p>{t.line ? 'Two charts of one birth, and two accounts of you. This is how they live together.'
        : 'Two charts of one birth, and two accounts of you. It takes a little while to begin. Until then, turn the ring, or open Chart.'}</p>
      {sky.data.birthData.birthTimeUnknown === true && (
        <p className={styles.small} style={{ marginTop: 16 }}>Without a birth time there is no rising sign and there are no houses, so this reading leaves them out.</p>
      )}
      {t.chapters.length > 0 && (
        <Contents chapters={t.chapters} idOf={chapterId} onGo={id => goToChapter(id, small)}
          summary={run.done ? `${t.chapters.length} chapters, about ${minutes} minutes` : `${t.chapters.length} of ${plan.length} chapters so far`} />
      )}
      <article>
        {t.opening.length > 0 && (
          <section className={`${styles.s} ${styles.first}`} data-at="">
            {t.opening.map((p, i) => <p key={i} className={i ? styles.p : `${styles.p} ${styles.lede}`}>{p}</p>)}
          </section>
        )}
        {t.chapters.map((c, i) => (
          <ChapterView key={i} id={chapterId(i)} chapter={c} onFrame={sky.onFrame} data={sky.data} rows={sky.rows}>
            {marks && (i < last || run.done) && <Mark part="together" theme={c.heading} at={i} text={c.paragraphs.join('\n\n')} writer={run.writer} />}
          </ChapterView>
        ))}
        <Tail run={run} waiting={text ? 'Writing the next part.' : 'Reading the two charts side by side.'} />
        {run.done && end}
      </article>
    </SkySplit>
  )
}

const FROM: Record<Frame, string> = { tropical: 'the seasons', sidereal: 'the stars' }

function AccountTab({ sky, frame, onTogether }: { sky: Sky; frame: Frame; onTogether: () => void }) {
  const parts = useMemo(() => [frame], [frame])
  const run = useReadingParts(parts, useAsk(sky.data.birthData))
  const a = useMemo(() => parseAccount(run.texts[0]), [run.texts])
  const name = frame === 'tropical' ? 'Tropical' : 'Sidereal'
  return (
    <SkySplit {...sky}>
      <h1>{a.heading || `Your ${name} account`}</h1>
      <p>One of your two accounts, on its own terms, with the zodiac measured from {FROM[frame]}. Here the astrology is in the sentences, so you can see where each thing comes from.</p>
      <AccountSections sections={a.sections} />
      <Tail run={run} waiting={a.sections.length ? 'Still writing.' : `Reading your ${name} chart. The first words take a minute or two.`} />
      {run.done && <AccountEnd frame={frame} onTogether={onTogether} />}
    </SkySplit>
  )
}

/** The chart, with what each placement means in both accounts, every position,
 *  and the dasha periods (DOCTRINE: DASHA TIMELINE). */
export function ChartTab({ line, actions, ...sky }: Sky & { line: string; actions: ReactNode }) {
  const { data, rows, frame } = sky
  const [entries] = useState(() => new Map<string, EntryText>())
  const [marked, setMarked] = useState<string | null>(null)
  return (
    <ChartPane {...sky} detail={id => <Entry key={id} id={id} kept={entries} data={data} rows={rows} />}>
      <details className={styles.toc}>
        <summary>Every position, to the arcminute</summary>
        <div className={styles.every}>
          <ReadoutRail rows={rows as ReadoutRow[]} frame={frame} ayanamsa={data.ayanamsa} selected={marked} onSelect={setMarked}
            polarAscendant={data.polarAscendant} ascendantMargin={data.birthData.birthTimeUnknown === true ? undefined : data.ascendantMargin} />
          <p className={styles.small}>{sourcesLine(data)}</p>
        </div>
      </details>
      <DashaTimeline chartData={data} />
      <p className={styles.small} style={{ marginTop: 26 }}>{line}</p>
      {actions}
    </ChartPane>
  )
}

interface Props {
  data: DualChartData
  rows: ReadoutRow[]
  /** The birth in words: "2 November 1987, 6:15 am, Chicago". */
  line: string
  onCastAnother: () => void
}

export default function Results({ data, rows, line, onCastAnother }: Props) {
  const [tab, setTab] = useState<Key>('you')
  const [opened, setOpened] = useState<readonly Key[]>(['you'])
  const [frame, setFrame] = useState<Frame>('tropical')
  const scroll = useRef<Partial<Record<Key, number>>>({})
  const sky: Sky = { data, rows, frame, onFrame: setFrame }

  const open = (k: Key) => {
    if (k === tab) return
    scroll.current[tab] = window.scrollY
    setTab(k)
    setOpened(o => (o.includes(k) ? o : [...o, k]))
    // An account opens with the ring turned to it.
    if (k === 'tropical' || k === 'sidereal') setFrame(k)
    capture('results_tab', { tab: k })
    // Back to where it was left.
    requestAnimationFrame(() => window.scrollTo(0, scroll.current[k] ?? 0))
  }

  const actions = (
    <div className={styles.row} style={{ marginTop: 26 }}>
      <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => window.print()}>Save as PDF</button>
      <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={onCastAnother}>Cast another chart</button>
    </div>
  )

  const pane: Record<Key, ReactNode> = {
    you: <You sky={sky} line={line} end={(
      <div className={`${styles.alt} ${styles.end}`}>
        <p>To read either account on its own, open <button type="button" className={styles.lk} onClick={() => open('tropical')}>Tropical</button> or{' '}
          <button type="button" className={styles.lk} onClick={() => open('sidereal')}>Sidereal</button>.</p>
        {actions}
      </div>
    )} />,
    tropical: <AccountTab sky={sky} frame="tropical" onTogether={() => open('you')} />,
    sidereal: <AccountTab sky={sky} frame="sidereal" onTogether={() => open('you')} />,
    chart: <ChartTab {...sky} line={line} actions={actions} />,
  }

  return (
    <main>
      <Tabs tabs={TABS} current={tab} onPick={open} label="Your reading" links={[{ href: '/synastry', name: 'With someone' }]} />
      {TABS.filter(t => opened.includes(t.key)).map(t => (
        <div key={t.key} role="tabpanel" id={panelId(t.key)} aria-labelledby={tabId(t.key)} hidden={tab !== t.key}>
          <ReadingErrorBoundary>{pane[t.key]}</ReadingErrorBoundary>
        </div>
      ))}
    </main>
  )
}
