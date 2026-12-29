'use client'
import { useState, useRef, useEffect, useMemo } from 'react'
import DossierView from '@/components/DossierView'
import PreviewLanding from '@/components/landing/PreviewLanding'
import ComputationInterstitial from '@/components/ComputationInterstitial'
import { DualChartData } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { letterEnabled } from '@/lib/letter-flag'
import { castLine, castTime, MONTHS } from '@/lib/cast-line'
import { calculationErrorMessage } from '@/lib/calculation-error'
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
    window.scrollTo(0, 0)
    capture('chart_submit')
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
      // The home page is back: put the reader at the form, where the error is.
      setTimeout(() => document.getElementById('get-reading')?.scrollIntoView(), 0)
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
    // Opens with the Sun selected, so the wheel and the table agree on first paint.
    setSelected('sun')
    window.scrollTo(0, 0)
  }

  const handleRetry = () => {
    if (lastFormData) handleSubmit(lastFormData)
  }

  // The typed place wins over the payload's while a chart is on screen.
  const cast: SavedForm | null = lastFormData ? { ...lastFormData, location: displayLocation || lastFormData.location } : null

  // Readout rows — the single source the wheel selection and the rail share.
  const rows = useMemo(() => (chartData ? buildReadoutRows(chartData) : []), [chartData])

  const b = chartData?.birthData
  const dossierTitle = b ? `${b.day} ${MONTHS[Math.min(11, Math.max(0, b.month - 1))]} ${b.year}` : ''
  const ayStr = chartData ? dms(chartData.ayanamsa) : ''

  return (
    <main className={styles.main}>
      {/* Resume: the last chart this browser cast. One tap re-casts it, and
          every section already written comes back from the cache. */}
      {!chartData && !loading && savedChart && (
        <div className={styles.resume} role="region" aria-label="Your last chart">
          <p>Your last chart: {castLine(savedChart)}.</p>
          <div className={styles.resumeActions}>
            <button type="button" className={styles.again}
              onClick={() => { capture('chart_resume'); handleSubmit(savedChart) }}>
              Open it again
            </button>
            <button type="button" className={styles.quiet}
              onClick={() => { forgetSavedChart(); setSavedChart(null) }}>
              Forget it
            </button>
          </div>
        </div>
      )}

      {/* Hidden, not unmounted, while a chart is being cast: if the cast fails
          the form still holds what the reader typed. */}
      {!chartData && (
        <div className={styles.home} hidden={loading}>
          <PreviewLanding
            onSubmit={handleSubmit}
            loading={loading}
            error={error}
            onRetry={handleRetry}
          />
        </div>
      )}

      {loading && (
        <ComputationInterstitial
          line={castLine(cast)}
          complete={!!pending}
          onComplete={finishCast}
        />
      )}

      {/* The results. The frame turns the wheel only; positions are always
          shown in both (DOCTRINE.md: CO-VISIBILITY). */}
      {chartData && b && (
        <DossierView
          chartData={chartData}
          rootRef={readingRef}
          title={dossierTitle}
          castLine={cast ? [castTime(cast), cast.location].filter(Boolean).join(', ') : ''}
          zone={cast?.tzName}
          ayanamsa={ayStr}
          rows={rows}
          frame={frame}
          onFrameChange={setFrame}
          selected={selected}
          onSelect={setSelected}
          readingReady={readingReady}
          onCastAnother={() => {
            capture('new_chart')
            setChartData(null); setDisplayLocation(''); setError(null)
            setFrame('tropical'); setSelected(null)
          }}
          letter={letterEnabled()}
        />
      )}
    </main>
  )
}
