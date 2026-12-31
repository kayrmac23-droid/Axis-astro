'use client'
import { useState } from 'react'
import BirthForm from '@/components/BirthForm'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import Glyph from '@/components/Glyph'
import FrameControl from '@/components/FrameControl'
import SynastryAspectsPanel from '@/components/SynastryAspectsPanel'
import SynastryReadingPanel from '@/components/SynastryReadingPanel'
import ComputationInterstitial from '@/components/ComputationInterstitial'
import { SynastryData } from '@/lib/synastry-calc'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { castLine } from '@/lib/cast-line'
import { buildReadoutRows, posStr, degreeStr, dms } from '@/lib/readout'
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
  // One selected body per chart: the wheel lights it and the switch names it.
  const [selA, setSelA] = useState<string | null>(null)
  const [selB, setSelB] = useState<string | null>(null)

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
        throw new Error(calculationErrorMessage(res.status, body, 'Synastry calculation failed. Please check both sets of birth data.'))
      }
      const data: SynastryData = await res.json()
      setPendingSynastry(data)
    } catch (err) {
      setSynastryError(err instanceof Error ? err.message : 'Synastry calculation failed. Please try again.')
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
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const missing = !personAData ? 'Person A' : !personBData ? 'Person B' : null

  const reset = () => {
    setSynastryData(null); setPersonAData(null)
    setPersonBData(null); setSynastryError(null)
    setFrameA('tropical'); setFrameB('tropical')
    setSelA(null); setSelB(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  if (synastryLoading) {
    return (
      <ComputationInterstitial
        variant="synastry"
        complete={!!pendingSynastry}
        onComplete={finishCast}
        line={[personAData?.location, personBData?.location].filter(Boolean).join(' and ')}
      />
    )
  }

  if (!synastryData) {
    return (
      <main className={styles.main}>
        <h1 className="t-page">Two charts, read together.</h1>
        <p className={`t-standfirst ${styles.lede}`}>AXIS casts both of you in both zodiacs, finds the aspects one chart makes to the other, and works out the chart the two of you make together. The reading follows the TROPICAL contacts, and wherever one of you changes sign in the SIDEREAL chart it says what that does to the contact.</p>

        <div className={styles.people}>
          {([
            { tag: 'A', data: personAData, set: setPersonAData },
            { tag: 'B', data: personBData, set: setPersonBData },
          ] as const).map(p => (
            <section key={p.tag} data-person={p.tag} aria-labelledby={`person-${p.tag}`}>
              <h2 id={`person-${p.tag}`} className="t-chapter">Person {p.tag}</h2>
              <p className={`t-note ${styles.set}`} role="status">{p.data ? castLine(p.data) : 'Not set yet'}</p>
              <BirthForm quiet onSubmit={p.set} loading={false} submitLabel={p.data ? `Change person ${p.tag}` : `Set person ${p.tag}`} />
            </section>
          ))}
        </div>

        <div className={styles.go}>
          <button type="button" className={styles.solid} disabled={!!missing} onClick={handleCalculateSynastry}>Read the two together</button>
          {synastryError
            ? <p className={styles.failed} role="alert">{synastryError}</p>
            : <p className="t-note">{missing ? `Set ${missing} first.` : 'Both charts are set.'}</p>}
        </div>
      </main>
    )
  }

  return (
    <main className={styles.main}>
      <h1 className="t-page">The two of you, in both charts</h1>
      <div className={styles.wheels}>
        {([
          { tag: 'A', form: personAData, data: synastryData.personA, frame: frameA, setFrame: setFrameA, sel: selA, setSel: setSelA },
          { tag: 'B', form: personBData, data: synastryData.personB, frame: frameB, setFrame: setFrameB, sel: selB, setSel: setSelB },
        ] as const).map(c => {
          const rows = buildReadoutRows(c.data)
          const sel = rows.find(r => r.id === c.sel)
          return (
            <section key={c.tag} data-person={c.tag} aria-labelledby={`chart-${c.tag}`}>
              <h2 id={`chart-${c.tag}`} className="t-chapter">Person {c.tag}</h2>
              <p className={`t-note ${styles.set}`}>{castLine(c.form)}</p>
              <FrameControl
                frame={c.frame}
                onFrameChange={c.setFrame}
                ayanamsa={dms(c.data.ayanamsa)}
                label={`Turn the zodiac for person ${c.tag}`}
                title={sel?.name}
                notes={sel ? { tropical: degreeStr(sel, 'tropical'), sidereal: degreeStr(sel, 'sidereal') } : null}
              />
              <div className={styles.wheel}>
                <FrameShiftWheel data={c.data} frame={c.frame} selected={c.sel} onSelect={c.setSel} size={0.4} />
              </div>
              {/* Both frames, whichever way the ring is turned. */}
              <table className={styles.three}>
                <thead><tr><th><span className="sr-only">Placement</span></th><th className="t-chart">TROPICAL</th><th className="t-chart">SIDEREAL</th></tr></thead>
                <tbody>
                  {['sun', 'moon', 'asc'].map(id => rows.find(r => r.id === id)).map(r => r && (
                    <tr key={r.id}>
                      <th scope="row"><Glyph name={r.id} size={20} /> {r.name}</th>
                      <td className="t-degree">{posStr(r, 'tropical')}</td>
                      <td className={`t-degree ${r.flip ? styles.changed : ''}`}>{posStr(r, 'sidereal')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )
        })}
      </div>

      <div className={styles.columns}>
        <SynastryAspectsPanel data={synastryData} />
        <SynastryReadingPanel synastryData={synastryData} />
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.line} onClick={() => window.print()}>Save as PDF</button>
        <button type="button" className={styles.line} onClick={reset}>Read two other people</button>
      </div>
    </main>
  )
}
