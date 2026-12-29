'use client'
import { useState, useRef } from 'react'
import BirthForm from '@/components/BirthForm'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import FrameControl from '@/components/FrameControl'
import SynastryAspectsPanel from '@/components/SynastryAspectsPanel'
import SynastryReadingPanel from '@/components/SynastryReadingPanel'
import ComputationInterstitial from '@/components/ComputationInterstitial'
import { SynastryData } from '@/lib/synastry-calc'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { buildReadoutRows, posWords, signChangeLine, dms } from '@/lib/readout'
import { castLine } from '@/lib/cast-line'
import styles from './synastry.module.css'

export default function SynastryPage() {
  const [synastryData, setSynastryData] = useState<SynastryData | null>(null)
  const [personAData, setPersonAData] = useState<Record<string, string> | null>(null)
  const [personBData, setPersonBData] = useState<Record<string, string> | null>(null)
  const [synastryLoading, setSynastryLoading] = useState(false)
  const [synastryError, setSynastryError] = useState<string | null>(null)
  // A result held until the interstitial has played through (finishCast).
  const [pendingSynastry, setPendingSynastry] = useState<SynastryData | null>(null)
  // Same tropical/sidereal frame mechanism the main app uses (see page.tsx);
  // one frame per person so each chart can be shifted independently.
  const [frameA, setFrameA] = useState<'tropical' | 'sidereal'>('tropical')
  const [frameB, setFrameB] = useState<'tropical' | 'sidereal'>('tropical')
  // One selected body per chart.
  const [selA, setSelA] = useState<string | null>(null)
  const [selB, setSelB] = useState<string | null>(null)
  const readingRef = useRef<HTMLDivElement>(null)

  const handleCalculateSynastry = async () => {
    if (!personAData || !personBData) return
    setSynastryLoading(true)
    setPendingSynastry(null)
    setSynastryError(null)
    setSynastryData(null)
    try {
      const res = await fetch('/api/synastry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personA: personAData, personB: personBData }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(calculationErrorMessage(res.status, body, "We couldn't cast these two charts. Please check both births and try again."))
      }
      const data: SynastryData = await res.json()
      setPendingSynastry(data)
    } catch (err) {
      setSynastryError(err instanceof Error ? err.message : "We couldn't cast these two charts. Please try again.")
      setSynastryLoading(false)
    }
  }

  // The interstitial has lit every stage: show the result.
  const finishCast = () => {
    const data = pendingSynastry
    setPendingSynastry(null)
    setSynastryLoading(false)
    if (!data) return
    setSynastryData(data)
    setTimeout(() => {
      const el = readingRef.current
      if (!el) return
      // Explicit offset: the site header is sticky, so a plain scrollIntoView
      // would tuck the heading underneath it.
      const top = el.getBoundingClientRect().top + window.scrollY - ((document.querySelector('header')?.getBoundingClientRect().height ?? 74) + 16)
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    }, 300)
  }

  const bothSet = !!personAData && !!personBData
  const waiting = !personAData && !personBData ? 'Enter both births to begin.'
    : !personAData ? 'Now the first person.' : !personBData ? 'Now the second person.' : 'Both births are set.'

  const reset = () => {
    setSynastryData(null); setPersonAData(null)
    setPersonBData(null); setSynastryError(null)
    setFrameA('tropical'); setFrameB('tropical')
    setSelA(null); setSelB(null)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  if (synastryLoading) {
    return (
      <ComputationInterstitial
        variant="synastry"
        complete={!!pendingSynastry}
        onComplete={finishCast}
        title="Casting both people"
        line={`${castLine(personAData)}. ${castLine(personBData)}.`}
      />
    )
  }

  return (
    <main className={styles.main}>
      {!synastryData && (
        <>
          <section className={styles.hero}>
            <h1>Two people, and what passes between them</h1>
            <p className={styles.lede}>
              Both of you are cast in both zodiacs. The reading follows the aspects one chart makes to the other
              and the composite the two make together. Where one of you changes sign in the Sidereal chart, it says
              what that does between you and leaves both accounts standing.
            </p>
          </section>

          <section className={styles.forms}>
            {([
              { tag: 'A', title: 'The first person', data: personAData, set: setPersonAData },
              { tag: 'B', title: 'The second person', data: personBData, set: setPersonBData },
            ] as const).map(p => (
              <div key={p.tag} className={styles.person} data-person={p.tag}>
                <h2>{p.title}</h2>
                <p className={styles.set} role="status">{p.data ? `${castLine(p.data)}.` : ''}</p>
                <BirthForm
                  onSubmit={data => p.set(data)}
                  loading={false}
                  quiet
                  submitLabel={p.data ? 'Update this birth' : 'Use this birth'}
                />
              </div>
            ))}
          </section>

          <section className={styles.go}>
            <div>
              <p>{waiting}</p>
              {synastryError && <p className={styles.error} role="alert">{synastryError}</p>}
            </div>
            <button type="button" className={styles.primary} disabled={!bothSet} onClick={handleCalculateSynastry}>
              Read the two together
            </button>
          </section>
        </>
      )}

      {synastryData && (
        <div ref={readingRef}>
          <div className={styles.results}>
            {/* The hero h1 is unmounted once results show, so this is the page's main heading. */}
            <h1>Two people, four charts</h1>

            <div className={styles.wheels}>
              {([
                { tag: 'A', title: 'The first person', form: personAData, data: synastryData.personA, frame: frameA, setFrame: setFrameA, sel: selA, setSel: setSelA },
                { tag: 'B', title: 'The second person', form: personBData, data: synastryData.personB, frame: frameB, setFrame: setFrameB, sel: selB, setSel: setSelB },
              ] as const).map(c => {
                const rows = buildReadoutRows(c.data)
                return (
                  <div key={c.tag} className={styles.chart} data-person={c.tag}>
                    <h2>{c.title}</h2>
                    <p className={styles.set}>{castLine(c.form)}. {signChangeLine(rows, 'their')}</p>
                    <FrameControl
                      frame={c.frame}
                      onFrameChange={c.setFrame}
                      ayanamsa={dms(c.data.ayanamsa)}
                      label={`Which zodiac the ring shows, ${c.title.toLowerCase()}`}
                    />
                    <FrameShiftWheel
                      data={c.data}
                      frame={c.frame}
                      selected={c.sel}
                      onSelect={c.setSel}
                    />
                    {/* Both zodiacs, whichever way the ring is turned (CO-VISIBILITY). */}
                    <table className={styles.positions}>
                      <thead>
                        <tr><th><span className="ax-sr">Placement</span></th><th>TROPICAL</th><th>SIDEREAL</th></tr>
                      </thead>
                      <tbody>
                        {rows.map(r => (
                          <tr key={r.id} aria-current={c.sel === r.id ? 'true' : undefined}>
                            <th scope="row">{r.name}</th>
                            <td>{posWords(r, 'tropical')}</td>
                            <td data-changed={r.flip || undefined}>{posWords(r, 'sidereal')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })}
            </div>

            <SynastryAspectsPanel data={synastryData} />
          </div>

          <SynastryReadingPanel synastryData={synastryData} />

          <div className={styles.actions}>
            <button type="button" className={styles.quiet} onClick={reset}>Read another pair</button>
            <button type="button" className={styles.secondary} onClick={() => window.print()}>SAVE DOSSIER · PDF</button>
          </div>
        </div>
      )}
    </main>
  )
}
