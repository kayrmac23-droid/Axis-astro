'use client'
/* ============================================================
   AstrolabeWheel — the frame-shift wheel, painted: a real star
   map inside one copper zodiac ring. The drawing is
   lib/sky-wheel; this component owns the canvas, the pointer,
   the close view and the caption.

   Same contract as the etched wheel it replaces: frame and
   selection are controlled by the page, `deltaRef` receives the
   live offset, and with no birth time there are no angles,
   houses or horizon.

   The close view does the job EXPAND WHEEL did. It turns the
   wheel to the selected body and moves in until every mark on
   the scale can be read, at any width.
   ============================================================ */
import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { buildReadoutRows, dms, posStr } from '@/lib/readout'
import { SkyWheel } from '@/lib/sky-wheel/engine'
import { buildSkyModel } from '@/lib/sky-wheel/geometry'
import { paletteOf } from '@/lib/sky-wheel/palette'
import styles from './AstrolabeWheel.module.css'

interface AstrolabeWheelProps {
  data: DualChartData
  frame: 'tropical' | 'sidereal'
  selected?: string | null
  onSelect?: (id: string | null) => void
  deltaRef?: RefObject<HTMLSpanElement>
  placing: 'chart' | 'hero'
}

export default function AstrolabeWheel({ data, frame, selected = null, onSelect, deltaRef, placing }: AstrolabeWheelProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wheelRef = useRef<SkyWheel | null>(null)
  const [close, setClose] = useState(false)
  const hero = placing === 'hero'

  const rows = useMemo(() => buildReadoutRows(data), [data])
  const row = selected ? rows.find(r => r.id === selected) ?? null : null
  // With nothing selected there is nothing to be close to.
  const isClose = close && row !== null

  // What the wheel should show when it is built, read by the build effect.
  const now = useRef({ frame, selected })
  useEffect(() => { now.current = { frame, selected } })

  useEffect(() => {
    const stage = stageRef.current, cv = canvasRef.current
    if (!stage || !cv || !cv.getContext('2d')) return
    const wheel = new SkyWheel(cv, buildSkyModel(data), paletteOf(cv))
    wheelRef.current = wheel
    wheel.onOffset = deg => { if (deltaRef?.current) deltaRef.current.textContent = dms(deg) }
    const fit = () => wheel.resize(stage.clientWidth, stage.clientHeight)
    wheel.aim({ kind: hero ? 'hero' : 'whole' }, true)
    fit()
    wheel.setFrame(now.current.frame, true)
    wheel.select(now.current.selected, true)
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => { ro.disconnect(); wheel.destroy(); wheelRef.current = null }
  }, [data, hero, deltaRef])

  useEffect(() => { wheelRef.current?.setFrame(frame) }, [frame])
  useEffect(() => { wheelRef.current?.select(selected) }, [selected])
  useEffect(() => {
    wheelRef.current?.aim(isClose && selected ? { kind: 'body', id: selected } : { kind: hero ? 'hero' : 'whole' })
  }, [isClose, selected, hero])

  const at = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return wheelRef.current?.hit(e.clientX - box.left, e.clientY - box.top) ?? null
  }
  const onClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const id = at(e)
    if (id && id !== selected) onSelect?.(id)
    else if (isClose) setClose(false)
    else onSelect?.(null)
  }

  const label = 'Frame-shift chart wheel: one sky with real stars, inside a zodiac ring that rotates between tropical and sidereal alignment.'
    + ` Offset ${dms(data.ayanamsa)}. Now set to ${frame}.`
    + (row ? ` Selected: ${row.name}, tropical ${posStr(row, 'tropical')}, sidereal ${posStr(row, 'sidereal')}.` : '')

  return (
    <div className={hero ? styles.hero : styles.root}>
      <div className={styles.stage} ref={stageRef}>
        <canvas
          ref={canvasRef}
          className={isClose ? `${styles.canvas} ${styles.canvasClose}` : styles.canvas}
          role="img"
          aria-label={label}
          onClick={onClick}
          onMouseMove={e => { e.currentTarget.style.cursor = at(e) ? 'pointer' : isClose ? 'zoom-out' : 'default' }}
        />
      </div>
      {!hero && (
        <div className={styles.foot}>
          {/* Both frames, whichever way the ring is turned (CO-VISIBILITY). */}
          <p className={styles.caption} aria-live="polite">
            {row ? (
              <>
                <b>{row.name}</b>
                <span>TROPICAL {posStr(row, 'tropical')}</span>
                <span>SIDEREAL {posStr(row, 'sidereal')}</span>
              </>
            ) : <span>SELECT A BODY TO ISOLATE ITS ASPECTS</span>}
          </p>
          {row && (
            <button type="button" className={styles.closer} aria-pressed={isClose} onClick={() => setClose(v => !v)}>
              {isClose ? 'WHOLE WHEEL' : 'LOOK CLOSER'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
