'use client'
// SkySplit: the sky beside the text. The sky holds still while the text
// scrolls, and turns to whatever placement is being read: any element in the
// text with `data-at="sun"` or `data-at="mars venus"` is a passage about those.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import type { Frame } from '@/lib/plain-place'
import { captionFor, passageAt, viewFor } from '@/lib/reading-focus'
import type { ReadoutRow } from '@/lib/readout'
import { SMALL_FROM } from '@/lib/sky-wheel/engine'
import type { Framing } from '@/lib/sky-wheel/views'
import FrameTurn from './FrameTurn'
import SkyStage from './SkyStage'
import styles from './axis.module.css'

const media = `(max-width: ${SMALL_FROM}px)`
const watchSmall = (f: () => void) => { const m = window.matchMedia(media); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }
/** One column: the sky sits on top of the text instead of beside it. */
export const useSmall = () => useSyncExternalStore(watchSmall, () => window.matchMedia(media).matches, () => false)

interface Props {
  /** Absent until it has loaded: the sky's place is kept. */
  data: DualChartData | null
  rows: readonly ReadoutRow[]
  frame: Frame
  onFrame: (f: Frame) => void
  /** `read` follows the text. `form` stands back, and on a phone is a short
   *  band. `chart` gives the sky the larger side and shows `picked`. */
  kind?: 'read' | 'form' | 'chart'
  /** chart: the placement picked in the table. */
  picked?: string | null
  onPick?: (id: string | null) => void
  /** Which bodies are lit. Absent: all. */
  lit?: readonly string[] | null
  /** A second person's chart. A passage about the two of them adds
   *  `data-with="mars"` (theirs) and `data-tie="sun mars"` (the line). */
  guest?: DualChartData | null
  /** Over the ring's middle, when no placement is in view. */
  title?: string
  children: ReactNode
}

export default function SkySplit({ data, rows, frame, onFrame, kind = 'read', picked = null, onPick, lit, guest = null, title = '', children }: Props) {
  const sky = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const small = useSmall()
  const [at, setAt] = useState('')
  const [pair, setPair] = useState('')

  const follow = useCallback(() => {
    const root = text.current
    if (!root || root.offsetParent === null) return   // a hidden tab
    const passages = Array.from(root.querySelectorAll<HTMLElement>('[data-at]'))
    if (!passages.length) return
    const top = small ? Math.max(0, sky.current?.getBoundingClientRect().bottom ?? 0) : 0
    const atFoot = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 6
    const i = passageAt(passages.map(e => e.getBoundingClientRect().top), top + (window.innerHeight - top) * (small ? .42 : .5), atFoot && window.scrollY > 40)
    passages.forEach((e, n) => { if (n === i) e.dataset.now = ''; else delete e.dataset.now })
    setAt(passages[i]?.dataset.at ?? '')
    setPair(passages[i]?.dataset.with ? `${passages[i].dataset.with}|${passages[i].dataset.tie ?? ''}` : '')
  }, [small])

  useEffect(() => {
    if (kind !== 'read') return
    let raf = 0
    const soon = () => { raf ||= requestAnimationFrame(() => { raf = 0; follow() }) }
    soon()
    window.addEventListener('scroll', soon, { passive: true })
    window.addEventListener('resize', soon)
    // Text arriving, a card opening, a tab shown.
    const ro = new ResizeObserver(soon)
    if (text.current) ro.observe(text.current)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', soon); window.removeEventListener('resize', soon); ro.disconnect() }
  }, [kind, follow])

  const ids = useMemo(() => {
    if (guest) return []   // the two charts are only comparable whole
    const wanted = kind === 'chart' ? (picked ? [picked] : []) : kind === 'read' ? at.split(' ').filter(Boolean) : []
    return wanted.filter(id => rows.some(r => r.id === id))
  }, [kind, picked, at, rows, guest])

  const [theirs, tie] = pair ? pair.split('|').map(s => s.split(' ').filter(Boolean)) : [null, null]
  const mine = guest && at ? at.split(' ') : lit
  const view: Framing = ids.length ? viewFor(ids) : { kind: kind === 'form' ? 'banner' : kind === 'chart' ? 'chart' : 'beside' }
  const cap = captionFor(rows, ids, small)
  const label = `A map of the stars inside a copper zodiac ring, set to ${frame === 'sidereal' ? 'Sidereal' : 'Tropical'}. `
    + (ids.length ? `${cap.name}: ${cap.tropical.split('\n').join(' and ')} Tropical, ${cap.sidereal.split('\n').join(' and ')} Sidereal.` : 'It shows every placement in the chart.')

  return (
    <div className={kind === 'chart' ? `${styles.split} ${styles.big}` : styles.split}>
      <div ref={sky} className={`${styles.sky} ${kind === 'form' ? styles.skyForm : kind === 'chart' && ids.length ? styles.skyClose : ''}`}>
        <FrameTurn frame={frame} onFrame={onFrame} tropical={cap.tropical} sidereal={cap.sidereal} name={cap.name || title} />
        {data && <SkyStage data={data} frame={frame} view={view} focus={ids} lit={mine} guest={guest} theirs={theirs} tie={tie?.length === 2 ? [tie[0], tie[1]] : null} label={label} onPick={onPick} />}
      </div>
      <div className={styles.txt} ref={text}>{children}</div>
    </div>
  )
}
