'use client'
/* ============================================================
   ReadoutRail — the placements: every body in BOTH frames in
   every toggle state (DOCTRINE.md: CO-VISIBILITY), whether its
   sign changes, and the count.

   Selection is controlled by the page so the wheel and the
   table stay one selection, not two.
   ============================================================ */
import { useMemo } from 'react'
import Glyph from './Glyph'
import {
  countBodies, countUnfixed, unfixedNote, posStr, deltaStr, houseStr, ascendantMarginView,
  type ReadoutRow,
} from '@/lib/readout'
import type { AscendantMargin } from '@/lib/ascendant-margin'
import styles from './ReadoutRail.module.css'

interface ReadoutRailProps {
  rows: ReadoutRow[]
  frame: 'tropical' | 'sidereal'
  ayanamsa: number
  selected: string | null
  onSelect: (id: string | null) => void
  /** Polar birth: say how the Ascendant was taken. */
  polarAscendant?: boolean
  /** Known birth time: minutes either side to the Ascendant's next sign, per
   *  frame (DOCTRINE: BIRTH-TIME PRECISION). Absent with no birth time. */
  ascendantMargin?: AscendantMargin
}

/** One frame's position: the degree, then house and condition beneath it. */
export function Position({ row, frame, className = '' }: { row: ReadoutRow; frame: 'tropical' | 'sidereal'; className?: string }) {
  const t = frame === 'tropical'
  const house = t ? row.tHouse : row.sHouse
  const under = [
    house != null && houseStr(house),
    t ? row.tDignity : row.sDignity,
    !t && row.nakshatra && `${row.nakshatra}${row.nakPada != null ? `, pada ${row.nakPada}` : ''}`,
  ].filter(Boolean)
  return (
    <>
      <span className={`t-degree ${className}`}>{posStr(row, frame)}</span>
      {under.length > 0 && <small>{under.join(' · ')}</small>}
    </>
  )
}

export default function ReadoutRail({ rows, frame, ayanamsa, selected, onSelect, polarAscendant, ascendantMargin }: ReadoutRailProps) {
  const changed = rows.filter(r => r.flip && !r.isAngle).length
  const margin = useMemo(() => ascendantMarginView(ascendantMargin), [ascendantMargin])
  const tightNotes = margin?.flatMap(f => f.notes) ?? []

  return (
    <section aria-labelledby="placements" className={styles.placements}>
      <h2 id="placements" className="t-chapter">Placements</h2>
      <p className={`t-note ${styles.count}`}>
        {changed} of {countBodies(rows)} placements change sign between the two charts.{unfixedNote(countUnfixed(rows))}
        <span className={styles.screenOnly}> Choose one to see its aspects.</span>
      </p>

      {/* Laid out as a grid, which drops the native table roles, so they are
          given back by hand. */}
      <table className={styles.table} role="table" data-frame={frame}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader"><span className="sr-only">Placement</span></th>
            <th role="columnheader" className="t-chart">TROPICAL</th>
            <th role="columnheader" className="t-chart">SIDEREAL</th>
            <th role="columnheader"><span className="sr-only">Change of sign</span></th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(r => {
            const on = selected === r.id
            return (
              // The button is the control; the row only widens its reach.
              <tr key={r.id} role="row" className={styles.row} data-on={on} onClick={() => onSelect(on ? null : r.id)}>
                <td role="rowheader">
                  <button type="button" className={styles.name} aria-pressed={on}>
                    <Glyph name={r.id} size={21} />
                    <span>{r.name}{r.retro && <small> retrograde</small>}</span>
                  </button>
                </td>
                <td role="cell"><Position row={r} frame="tropical" /></td>
                <td role="cell"><Position row={r} frame="sidereal" className={r.flip ? styles.changed : ''} /></td>
                <td role="cell" className={styles.delta}>{deltaStr(r, ayanamsa)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {(polarAscendant || margin) && (
        <div className={`t-note ${styles.foot}`}>
          {polarAscendant && <p>At this latitude the Ascendant is taken as the point rising on the eastern horizon.</p>}
          {margin && (
            <div data-testid="asc-margin">
              <p>How close the Ascendant is to its next sign:</p>
              {margin.map(f => (
                <p key={f.frame}>
                  <span className="t-chart">{f.frame.toUpperCase()}</span>{' '}
                  <span className={f.before.tight ? styles.tight : undefined}>{f.before.label}</span>;{' '}
                  <span className={f.after.tight ? styles.tight : undefined}>{f.after.label}</span>.
                </p>
              ))}
              {tightNotes.length > 0 && <p className={styles.tight}>{tightNotes.join('. ')}. If your time is rounded, check it.</p>}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
