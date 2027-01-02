'use client'
import { useState, useRef, useEffect, useMemo } from 'react'
import DossierView from '@/components/DossierView'
import SiteHeader from '@/components/SiteHeader'
import PreviewLanding from '@/components/landing/PreviewLanding'
import ComputationInterstitial from '@/components/ComputationInterstitial'
import { DualChartData } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { letterEnabled, mainReadingEnabled } from '@/lib/letter-flag'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { castLine as castLineFor } from '@/lib/cast-line'
import styles from './page.module.css'
import { capture } from '@/lib/analytics'
import { loadSavedChart, saveChart, forgetSavedChart, type SavedForm } from '@/lib/saved-chart'

export default function Home() {
  const [chartData, setChartData] = useState<DualChartData | null>(null)
  const [readingReady, setReadingReady] = useState(false)
  const [loading, setLoading] = useState(false)
  // A cast that has returned but is held until the computation interstitial
  // has played through (ComputationInterstitial: complete → onComplete).
  const [pending, setPending] = useState<{ data: DualChartData; formData: Record<string, string> } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastFormData, setLastFormData] = useState<Record<string, string> | null>(null)
  const [displayLocation, setDisplayLocation] = useState<string>('')
  // Frame toggle: one wheel, one reading panel. The shift rotates the zodiac
  // by the Lahiri ayanamsa and swaps the reading prose; the Divergence and the
  // readout table stay frame-independent. (DOCTRINE.md amendment July 2026.)
  const [frame, setFrame] = useState<'tropical' | 'sidereal'>('tropical')
  // One selection across the wheel and the readout table.
  const [selected, setSelected] = useState<string | null>(null)
  const readingRef = useRef<HTMLDivElement>(null)
  // The last chart this browser cast (lib/saved-chart). Read after mount, never
  // during render, so the server-rendered landing and the first client render
  // agree; the resume prompt appears a frame later.
  const [savedChart, setSavedChart] = useState<SavedForm | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setSavedChart(loadSavedChart()), 0)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!chartData) return
    const id = setTimeout(() => setReadingReady(true), 0)
    return () => clearTimeout(id)
  }, [chartData])

  const handleSubmit = async (formData: Record<string, string>) => {
    setLastFormData(formData)
    setDisplayLocation(formData.location || '')
    setLoading(true)
    setPending(null)
    setError(null)
    setChartData(null)
    setReadingReady(false)
    setFrame('tropical')
    setSelected(null)
    capture('chart_submit')
    window.scrollTo({ top: 0, behavior: 'instant' })
    try {
      const res = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(calculationErrorMessage(
          res.status, body,
          "We couldn't calculate your chart. This usually means the birth data, location lookup, or ephemeris service failed. Please check the details and try again."
        ))
      }
      const data: DualChartData = await res.json()
      capture('calculate_success', { pluto_source: data.plutoSource })
      // Held until the interstitial finishes its stages (finishCast).
      setPending({ data, formData })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      capture('calculate_failed', { error: msg })
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't calculate your chart. Please check the details and try again."
      )
      setLoading(false)
      // Back to the details, where the message is.
      setTimeout(() => document.getElementById('get-reading')?.scrollIntoView({ block: 'center' }), 0)
    }
  }

  // The interstitial has lit every stage: open the dossier.
  const finishCast = () => {
    const p = pending
    setPending(null)
    setLoading(false)
    if (!p) return
    // Saved only once the chart actually cast, so a failed attempt never
    // replaces a chart that works.
    saveChart(p.formData)
    setSavedChart(p.formData)
    setChartData(p.data)
    // The dossier opens with the Sun isolated (design: post-cast state is
    // "frame reset to tropical, Sun selected") so the wheel, readout card and
    // reading section agree on first paint.
    setSelected('sun')
    // The results replace the whole landing, so they start from the top.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const handleRetry = () => {
    if (lastFormData) handleSubmit(lastFormData)
  }

  // The birth details, for the interstitial and the results header.
  const castLine = castLineFor(lastFormData, displayLocation)

  // The offset for the chart being cast, not today's: the dossier header shows
  // the computed value a moment later, and the two must agree.
  const castAyanamsa = (() => {
    const y = parseInt(lastFormData?.year ?? '', 10)
    if (!y) return undefined
    const m = Math.min(12, Math.max(1, parseInt(lastFormData?.month ?? '', 10) || 1))
    const d = Math.min(31, Math.max(1, parseInt(lastFormData?.day ?? '', 10) || 1))
    return dms(lahiriAyanamsaForDate(y, m, d))
  })()

  // Readout rows — the single source the wheel selection and the rail share.
  const rows = useMemo(() => (chartData ? buildReadoutRows(chartData) : []), [chartData])

  const b = chartData?.birthData
  const ayStr = chartData ? dms(chartData.ayanamsa) : ''

  return (
    <main className={styles.main}>
      {(loading || chartData) && <SiteHeader variant="bar" />}
      {/* The landing stays mounted while a chart is cast, so a failed cast
          comes back to the details as they were typed. */}
      {!chartData && (
        <div hidden={loading}>
          <PreviewLanding
            onSubmit={handleSubmit}
            loading={loading}
            error={error}
            onRetry={handleRetry}
            resume={savedChart && (
              // One tap casts it again, and every section already written
              // comes back from the cache.
              <div className={styles.resume} role="region" aria-label="Your last chart">
                <span>Your last chart: {castLineFor(savedChart)}</span>
                <button type="button" className="ax-link" onClick={() => { capture('chart_resume'); handleSubmit(savedChart) }}>Open it again</button>
                <button type="button" className={`ax-link ${styles.quiet}`} onClick={() => { forgetSavedChart(); setSavedChart(null) }}>Forget it</button>
              </div>
            )}
          />
        </div>
      )}

      {/* What is being worked out, while it is */}
      {loading && (
        <ComputationInterstitial
          line={castLine}
          ayanamsa={castAyanamsa}
          complete={!!pending}
          onComplete={finishCast}
        />
      )}

      {/* The dossier — header + provenance, the frame control, the instrument
          beside the READOUT rail, then the reading and The Divergence. The
          frame drives the wheel and the prose only; positional data is always
          shown in both frames (DOCTRINE.md: CO-VISIBILITY). */}
      {chartData && b && (
        <DossierView
          chartData={chartData}
          rootRef={readingRef}
          title="Your two charts"
          castLine={castLine}
          ayanamsa={ayStr}
          rows={rows}
          frame={frame}
          onFrameChange={setFrame}
          selected={selected}
          onSelect={setSelected}
          readingReady={readingReady}
          form={lastFormData}
          onCastAnother={() => {
            capture('new_chart')
            setChartData(null); setDisplayLocation(''); setError(null)
            setFrame('tropical'); setSelected(null)
          }}
          letter={letterEnabled()}
          mainReading={mainReadingEnabled()}
        />
      )}
    </main>
  )
}
