'use client'
// DossierView — the results page. The sky stands at the left and holds still
// while the words scroll past it; on a phone it stands above them.
//
// There is one wheel. Over the placements it shows the whole instrument. Over
// the reading it follows the reader: it turns and moves in to the body, or the
// two bodies, that the passage being read is about (lib/reading-focus.ts), and
// takes the zodiac of the part they are in.
//
// With the letter on (lib/letter-flag.ts) the page has four tabs (DOCTRINE.md:
// READING AND CHART): CHART opens first, where the zodiac turns once; READING
// is the main reading, one entry per planet across both charts, or the letter's
// three parts where that is switched off; TIMELINE is the dasha periods;
// COMPATIBILITY reads this chart with one other person's. The last two have
// instruments of their own, so the wheel stands aside for them. With the letter
// off, the placements and the section reading are one column.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import ReadingPanel from '@/components/ReadingPanel'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import LetterPanel from '@/components/LetterPanel'
import MainReadingPanel from '@/components/MainReadingPanel'
import BodyEntryPanel from '@/components/BodyEntryPanel'
import DashaTimeline from '@/components/DashaTimeline'
import Compatibility from '@/components/Compatibility'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import DossierHeader, { Provenance } from '@/components/DossierHeader'
import FrameControl from '@/components/FrameControl'
import ReadoutRail from '@/components/ReadoutRail'
import type { DualChartData } from '@/lib/astro-calc'
import { degreeStr, type ReadoutRow } from '@/lib/readout'
import { useReadingPlace, type ReadingPlace } from '@/lib/reading-focus'
import { capture } from '@/lib/analytics'
import { MAIN_BODY_NAME, type MainBody } from '@/lib/main-reading/bodies'
import styles from './DossierView.module.css'

type Frame = 'tropical' | 'sidereal'
type Tab = 'chart' | 'reading' | 'timeline' | 'compatibility'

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
  readingReady: boolean
  /** The birth details as they were entered: person A of a compatibility reading. */
  form?: Record<string, string> | null
  onCastAnother: () => void
  /** lib/letter-flag.ts letterEnabled(), passed in so a test can set it. */
  letter: boolean
  /** mainReadingEnabled(): READING is the main reading in place of the letter's parts. */
  mainReading?: boolean
}

const NOWHERE: readonly string[] = []

