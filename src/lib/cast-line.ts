// lib/cast-line.ts
//
// A birth in one line, from the form's own fields: in words for the pages, and
// in the instrument's capitals for the stacked dossier.
import type { SavedForm } from './saved-chart'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const monthOf = (f: SavedForm) => MONTHS[Math.min(11, Math.max(0, (parseInt(f.month, 10) || 1) - 1))]
const clock = (f: SavedForm): { h: number; m: string; pm: boolean } | null => {
  const h24 = parseInt(f.hour, 10)
  return f.birthTimeUnknown === 'true' || isNaN(h24) ? null : { h: h24 % 12 || 12, m: String(f.minute || '00').padStart(2, '0'), pm: h24 >= 12 }
}

/** "2 November 1987, 6:05 am, Chicago, Illinois" */
export function birthLine(f: SavedForm): string {
  const t = clock(f)
  return [`${parseInt(f.day, 10) || 1} ${monthOf(f)} ${f.year}`, t ? `${t.h}:${t.m} ${t.pm ? 'pm' : 'am'}` : 'time unknown', f.location]
    .filter(Boolean).join(', ')
}

/** PLACE · D MON YYYY · TIME · TZ */
export function castLineFor(f: SavedForm | null): string {
  if (!f) return 'CASTING'
  const t = clock(f)
  const time = t ? `${String(t.h).padStart(2, '0')}:${t.m}\u00a0${t.pm ? 'PM' : 'AM'}` : 'TIME UNKNOWN · NOON ASSUMED'
  return [(f.location || '').toUpperCase(), `${parseInt(f.day, 10) || 1} ${monthOf(f).slice(0, 3).toUpperCase()} ${f.year}`, time, f.tzName?.toUpperCase()]
    .filter(Boolean).join(' · ')
}

/** "Chart of 2 November 1987" */
export const chartTitle = (b: { day: number; month: number; year: number }) =>
  `Chart of ${b.day} ${MONTHS[Math.min(11, Math.max(0, b.month - 1))]} ${b.year}`
