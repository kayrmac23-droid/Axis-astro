'use client'
// Casting: the planets of the chart that was just computed light one by one,
// then the zodiac turns by its offset. Nothing is staged ahead of the result:
// until the chart arrives the page says only that it is being worked out.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { dms } from '@/lib/readout'
import SkyStage from './SkyStage'
import styles from './axis.module.css'

const LIGHTS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu', 'asc']
const FIRST_LIGHT_MS = 300, LIGHT_EVERY_MS = 130, TURN_MS = 1900, DONE_MS = 4500, STILL_MS = 1200

export default function Casting({ data, onDone }: { data: DualChartData | null; onDone: () => void }) {
  const [lit, setLit] = useState(0)
  const [turned, setTurned] = useState(false)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })

  useEffect(() => {
    if (!data) return
    const ids: ReturnType<typeof setTimeout>[] = []
    const at = (ms: number, f: () => void) => ids.push(setTimeout(f, ms))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      at(0, () => { setLit(LIGHTS.length); setTurned(true) })
      at(STILL_MS, () => done.current())
    } else {
      LIGHTS.forEach((_, i) => at(FIRST_LIGHT_MS + i * LIGHT_EVERY_MS, () => setLit(i + 1)))
      at(TURN_MS, () => setTurned(true))
      at(DONE_MS, () => done.current())
    }
    return () => ids.forEach(clearTimeout)
  }, [data])

  const on = useMemo(() => (turned ? null : LIGHTS.slice(0, lit)), [turned, lit])
  return (
    <section className={styles.casting}>
      {data && <SkyStage data={data} frame={turned ? 'sidereal' : 'tropical'} view={{ kind: 'cast' }} lit={on} label="Your chart, being placed on the sky." />}
      <h1 aria-live="polite">{turned && data ? `Turning the zodiac ${dms(data.ayanamsa)}` : 'Placing the planets'}</h1>
    </section>
  )
}
