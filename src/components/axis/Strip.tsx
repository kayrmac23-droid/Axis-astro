'use client'
// Strip: one stretch of sky between two rulers (lib/sky-wheel/strip.ts), for
// the placements a chapter is drawn from.
import { useEffect, useRef } from 'react'
import { bodyName, plainPlace } from '@/lib/plain-place'
import type { ReadoutRow } from '@/lib/readout'
import { drawStrip } from '@/lib/sky-wheel/strip'
import styles from './axis.module.css'

interface Props { rows: readonly ReadoutRow[]; bodies: readonly string[]; ayanamsa: number }

export default function Strip({ rows, bodies, ayanamsa }: Props) {
  const sun = rows.find(r => r.id === 'sun')?.tLon ?? 0
  const ref = useRef<HTMLCanvasElement>(null)
  const shown = bodies.map(id => rows.find(r => r.id === id)).filter((r): r is ReadoutRow => !!r && !r.tRange && !r.sRange)
  const key = shown.map(r => `${r.id}:${r.tLon}`).join()

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const css = getComputedStyle(document.body), mono = getComputedStyle(cv).fontFamily
    const items = key.split(',').filter(Boolean).map(s => { const [id, lon] = s.split(':'); return { id, lon: Number(lon) } })
    let live = true
    const paint = () => { if (live) drawStrip(cv, items, { sun, ayanamsa, serif: css.fontFamily, mono }) }
    const ro = new ResizeObserver(paint)
    ro.observe(cv)
    document.fonts?.ready.then(paint)
    return () => { live = false; ro.disconnect() }
  }, [key, sun, ayanamsa])

  if (!shown.length) return null
  return (
    <canvas
      ref={ref}
      className={styles.strip}
      style={{ fontFamily: 'var(--font-mono)' }}
      role="img"
      aria-label={`The same sky between two rulers: ${shown.map(r => `${bodyName(r.id)} reads ${plainPlace(r, 'tropical')} on the Tropical ruler above and ${plainPlace(r, 'sidereal')} on the Sidereal ruler below`).join('; ')}.`}
    />
  )
}
