'use client'
// DossierView — the results page: whose chart it is, the wheel beside the
// positions, then the reading, then the actions.
//
// With the letter flag off (lib/letter-flag.ts) the section reading follows the
// chart on one page. With it on there are two tabs (DOCTRINE.md: READING AND
// CHART): Chart opens first, where the zodiac turns once, and Reading is the
// letter. The frame toggle drives the wheel only.
import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import ReadingPanel from '@/components/ReadingPanel'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import LetterPanel from '@/components/LetterPanel'
import BodyEntryPanel, { entryBodyFor } from '@/components/BodyEntryPanel'
import DashaTimeline from '@/components/DashaTimeline'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import DossierHeader from '@/components/DossierHeader'
import FrameControl from '@/components/FrameControl'
import ReadoutRail from '@/components/ReadoutRail'
import type { DualChartData } from '@/lib/astro-calc'
import type { ReadoutRow } from '@/lib/readout'
import { capture } from '@/lib/analytics'
import styles from './DossierView.module.css'

type Frame = 'tropical' | 'sidereal'
type Tab = 'chart' | 'reading'

// The zodiac turns once, this long after the chart arrives. The wheel itself
// makes the turn instant under prefers-reduced-motion.
export const ROTATION_DELAY_MS = 1200

interface Props {
  chartData: DualChartData
  rootRef?: RefObject<HTMLDivElement>
  title: string
  castLine: string
  /** IANA zone, for the header's quiet line. */
  zone?: string
  ayanamsa: string
  rows: ReadoutRow[]
  frame: Frame
  onFrameChange: (f: Frame) => void
  selected: string | null
  onSelect: (id: string | null) => void
  readingReady: boolean
  onCastAnother: () => void
  /** lib/letter-flag.ts letterEnabled(), passed in so a test can set it. */
  letter: boolean
}

export default function DossierView(p: Props) {
  const { rootRef } = p
  // Chart-tab entries open on a tap, never on the Sun the cast selects for the
  // reader: an entry is a model call, and nobody has asked for it yet.
  const [entryId, setEntryId] = useState<string | null>(null)
  const select = p.letter
    ? (id: string | null) => { p.onSelect(id); setEntryId(id) }
    : p.onSelect
  const b = p.chartData.birthData

  const header = (tabs?: ReactNode) => (
    <DossierHeader
      title={p.title}
      castLine={p.castLine}
      zone={p.zone}
      ayanamsa={p.ayanamsa}
      year={b.year}
      birthTimeUnknown={b.birthTimeUnknown === true}
      unfixedSigns={p.rows.filter(r => r.tRange || r.sRange).map(r => r.name)}
      plutoSource={p.chartData.plutoSource}
    >{tabs}</DossierHeader>
  )
  // The wheel stays on screen beside the table while the reader goes down it.
  const instrument = (
    <div className={styles.instrument}>
      <div className={styles.wheel}>
        <FrameControl frame={p.frame} onFrameChange={p.onFrameChange} ayanamsa={p.ayanamsa} />
        <FrameShiftWheel data={p.chartData} frame={p.frame} selected={p.selected} onSelect={select} />
      </div>
      <ReadoutRail
        rows={p.rows}
        ayanamsa={p.chartData.ayanamsa}
        selected={p.selected}
        onSelect={select}
        polarAscendant={p.chartData.polarAscendant}
        ascendantMargin={b.birthTimeUnknown === true ? undefined : p.chartData.ascendantMargin}
        entryHref={p.letter && entryBodyFor(entryId) ? '#entry' : undefined}
      />
    </div>
  )
  const actions = (
    <div className={styles.actions}>
      <button type="button" className={styles.quiet} onClick={p.onCastAnother}>
        Cast another chart
      </button>
      <button type="button" className={styles.secondary} onClick={() => window.print()}>
        SAVE DOSSIER · PDF
      </button>
    </div>
  )

  if (!p.letter) {
    return (
      <div className={styles.dossier} ref={rootRef}>
        <div className={styles.page}>
          {header()}
          {instrument}
        </div>

        {p.readingReady && (
          <ReadingErrorBoundary>
            <ReadingPanel chartData={p.chartData} frame={p.frame} />
          </ReadingErrorBoundary>
        )}

        {actions}
      </div>
    )
  }

  return (
    <LetterDossier
      rootRef={rootRef}
      chartData={p.chartData}
      onFrameChange={p.onFrameChange}
      rows={p.rows}
      entryId={entryId}
      header={header}
      instrument={instrument}
      actions={actions}
    />
  )
}

