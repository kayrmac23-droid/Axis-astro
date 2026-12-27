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

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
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
          <td className={styles.lord}>{p.lord.toUpperCase()}</td>
          <td className={styles.date}>{p.fromBirth ? `${month(p.startMS)} · BIRTH` : month(p.startMS)}</td>
          <td className={styles.date}>{month(p.endMS)}</td>
          <td className={styles.now}>{i === current ? (mark ? `NOW · ${mark}` : 'NOW') : ''}</td>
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
    <div className={styles.head}>
      <span className={styles.title}>SIDEREAL · VIMSHOTTARI</span>
      <span className={styles.note}>DASHA PERIODS FROM BIRTH</span>
    </div>
  )

  if (tl === undefined || at === null) {
    return <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">{head}</section>
  }

  if (!tl) {
    return (
      <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
        <div className={styles.head}><span className={styles.title}>SIDEREAL · VIMSHOTTARI</span></div>
        <p className={styles.notice}>The dasha periods need a birth time. Without one the Moon&rsquo;s position, and with it every period boundary, can move by years, so no timeline is shown.</p>
      </section>
    )
  }

  const first = tl.mahadashas[0].startMS
  const span  = tl.mahadashas[8].endMS - first
  const maha  = tl.currentMaha >= 0 ? tl.mahadashas[tl.currentMaha] : null
  const nowAt = maha ? (at - first) / span : -1
  const transition = tl.transition === 'began' ? 'TRANSITION · JUST BEGAN' : tl.transition === 'ending' ? 'TRANSITION · CLOSING' : undefined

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
            <span className={styles.segLabel}>{p.lord.slice(0, 2).toUpperCase()}</span>
          </span>
        ))}
        {nowAt >= 0 && nowAt <= 1 && <span className={styles.tick} style={{ left: `${nowAt * 100}%` }} />}
      </div>

      <div className={styles.tables}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <caption className={styles.caption}>MAHADASHA</caption>
          <thead><tr><th>LORD</th><th>FROM</th><th>UNTIL</th><th /></tr></thead>
          <Rows periods={tl.mahadashas} current={tl.currentMaha} />
        </table>
      </div>

      {maha && (
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <caption className={styles.caption}>{`ANTARDASHA · ${maha.lord.toUpperCase()} MAHADASHA`}</caption>
            <thead><tr><th>LORD</th><th>FROM</th><th>UNTIL</th><th /></tr></thead>
            <Rows periods={tl.antardashas} current={tl.currentAntar} mark={transition} />
          </table>
        </div>
      )}
      </div>

      <p className={styles.method}>Months, not days: each arcminute of the Moon moves these boundaries by about nine days.</p>
    </section>
  )
}
