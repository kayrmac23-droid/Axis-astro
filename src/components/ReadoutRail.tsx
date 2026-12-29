'use client'
/* ============================================================
   ReadoutRail — how many placements change sign, and every
   placement in BOTH zodiacs, whichever one the ring is turned to
   (DOCTRINE.md: CO-VISIBILITY).

   Selection is controlled by the page, so the wheel and the table
   stay one selection.
   ============================================================ */
import { useMemo } from 'react'
import {
  countUnfixed, unfixedNote, signChangeLine, posWords, houseWords, deltaStr, ascendantMarginView,
  type ReadoutRow,
} from '@/lib/readout'
import type { AscendantMargin } from '@/lib/ascendant-margin'
import styles from './ReadoutRail.module.css'

interface ReadoutRailProps {
  rows: ReadoutRow[]
  ayanamsa: number
  selected: string | null
  onSelect: (id: string | null) => void
  /** Polar birth: say how the Ascendant was taken. */
  polarAscendant?: boolean
  /** Known birth time: minutes either side to the Ascendant's next sign, per
   *  frame (DOCTRINE: BIRTH-TIME PRECISION). Absent with no birth time. */
  ascendantMargin?: AscendantMargin
  /** Where the selected body's entry opened, when it has one. */
  entryHref?: string
}

function Cell({ row, frame }: { row: ReadoutRow; frame: 'tropical' | 'sidereal' }) {
  const sid = frame === 'sidereal'
  const house = sid ? row.sHouse : row.tHouse
  const dignity = sid ? row.sDignity : row.tDignity
  return (
    <td>
      <span className={styles.pos} data-changed={(sid && row.flip) || undefined}>{posWords(row, frame)}</span>
      {(house != null || dignity) && (
        <span className={styles.sub}>
          {house != null && <span className={styles.house}>{houseWords(house)}</span>}
          {house != null && dignity && ', '}
          {dignity}
        </span>
      )}
      {sid && row.nakshatra && (
        <span className={styles.sub}>{row.nakshatra}{row.nakPada != null ? `, pada\u00a0${row.nakPada}` : ''}</span>
      )}
    </td>
  )
}

export default function ReadoutRail({ rows, ayanamsa, selected, onSelect, polarAscendant, ascendantMargin, entryHref }: ReadoutRailProps) {
  const unfixed = unfixedNote(countUnfixed(rows))
  const margin = useMemo(() => ascendantMarginView(ascendantMargin), [ascendantMargin])

  return (
    <div>
      <h2 className={styles.headline}>{signChangeLine(rows)}</h2>
      <p className={styles.intro}>
        {unfixed && `${unfixed} `}
        {/* An instruction to press: a saved copy has nothing to select. */}
        <span className={styles.screenOnly}>Choose one and the wheel marks it.</span>
      </p>

      <table className={styles.table}>
        <thead>
          <tr>
            <th><span className="ax-sr">Placement</span></th>
            <th className={styles.zodiac}>TROPICAL</th>
            <th className={styles.zodiac}>SIDEREAL</th>
            <th>Sign</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const on = selected === r.id
            const toggle = () => onSelect(on ? null : r.id)
            return (
              <tr
                key={r.id}
                onClick={toggle}
                tabIndex={0}
                aria-selected={on}
                onKeyDown={e => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    toggle()
                  }
                }}
              >
                <th scope="row">
                  <span className={styles.name}>{r.name}</span>
                  {r.glyph && <span className={styles.glyph}>{r.glyph}</span>}
                  {r.retro && <span className={styles.sub}>retrograde</span>}
                  {/* On a phone the last column folds in here. */}
                  <span className={`${styles.change} ${styles.folded}`} data-changed={r.flip || undefined}>{deltaStr(r, ayanamsa)}</span>
                  {on && entryHref && (
                    <a className={styles.entry} href={entryHref} onClick={e => e.stopPropagation()}>Read its entry</a>
                  )}
                </th>
                <Cell row={r} frame="tropical" />
                <Cell row={r} frame="sidereal" />
                <td className={styles.change} data-changed={r.flip || undefined}>{deltaStr(r, ayanamsa)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {polarAscendant && (
        <p className={styles.note}>
          This birth is inside a polar circle, so the Ascendant is taken as the eastern point of the horizon.
        </p>
      )}
      {margin && (
        <div className={styles.note} data-testid="asc-margin">
          <p>How far the birth time would have to move for the Ascendant to change sign:</p>
          <ul>
            {margin.map(f => (
              <li key={f.frame}>
                <span className={styles.zodiac}>{f.frame.toUpperCase()}</span>{' '}
                <span data-tight={f.before.tight || undefined}>{f.before.label}</span>,{' '}
                <span data-tight={f.after.tight || undefined}>{f.after.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