interface LetterProps {
  rootRef?: RefObject<HTMLDivElement>
  chartData: DualChartData
  onFrameChange: (f: Frame) => void
  rows: ReadoutRow[]
  /** The body the reader tapped (null until they do, and again on deselect). */
  entryId: string | null
  header: (tabs?: ReactNode) => ReactNode
  instrument: ReactNode
  actions: ReactNode
}

function LetterDossier({ chartData, rootRef, onFrameChange, rows, entryId, header, instrument, actions }: LetterProps) {
  const [tab, setTab] = useState<Tab>('chart')
  // The letter is requested the first time Reading opens, and stays mounted
  // after, so the printed dossier carries it and a return visit costs nothing.
  const [opened, setOpened] = useState(false)
  // The letter's progress while it is written, shown on the Reading tab so a
  // reader back on Chart can see it moving. null when finished or stopped.
  const [letterProgress, setLetterProgress] = useState<number | null>(null)

  // The turn: Tropical to Sidereal, once, as the chart arrives.
  useEffect(() => {
    const id = setTimeout(() => onFrameChange('sidereal'), ROTATION_DELAY_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const show = (next: Tab) => {
    setTab(next)
    if (next === 'reading') setOpened(true)
    capture('results_tab', { tab: next })
    setTimeout(() => {
      const el = rootRef?.current
      if (!el) return
      const head = document.querySelector('header')?.getBoundingClientRect().height ?? 74
      const top = el.getBoundingClientRect().top + window.scrollY - (head + 16)
      window.scrollTo({ top: Math.max(0, top) })
    }, 0)
  }

  // From the end of the letter: back to Chart with the zodiac at Tropical, then it turns.
  const replayRotation = () => {
    onFrameChange('tropical')
    show('chart')
    setTimeout(() => onFrameChange('sidereal'), ROTATION_DELAY_MS)
  }

  const readingLabel = letterProgress === null ? 'Reading' : `Reading, ${Math.round(letterProgress * 100)}%`
  const tabs: { id: Tab; label: string }[] = [{ id: 'chart', label: 'Chart' }, { id: 'reading', label: readingLabel }]

  return (
    <div className={styles.dossier} ref={rootRef}>
      <div className={styles.page}>
        {header(
          <div className={styles.tabs} role="tablist" aria-label="Results">
            {tabs.map(t => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`pane-${t.id}`}
                className={styles.tab}
                onClick={() => show(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>,
        )}

        <div
          id="pane-chart"
          role="tabpanel"
          aria-labelledby="tab-chart"
          className={styles.pane}
          data-hidden={tab !== 'chart'}
        >
          {instrument}
          <div id="entry" className={styles.entry}>
            <BodyEntryPanel
              birthData={chartData.birthData}
              rowId={entryId}
              name={rows.find(r => r.id === entryId)?.name ?? ''}
            />
          </div>
          <DashaTimeline chartData={chartData} />
          <div className={styles.next}>
            <h2>The reading takes both charts together.</h2>
            <button type="button" className={styles.primary} onClick={() => show('reading')}>
              Open your reading
            </button>
          </div>
        </div>
      </div>

      {opened && (
        <div
          id="pane-reading"
          role="tabpanel"
          aria-labelledby="tab-reading"
          className={styles.pane}
          data-hidden={tab !== 'reading'}
        >
          <ReadingErrorBoundary>
            <LetterPanel
              birthData={chartData.birthData}
              onSeeRotation={replayRotation}
              rows={rows}
              onProgress={setLetterProgress}
            />
          </ReadingErrorBoundary>
        </div>
      )}

      {actions}
    </div>
  )
}
