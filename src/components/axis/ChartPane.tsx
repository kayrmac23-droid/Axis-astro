'use client'
// The chart: the sky on the larger side, every placement in both frames beside
// it, and, for the one that is picked, where the camera goes and what is said.
import { useRef, useState, type ReactNode } from 'react'
import { bodyName, plainHouse, plainPlace, READ_BODIES, signShifts, type Frame } from '@/lib/plain-place'
import { dms } from '@/lib/readout'
import BodyGlyph from './BodyGlyph'
import SkySplit, { useSmall } from './SkySplit'
import type { ChartProps } from './SourceCard'
import styles from './axis.module.css'

const NUMBERS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const SHORT: Record<string, string> = { asc: 'Rising', rahu: 'N. node' }

interface Props extends ChartProps {
  frame: Frame
  whose?: 'your' | 'their'
  onFrame: (f: Frame) => void
  /** What opens under the picked placement. */
  detail?: (id: string) => ReactNode
  /** Under the table. */
  children?: ReactNode
}

export default function ChartPane({ data, rows, frame, onFrame, whose = 'your', detail, children }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const small = useSmall()
  const table = useRef<HTMLDivElement>(null)
  const shown = READ_BODIES.map(id => rows.find(r => r.id === id)).filter(r => !!r)
  const { changed, of } = signShifts(rows)
  const noTime = shown.every(r => r.id !== 'asc')

  const pick = (id: string | null) => {
    const next = id === picked || !shown.some(r => r.id === id) ? null : id
    setPicked(next)
    if (!next || !small) return
    // The sky grows to sit over the list; keep the row that was tapped in view.
    requestAnimationFrame(() => {
      const row = table.current?.querySelector<HTMLElement>(`[data-body="${next}"]`)
      const sky = table.current?.closest(`.${styles.split}`)?.querySelector<HTMLElement>(`.${styles.sky}`)
      if (row && sky) window.scrollBy(0, row.getBoundingClientRect().top - sky.offsetHeight - 12)
    })
  }

  return (
    <SkySplit data={data} rows={rows} frame={frame} onFrame={onFrame} kind="chart" picked={picked} onPick={pick}>
      <h1>{NUMBERS[changed]} of {of === shown.length ? whose : 'the'} {NUMBERS[of].toLowerCase()} placements {of === shown.length ? '' : `${whose} birth date fixes `}change{changed === 1 ? 's' : ''} sign.</h1>
      <p className={styles.screen}>Pick one and the sky turns to it. <button type="button" className={styles.lk} onClick={() => { setPicked(null); if (small) window.scrollTo({ top: 0 }) }}>See the whole wheel</button></p>
      <div className={styles.rows} ref={table}>
        <div className={styles.rowHead}><span /><span>Tropical</span><span>Sidereal</span></div>
        {shown.map(r => (
          <div key={r.id}>
            <button type="button" className={styles.pr} data-body={r.id} aria-pressed={picked === r.id} onClick={() => pick(r.id)}>
              <span><BodyGlyph id={r.id} />{SHORT[r.id] ?? bodyName(r.id)}</span>
              <span className={styles.deg}>{plainPlace(r, 'tropical')}<small>{plainHouse(r, 'tropical')}</small></span>
              <span className={r.flip ? `${styles.deg} ${styles.changed}` : styles.deg}>{plainPlace(r, 'sidereal')}<small>{plainHouse(r, 'sidereal')}</small></span>
            </button>
            {picked === r.id && detail?.(r.id)}
          </div>
        ))}
      </div>
      <p className={styles.small} style={{ marginTop: 16 }}>
        Violet marks a sign that changes. Tropical starts from the March equinox. Sidereal starts from the stars, set so that Spica
        marks the start of Libra. They sit {dms(data.ayanamsa)} apart in this chart (Lahiri).
        {noTime ? ' Without a birth time there is no rising sign and there are no houses.' : ' Houses are whole sign.'}
      </p>
      {children}
    </SkySplit>
  )
}
