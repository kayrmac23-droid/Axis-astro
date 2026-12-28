'use client'
// SkyStage: one canvas of sky. The page says where to look and what is being
// read; lib/sky-wheel draws it and flies between views. It fills its parent.
import { useEffect, useMemo, useRef, type MouseEvent } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import type { Frame } from '@/lib/plain-place'
import { SkyWheel, type Framing } from '@/lib/sky-wheel/engine'
import { buildSkyModel } from '@/lib/sky-wheel/geometry'
import { paletteOf } from '@/lib/sky-wheel/palette'
import styles from './axis.module.css'

interface Props {
  data: DualChartData
  frame: Frame
  view: Framing
  /** The placements picked out. Two of them are joined by a line. */
  focus?: readonly string[]
  /** Which bodies are lit. Absent: all of them. */
  lit?: readonly string[] | null
  /** A second person's chart, and what is said of the two. */
  guest?: DualChartData | null
  theirs?: readonly string[] | null
  tie?: readonly [string, string] | null
  label: string
  /** A body was clicked, or the empty sky (null). */
  onPick?: (id: string | null) => void
  className?: string
}

const NONE: readonly string[] = []

export default function SkyStage({ data, frame, view, focus = NONE, lit = null, guest = null, theirs = null, tie = null, label, onPick, className }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const wheel = useRef<SkyWheel | null>(null)
  const model = useMemo(() => buildSkyModel(data), [data])
  const second = useMemo(() => guest && buildSkyModel(guest), [guest])
  const now = useRef({ frame, view, focus, lit, theirs, tie, second })
  useEffect(() => { now.current = { frame, view, focus, lit, theirs, tie, second } })

  const show = (w: SkyWheel, instant = false) => {
    const { view: v, focus: f, lit: l, theirs: t, tie: k } = now.current
    w.aim(v, instant)
    w.attend({ focus: f, link: f.length === 2 ? [f[0], f[1]] : null, lit: l, theirs: t, tie: k }, instant)
  }

  useEffect(() => {
    const el = box.current, cv = canvas.current
    if (!el || !cv || !cv.getContext('2d')) return
    const w = new SkyWheel(cv, model, paletteOf(cv))
    wheel.current = w
    const fit = () => w.resize(el.clientWidth, el.clientHeight)
    w.aim(now.current.view, true)
    fit()
    w.setFrame(now.current.frame, true)
    w.seat(now.current.second)
    show(w, true)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => { ro.disconnect(); w.destroy(); wheel.current = null }
  }, [model])

  useEffect(() => { wheel.current?.setFrame(frame) }, [frame])
  useEffect(() => { wheel.current?.seat(second) }, [second])
  // By value: a parent may build the same view afresh on every render.
  const key = JSON.stringify([view, focus, lit, theirs, tie])
  useEffect(() => { if (wheel.current) show(wheel.current) }, [key])

  const at = (e: MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return wheel.current?.hit(e.clientX - r.left, e.clientY - r.top) ?? null
  }

  return (
    <div className={className ? `${styles.slot} ${className}` : styles.slot} ref={box}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onClick={onPick && (e => onPick(at(e)))}
        onMouseMove={onPick && (e => { e.currentTarget.style.cursor = at(e) ? 'pointer' : 'default' })}
      />
    </div>
  )
}
