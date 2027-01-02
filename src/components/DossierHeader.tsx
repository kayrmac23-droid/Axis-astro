/* ============================================================
   DossierHeader — the head of the results: whose chart, from
   what details, and the birth-time warning when noon was
   assumed. Provenance states where every number came from.
   ============================================================ */
import styles from './DossierHeader.module.css'

interface DossierHeaderProps {
  title: string
  /** The birth details, in one line. */
  castLine: string
  birthTimeUnknown?: boolean
  /** Unknown birth time: bodies that change sign during the birth day, in
   *  either frame (readout rows with a sign range). */
  unfixedSigns?: string[]
}

const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export default function DossierHeader({ title, castLine, birthTimeUnknown = false, unfixedSigns = [] }: DossierHeaderProps) {
  return (
    <header className={styles.head}>
      <h1 className="t-page">{title}</h1>
      <p className={`t-body ${styles.cast}`}>{castLine}</p>
      {birthTimeUnknown && (
        <p className={`t-body ${styles.warning}`}>
          Without a birth time, noon is assumed. The Ascendant, Midheaven and houses are left out of both charts, and the Moon&rsquo;s degree is approximate.{' '}
          {unfixedSigns.length > 0
            ? `${list(unfixedSigns)} ${unfixedSigns.length === 1 ? 'changes' : 'change'} sign during the birth day, so both signs are shown. Every other sign is fixed by the date.`
            : 'Every sign is fixed by the date.'}
        </p>
      )}
    </header>
  )
}

// Mirrors MEEUS_PLUTO_VALID_YEARS in lib/astro-calc.ts (not imported: that
// module pulls the ephemeris data into the client bundle).
const MEEUS_FROM = 1885
const MEEUS_TO   = 2099

export function Provenance({ ayanamsa, year, plutoSource }: {
  /** Lahiri offset, already formatted (e.g. "24°13′"). */
  ayanamsa: string
  /** Birth year: the epoch the offset was evaluated at. */
  year: number | string
  /** Which ephemeris supplied Pluto, from DualChartData.plutoSource. */
  plutoSource?: string
}) {
  const local = plutoSource === 'local-meeus'
  const y = Number(year)
  // The local series is only a FALLBACK — and only worth a warning — outside
  // the span where it is valid. Inside it, it is the primary source and agrees
  // with JPL DE440 to ~2″.
  const approximate = local && Number.isFinite(y) && (y < MEEUS_FROM || y > MEEUS_TO)
  // 'jpl-horizons-de441' for dates outside DE440's 1550–2650 span — say which.
  const ephemeris = plutoSource?.match(/de\d+$/i)?.[0].toUpperCase() ?? 'DE440'
  return (
    <p className={`t-note ${styles.source}`}>
      Planets from VSOP87, the Moon from ELP2000,{' '}
      {approximate ? <strong>Pluto approximate, from Meeus outside its best years</strong>
        : local ? 'Pluto from Meeus, which matches JPL DE440 to about 2″'
        : `Pluto from JPL Horizons ${ephemeris}`}.
      Whole sign houses, true node. Lahiri offset in {year}: {ayanamsa}.
    </p>
  )
}
