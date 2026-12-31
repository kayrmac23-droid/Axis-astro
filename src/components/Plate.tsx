'use client'
// The turned-copper plate the wheel is set in. Decoration: hidden from
// assistive tech and from the saved copy, and --plate-strength: 0 removes it.
import { useEffect, useRef } from 'react'
import { drawPlate, grainTile } from '@/lib/sky/plate'
import { rgb } from '@/lib/sky/paint'
import styles from './Plate.module.css'

interface PlateProps {
  /** Matches the wheel it surrounds. */
  size: number
  x: number
  y: number
  /** On a phone the wheel sits elsewhere: its own centre in pixels from the top. */
  phone?: { size: number; x: number; yPx: number; boxPx: number }
}

export default function Plate({ size, x, y, phone }: PlateProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const grain = useRef<HTMLDivElement>(null)
  const { size: ps, x: px, yPx, boxPx } = phone ?? { size, x, yPx: 0, boxPx: 0 }
  useEffect(() => {
    const cv = ref.current!, box = cv.parentElement!
    const draw = () => {
      const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, devicePixelRatio || 1)
      if (!w || !h) return
      const cs = getComputedStyle(box), n = (v: string) => { const f = parseFloat(cs.getPropertyValue(v)); return Number.isFinite(f) ? f : 1 }
      grain.current!.style.backgroundImage = grainTile()
      grain.current!.style.opacity = String(Math.min(1, n('--grain-strength')))
      cv.width = w * d; cv.height = h * d
      const c = cv.getContext('2d')!, strength = n('--plate-strength')
      if (strength <= 0) return
      c.setTransform(d, 0, 0, d, 0, 0)
      const small = boxPx > 0 && matchMedia('(max-width: 860px)').matches
      drawPlate(c, w, h, {
        X: (small ? px : x) * w, Y: small ? yPx : y * h,
        radius: small ? Math.min(w, boxPx) * ps : Math.min(w, h) * size,
        strength, rgb: rgb(cs.getPropertyValue('--copper').trim() || '#cb6a43').join(),
      })
    }
    const ro = new ResizeObserver(draw)
    ro.observe(box)
    return () => ro.disconnect()
  }, [size, x, y, ps, px, yPx, boxPx])
  return (
    <div className={styles.plate} aria-hidden="true">
      <canvas ref={ref} />
      <div ref={grain} className={styles.grain} />
    </div>
  )
}
