'use client'
// The thin rings around the home page's wheel, and the grain of its ground. Decoration: hidden
// from assistive tech and from the saved copy, and --plate-strength: 0 removes it.
import { useEffect, useRef, type RefObject } from 'react'
import { drawPlate, grainTile } from '@/lib/sky/plate'
import { rgb } from '@/lib/sky/paint'
import { rise } from '@/lib/sky/rise'
import styles from './Plate.module.css'

/** `wheel` is the box the rising wheel is drawn in: its rings share that centre. */
export default function Plate({ wheel }: { wheel: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const grain = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const cv = ref.current!, box = cv.parentElement!, at = wheel.current!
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
      const o = rise(at.clientWidth, at.clientHeight), p = box.getBoundingClientRect(), q = at.getBoundingClientRect()
      drawPlate(c, { X: o.X + q.left - p.left, Y: o.Y + q.top - p.top, radius: o.R, strength, rgb: rgb(cs.getPropertyValue('--copper').trim() || '#cb6a43').join() })
    }
    const ro = new ResizeObserver(draw)
    ro.observe(box); ro.observe(at)
    return () => ro.disconnect()
  }, [wheel])
  return (
    <div className={styles.plate} aria-hidden="true">
      <canvas ref={ref} />
      <div ref={grain} className={styles.grain} />
    </div>
  )
}
