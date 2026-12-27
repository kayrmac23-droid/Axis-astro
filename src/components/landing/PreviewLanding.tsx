'use client'
/* ============================================================
   PreviewLanding — the AXIS landing view, rebuilt to the
   color-scheme + structural redesign (design_handoff).

   Hero (orientation kicker / thesis H1 / lede with today's
   offset / dual CTAs / ephemeris facts strip) beside the real
   frame-shift wheel on the sky as it is now (Greenwich, from
   /api/sky-now) with its frame toggle, then the "Two maps"
   section, then the real BirthForm wired into the cast
   flow. The global Starfield, SiteHeader and SiteFooter supply
   the chrome; this component owns only the landing body.
   ============================================================ */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import BirthForm from '@/components/BirthForm'
import FrameControl from '@/components/FrameControl'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'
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
// fixed day; after mount the lede moves to the visitor's own day.
const FIRST_PAINT: Day = { y: 2026, m: 7, d: 2 }

// The wheel turns from Tropical to Sidereal once, this long after it first
// comes into view.
const FIRST_SHIFT_MS = 1200

type Frame = 'tropical' | 'sidereal'

// "SKY NOW · GREENWICH · 2026-12-09 14:00 UTC", read from the response.
function skyLabel(sky: SkyNowData): string {
  const iso = new Date(sky.instantUtc).toISOString()
  return `SKY NOW · GREENWICH · ${iso.slice(0, 10)} ${iso.slice(11, 13)}:00 UTC`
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
  // Same formula as the chart, the dossier and the footer (lib/ayanamsa.ts).
  const offsetStr = dms(Math.max(0, lahiriAyanamsaForDate(today.y, today.m, today.d)))

  // ── the wheel: the real instrument on the sky now ──
  const [sky, setSky] = useState<SkyNowData | null>(null)
  const [frame, setFrame] = useState<Frame>('tropical')
  const [selected, setSelected] = useState<string | null>(null)
  const deltaRef = useRef<HTMLSpanElement>(null)
  const wheelRef = useRef<HTMLDivElement>(null)
  const touched = useRef(false)   // the visitor chose a frame: the opening shift stands down

  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/sky-now', { signal: ctrl.signal })
      .then(r => (r.ok ? (r.json() as Promise<SkyNowData>) : Promise.reject(new Error(String(r.status)))))
      .then(setSky)
      .catch(() => { /* the box stays reserved and empty; the page reads without it */ })
    return () => ctrl.abort()
  }, [])

  // One shift, once, ~1.2s after the wheel is first on screen. Skipped under
  // prefers-reduced-motion and once the visitor has chosen a frame themselves.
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

  const chooseFrame = (f: Frame) => { touched.current = true; setFrame(f) }
  const skyOffset = sky ? sky.ayanamsa : lahiriAyanamsaForDate(today.y, today.m, today.d)

  return (
    <div className={styles.root}>
      {/* ======================= HERO ======================= */}
      <section id="axis-hero" className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.kicker}>{'// ORIENTATION'}</div>
          <h1 className={styles.heroTitle}>Tropical maps the self you construct. Sidereal maps the self you inherit.</h1>
          <p className={styles.heroLede}>
            One birth, computed against two zodiacs held <span className={styles.num}>{offsetStr}</span> apart. AXIS never averages them. The divergence is the reading.
          </p>
          <div className={styles.ctas}>
            <Link href="#get-reading" className={`${styles.btn} ${styles.btnSolid}`}>CAST YOUR CHART</Link>
            <Link href="/sample" className={`${styles.btn} ${styles.btnOutline}`}>SAMPLE DOSSIER</Link>
          </div>
          <p className={styles.terms}>FREE · NO SIGN-UP · A 30-MINUTE READ</p>
          <div className={styles.facts}>
            <div className={styles.fact}>
              <div className={styles.factHead}>EPHEMERIS</div>
              <div className={styles.factVal}>VSOP87 · ELP2000<br />≈ JPL DE440</div>
            </div>
            <div className={styles.fact}>
              <div className={styles.factHead}>AYANAMSA</div>
              <div className={styles.factVal}>LAHIRI<br /><span className={styles.factEmph}>ZERO c. 285 CE</span></div>
            </div>
            <div className={`${styles.fact} ${styles.factLast}`}>
              <div className={styles.factHead}>HOUSES · NODE</div>
              <div className={styles.factVal}>WHOLE SIGN<br />TRUE NODE</div>
            </div>
          </div>
        </div>

        <div className={styles.heroRight}>
          <FrameControl
            frame={frame}
            onFrameChange={chooseFrame}
            ayanamsa={dms(skyOffset)}
            delta={dms(frame === 'sidereal' ? skyOffset : 0)}
            deltaRef={deltaRef}
          />
          {/* The box is sized by aspect-ratio, so nothing shifts while the sky
              loads and the wheel builds in the browser. */}
          <div className={styles.wheelbox} ref={wheelRef}>
            {sky && (
              <FrameShiftWheel
                data={sky}
                frame={frame}
                selected={selected}
                onSelect={setSelected}
                deltaRef={deltaRef}
                treatment="stellar"
              />
            )}
          </div>
          <div className={styles.skyLabel}>{sky ? skyLabel(sky) : 'SKY NOW · GREENWICH'}</div>
        </div>
      </section>

      {/* ======================= TWO MAPS ======================= */}
      <section className={styles.twoMapsSection}>
        <div className={styles.twoMapsGrid}>
          <div className={styles.twoMapsCopy}>
            <div className={styles.kicker}>{'// THE TWO MAPS'}</div>
            <h2 className={styles.secH}>Two maps of one life, held side by side.</h2>
            <p className={styles.secLede}>Where a planet holds its sign in both, each frame reads it in its own terms. Where they part, AXIS names the divergence exactly and lets it stand.</p>
          </div>
          <div className={styles.twoMaps}>
            <div className={styles.mapCol}>
              <div className={styles.mapTitle}>TROPICAL</div>
              <div className={styles.mapAnchor}>ANCHOR · EQUINOX</div>
              <p className={styles.mapBody}>Read with psychological astrology: ego structure, relational patterns, cognitive style, the shape of the defences.</p>
            </div>
            <div className={styles.neq}>≠</div>
            <div className={`${styles.mapCol} ${styles.mapColRight}`}>
              <div className={styles.mapTitle}>SIDEREAL</div>
              <div className={styles.mapAnchor}>ANCHOR · FIXED STARS</div>
              <p className={styles.mapBody}>Read with Jyotish: sign status, house lordship, graha drishti, the nakshatras, and the dasha period in effect.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ======================= CALIBRATION (real cast flow) ======================= */}
      <section id="get-reading" className={styles.calibSection}>
        <div className={styles.calibGrid}>
          <div className={styles.calibIntro}>
            <div className={styles.kicker}>{'// CALIBRATION'}</div>
            <h2 className={styles.secH}>Three facts set the instrument.</h2>
            <p className={styles.secLede}>Timezone is resolved from the place; both zodiacs are computed from the same instant. Time accuracy governs the Ascendant, houses and Moon degree — the elements the reading leans on hardest.</p>
            <div className={styles.calibMeta}>NOMINATIM GEOCODE · IANA TZ · DST-AWARE</div>
          </div>
          <div className={styles.calibForm}>
            <BirthForm onSubmit={onSubmit} loading={loading} submitLabel="Cast your chart" />
            {error && (
              <div className={styles.calcError}>
                <p className={styles.calcErrorMsg}>{error}</p>
                <button className={styles.calcRetryBtn} onClick={onRetry} disabled={loading}>Try again</button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
