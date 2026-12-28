'use client'
// DashaTimeline — the Chart tab's Vimshottari timeline (DOCTRINE.md: DASHA
// TIMELINE). Data only: each period is a lord and two months, past, current and
// future, and no period carries prose. Headed as a Sidereal technique and shown
// in every frame-toggle state; it hides nothing Tropical, and no Tropical
// timeline is drawn beside it. Without a birth time there is no timeline, only
// a notice.
import { useEffect, useMemo, useState } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { computeVimshottariTimeline, type DashaPeriod } from '@/lib/interpretation-engine'
import styles from './DashaTimeline.module.css'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const month = (ms: number) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }

interface Props {
  chartData: DualChartData
  /** The instant "now" is read at; a test can pin it. */
  now?: number
}

function Rows({ periods, current, mark }: { periods: DashaPeriod[]; current: number; mark?: string }) {
  return (
    <tbody>
      {periods.map((p, i) => (
        <tr key={`${p.lord}-${p.startMS}`} className={styles.row} data-current={i === current} aria-current={i === current ? 'true' : undefined}>
          <th scope="row">{p.lord}</th>
          <td>{p.fromBirth ? 'birth' : month(p.startMS)}</td>
          <td>{month(p.endMS)}{i === current && <span className={styles.now}>{mark ? `Now · ${mark}` : 'Now'}</span>}</td>
        </tr>
      ))}
    </tbody>
  )
}

export default function DashaTimeline({ chartData, now }: Props) {
  // Today is read after mount, never during render (render stays pure, and a
  // prerendered page would otherwise freeze the build date). Deferred a tick,
  // as TodayOffset does: never a synchronous setState inside the effect.
  const [clock, setClock] = useState<number | null>(null)
  useEffect(() => {
    if (now !== undefined) return
    const id = setTimeout(() => setClock(Date.now()), 0)
    return () => clearTimeout(id)
  }, [now])
  const at = now ?? clock
  const tl = useMemo(() => (at === null ? undefined : computeVimshottariTimeline(chartData, at)), [chartData, at])

  const head = (
    <div>
      <span className={styles.title}>SIDEREAL · VIMSHOTTARI</span>
      <h2>Your dasha periods</h2>
    </div>
  )

  if (tl === undefined || at === null) {
    return <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">{head}</section>
  }

  if (!tl) {
    return (
      <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
        {head}
        <p className={styles.notice}>The dasha periods need a birth time. Without one the Moon&rsquo;s position, and with it every period boundary, can move by years, so no timeline is shown.</p>
      </section>
    )
  }

  const first = tl.mahadashas[0].startMS
  const span  = tl.mahadashas[8].endMS - first
  const maha  = tl.currentMaha >= 0 ? tl.mahadashas[tl.currentMaha] : null
  const nowAt = maha ? (at - first) / span : -1
  const transition = tl.transition === 'began' ? 'TRANSITION · just began' : tl.transition === 'ending' ? 'TRANSITION · closing' : undefined

  return (
    <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
      {head}

      <div className={styles.strip} aria-hidden="true">
        {tl.mahadashas.map((p, i) => (
          <span
            key={p.lord}
            className={styles.seg}
            data-current={i === tl.currentMaha}
            style={{ flexGrow: p.endMS - p.startMS }}
            title={`${p.lord} ${month(p.startMS)} – ${month(p.endMS)}`}
          >
            <span className={styles.segLabel}>{p.lord.slice(0, 2)}</span>
          </span>
        ))}
        {nowAt >= 0 && nowAt <= 1 && <span className={styles.tick} style={{ left: `${nowAt * 100}%` }} />}
      </div>

      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <caption className={styles.caption}>Mahadashas, from birth</caption>
          <thead><tr><th>Lord</th><th>From</th><th>Until</th></tr></thead>
          <Rows periods={tl.mahadashas} current={tl.currentMaha} />
        </table>
      </div>

      {maha && (
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <caption className={styles.caption}>{`Antardashas, in the ${maha.lord} mahadasha`}</caption>
            <thead><tr><th>Lord</th><th>From</th><th>Until</th></tr></thead>
            <Rows periods={tl.antardashas} current={tl.currentAntar} mark={transition} />
          </table>
        </div>
      )}

      <p className={styles.method}>Months, not days: each arcminute of the Moon moves these boundaries by about nine days.</p>
    </section>
  )
}
