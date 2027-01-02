'use client'
/* ============================================================
   FrameShiftWheel — the copper zodiac wheel (DOCTRINE.md:
   FRAME-SHIFT WHEEL). One sky; the ring turns by the live
   Lahiri ayanamsa between the Tropical and Sidereal frames.
   The rotation IS the divergence.

   • Frame, selection and view are CONTROLLED by the parent.
   • `view="whole"` shows the instrument; `view="body"` moves
     the camera to `focus`: one body, or two and the sky between
     them. That is how the reading takes the eye to what it is
     about.
   • `view="rise"` is the home page's: the ring far larger than
     the screen, with `focus` lit in front of it.
   • The planets and their aspects are frame-invariant and never
     move. The offset arc is always drawn on the whole wheel, so
     the offset stays legible in the static state too.
   • No birth time: no horizon, angles or houses, and 0° Aries
     sits at the left.

   The drawing is lib/sky/engine.ts, on a canvas made in the
   browser; the server renders the labelled box.
   ============================================================ */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { aspectsOf, inAspect, skyChartFrom, type SkyAspect } from '@/lib/sky/chart'
import { Sky, type Shot } from '@/lib/sky/engine'
import styles from './FrameShiftWheel.module.css'

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

interface FrameShiftWheelProps {
  data: DualChartData
  frame: 'tropical' | 'sidereal'
  /** Selected body id (readout row id), controlled by the page. */
  selected?: string | null
  /** Called with the tapped id; null clears. Omit for a wheel that is only looked at. */
  onSelect?: (id: string | null) => void
  view?: 'whole' | 'body' | 'rise'
  /** What a close-up is about: one or two body ids. */
  focus?: readonly string[]
  /** The whole wheel's radius, as a share of the box's smaller side. */
  size?: number
  /** Its centre, as shares of the box. */
  x?: number
  y?: number
  /** Turn of the whole view, radians. */
  tilt?: number
  houses?: boolean
  aspects?: boolean
  glyphs?: boolean
  offset?: boolean
  className?: string
}

const NONE: readonly string[] = []
const NO_LINKS: readonly SkyAspect[] = []

export default function FrameShiftWheel({
  data, frame, selected = null, onSelect, view = 'whole', focus = NONE,
  size = 0.42, x = 0.5, y = 0.5, tilt = 0, houses = true, aspects = true, glyphs = true, offset = true, className,
}: FrameShiftWheelProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const skyRef = useRef<Sky | null>(null)
  const chart = useMemo(() => skyChartFrom(data), [data])
  const band = frame === 'sidereal' ? 1 : 0

  const focusKey = focus.join()
  const { shot, lit, links } = useMemo(() => {
    const known = (id: string) => (id === 'asc' || id === 'mc' ? chart[id] != null : chart.bodies.some(b => b.id === id))
    const near = focusKey.split(',').filter(id => id && known(id)).slice(0, 2)
    if (view === 'rise' && near.length) return { shot: (sky: Sky): Shot => sky.riseShot(near[0]), lit: near, links: NO_LINKS }
    if (view === 'body' && near.length) {
      const [a, b] = near
      return {
        shot: (sky: Sky): Shot => (b ? sky.pairShot(a, b) : sky.bodyShot(a)),
        lit: near,
        // A line is drawn between two bodies only where the chart has an aspect.
        links: b && inAspect(chart, a, b) ? chart.aspects.filter(([p, q]) => (p === a && q === b) || (p === b && q === a)) : NO_LINKS,
      }
    }
    return {
      shot: (): Shot => Sky.whole({ size, x, y, tilt, houses, aspects, offset }),
      lit: selected && known(selected) ? [selected] : NONE,
      links: selected ? aspectsOf(chart, selected) : NO_LINKS,
    }
  }, [chart, view, focusKey, selected, size, x, y, tilt, houses, aspects, offset])
  const close = view === 'body' && lit.length > 0

  // One engine per mounted wheel. It is given its first position here, so the
  // first frame drawn is already the right one.
  const first = useRef(true)
  useBrowserLayoutEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.className = styles.canvas
    canvas.setAttribute('aria-hidden', 'true')
    const sky = skyRef.current = new Sky(canvas, chart)
    sky.mount(boxRef.current!)
    first.current = true
    return () => { sky.destroy(); skyRef.current = null }
    // A new chart is loaded into the same engine below.
  }, [])

  const loaded = useRef(chart)
  useEffect(() => {
    const sky = skyRef.current
    if (!sky) return
    const fresh = first.current || loaded.current !== chart
    if (loaded.current !== chart) { sky.load(chart); loaded.current = chart }
    first.current = false
    sky.close = close
    sky.showGlyphs = glyphs
    sky.keepGlyphs = view === 'rise'
    sky.aim(shot(sky), fresh)
    sky.set({ focus: lit, links, band }, fresh)
  }, [chart, shot, lit, links, close, glyphs, band, view])

  // The saved copy always carries the whole instrument, whatever the camera
  // was looking at (DOCTRINE.md: PRINT SURFACE).
  useEffect(() => {
    const before = () => {
      const sky = skyRef.current
      if (!sky) return
      sky.close = false
      sky.forPaper(getComputedStyle(document.documentElement).getPropertyValue('--void').trim())
      sky.aim(Sky.whole({ size: 0.42, houses: true, aspects: true, offset: true }), true)
      sky.set({ focus: [], links: [], band }, true)
    }
    const after = () => {
      const sky = skyRef.current
      if (!sky) return
      sky.close = close
      sky.forPaper('')
      sky.aim(shot(sky), true)
      sky.set({ focus: lit, links, band }, true)
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after) }
  }, [shot, close, lit, links, band])

  const at = (e: React.MouseEvent) => {
    const r = boxRef.current!.getBoundingClientRect()
    return skyRef.current?.hit(e.clientX - r.left, e.clientY - r.top) ?? null
  }

  return (
    // The readout is the keyboard's way in: every body here is a row there.
    <div
      ref={boxRef}
      className={`${styles.wheel} ${className ?? ''}`}
      role="img"
      aria-label={`Frame-shift chart wheel: a map of the stars inside a copper zodiac ring, set to ${band ? 'Sidereal' : 'Tropical'}. Every position on it is in the table of placements.`}
      onClick={onSelect && (e => { const id = at(e); onSelect(id && id !== selected ? id : null) })}
      onMouseMove={onSelect && (e => { e.currentTarget.style.cursor = at(e) ? 'pointer' : '' })}
    />
  )
}
