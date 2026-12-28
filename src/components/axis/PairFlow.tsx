'use client'
// /synastry: your birth, theirs, the casting, then the two of you in tabs, in
// one page. Nothing about either person goes in a URL.
import { useEffect, useMemo, useState } from 'react'
import BirthForm from '@/components/BirthForm'
import { capture } from '@/lib/analytics'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { birthLine } from '@/lib/cast-line'
import type { Frame } from '@/lib/plain-place'
import { loadSavedChart, type SavedForm } from '@/lib/saved-chart'
import type { SynastryData } from '@/lib/synastry-calc'
import Casting from './Casting'
import PairResults from './PairResults'
import SkySplit from './SkySplit'
import { useSkyNow } from './useSkyNow'
import styles from './axis.module.css'

const FAILED = 'We couldn’t work out the two charts. Check both sets of birth details and try again.'

export default function PairFlow() {
  const [step, setStep] = useState<'form' | 'casting' | 'results'>('form')
  const [you, setYou] = useState<SavedForm | null>(null)
  const [them, setThem] = useState<SavedForm | null>(null)
  const [saved, setSaved] = useState<SavedForm | null>(null)
  const [data, setData] = useState<SynastryData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [frame, setFrame] = useState<Frame>('tropical')
  const sky = useSkyNow()
  const lines = useMemo(() => ({ you: you ? birthLine(you) : '', them: them ? birthLine(them) : '' }), [you, them])

  // Read after mount, so the server's page and the first client render agree.
  useEffect(() => { const id = setTimeout(() => setSaved(loadSavedChart()), 0); return () => clearTimeout(id) }, [])

  const isYou = (f: SavedForm | null) => { setYou(f); setError(null); window.scrollTo(0, 0) }

  const cast = async (their: SavedForm) => {
    setThem(their)
    setData(null)
    setError(null)
    setStep('casting')
    window.scrollTo(0, 0)
    capture('synastry_submit')
    try {
      const res = await fetch('/api/synastry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ personA: you, personB: their }) })
      if (!res.ok) throw new Error(calculationErrorMessage(res.status, await res.json().catch(() => ({})), FAILED))
      setData(await res.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : FAILED)
      setStep('form')
    }
  }

  const startOver = () => { setStep('form'); setData(null); setThem(null); window.scrollTo(0, 0) }

  return (
    <main>
      {/* Both forms stay in the page, so going back finds what was typed. */}
      <div hidden={step !== 'form'}>
        <SkySplit data={sky} rows={[]} frame={frame} onFrame={setFrame} kind="form" title="The sky now">
          <div className={styles.form}>
            {error && <p className={styles.err} role="alert" style={{ marginBottom: 22 }}>{error}</p>}
            <div hidden={!!you}>
              <h1>You and someone else</h1>
              <p>Two births, side by side: where you meet easily, where you catch on each other, and what the two of you make. Start with yours.</p>
              {saved && (
                <div className={styles.saved} role="region" aria-label="Your last chart">
                  <p>You’ve cast a chart here before: {birthLine(saved)}.</p>
                  <div className={styles.row}><button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => isYou(saved)}>Use it</button></div>
                </div>
              )}
              <BirthForm onSubmit={isYou} loading={false} submitLabel="Next: their birth" />
            </div>
            <div hidden={!you}>
              <h1>When and where were they born?</h1>
              <p>You: {lines.you}. <button type="button" className={styles.lk} onClick={() => isYou(null)}>Change</button></p>
              <p className={styles.small} style={{ marginTop: 14 }}>Only use someone’s details if they’re happy for you to.</p>
              <BirthForm onSubmit={cast} loading={step === 'casting'} submitLabel="Cast the two of you" />
            </div>
          </div>
        </SkySplit>
      </div>
      {step === 'casting' && <Casting data={data?.personA ?? null} onDone={() => setStep('results')} />}
      {step === 'results' && data && <PairResults pair={data} lines={lines} onStartOver={startOver} />}
    </main>
  )
}
