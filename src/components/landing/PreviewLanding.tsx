'use client'
/* ============================================================
   PreviewLanding — the home page. The headline beside the whole
   wheel on the sky as it is now (Greenwich, /api/sky-now); that
   same sky's positions in both zodiacs; then the birth form.
   (DOCTRINE.md: MOOD, FRAME-SHIFT WHEEL 7. DESIGN.md: Home page.)
   ============================================================ */
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import BirthForm from '@/components/BirthForm'
import FrameControl from '@/components/FrameControl'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { buildReadoutRows, dms, posWords, signChangeLine } from '@/lib/readout'
import { MONTHS } from '@/lib/cast-line'
import type { SkyNowData } from '@/app/api/sky-now/route'
import styles from './PreviewLanding.module.css'

interface PreviewLandingProps {
  onSubmit: (formData: Record<string, string>) => void
  loading: boolean
  error: string | null
  onRetry: () => void
}

type Day = { y: number; m: number; d: number }

// The server render and the first client render must agree, so both paint a
// fixed day; after mount the offset moves to the visitor's own day.
const FIRST_PAINT: Day = { y: 2026, m: 7, d: 2 }

// The ring turns from Tropical to Sidereal once, this long after it first
// comes into view.
const FIRST_SHIFT_MS = 1200

type Frame = 'tropical' | 'sidereal'

// The seven planets both techniques read. The table is a taste of the readout.
const SHOWN = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn']

// "29 December 2026, 14:00 UTC", read from the response.
function skyTime(sky: SkyNowData): string {
  const t = new Date(sky.instantUtc)
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}, ${String(t.getUTCHours()).padStart(2, '0')}:00 UTC`
}

export default function PreviewLanding({ onSubmit, loading, error, onRetry }: PreviewLandingProps) {
  const [today, setToday] = useState<Day>(FIRST_PAINT)
  useEffect(() => {
    const id = setTimeout(() => {
      const now = new Date()
      setToday({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() })
    }, 0)
    return () => clearTimeout(id)
  }, [])

  const [sky, setSky] = useState<SkyNowData | null>(null)
  const [frame, setFrame] = useState<Frame>('tropical')
  const [selected, setSelected] = useState<string | null>(null)
  const wheelRef = useRef<HTMLDivElement>(null)
  const touched = useRef(false)   // the visitor chose a frame: the opening turn stands down

  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/sky-now', { signal: ctrl.signal })
      .then(r => (r.ok ? (r.json() as Promise<SkyNowData>) : Promise.reject(new Error(String(r.status)))))
      .then(setSky)
      .catch(() => { /* the box stays reserved and empty; the page reads without it */ })
    return () => ctrl.abort()
  }, [])

  // One turn, once. Skipped under prefers-reduced-motion and once the visitor
  // has chosen a frame themselves.
  useEffect(() => {
    if (!sky || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = wheelRef.current
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = () => {
      timer = setTimeout(() => { if (!touched.current) setFrame('sidereal') }, FIRST_SHIFT_MS)
    }
    if (!box || typeof IntersectionObserver === 'undefined') { start(); return () => clearTimeout(timer) }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); start() }
    }, { threshold: 0.4 })
    io.observe(box)
    return () => { io.disconnect(); clearTimeout(timer) }
  }, [sky])

  // Same formula as the chart, the dossier and the footer (lib/ayanamsa.ts).
  const offset = dms(sky ? sky.ayanamsa : lahiriAyanamsaForDate(today.y, today.m, today.d))
  const rows = useMemo(() => (sky ? buildReadoutRows(sky).filter(r => SHOWN.includes(r.id)) : []), [sky])

  return (
    <div className={styles.root}>
      <section id="axis-hero" className={styles.hero}>
        <div>
          <h1 className={styles.headline}>
            <span>Tropical maps the self you construct.</span>{' '}
            <span>Sidereal maps the self you inherit.</span>
          </h1>
          <p className={styles.lede}>
            AXIS casts both charts of your birth and reads how the two live together in you.
          </p>
          <div className={styles.actions}>
            <Link href="#get-reading" className={styles.primary}>Cast your chart</Link>
            <Link href="/sample" className={styles.link}>See a sample</Link>
          </div>
          <p className={styles.terms}>Free. No sign-up.</p>
        </div>

        <div className={styles.instrument}>
          <FrameControl
            frame={frame}
            onFrameChange={f => { touched.current = true; setFrame(f) }}
            ayanamsa={offset}
          />
          <div ref={wheelRef}>
            {sky ? (
              <FrameShiftWheel
                data={sky}
                frame={frame}
                selected={selected}
                onSelect={setSelected}
                prompt={`The sky over Greenwich, ${skyTime(sky)}.`}
              />
            ) : <div className={styles.wheelHold} />}
          </div>
        </div>
      </section>

      <section className={styles.two}>
        <div className={styles.twoCopy}>
          <h2>One sky, two zodiacs</h2>
          <p>
            Both zodiacs have the same twelve signs. They disagree about where the first one starts, and
            today the two starting points are <span className={styles.figure}>{offset}</span> apart. The planets
            stay where they are; the signs behind them move.
          </p>
          <p>
            So most people have two charts that share a sky and disagree about its signs. AXIS keeps both.
            It reads each in its own tradition, then reads what happens between them.
          </p>
          <Link href="/method" className={styles.link}>How it works</Link>
        </div>

        <div>
          <div className={styles.zodiacs}>
            <div>
              <h3 className={styles.zodiac}>TROPICAL</h3>
              <p>Starts at the spring equinox. Read with psychological astrology: identity, relationships, how you think, what you defend.</p>
            </div>
            <div>
              <h3 className={styles.zodiac}>SIDEREAL</h3>
              <p>Starts from the fixed stars. Read with Jyotish: the condition of each planet, the parts of life it governs, and the period you are in.</p>
            </div>
          </div>
          {rows.length > 0 && (
            <table className={styles.sky}>
              <caption>
                The sky today, in both. {signChangeLine(rows, 'these')}
              </caption>
              <thead className="ax-sr">
                <tr><th>Planet</th><th>Tropical</th><th>Sidereal</th></tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <th scope="row"><span className={styles.glyph}>{r.glyph}</span>{r.name}</th>
                    <td>{posWords(r, 'tropical')}</td>
                    <td className={r.flip ? styles.changed : undefined}>{posWords(r, 'sidereal')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section id="get-reading" className={styles.cast}>
        <div className={styles.castCopy}>
          <h2>Cast your chart</h2>
          <p>
            Your date, time and place of birth fix one moment and one horizon. Both charts are cast from it.
          </p>
          <p>
            The time matters most. It sets your Ascendant and all twelve houses, so use the one on your
            birth certificate if you can find it.
          </p>
        </div>
        <div>
          <BirthForm onSubmit={onSubmit} loading={loading} submitLabel="Cast your chart" />
          {error && (
            <div className={styles.error} role="alert">
              <p>{error}</p>
              <button type="button" className={styles.link} onClick={onRetry} disabled={loading}>Try again</button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
