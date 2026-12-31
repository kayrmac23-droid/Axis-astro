'use client'
// Today between the long and the short Vimshottari periods, on two rulers cut
// in years. A picture of the tables below it, so it is hidden from assistive
// tech: every period and date on it is in them.
import { useEffect, useRef } from 'react'
import { drawPeriods, type StripPeriods } from '@/lib/sky/strip'
import { onFontsReady, onSkyReady } from '@/lib/sky/paint'
import styles from './Rulers.module.css'

export default function PeriodRulers({ now, long, short, moonLon, sunLon, ayanamsa }: StripPeriods) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, draw = () => drawPeriods(cv, { now, long, short, moonLon, sunLon, ayanamsa })
    const ro = new ResizeObserver(draw)
    ro.observe(cv)
    const stops = [onFontsReady(draw), onSkyReady(draw)]
    return () => { ro.disconnect(); stops.forEach(stop => stop()) }
  }, [now, long, short, moonLon, sunLon, ayanamsa])
  return <canvas ref={ref} className={styles.rulers} aria-hidden="true" />
}
