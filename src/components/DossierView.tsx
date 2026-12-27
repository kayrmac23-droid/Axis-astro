'use client'
// DossierView — the results page below the cast form: header, frame control,
// the instrument beside the readout, then the reading, then the actions.
//
// With the letter flag off (lib/letter-flag.ts) this is the stacked dossier
// exactly as page.tsx rendered it before the flag existed. With it on, the page
// has two tabs (DOCTRINE.md: READING AND CHART): CHART holds the wheel and the
// readout, unchanged, and opens first, where the zodiac turns once; READING is
// the letter. The frame toggle drives the wheel only.
import { useEffect, useState, type RefObject } from 'react'
import ReadingPanel from '@/components/ReadingPanel'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import LetterPanel from '@/components/LetterPanel'
import BodyEntryPanel from '@/components/BodyEntryPanel'
import DashaTimeline from '@/components/DashaTimeline'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import DossierHeader, { Provenance } from '@/components/DossierHeader'
import FrameControl from '@/components/FrameControl'
import ReadoutRail from '@/components/ReadoutRail'
import type { DualChartData } from '@/lib/astro-calc'
import type { ReadoutRow } from '@/lib/readout'
import { dms } from '@/lib/readout'
import { capture } from '@/lib/analytics'
import styles from '@/app/page.module.css'
import tabStyles from './DossierView.module.css'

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
  ayanamsa: string
  rows: ReadoutRow[]
  frame: Frame
  onFrameChange: (f: Frame) => void
  selected: string | null
  onSelect: (id: string | null) => void
  deltaRef: RefObject<HTMLSpanElement>
  readingReady: boolean
  onCastAnother: () => void
  /** lib/letter-flag.ts letterEnabled(), passed in so a test can set it. */
  letter: boolean
}

export default function DossierView(p: Props) {
  const { rootRef, deltaRef } = p
  // Chart-tab entries open on a tap, never on the Sun the cast selects for the
  // reader: an entry is a model call, and nobody has asked for it yet.
  const [entryId, setEntryId] = useState<string | null>(null)
  const select = p.letter
    ? (id: string | null) => { p.onSelect(id); setEntryId(id) }
    : p.onSelect
  const b = p.chartData.birthData

  const header = (
    <DossierHeader
      title={p.title}
      castLine={p.castLine}
      birthTimeUnknown={b.birthTimeUnknown === true}
      unfixedSigns={p.rows.filter(r => r.tRange || r.sRange).map(r => r.name)}
    />
  )
  const provenance = <Provenance ayanamsa={p.ayanamsa} year={b.year} plutoSource={p.chartData.plutoSource} />
  const frameControl = (
    <FrameControl
      frame={p.frame}
      onFrameChange={p.onFrameChange}
      ayanamsa={p.ayanamsa}
      delta={dms(p.frame === 'sidereal' ? p.chartData.ayanamsa : 0)}
      deltaRef={deltaRef}
    />
  )
  const wheel = (
    <FrameShiftWheel
      data={p.chartData}
      frame={p.frame}
      selected={p.selected}
      onSelect={select}
      deltaRef={deltaRef}
    />
  )
  const rail = (
    <ReadoutRail
      rows={p.rows}
      frame={p.frame}
      ayanamsa={p.chartData.ayanamsa}
      selected={p.selected}
      onSelect={select}
      polarAscendant={p.chartData.polarAscendant}
      ascendantMargin={p.chartData.birthData?.birthTimeUnknown === true ? undefined : p.chartData.ascendantMargin}
    />
  )
  const actions = (
    <div className={styles.actions}>
      <button className={styles.btnOutline} onClick={p.onCastAnother}>
        CAST ANOTHER CHART
      </button>
      <button className={styles.btnGhost} onClick={() => window.print()}>
        SAVE DOSSIER · PDF
      </button>
    </div>
  )

  if (!p.letter) {
    return (
      <div className={styles.dossier} ref={rootRef}>
        <div className={styles.dossierHead}>
          {header}
          <div className={styles.instrument}>
            <div className={styles.wheelCol}>
              {frameControl}
              {wheel}
            </div>
            {rail}
          </div>
          {provenance}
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
      frameControl={frameControl}
      wheel={wheel}
      rail={rail}
      provenance={provenance}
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
  header: React.ReactNode
  frameControl: React.ReactNode
  wheel: React.ReactNode
  rail: React.ReactNode
  provenance: React.ReactNode
  actions: React.ReactNode
}

function LetterDossier({ chartData, rootRef, onFrameChange, rows, entryId, header, frameControl, wheel, rail, provenance, actions }: LetterProps) {
  const [tab, setTab] = useState<Tab>('chart')
  // The letter is requested the first time READING opens, and stays mounted
  // after, so the printed dossier carries it and a return visit costs nothing.
  const [opened, setOpened] = useState(false)
  // The letter's progress while it is written, shown on the READING tab so a
  // reader back on CHART can see it moving. null when finished or stopped.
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

  // SEE THE ROTATION: back to CHART with the zodiac at Tropical, then it turns.
  const replayRotation = () => {
    onFrameChange('tropical')
    show('chart')
    setTimeout(() => onFrameChange('sidereal'), ROTATION_DELAY_MS)
  }

  const readingLabel = letterProgress === null ? 'READING' : `READING · ${Math.round(letterProgress * 100)}%`
  const tabs: { id: Tab; label: string }[] = [{ id: 'chart', label: 'CHART' }, { id: 'reading', label: readingLabel }]

  return (
    <div className={styles.dossier} ref={rootRef}>
      <div className={styles.dossierHead}>
        {header}

        <div className={tabStyles.tabs} role="tablist" aria-label="Results">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`pane-${t.id}`}
              className={tabStyles.tab}
              data-active={tab === t.id}
              onClick={() => show(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          id="pane-chart"
          role="tabpanel"
          aria-labelledby="tab-chart"
          className={tabStyles.pane}
          data-hidden={tab !== 'chart'}
        >
          <div className={styles.instrument}>
            <div className={styles.wheelCol}>
              {frameControl}
              <div className={tabStyles.wheel}>{wheel}</div>
            </div>
            {rail}
          </div>
          <BodyEntryPanel
            birthData={chartData.birthData}
            rowId={entryId}
            name={rows.find(r => r.id === entryId)?.name ?? ''}
          />
          <DashaTimeline chartData={chartData} />
          {provenance}
          <div className={tabStyles.cta}>
            <button type="button" className={styles.btnSolid} onClick={() => show('reading')}>
              READ YOUR DOSSIER
            </button>
          </div>
        </div>
      </div>

      {opened && (
        <div
          id="pane-reading"
          role="tabpanel"
          aria-labelledby="tab-reading"
          className={tabStyles.pane}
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
