'use client'
/* ============================================================
   The landing. The first screen carries the headline, the real
   wheel close on the Sun as it stands now (Greenwich,
   /api/sky-now), the switch that turns it, and the birth form.
   Tapping another planet brings that one round. Below it, one
   Sun between its two rulers, and where the numbers come from.
   ============================================================ */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import BirthForm from '@/components/BirthForm'
import FrameControl from '@/components/FrameControl'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import Glyph from '@/components/Glyph'
import Plate from '@/components/Plate'
import Rulers from '@/components/Rulers'
import SiteHeader from '@/components/SiteHeader'
import { MONTHS } from '@/lib/cast-line'
import { buildReadoutRows, degreeStr, dms } from '@/lib/readout'
import type { SkyNowData } from '@/app/api/sky-now/route'
import styles from './PreviewLanding.module.css'

interface PreviewLandingProps {
  onSubmit: (formData: Record<string, string>) => void
  loading: boolean
  error: string | null
  onRetry: () => void
  /** The offer to open the last chart this browser cast. */
  resume?: ReactNode
}

// The wheel turns from Tropical to Sidereal once, this long after it first
// comes into view.
const FIRST_SHIFT_MS = 1200

type Frame = 'tropical' | 'sidereal'

/** "The sky over Greenwich on 9 December 2026, 14:00 UTC", from the response. */
function skyLabel(sky: SkyNowData): string {
  const t = new Date(sky.instantUtc)
  return `The sky over Greenwich on ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}, ${String(t.getUTCHours()).padStart(2, '0')}:00 UTC`
}

// A worked example, labelled as one: the Sun of a chart for 2 November 1987,
// Chicago.
const EXAMPLE = { id: 'sun', lon: 219.54, sunLon: 219.54, ayanamsa: 23.68 }

const FACTS = [
  ['Planets', 'VSOP87, checked against NASA’s JPL ephemeris.'],
  ['Moon', 'ELP2000, within ten arcseconds of the JPL position.'],
  ['Offset', 'Lahiri. The two zodiacs coincided around 285 CE and have drifted apart since.'],
  ['Houses and nodes', 'Whole sign houses and the true node, in both charts.'],
] as const

export default function PreviewLanding({ onSubmit, loading, error, onRetry, resume }: PreviewLandingProps) {
  const [sky, setSky] = useState<SkyNowData | null>(null)
  const [frame, setFrame] = useState<Frame>('tropical')
  const [focus, setFocus] = useState('sun')
  const wheelRef = useRef<HTMLDivElement>(null)
  const touched = useRef(false)   // the visitor chose a frame: the opening turn stands down

  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/sky-now', { signal: ctrl.signal })
      .then(r => (r.ok ? (r.json() as Promise<SkyNowData>) : Promise.reject(new Error(String(r.status)))))
      .then(setSky)
      .catch(() => { /* the plate stands empty; the page reads without it */ })
    return () => ctrl.abort()
  }, [])

  // One turn, once. Skipped under prefers-reduced-motion and once the visitor
  // has chosen a frame themselves.
  useEffect(() => {
    if (!sky || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      io.disconnect()
      timer = setTimeout(() => { if (!touched.current) setFrame('sidereal') }, FIRST_SHIFT_MS)
    }, { threshold: 0.4 })
    io.observe(wheelRef.current!)
    return () => { io.disconnect(); clearTimeout(timer) }
  }, [sky])

  const about = useMemo(() => (sky ? buildReadoutRows(sky).find(r => r.id === focus) : undefined), [sky, focus])
  const lit = useMemo(() => [focus], [focus])

  return (
    <>
      <section className={styles.home}>
        <div className={styles.first}>
        <Plate wheel={wheelRef} />
        <SiteHeader variant="home" />

        <div className={styles.say}>
          <h1 className={styles.headline}><span>You have two birth charts.</span> <span>They&rsquo;re both you.</span></h1>
          <p className={`t-standfirst ${styles.standfirst}`}>One is measured by the seasons, the other by the stars. AXIS reads how they live together in you.</p>
          <div className={styles.wheel} ref={wheelRef}>
            {sky && <FrameShiftWheel data={sky} frame={frame} view="rise" focus={lit} selected={focus} onSelect={id => setFocus(id ?? 'sun')} />}
          </div>
          <div className={styles.turn}>
            <FrameControl
              frame={frame}
              onFrameChange={f => { touched.current = true; setFrame(f) }}
              ayanamsa={sky ? dms(sky.ayanamsa) : ''}
              title={about?.name}
              notes={about ? { tropical: degreeStr(about, 'tropical'), sidereal: degreeStr(about, 'sidereal') } : null}
            />
            <p className={styles.skyLabel}>{sky ? skyLabel(sky) : ''}</p>
          </div>
        </div>
        </div>

        <div className={styles.form} id="get-reading">
          {resume}
          <BirthForm onSubmit={onSubmit} loading={loading} layout="row" note="Free to read. No sign-up to start." />
          {error && (
            <p className={styles.failed} role="alert">
              {error} <button type="button" className="ax-link" onClick={onRetry} disabled={loading}>Try again</button>
            </p>
          )}
        </div>
      </section>

      <section className={styles.band}>
        <div className={styles.lede}>
          <h2 className="t-section">One Sun, two readings.</h2>
          <p className="t-body">The planets sit where they sit. What moves is the ring behind them: TROPICAL counts from the March equinox, SIDEREAL from the fixed stars. So one Sun falls in two signs, and each says something true.</p>
          <p className="t-note">An example: someone born on 2 November 1987 in Chicago.</p>
        </div>
        <div className={styles.duo}>
          <div className={styles.account}>
            <h3><span className="t-chart">TROPICAL</span> <span className={`t-degree ${styles.degree}`}><Glyph name="sun" size={17} /> 9°32′ Scorpio</span></h3>
            <p className="t-account">You don&rsquo;t do halfway.</p>
          </div>
          <Rulers {...EXAMPLE} label="The Sun on one strip of sky, between two rulers: 9 degrees Scorpio on the Tropical one, 15 degrees Libra on the Sidereal one." />
          <div className={styles.account}>
            <h3><span className="t-chart">SIDEREAL</span> <span className={`t-degree ${styles.degree}`}><Glyph name="sun" size={17} /> 15°52′ Libra</span></h3>
            <p className="t-account">You don&rsquo;t decide until the scales stop moving.</p>
          </div>
          <div className={styles.both}>
            <h3 className="t-label">Together</h3>
            <p className="t-together">You&rsquo;re the last to say yes and the last to leave.</p>
          </div>
        </div>
      </section>

      <section className={`${styles.band} ${styles.method}`}>
        <div className={styles.lede}>
          <h2 className="t-section">Where the numbers come from.</h2>
          <p className={styles.links}>
            <Link href="/sample" className="ax-link">See a sample chart</Link>
            <Link href="/method" className="ax-link">How it is worked out</Link>
          </p>
        </div>
        <dl className={styles.facts}>
          {FACTS.map(([t, d]) => <div key={t}><dt className="t-label">{t}</dt><dd className="t-body">{d}</dd></div>)}
        </dl>
      </section>
    </>
  )
}
