'use client'
// /cast: the form, the casting, then the results, in one page, so the chart is
// never in a URL. `/cast#mine` re-casts the last chart this browser cast.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import BirthForm from '@/components/BirthForm'
import DossierView from '@/components/DossierView'
import { capture } from '@/lib/analytics'
import type { DualChartData } from '@/lib/astro-calc'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { birthLine, castLineFor, chartTitle } from '@/lib/cast-line'
import type { Frame } from '@/lib/plain-place'
import { buildReadoutRows, dms } from '@/lib/readout'
import { forgetSavedChart, loadSavedChart, saveChart, type SavedForm } from '@/lib/saved-chart'
import Casting from './Casting'
import Results from './Results'
import SkySplit from './SkySplit'
import { useSkyNow } from './useSkyNow'
import styles from './axis.module.css'

const FAILED = "We couldn't calculate your chart. This usually means the birth data, location lookup, or ephemeris service failed. Please check the details and try again."

/** `letter`: whether readings are on (lib/letter-flag.ts), read by the page. */
export default function CastFlow({ letter }: { letter: boolean }) {
  const [step, setStep] = useState<'form' | 'casting' | 'results'>('form')
  const [form, setForm] = useState<SavedForm | null>(null)
  const [chart, setChart] = useState<DualChartData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedForm | null>(null)
  const [frame, setFrame] = useState<Frame>('tropical')
  const [selected, setSelected] = useState<string | null>('sun')
  const sky = useSkyNow()
  const rows = useMemo(() => (chart ? buildReadoutRows(chart) : []), [chart])

  const cast = useCallback(async (f: SavedForm) => {
    setForm(f)
    setChart(null)
    setError(null)
    setFrame('tropical')
    setSelected('sun')
    setStep('casting')
    window.scrollTo(0, 0)
    capture('chart_submit')
    try {
      const res = await fetch('/api/calculate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) })
      if (!res.ok) throw new Error(calculationErrorMessage(res.status, await res.json().catch(() => ({})), FAILED))
      const data: DualChartData = await res.json()
      capture('calculate_success', { pluto_source: data.plutoSource })
      // Saved only once it has cast, so a failed attempt never replaces a chart that works.
      saveChart(f)
      setSaved(f)
      setChart(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : FAILED
      capture('calculate_failed', { error: message })
      setError(message)
      setStep('form')
    }
  }, [])

  // The saved chart is read after mount, so the server's page and the first
  // client render agree. #mine asks for it to be opened.
  const looked = useRef(false)
  useEffect(() => {
    const look = () => {
      const f = loadSavedChart()
      setSaved(f)
      if (f && window.location.hash === '#mine') { capture('chart_resume'); void cast(f) }
    }
    const id = setTimeout(() => { if (!looked.current) { looked.current = true; look() } }, 0)
    window.addEventListener('hashchange', look)
    return () => { clearTimeout(id); window.removeEventListener('hashchange', look) }
  }, [cast])

  const startOver = () => {
    capture('new_chart')
    history.replaceState(null, '', '/cast')
    setStep('form')
    setChart(null)
    setError(null)
    window.scrollTo(0, 0)
  }

  return (
    <main>
      {/* Kept while the chart is cast, so a failure comes back to what was typed. */}
      <div hidden={step !== 'form'}>
        <SkySplit data={sky} rows={[]} frame={frame} onFrame={setFrame} kind="form" title="The sky now">
          <div className={styles.form}>
            <h1>When and where were you born?</h1>
            {saved && (
              <div className={styles.saved} role="region" aria-label="Your last chart">
                <p>You’ve cast a chart here before: {birthLine(saved)}.</p>
                <div className={styles.row}>
                  <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => { capture('chart_resume'); void cast(saved) }}>Open it</button>
                  <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={() => { forgetSavedChart(); setSaved(null) }}>Forget it</button>
                </div>
              </div>
            )}
            {error && <p className={styles.err} role="alert" style={{ marginTop: 22 }}>{error}</p>}
            <BirthForm onSubmit={cast} loading={step === 'casting'} />
          </div>
        </SkySplit>
      </div>

      {step === 'casting' && <Casting data={chart} onDone={() => setStep('results')} />}

      {step === 'results' && chart && form && letter && (
        <Results data={chart} rows={rows} line={birthLine(form)} onCastAnother={startOver} />
      )}

      {step === 'results' && chart && form && !letter && (
        <DossierView
          chartData={chart} title={chartTitle(chart.birthData)} castLine={castLineFor(form)} ayanamsa={dms(chart.ayanamsa)}
          rows={rows} frame={frame} onFrameChange={setFrame} selected={selected} onSelect={setSelected}
          readingReady onCastAnother={startOver}
        />
      )}
    </main>
  )
}
