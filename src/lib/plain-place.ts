// lib/plain-place.ts
//
// How the pages write a placement: "9° Scorpio", "1st house". Whole degrees and
// words, where readout.ts writes arcminutes and glyphs for the instrument. Both
// frames are always available; nothing here compares or ranks them.
import { SIGN_NAMES, norm, type ReadoutRow } from './readout'

export type Frame = 'tropical' | 'sidereal'

/** The placements the reading is written about, in the order the chart lists them. */
export const READ_BODIES = ['asc', 'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu'] as const

const NAMES: Record<string, string> = { asc: 'Rising sign', mc: 'Midheaven', rahu: 'North node', ketu: 'South node' }
export const bodyName = (id: string) => NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1)

const ordinal = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
export { ordinal }

/** "9° Scorpio". Both signs and no degree where the birth day fixes neither. */
export function plainPlace(r: ReadoutRow, frame: Frame, o: { short?: boolean } = {}): string {
  const name = (s: number) => (o.short ? SIGN_NAMES[s].slice(0, 3) : SIGN_NAMES[s])
  const range = frame === 'tropical' ? r.tRange : r.sRange
  if (range) return `${name(range[0])} or ${name(range[1])}`
  // Rounded to the arcminute before the sign is taken, as lonStr does.
  const min = Math.round(norm(frame === 'tropical' ? r.tLon : r.sLon) * 60) % 21600
  return `${Math.floor((min % 1800) / 60)}° ${name(Math.floor(min / 1800))}`
}

/** "12th house", or nothing when the birth time is unknown. */
export function plainHouse(r: ReadoutRow, frame: Frame): string {
  if (r.id === 'asc') return '1st house'
  const h = frame === 'tropical' ? r.tHouse : r.sHouse
  return h === null ? '' : `${ordinal(h)} house`
}

/** How many of the placements the reading covers change sign. One the birth day
 *  does not fix is in neither number. */
export function signShifts(rows: readonly ReadoutRow[]): { changed: number; of: number } {
  const known = rows.filter(r => (READ_BODIES as readonly string[]).includes(r.id) && !r.tRange && !r.sRange)
  return { changed: known.filter(r => r.flip).length, of: known.length }
}
