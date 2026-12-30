// lib/birth-form.ts
//
// The birth form's own checks, in the words the reader sees. A date that never
// happened is refused by the server too; a time left half filled in is not, and
// casts a real chart for someone else. So the form never guesses either one.
import { isValidCalendarDate } from '@/lib/tz'

export interface BirthDate { year: number; month: number; day: number }
export interface BirthTime { hour: number; minute: number }

/** The value of a date input: "YYYY-MM-DD", or null when it is not a real day. */
export function parseBirthDate(value: string): BirthDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const [year, month, day] = m.slice(1).map(Number)
  // The API takes years 1–9999; isValidCalendarDate alone would pass year 0.
  return year >= 1 && isValidCalendarDate(year, month, day) ? { year, month, day } : null
}

/** The value of a time input: "HH:MM" on a 24-hour clock, seconds ignored. */
export function parseBirthTime(value: string): BirthTime | null {
  const m = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value)
  if (!m) return null
  const [hour, minute] = m.slice(1).map(Number)
  return hour <= 23 && minute <= 59 ? { hour, minute } : null
}

/** `partial` is the browser's report that something is typed but unfinished
 *  (validity.badInput): the value is then empty, and saying "add your date"
 *  would deny what the reader can see they typed. */
export function birthDateProblem(value: string, partial = false): string | null {
  if (parseBirthDate(value)) return null
  return value || partial ? 'That date is not complete, or never happened. Check the day, month and year.' : 'Add your date of birth.'
}

export function birthTimeProblem(value: string, partial = false): string | null {
  if (parseBirthTime(value)) return null
  return partial
    ? 'That time is not complete. Check the hour, the minutes, and am or pm.'
    : 'Add your time of birth, or choose “I don’t know my time”.'
}
