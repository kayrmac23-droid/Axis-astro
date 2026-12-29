// lib/cast-line.ts
//
// The birth being cast, in words, for the header, the casting screen and the
// resume row: "2 November 1987, 6:15 am, Chicago, Illinois". No zone: the header
// adds it with the rest of the working.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

/** The birth form's payload, as strings. */
type Form = Record<string, string>

/** "6:15 am", "time unknown", or '' when the payload carries neither. */
export function castTime(f: Form): string {
  if (f.birthTimeUnknown === 'true') return 'time unknown'
  const h = parseInt(f.hour, 10)
  if (Number.isNaN(h)) return ''
  return `${h % 12 || 12}:${String(f.minute || '0').padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`
}

export function castLine(f: Form | null): string {
  if (!f) return ''
  const month = MONTHS[Math.min(11, Math.max(0, (parseInt(f.month, 10) || 1) - 1))]
  return [`${parseInt(f.day, 10) || 1} ${month} ${f.year}`, castTime(f), f.location].filter(Boolean).join(', ')
}
