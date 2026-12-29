'use client'
/* ============================================================
   DossierHeader — whose chart this is, and where its numbers
   came from, kept quiet (DESIGN.md: Results page). Below it, what
   is left out when the birth time is unknown.
   ============================================================ */
import type { ReactNode } from 'react'
import styles from './DossierHeader.module.css'

interface DossierHeaderProps {
  /** The birth date: "14 March 1991". */
  title: string
  /** "6:15 am, Chicago, Illinois" */
  castLine: string
  /** IANA zone the birth time was read in. */
  zone?: string
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** Birth year, which decides whether the local Pluto series is in its span. */
  year: number | string
  birthTimeUnknown?: boolean
  /** Unknown birth time: bodies that change sign during the birth day, in
   *  either frame (readout rows with a sign range). */
  unfixedSigns?: string[]
  /** Which ephemeris supplied Pluto, from DualChartData.plutoSource. */
  plutoSource?: string
  /** The results tabs. */
  children?: ReactNode
}

// Mirrors MEEUS_PLUTO_VALID_YEARS in lib/astro-calc.ts (not imported: that
// module pulls the ephemeris data into the client bundle).
const MEEUS_FROM = 1885
const MEEUS_TO   = 2099

const list = (items: string[]) => items.join(', ').replace(/, ([^,]*)$/, ' and $1')

export default function DossierHeader({
  title, castLine, zone, ayanamsa, year, birthTimeUnknown = false, unfixedSigns = [], plutoSource, children,
}: DossierHeaderProps) {
  const y = Number(year)
  // The local series is only a FALLBACK, and only worth a warning, outside the
  // span where it is valid. Inside it, it is the primary source and agrees with
  // JPL DE440 to about 2″.
  const pluto = plutoSource !== 'local-meeus'
    // 'jpl-horizons-de441' for dates outside DE440's 1550–2650 span: say which.
    ? `JPL Horizons ${plutoSource?.match(/de\d+$/i)?.[0].toUpperCase() ?? 'DE440'}`
    : Number.isFinite(y) && (y < MEEUS_FROM || y > MEEUS_TO)
      ? 'Meeus, approximate for this year'
      : 'Meeus'
  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.cast}>{castLine}</p>
          <p className={styles.sources}>
            {zone && `${zone.replaceAll('_', ' ')} time. `}
            Planets VSOP87, Moon ELP2000, Pluto {pluto}. True node, whole sign houses, Lahiri ayanamsa {ayanamsa}.
          </p>
        </div>
        {children}
      </div>

      {birthTimeUnknown && (
        <p className={styles.unknown}>
          No birth time was given, so the Ascendant, the Midheaven and the houses are left out, and the
          Moon&rsquo;s degree is its place at noon.{' '}
          {unfixedSigns.length > 0
            ? `${list(unfixedSigns)} changed sign that day, so both signs are shown.`
            : 'Every sign shown is certain from the date.'}
        </p>
      )}
    </>
  )
}
