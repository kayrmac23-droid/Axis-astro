'use client'
// "Where this comes from": the placements under a chapter, in both frames, with
// the strip of sky between them. The one place a reading shows its technique,
// and only when it is asked for (DOCTRINE: NO SHOWN WORKING).
import { useId, useState } from 'react'
import type { Source, SourceHalf } from '@/lib/chapters'
import type { DualChartData } from '@/lib/astro-calc'
import type { ReadoutRow } from '@/lib/readout'
import BodyGlyph from './BodyGlyph'
import Strip from './Strip'
import styles from './axis.module.css'

export interface ChartProps { data: DualChartData; rows: readonly ReadoutRow[] }

export function Half({ name, half }: { name: string; half: SourceHalf }) {
  return (
    <div className={styles.half}>
      <div><h4>{name}</h4>{half.facts.map(f => <p key={f} className={styles.deg}>{f}</p>)}</div>
      {half.says && <div className={styles.m}>{half.says.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}
    </div>
  )
}

export function SourceBody({ source, data, rows }: { source: Source } & ChartProps) {
  return (
    <div className={styles.card}>
      <Half name="TROPICAL" half={source.tropical} />
      <Strip rows={rows} bodies={source.bodies} ayanamsa={data.ayanamsa} />
      <Half name="SIDEREAL" half={source.sidereal} />
      {source.together && <div className={styles.tog}><h4>Together</h4><p>{source.together}</p></div>}
      {source.notes.map(n => <p key={n} className={styles.fn}>{n}</p>)}
    </div>
  )
}

export default function SourceCard({ source, data, rows }: { source: Source } & ChartProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <button type="button" className={styles.open} aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
        {source.bodies[0] && <BodyGlyph id={source.bodies[0]} />}
        <span><b>Where this comes from</b> {source.label}</span><i aria-hidden="true">+</i>
      </button>
      <div id={id} hidden={!open}>{open && <SourceBody source={source} data={data} rows={rows} />}</div>
    </>
  )
}
