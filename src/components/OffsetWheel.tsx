'use client'
// OffsetWheel — the astrolabe with no chart on it: the stars, the zodiac ring
// and the offset between the two zero points. The loading screen turns it while
// a chart is cast, and the Method page drives it from the year.
import { useEffect, useRef } from 'react'
import { SkyWheel } from '@/lib/sky-wheel/engine'
import { bareModel } from '@/lib/sky-wheel/geometry'
import { paletteOf } from '@/lib/sky-wheel/palette'

const TYPICAL = 24

interface Props {
  /** Degrees between the two zodiacs. Absent: the ring turns a typical 24° and
   *  no figure is shown, because none is known. */
  ayanamsa?: number
  /** Is the ring at Sidereal (true) or Tropical? A change turns it. */
  turned: boolean
  /** Name the equinox and Spica, the points the two zodiacs are set by. */
  anchors?: boolean
  label: string
  className?: string
}

export default function OffsetWheel({ ayanamsa, turned, anchors = false, label, className }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)
  const wheelRef = useRef<SkyWheel | null>(null)
  const now = useRef({ ayanamsa, turned })
  useEffect(() => { now.current = { ayanamsa, turned } })

  useEffect(() => {
    const el = box.current, cv = cvRef.current
    if (!el || !cv || !cv.getContext('2d')) return
    const deg = now.current.ayanamsa
    const wheel = new SkyWheel(cv, bareModel(deg ?? TYPICAL), paletteOf(cv))
    wheelRef.current = wheel
    const fit = () => wheel.resize(el.clientWidth, el.clientHeight)
    wheel.aim({ kind: anchors ? 'anchors' : deg === undefined ? 'bare' : 'whole' }, true)
    fit()
    wheel.setFrame(now.current.turned ? 'sidereal' : 'tropical', true)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => { ro.disconnect(); wheel.destroy(); wheelRef.current = null }
  }, [anchors])

  useEffect(() => { wheelRef.current?.load(bareModel(ayanamsa ?? TYPICAL)) }, [ayanamsa])
  useEffect(() => { wheelRef.current?.setFrame(turned ? 'sidereal' : 'tropical') }, [turned])

  return (
    <div ref={box} className={className} style={{ position: 'relative' }}>
      <canvas ref={cvRef} role="img" aria-label={label} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', fontFamily: 'var(--font-mono)' }} />
    </div>
  )
}
