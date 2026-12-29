'use client'
/* ============================================================
   FrameShiftWheel — the AXIS wheel: the real sky inside one
   copper zodiac ring. The ring turns by the chart's own Lahiri
   ayanamsa between the Tropical and Sidereal frames and the
   planets do not move with it; the rotation IS the divergence
   (DOCTRINE.md: FRAME-SHIFT WHEEL).

   The drawing is lib/sky-wheel, on a canvas. This component owns
   the canvas, the pointer, the close view and the caption.

   • Frame and selection are controlled by the page, so the frame
     control, the readout rail and the wheel stay in step.
   • The offset arc is always drawn, so the offset reads with no
     motion at all (and under prefers-reduced-motion, where the
     turn is instant).
   • With no birth time there are no angles, houses or horizon,
     and a body the date does not fix shows both its signs.
   • LOOK CLOSER turns the wheel to the selected body and moves in
     until its degree can be read off the scale, at any width.
   ============================================================ */
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { buildReadoutRows, dms, posWords } from '@/lib/readout'
import { SkyWheel } from '@/lib/sky-wheel/engine'
import { buildSkyModel } from '@/lib/sky-wheel/geometry'
import { paletteOf } from '@/lib/sky-wheel/palette'
import styles from './FrameShiftWheel.module.css'

interface FrameShiftWheelProps {
  data: DualChartData
  frame: 'tropical' | 'sidereal'
  /** Selected body id (readout row id), controlled by the page. */
  selected?: string | null
  /** Called with the clicked id; null clears. */
  onSelect?: (id: string | null) => void
  /** Said under the wheel while nothing is selected. */
  prompt?: ReactNode
}

export default function FrameShiftWheel({ data, frame, selected = null, onSelect, prompt = 'Choose a planet to see its aspects.' }: FrameShiftWheelProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wheelRef = useRef<SkyWheel | null>(null)
  const [close, setClose] = useState(false)

  const rows = useMemo(() => buildReadoutRows(data), [data])
  const row = selected ? rows.find(r => r.id === selected) ?? null : null
  // With nothing selected there is nothing to be close to.
  const closeOn = close && row ? row.id : null

  // What the wheel shows now, for the handlers that outlive a render.
  const now = useRef({ frame, selected, closeOn })
  useEffect(() => { now.current = { frame, selected, closeOn } })

  useEffect(() => {
    const stage = stageRef.current, cv = canvasRef.current, c = cv?.getContext('2d')
    if (!stage || !cv || !c) return
    const wheel = new SkyWheel(cv, buildSkyModel(data), paletteOf(cv, c))
    wheelRef.current = wheel
    const fit = () => wheel.resize(stage.clientWidth, stage.clientHeight)
    const show = () => {
      fit()
      wheel.setFrame(now.current.frame, true)
      wheel.select(now.current.selected, true)
      wheel.aim(now.current.closeOn, true)
    }
    show()
    // A canvas prints as the picture it holds, with white wherever it is clear.
    // The kept copy gets the whole wheel, nothing selected, on the page's dark,
    // and at three pixels to one, whatever screen it is saved from.
    const forPrint = () => {
      wheel.resize(stage.clientWidth, stage.clientHeight, 3)
      wheel.select(null, true)
      wheel.aim(null, true)
      c.save()
      c.resetTransform()
      c.globalCompositeOperation = 'destination-over'
      c.fillStyle = getComputedStyle(cv).getPropertyValue('--void').trim()
      c.fillRect(0, 0, cv.width, cv.height)
      c.restore()
    }
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    window.addEventListener('beforeprint', forPrint)
    window.addEventListener('afterprint', show)
    return () => {
      ro.disconnect()
      window.removeEventListener('beforeprint', forPrint)
      window.removeEventListener('afterprint', show)
      wheel.destroy()
      wheelRef.current = null
    }
  }, [data])

  useEffect(() => { wheelRef.current?.setFrame(frame) }, [frame])
  useEffect(() => { wheelRef.current?.select(selected) }, [selected])
  useEffect(() => { wheelRef.current?.aim(closeOn) }, [closeOn])

  const at = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return wheelRef.current?.hit(e.clientX - box.left, e.clientY - box.top) ?? null
  }
  const onClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const id = at(e)
    if (id && id !== selected) onSelect?.(id)
    else if (closeOn) setClose(false)
    else onSelect?.(null)
  }

  const label = 'Frame-shift chart wheel: the real sky inside a zodiac ring that turns between tropical and sidereal alignment.'
    + ` Offset ${dms(data.ayanamsa)}. Now set to ${frame}.`
    + (row ? ` Selected: ${row.name}, tropical ${posWords(row, 'tropical')}, sidereal ${posWords(row, 'sidereal')}.` : '')

  return (
    <div className={styles.root}>
      <div className={styles.stage} ref={stageRef}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          role="img"
          aria-label={label}
          onClick={onClick}
          onMouseMove={e => { e.currentTarget.style.cursor = at(e) ? 'pointer' : closeOn ? 'zoom-out' : 'default' }}
        />
      </div>
      <div className={styles.foot}>
        {/* Both frames, whichever way the ring is turned (CO-VISIBILITY). */}
        <p className={styles.caption} aria-live="polite">
          {row ? (
            <>
              <b>{row.name}</b>
              <span>Tropical <i>{posWords(row, 'tropical')}</i></span>
              <span>Sidereal <i>{posWords(row, 'sidereal')}</i></span>
            </>
          ) : <span>{prompt}</span>}
        </p>
        {row && (
          <button type="button" className={styles.closer} aria-pressed={closeOn !== null} onClick={() => setClose(v => !v)}>
            {closeOn ? 'Whole wheel' : 'Look closer'}
          </button>
        )}
        {row && (
          <p className={styles.key}>
            <span><i className={styles.lineHard} />Conjunction, square, opposition</span>
            <span><i className={styles.lineSoft} />Trine, sextile</span>
          </p>
        )}
      </div>
    </div>
  )
}