export default function DossierView({
  chartData, rootRef, title, castLine, ayanamsa, rows, frame, onFrameChange,
  selected, onSelect, readingReady, form, onCastAnother, letter, mainReading = false,
}: Props) {
  const b = chartData.birthData
  const [tab, setTab] = useState<Tab>('chart')
  // The letter is requested the first time READING opens, and stays mounted
  // after, so the saved copy carries it and a return visit costs nothing.
  const [opened, setOpened] = useState(false)
  // Mounted on first opening and kept, so a pair already read is still there.
  const [paired, setPaired] = useState(false)
  // The letter's progress while it is written, shown on the READING tab so a
  // reader back on CHART can see it moving. null when finished or stopped.
  const [letterProgress, setLetterProgress] = useState<number | null>(null)
  // Entries open on a tap, never on the Sun the cast selects for the reader:
  // an entry is a model call, and nobody has asked for it yet.
  const [entryId, setEntryId] = useState<string | null>(null)
  const select = (id: string | null) => { onSelect(id); if (letter) setEntryId(id) }

  // ── the wheel follows the reading ──
  const wordsRef = useRef<HTMLDivElement>(null)
  const skyRef = useRef<HTMLDivElement>(null)
  const [bodies, setBodies] = useState<readonly string[]>(NOWHERE)
  const partRef = useRef<string | null>(null)
  const reading = letter ? tab === 'reading' : readingReady
  useReadingPlace(wordsRef, skyRef, reading, useCallback((place: ReadingPlace) => {
    setBodies(place.bodies)
    if (!place.part || place.part === partRef.current) return
    partRef.current = place.part
    // Only on entering a part, so a reader who turns the ring themselves keeps
    // it where they put it. The Divergence and the main reading belong to
    // neither frame.
    if (place.part === 'tropical' || place.part === 'sidereal') onFrameChange(place.part)
  }, [onFrameChange]))
  const following = reading && bodies.length > 0
  // Beside the letter nothing is selected: the wheel is the letter's to turn.
  const chosen = letter && reading ? null : selected
  const inView = following ? bodies : chosen ? [chosen] : NOWHERE
  const named = inView.map(id => rows.find(r => r.id === id)).filter((r): r is ReadoutRow => !!r)
  // Over the main reading a body goes by the name its entry has.
  const nameOf = (r: ReadoutRow) => (following && mainReading && MAIN_BODY_NAME[r.id as MainBody]) || r.name
  const notes = useMemo(() => named.length === 1
    ? { tropical: degreeStr(named[0], 'tropical'), sidereal: degreeStr(named[0], 'sidereal') }
    : null, [named])

  // The turn: Tropical to Sidereal, once, as the chart arrives.
  const turned = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    if (!letter) return
    turned.current = setTimeout(() => onFrameChange('sidereal'), ROTATION_DELAY_MS)
    return () => clearTimeout(turned.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const show = (next: Tab) => {
    setTab(next)
    if (next === 'compatibility') setPaired(true)
    if (next === 'reading') {
      clearTimeout(turned.current)
      partRef.current = null
      setBodies(NOWHERE)
      setOpened(true)
    }
    capture('results_tab', { tab: next })
    const top = rootRef?.current?.getBoundingClientRect().top ?? 0
    if (top < 0) window.scrollTo({ top: window.scrollY + top, behavior: 'instant' })
  }

  // Back to the chart with the zodiac at Tropical, then it turns.
  const replayRotation = () => {
    onFrameChange('tropical')
    show('chart')
    turned.current = setTimeout(() => onFrameChange('sidereal'), ROTATION_DELAY_MS)
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'chart', label: 'Chart' },
    { id: 'reading', label: letterProgress === null ? 'Reading' : `Reading ${Math.round(letterProgress * 100)}%` },
    { id: 'timeline', label: 'Timeline' },
    ...(form ? [{ id: 'compatibility' as const, label: 'Compatibility' }] : []),
  ]

  const entryRow = rows.find(r => r.id === entryId)
  const strip = useMemo(() => {
    const lonOf = (id: string) => (id === 'asc' ? chartData.tropical.ascendant : chartData.tropical.planets.find(p => p.name.toLowerCase() === id)?.longitude)
    const lon = entryRow && !entryRow.tRange && !entryRow.sRange ? lonOf(entryRow.id) : undefined
    return lon === undefined ? undefined : { lon, sunLon: lonOf('sun') ?? 0, ayanamsa: chartData.ayanamsa }
  }, [entryRow, chartData])

  const Reading = mainReading ? MainReadingPanel : LetterPanel
  const placements = (
    <>
      <ReadoutRail
        rows={rows}
        frame={frame}
        ayanamsa={chartData.ayanamsa}
        selected={selected}
        onSelect={select}
        polarAscendant={chartData.polarAscendant}
        ascendantMargin={b?.birthTimeUnknown === true ? undefined : chartData.ascendantMargin}
      />
      <div className={styles.source}><Provenance ayanamsa={ayanamsa} year={b.year} plutoSource={chartData.plutoSource} /></div>
    </>
  )

  return (
    <div className={styles.results} ref={rootRef}>
      {letter && (
        <div className={styles.tabs} role="tablist" aria-label="Your chart">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`pane-${t.id}`}
              onClick={() => show(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.read} data-tab={letter ? tab : undefined}>
        <div className={styles.slot} data-band={letter && tab === 'reading'}>
          <div className={styles.sky} ref={skyRef} data-following={following}>
            <FrameControl
              compact
              frame={frame}
              onFrameChange={f => { clearTimeout(turned.current); onFrameChange(f) }}
              ayanamsa={ayanamsa}
              notes={notes}
              title={named.map(nameOf).join(' and ')}
            />
            <div className={styles.wheel}>
              <FrameShiftWheel
                data={chartData}
                frame={frame}
                selected={chosen}
                onSelect={following || (letter && reading) ? undefined : select}
                view={following ? 'body' : 'whole'}
                focus={bodies}
                y={0.46}
              />
            </div>
            <p className={styles.offset}><span className={styles.printed}>The ring is set to {frame.toUpperCase()}. </span>Lahiri offset <span className="t-degree">{ayanamsa}</span></p>
          </div>
        </div>

        <div className={styles.words} ref={wordsRef}>
          <DossierHeader
            title={title}
            castLine={castLine}
            birthTimeUnknown={b.birthTimeUnknown === true}
            unfixedSigns={rows.filter(r => r.tRange || r.sRange).map(r => r.name)}
          />

          {letter ? (
            <>
              <div id="pane-chart" role="tabpanel" aria-labelledby="tab-chart" className={styles.pane} data-hidden={tab !== 'chart'}>
                <button type="button" className={styles.open} onClick={() => show('reading')}>Open your reading</button>
                {placements}
                <BodyEntryPanel birthData={b} rowId={entryId} name={entryRow?.name ?? ''} strip={strip} />
              </div>
              {opened && (
                <div id="pane-reading" role="tabpanel" aria-labelledby="tab-reading" className={styles.pane} data-hidden={tab !== 'reading'}>
                  <ReadingErrorBoundary>
                    <Reading birthData={b} onSeeRotation={replayRotation} rows={rows} onProgress={setLetterProgress} />
                  </ReadingErrorBoundary>
                </div>
              )}
              <div id="pane-timeline" role="tabpanel" aria-labelledby="tab-timeline" className={styles.pane} data-hidden={tab !== 'timeline'}>
                <DashaTimeline chartData={chartData} />
              </div>
              {paired && form && (
                <div id="pane-compatibility" role="tabpanel" aria-labelledby="tab-compatibility" className={styles.pane} data-hidden={tab !== 'compatibility'}>
                  <Compatibility you={form} />
                </div>
              )}
            </>
          ) : (
            <>
              <div className={styles.pane}>{placements}</div>
              {readingReady && (
                <ReadingErrorBoundary>
                  <ReadingPanel chartData={chartData} frame={frame} />
                </ReadingErrorBoundary>
              )}
            </>
          )}

          {/* A compatibility reading has its own row. */}
          {tab !== 'compatibility' && <div className={styles.actions}>
            <button type="button" className={styles.action} onClick={() => window.print()}>Save as PDF</button>
            <button type="button" className={styles.action} onClick={onCastAnother}>Cast another chart</button>
            {!letter && <Link href="/synastry" className="ax-link">Read it with someone else&rsquo;s</Link>}
          </div>}
        </div>
      </div>
    </div>
  )
}
