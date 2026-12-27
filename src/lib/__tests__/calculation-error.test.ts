// What a reader is told when a chart cannot be cast. The routes put the reason
// in `error` for a refused request and in `message` for a failed calculation;
// both pages used to read only `message`, so a bad date and a rate limit were
// both reported as a broken service.
import { describe, it, expect } from 'vitest'
import { calculationErrorMessage } from '@/lib/calculation-error'
import { parseBirthDataInput } from '@/lib/birth-data-validation'

const FALLBACK = 'fallback'
const base = { year: 1990, month: 5, day: 4, hour: 7, minute: 30, latitude: 41.9, longitude: -87.6 }
const refusal = (over: object, label?: string) => {
  const r = parseBirthDataInput({ ...base, ...over }, label ? { label } : {})
  if (r.ok) throw new Error('expected a refusal')
  return calculationErrorMessage(400, { error: r.error }, FALLBACK)
}

describe('calculationErrorMessage', () => {
  it('names the date when the date is wrong', () => {
    const said = "The date of birth isn't a real date. Check the day, month and year."
    expect(refusal({ month: 2, day: 31 })).toBe(said)
    expect(refusal({ month: 13 })).toBe(said)
    expect(refusal({ day: 40 })).toBe(said)
    expect(refusal({ year: 0 })).toBe(said)
  })

  it('names the time or the place when that is wrong', () => {
    expect(refusal({ hour: 26 })).toBe("The time of birth isn't valid. Check the hour, the minutes and AM or PM.")
    expect(refusal({ minute: 75 })).toBe("The time of birth isn't valid. Check the hour, the minutes and AM or PM.")
    expect(refusal({ latitude: 400 })).toBe("The place of birth wasn't recognised. Search for it again and choose a result.")
    expect(refusal({ timezone: 40 })).toBe("The place of birth wasn't recognised. Search for it again and choose a result.")
  })

  it('says whose details are wrong in synastry', () => {
    expect(refusal({ month: 2, day: 31 }, 'Person B')).toBe("Person B: the date of birth isn't a real date. Check the day, month and year.")
  })

  it('passes the rate limit on in the route\'s own words', () => {
    const error = 'Too many requests. Please wait before calculating another chart.'
    expect(calculationErrorMessage(429, { error }, FALLBACK)).toBe(error)
  })

  it('never shows an internal code, a parser message or a missing body', () => {
    expect(calculationErrorMessage(500, { error: 'CALCULATION_FAILED', message: 'Try again.' }, FALLBACK)).toBe('Try again.')
    expect(calculationErrorMessage(500, { error: 'CALCULATION_FAILED' }, FALLBACK)).toBe(FALLBACK)
    expect(calculationErrorMessage(415, { error: 'Content-Type must be application/json' }, FALLBACK)).toBe(FALLBACK)
    expect(calculationErrorMessage(502, null, FALLBACK)).toBe(FALLBACK)
    expect(calculationErrorMessage(400, 'x', FALLBACK)).toBe(FALLBACK)
  })
})
