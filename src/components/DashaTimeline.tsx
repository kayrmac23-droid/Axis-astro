'use client'
// DashaTimeline — the Chart tab's Vimshottari timeline (DOCTRINE.md: DASHA
// TIMELINE). Data only: each period is a lord and two months, past, current and
// future, and no period carries prose. Headed as a Sidereal technique and shown
// in every frame-toggle state; it hides nothing Tropical, and no Tropical
// timeline is drawn beside it. Without a birth time there is no timeline, only
// a notice.
import { useMemo } from 'react'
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
  const tl = useMemo(() => computeVimshottariTimeline(chartData, now ?? Date.now()), [chartData, now])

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
  const nowAt = maha ? ((now ?? Date.now()) - first) / span : -1
  const transition = tl.transition === 'began' ? 'TRANSITION · JUST BEGAN' : tl.transition === 'ending' ? 'TRANSITION · CLOSING' : undefined

  return (
    <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
      <div className={styles.head}>
        <span className={styles.title}>SIDEREAL · VIMSHOTTARI</span>
        <span className={styles.note}>DASHA PERIODS FROM BIRTH</span>
      </div>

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

      <p className={styles.method}>Months, not days: each arcminute of the Moon moves these boundaries by about nine days.</p>
    </section>
  )
}
