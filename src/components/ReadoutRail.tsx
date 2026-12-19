'use client'
/* ============================================================
   ReadoutRail — the dossier's READOUT panel: every body in BOTH
   frames in every toggle state (DOCTRINE.md: CO-VISIBILITY),
   the selected body's detail block, and the flip count.

   Selection is controlled by the page so the wheel and the table
   stay one selection, not two.

   Design: AXIS_Standalone, dossier view.
   ============================================================ */
import { useMemo } from 'react'
import {
  SIGN_NAMES, dms, norm, countBodies, countUnfixed, unfixedNote, posStr, deltaStr, ascendantMarginView,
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

export default function ReadoutRail({ rows, frame, ayanamsa, selected, onSelect, polarAscendant, ascendantMargin }: ReadoutRailProps) {
  const sel = selected ? rows.find(r => r.id === selected) ?? null : null
  const flipCount = useMemo(() => rows.filter(r => r.flip && !r.isAngle).length, [rows])
  const bodyCount = useMemo(() => countBodies(rows), [rows])
  const unfixed = useMemo(() => countUnfixed(rows), [rows])
  const margin = useMemo(() => ascendantMarginView(ascendantMargin), [ascendantMargin])
  const tightNotes = margin?.flatMap(f => f.notes) ?? []

  const pos = (r: ReadoutRow, f: 'tropical' | 'sidereal') => {
    const house = f === 'tropical' ? r.tHouse : r.sHouse
    return posStr(r, f) + (house != null ? ` · H${house}` : '')
  }
  const names = (r: [number, number]) => `${SIGN_NAMES[r[0]]} OR ${SIGN_NAMES[r[1]]}`.toUpperCase()

  const verdict = sel
    ? sel.tRange || sel.sRange
      ? `SIGN TURNS ON THE BIRTH TIME · ${sel.tRange ? `T ${names(sel.tRange)}` : ''}${sel.tRange && sel.sRange ? ' · ' : ''}${sel.sRange ? `S ${names(sel.sRange)}` : ''}`
      : sel.flip
      ? `SHIFTS · ${SIGN_NAMES[sel.tSign].toUpperCase()} → ${SIGN_NAMES[sel.sSign].toUpperCase()}`
      : `HOLDS ${SIGN_NAMES[sel.tSign].toUpperCase()} · MARGIN ${dms(Math.abs((norm(sel.tLon) % 30) - ayanamsa))}`
    : 'SELECT A BODY ON THE WHEEL OR IN THE TABLE'

  const dignities = sel
    ? [sel.tDignity && `T · ${sel.tDignity.toUpperCase()}`, sel.sDignity && `S · ${sel.sDignity.toUpperCase()}`]
      .filter(Boolean).join('  ')
    : ''

  return (
    <div className={styles.rail}>
      <div className={styles.head}>
        <span className={styles.headTitle}>READOUT</span>
        <span className={styles.headNote}>BOTH FRAMES · ALWAYS</span>
      </div>

      <div className={styles.tableScroll}>
        <table className={styles.table} data-frame={frame}>
          <thead>
            <tr>
              <th>BODY</th>
              <th className={styles.thT}>TROPICAL</th>
              <th className={styles.thS}>SIDEREAL</th>
              <th className={styles.thD}>Δ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr
                key={r.id}
                className={`${styles.row} ${selected === r.id ? styles.rowSel : ''}`}
                onClick={() => onSelect(selected === r.id ? null : r.id)}
                tabIndex={0}
                aria-selected={selected === r.id}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(selected === r.id ? null : r.id)
                  }
                }}
              >
                <td className={styles.body}>
                  {r.glyph && <span className={styles.glyph}>{r.glyph} </span>}{r.name}
                  {r.retro && <span className={styles.retro}>℞</span>}
                </td>
                <td className={styles.ct}>
                  {posStr(r, 'tropical')}
                  {r.tHouse != null && <span className={styles.house}> H{r.tHouse}</span>}
                  {r.tDignity && <span className={styles.dignity}>{r.tDignity}</span>}
                </td>
                <td className={styles.cs}>
                  {posStr(r, 'sidereal')}
                  {r.sHouse != null && <span className={styles.house}> H{r.sHouse}</span>}
                  {r.sDignity && <span className={styles.dignity}>{r.sDignity}</span>}
                  {r.nakshatra && (
                    <span className={styles.nak}>
                      {r.nakshatra}{r.nakPada != null ? ` · pada ${r.nakPada}` : ''}
                    </span>
                  )}
                </td>
                <td className={`${styles.delta} ${r.flip ? styles.flip : styles.hold}`}>
                  {deltaStr(r, ayanamsa)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.detail}>
        <div>
          <div className={styles.selName}>
            ● {sel ? `${sel.glyph ? sel.glyph + ' ' : ''}${sel.name}` : 'NONE SELECTED'}
          </div>
          <div className={styles.selPos}>
            TROPICAL&nbsp; {sel ? pos(sel, 'tropical') : '—'}<br />
            SIDEREAL&nbsp; {sel ? pos(sel, 'sidereal') : '—'}
          </div>
          <div className={sel ? (sel.flip ? styles.verdictFlip : styles.verdictHold) : styles.verdictNone}>
            {verdict}
          </div>
        </div>
        <div className={styles.selMeta}>
          {sel?.nakshatra
            ? `${sel.nakshatra.toUpperCase()}${sel.nakPada != null ? ` · PADA ${sel.nakPada}` : ''}`
            : ''}
          <br />{dignities}
        </div>
      </div>

      <div className={styles.foot}>
        {/* An instruction to click: a saved copy has nothing to select. */}
        <span className={styles.screenOnly}>SELECT A BODY TO ISOLATE ITS ASPECTS · </span>{flipCount} OF {bodyCount} BODIES CHANGE SIGN BETWEEN FRAMES{unfixedNote(unfixed)}
        {polarAscendant && <><br />POLAR LATITUDE · THE ASCENDANT IS TAKEN AS THE EASTERN HORIZON POINT</>}
        {margin && (
          <span data-testid="asc-margin">
            <br />ASC CHANGES SIGN ·{' '}
            {margin.map((f, i) => (
              <span key={f.frame}>
                {i > 0 && ' · '}{f.frame === 'tropical' ? 'T' : 'S'}{' '}
                <span className={f.before.tight ? styles.marginTight : undefined}>{f.before.label}</span>
                {' / '}
                <span className={f.after.tight ? styles.marginTight : undefined}>{f.after.label}</span>
              </span>
            ))}
            {tightNotes.length > 0 && <><br /><span className={styles.marginTight}>{tightNotes.join(' · ')}</span></>}
          </span>
        )}
      </div>
    </div>
  )
}
