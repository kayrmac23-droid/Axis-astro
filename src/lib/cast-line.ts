// lib/cast-line.ts
// The birth details a chart was cast from, in one line of plain words: shown
// while it is cast, over the results, and in the offer to open the last chart.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** "2 November 1987". */
export function dayStr(day: number | string, month: number | string, year: number | string): string {
  return `${Number(day) || 1} ${MONTHS[clamp((Number(month) || 1) - 1, 0, 11)]} ${year}`
}

/** "7:05 am", from a 24-hour clock. */
export function clockStr(hour: number | string, minute: number | string = 0): string {
  const h = Number(hour)
  if (!Number.isFinite(h)) return ''
  return `${h % 12 || 12}:${String(Number(minute) || 0).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`
}

export function castLine(f: Record<string, string | undefined> | null, location = ''): string {
  if (!f) return ''
  const time = f.birthTimeUnknown === 'true' ? 'time not known' : clockStr(f.hour ?? '', f.minute)
  return [dayStr(f.day ?? 1, f.month ?? 1, f.year ?? ''), time, location || f.location].filter(Boolean).join(', ')
}
