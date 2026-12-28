'use client'
// DossierView — the stacked dossier, shown when the letter flag is off
// (lib/letter-flag.ts): header, frame control, the instrument beside the
// readout, then the section reading, then the actions. With the flag on /cast
// shows components/axis/Results.tsx.
import type { RefObject } from 'react'
import ReadingPanel from '@/components/ReadingPanel'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import DossierHeader, { Provenance } from '@/components/DossierHeader'
import FrameControl from '@/components/FrameControl'
import ReadoutRail from '@/components/ReadoutRail'
import type { DualChartData } from '@/lib/astro-calc'
import type { ReadoutRow } from '@/lib/readout'
import styles from '@/app/page.module.css'

type Frame = 'tropical' | 'sidereal'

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
  readingReady: boolean
  onCastAnother: () => void
}

export default function DossierView(p: Props) {
  const { rootRef } = p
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
    />
  )
  const wheel = (
    <FrameShiftWheel
      data={p.chartData}
      frame={p.frame}
      selected={p.selected}
      onSelect={p.onSelect}
    />
  )
  const rail = (
    <ReadoutRail
      rows={p.rows}
      frame={p.frame}
      ayanamsa={p.chartData.ayanamsa}
      selected={p.selected}
      onSelect={p.onSelect}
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
