'use client'
// DashaTimeline — the Timeline tab: the Vimshottari periods (DOCTRINE.md: DASHA
// TIMELINE). Data only: each period is a lord and two months, past, current and
// future, and no period carries prose. Headed as a Sidereal technique and shown
// in every frame-toggle state; it hides nothing Tropical, and no Tropical
// timeline is drawn beside it. Without a birth time there is no timeline, only
// a notice.
import { useEffect, useMemo, useState } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { computeVimshottariTimeline, type DashaPeriod } from '@/lib/interpretation-engine'
import PeriodRulers from './PeriodRulers'
import styles from './DashaTimeline.module.css'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const month = (ms: number) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }

const longitudeOf = (c: DualChartData, name: string) => c.tropical.planets.find(p => p.name === name)?.longitude ?? 0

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
          <td className={styles.lord}>{p.lord}</td>
          <td className="t-degree">{p.fromBirth ? `${month(p.startMS)} (birth)` : month(p.startMS)}</td>
          <td className="t-degree">{month(p.endMS)}</td>
          <td className={styles.now}>{i === current ? (mark ? `Now, ${mark}` : 'Now') : ''}</td>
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
    <h2 className="t-chapter"><span className={`t-chart ${styles.frame}`}>SIDEREAL</span> Vimshottari periods</h2>
  )

  if (tl === undefined || at === null) {
    return <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">{head}</section>
  }

  if (!tl) {
    return (
      <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
        {head}
        <p className="t-body">The dasha periods need a birth time. Without one the Moon&rsquo;s position, and with it every period boundary, can move by years, so no timeline is shown.</p>
      </section>
    )
  }

  const maha = tl.currentMaha >= 0 ? tl.mahadashas[tl.currentMaha] : null
  const transition = tl.transition === 'began' ? 'in transition: just begun' : tl.transition === 'ending' ? 'in transition: closing' : undefined

  return (
    <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
      {head}

      <figure className={styles.rulers}>
        <PeriodRulers
          now={at} long={tl.mahadashas} short={tl.antardashas}
          moonLon={longitudeOf(chartData, 'Moon')} sunLon={longitudeOf(chartData, 'Sun')} ayanamsa={chartData.ayanamsa}
        />
        <figcaption className="t-note">Above, the long periods. Below, the shorter ones inside {maha ? maha.lord : 'the current one'}. Today is the line down the middle.</figcaption>
      </figure>

      <table className={styles.table}>
          <caption>Mahadasha, the long periods</caption>
          <thead><tr><th>Lord</th><th>From</th><th>Until</th><th><span className="sr-only">Current period</span></th></tr></thead>
          <Rows periods={tl.mahadashas} current={tl.currentMaha} />
      </table>

      {maha && (
          <table className={styles.table}>
            <caption>{`Antardasha, the shorter periods inside ${maha.lord}`}</caption>
            <thead><tr><th>Lord</th><th>From</th><th>Until</th><th><span className="sr-only">Current period</span></th></tr></thead>
            <Rows periods={tl.antardashas} current={tl.currentAntar} mark={transition} />
          </table>
      )}

      <p className="t-note">Months, not days: each arcminute of the Moon moves these boundaries by about nine days.</p>
    </section>
  )
}
