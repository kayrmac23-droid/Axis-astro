// lib/birth-form.ts
//
// The birth form's own checks. A date that never happened is refused by the
// server; the wrong half of the day is not, because it casts a real chart for
// someone else. So the form never picks AM or PM for the reader, and it is not
// ready until the date exists and the time is one a 12-hour clock can show.
import { isValidCalendarDate } from '@/lib/tz'

export type HalfDay = 'AM' | 'PM'

/** `incomplete` is still being typed; `invalid` is wrong whatever comes next. */
export interface FieldCheck {
  state: 'incomplete' | 'invalid' | 'ok'
  /** Shown beside the field. */
  note: string
}

/** The time is typed and only the half of the day is missing. */
export const CHOOSE_HALF_DAY = 'Choose AM or PM'

const check = (state: FieldCheck['state'], note: string): FieldCheck => ({ state, note })
const isDigits = (s: string) => /^\d*$/.test(s)
// A lone 0 is the start of "05", so it is not yet a wrong answer.
const isTyping = (s: string) => s === '' || s === '0'

export function checkBirthDate({ day, month, year }: { day: string; month: string; year: string }): FieldCheck {
  if (![day, month, year].every(isDigits)) return check('invalid', 'Numbers only')
  if (Number(month) > 12) return check('invalid', 'Months go up to 12. The day goes first.')
  if (isTyping(day) || isTyping(month) || year.length < 4) return check('incomplete', 'Day, month, year')
  // The API takes years 1–9999; isValidCalendarDate alone would pass year 0.
  if (Number(year) < 1 || !isValidCalendarDate(Number(year), Number(month), Number(day))) return check('invalid', 'There’s no such date')
  return check('ok', '')
}

export function checkBirthTime({ hour, minute, ampm }: { hour: string; minute: string; ampm: HalfDay | '' }): FieldCheck {
  if (![hour, minute].every(isDigits)) return check('invalid', 'Numbers only')
  if (Number(hour) > 12) return check('invalid', 'Hours go up to 12')
  if (hour === '00') return check('invalid', 'Midnight is 12 AM')
  if (Number(minute) > 59) return check('invalid', 'Minutes go up to 59')
  if (isTyping(hour) || minute === '') return check('incomplete', '')
  if (!ampm) return check('incomplete', CHOOSE_HALF_DAY)
  return check('ok', '')
}

/** A 12-hour clock hour (1–12) as 0–23. */
export function to24Hour(hour: string, ampm: HalfDay): number {
  return (Number(hour) % 12) + (ampm === 'PM' ? 12 : 0)
}
