'use client'
// The landing page: the sky as it is now with the thesis beside it, one worked
// example from the sample chart, and what a reading is.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { SkyNowData } from '@/app/api/sky-now/route'
import { sourceFor } from '@/lib/chapters'
import type { Frame } from '@/lib/plain-place'
import { dms, type ReadoutRow } from '@/lib/readout'
import FrameTurn from './FrameTurn'
import SkyStage from './SkyStage'
import { Half } from './SourceCard'
import Strip from './Strip'
import { useSkyNow } from './useSkyNow'
import styles from './axis.module.css'

/** The ring turns to Sidereal once, this long after the sky is up. */
const FIRST_TURN_MS = 1500

interface Props {
  /** The sample chart's rows and offset, for the worked example. */
  rows: readonly ReadoutRow[]
  ayanamsa: number
  sun: { tropical?: string; sidereal?: string; together?: string }
  quote: string
}

const skyLabel = (sky: SkyNowData) =>
  `The sky now, over Greenwich. ${new Date(sky.instantUtc).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}, ${new Date(sky.instantUtc).toISOString().slice(11, 13)}:00 UTC.`

export default function Landing({ rows, ayanamsa, sun, quote }: Props) {
  const sky = useSkyNow()
  const [frame, setFrame] = useState<Frame>('tropical')
  const chosen = useRef(false)   // the visitor turned it: the opening turn stands down
  const router = useRouter()

  // The form used to live on this page; keep links to it working.
  useEffect(() => { if (window.location.hash === '#get-reading') router.replace('/cast') }, [router])

  useEffect(() => {
    if (!sky || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => { if (!chosen.current) setFrame('sidereal') }, FIRST_TURN_MS)
    return () => clearTimeout(id)
  }, [sky])

  const source = sourceFor(rows, ['sun'], sun)
  const brief = (f: Frame) => ({ facts: source[f].facts.slice(0, 1), says: source[f].says })

  return (
    <main>
      <section className={styles.hero}>
        {sky && <SkyStage data={sky} frame={frame} view={{ kind: 'hero' }} label={`A map of the stars inside a copper zodiac ring, set to ${frame === 'sidereal' ? 'Sidereal' : 'Tropical'}, with the planets where they are now.`} />}
        <div className={styles.say}>
          <h1><span>Tropical maps the self you construct.</span> <span>Sidereal maps the self you inherit.</span></h1>
          <p className={styles.sub}>Axis casts both charts of your birth and reads how the two live together in you.</p>
          <div className={styles.row}><Link href="/cast" className={styles.btn}>Cast your chart</Link></div>
          <p className={styles.small}>No sign-up. You need your date, time and place of birth.</p>
        </div>
        <div className={styles.heroTurn}>
          <FrameTurn frame={frame} onFrame={f => { chosen.current = true; setFrame(f) }} />
          <p className={styles.skyNow}>{sky ? skyLabel(sky) : ' '}</p>
        </div>
      </section>

      <section className={styles.demo}>
        <div className={styles.demoText}>
          <h2>One Sun, two readings, both yours.</h2>
          <p>{sun.together}</p>
          <p className={styles.small}>From the sample chart. The Sun is in one place. The two charts measure it against zodiacs that sat {dms(ayanamsa)} apart that day.</p>
        </div>
        <div>
          <Half name="TROPICAL" half={brief('tropical')} />
          <Strip rows={rows} bodies={['sun']} ayanamsa={ayanamsa} />
          <Half name="SIDEREAL" half={brief('sidereal')} />
        </div>
      </section>

      <section className={styles.last}>
        <blockquote>“{quote}”</blockquote>
        <p className={styles.small}>From the <Link href="/sample" className={styles.lk}>sample reading</Link>.</p>
        <ul>
          <li><b>One reading of the two together</b>Where one starts a thing and the other finishes it, where they take turns, and where they get in each other’s way.</li>
          <li><b>Each account in full</b>Your whole Tropical account and your whole Sidereal account, whenever you want either one alone.</li>
          <li><b>The chart behind it</b>Every placement in both zodiacs. Pick one and the sky turns to it.</li>
        </ul>
        <Link href="/cast" className={styles.btn}>Cast your chart</Link>
      </section>
    </main>
  )
}
