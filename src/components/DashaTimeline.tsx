'use client'
// DashaTimeline — the Chart tab's Vimshottari timeline (DOCTRINE.md: DASHA
// TIMELINE). Data only: each period is a lord and two months, past, current and
// future, and no period carries prose. Headed as a Sidereal technique and shown
// in every frame-toggle state; it hides nothing Tropical, and no Tropical
// timeline is drawn beside it. Without a birth time there is no timeline, only
// a notice.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import { computeVimshottariTimeline, type DashaPeriod } from '@/lib/interpretation-engine'
import { MONTHS } from '@/lib/cast-line'
import styles from './DashaTimeline.module.css'

const month = (ms: number) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}` }

interface Props {
  chartData: DualChartData
  /** The instant "now" is read at; a test can pin it. */
  now?: number
}

function Periods({ title, periods, current, mark }: { title: string; periods: DashaPeriod[]; current: number; mark?: string }) {
  return (
    <table className={styles.table}>
      <caption>{title}</caption>
      <thead className="ax-sr"><tr><th>Lord</th><th>From</th><th>Until</th><th>Now</th></tr></thead>
      <tbody>
        {periods.map((p, i) => (
          <tr key={`${p.lord}-${p.startMS}`} aria-current={i === current ? 'true' : undefined}>
            <th scope="row">{p.lord}</th>
            <td>{p.fromBirth ? 'Birth' : month(p.startMS)}</td>
            <td>{month(p.endMS)}</td>
            <td>{i === current ? (mark ? `Now, ${mark}` : 'Now') : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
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

  const shell = (body: ReactNode) => (
    <section className={styles.timeline} aria-label="Sidereal Vimshottari dasha timeline">
      <h2 className={styles.title}><span>SIDEREAL</span> · VIMSHOTTARI</h2>
      {body}
    </section>
  )

  if (tl === undefined || at === null) return shell(null)

  if (!tl) {
    return shell(
      <p className={styles.intro}>The dasha periods need a birth time. Without one the Moon&rsquo;s position, and with it every period boundary, can move by years, so no timeline is shown.</p>,
    )
  }

  const first = tl.mahadashas[0].startMS
  const span  = tl.mahadashas[8].endMS - first
  const maha  = tl.currentMaha >= 0 ? tl.mahadashas[tl.currentMaha] : null
  const nowAt = maha ? (at - first) / span : -1
  const transition = tl.transition === 'began' ? 'TRANSITION, just began' : tl.transition === 'ending' ? 'TRANSITION, closing' : undefined

  return shell(
    <>
      <p className={styles.intro}>
        The Sidereal tradition divides a life into periods, each under one planet. These are yours, from birth.
        They are given in months, not days: each arcminute of the Moon moves these boundaries by about nine days.
      </p>

      <div className={styles.strip} aria-hidden="true">
        {tl.mahadashas.map((p, i) => (
          <span
            key={p.lord}
            data-current={i === tl.currentMaha || undefined}
            style={{ flexGrow: p.endMS - p.startMS }}
            title={`${p.lord}, ${month(p.startMS)} to ${month(p.endMS)}`}
          >
            {p.lord}
          </span>
        ))}
        {nowAt >= 0 && nowAt <= 1 && <i className={styles.tick} style={{ left: `${nowAt * 100}%` }} />}
      </div>

      <div className={styles.tables}>
        <Periods title="Mahadasha, the long periods" periods={tl.mahadashas} current={tl.currentMaha} />
        {maha && (
          <Periods title={`Antardasha, within the ${maha.lord} mahadasha`} periods={tl.antardashas} current={tl.currentAntar} mark={transition} />
        )}
      </div>
    </>,
  )
}
