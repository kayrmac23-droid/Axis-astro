'use client'
// One strip of sky between the Tropical ruler and the Sidereal ruler.
import { useEffect, useRef } from 'react'
import { drawStrip, type StripBody } from '@/lib/sky/strip'
import { onFontsReady } from '@/lib/sky/paint'
import styles from './Rulers.module.css'

export default function Rulers({ id, lon, sunLon, ayanamsa, label }: StripBody & { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, draw = () => drawStrip(cv, { id, lon, sunLon, ayanamsa })
    const ro = new ResizeObserver(draw)
    ro.observe(cv)
    const stop = onFontsReady(draw)
    return () => { ro.disconnect(); stop() }
  }, [id, lon, sunLon, ayanamsa])
  return <canvas ref={ref} className={styles.rulers} role="img" aria-label={label} />
}
