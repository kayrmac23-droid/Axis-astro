'use client'
// lib/reading-focus.ts
// Where the reader is in the reading, so the wheel can go there with them.
// Every passage carries the bodies it is about (`data-bodies`, set from
// lib/sky/bodies-in-text.ts; empty when it names none) and sits inside a part (`data-part`). The passage
// at the reading line is the current one.
import { useEffect, useRef, type RefObject } from 'react'

export interface ReadingPlace {
  /** Row ids, one or two. Empty for none, or above the first passage: the whole wheel. */
  bodies: string[]
  part: string | null
}

/** The reading line, as a share of the space under whatever is stuck to the top. */
const LINE = 0.42
/** A passage has to stay at the line this long before the wheel sets off, so
 *  a fast scroll does not send it to everything on the way. */
const SETTLE_MS = 140

/** The last passage that starts at or above the line. `tops` are in reading order. */
export function passageAt(tops: readonly number[], line: number): number {
  let lo = 0, hi = tops.length
  while (lo < hi) { const mid = (lo + hi) >> 1; if (tops[mid] <= line) lo = mid + 1; else hi = mid }
  return lo - 1
}

export function useReadingPlace(
  root: RefObject<HTMLElement | null>,
  /** The sky, which on a phone is stuck above the words. */
  sky: RefObject<HTMLElement | null>,
  active: boolean,
  onPlace: (place: ReadingPlace) => void,
) {
  const report = useRef(onPlace)
  useEffect(() => { report.current = onPlace })

  useEffect(() => {
    if (!active) return
    let raf = 0, timer: ReturnType<typeof setTimeout> | undefined, shown: string | null = null, waiting: string | null = null
    const look = () => {
      raf = 0
      const box = root.current
      if (!box) return
      // A collapsed part has no layout, and nobody is reading it.
      const passages = Array.from(box.querySelectorAll<HTMLElement>('[data-bodies]')).filter(el => el.offsetParent !== null)
      const s = sky.current?.getBoundingClientRect()
      const covered = s && s.width > innerWidth * 0.9 ? Math.max(0, s.bottom) : 0
      const at = passageAt(passages.map(el => el.getBoundingClientRect().top), covered + (innerHeight - covered) * LINE)
      const el = at < 0 ? null : passages[at]
      const place = { bodies: el?.dataset.bodies ? el.dataset.bodies.split(',') : [], part: el?.closest<HTMLElement>('[data-part]')?.dataset.part ?? null }
      const key = `${place.part}:${place.bodies}`
      if (key === waiting) return
      clearTimeout(timer)
      waiting = key
      if (key === shown) return
      timer = setTimeout(() => { shown = key; report.current(place) }, SETTLE_MS)
    }
    const soon = () => { if (!raf) raf = requestAnimationFrame(look) }
    // Words arriving, or a part opening, move the passages without a scroll.
    const grew = new ResizeObserver(soon)
    if (root.current) grew.observe(root.current)
    addEventListener('scroll', soon, { passive: true })
    soon()
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); grew.disconnect(); removeEventListener('scroll', soon) }
  }, [root, sky, active])
}
