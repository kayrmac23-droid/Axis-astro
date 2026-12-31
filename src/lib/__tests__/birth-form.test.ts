// The birth form's own checks (lib/birth-form.ts) and its first paint. A wrong
// date or half of the day casts a real-looking chart for someone else, so the
// form must catch both before anything is sent.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { birthDateProblem, birthTimeProblem, parseBirthDate, parseBirthTime } from '@/lib/birth-form'
import BirthForm from '@/components/BirthForm'

describe('parseBirthDate', () => {
  it('reads a real date', () => {
    expect(parseBirthDate('1999-07-23')).toEqual({ year: 1999, month: 7, day: 23 })
    expect(parseBirthDate('2000-02-29')).toEqual({ year: 2000, month: 2, day: 29 })
  })

  it('refuses a date that never happened', () => {
    for (const v of ['1990-02-31', '1999-02-29', '1985-04-31', '1990-01-32', '1990-05-00', '1990-25-12', '0000-01-01']) {
      expect(parseBirthDate(v), v).toBeNull()
      expect(birthDateProblem(v), v).toMatch(/never happened/)
    }
  })

  it('refuses anything that is not a date', () => {
    for (const v of ['1a-05-1990', '23/07/1999', '1999-7-23', '19990-07-23', '1999-07-23T00:00']) expect(parseBirthDate(v), v).toBeNull()
  })
})

describe('parseBirthTime', () => {
  it('reads both halves of the day, seconds ignored', () => {
    expect(['00:15', '01:00', '11:00', '12:00', '13:00', '23:45:30'].map(parseBirthTime)).toEqual([
      { hour: 0, minute: 15 }, { hour: 1, minute: 0 }, { hour: 11, minute: 0 },
      { hour: 12, minute: 0 }, { hour: 13, minute: 0 }, { hour: 23, minute: 45 },
    ])
  })

  it('refuses an hour or minute off the clock, which used to cast hour 26', () => {
    for (const v of ['24:00', '26:30', '07:60', '7:30', '07:x', '']) expect(parseBirthTime(v), v).toBeNull()
  })
})

describe('what the form says', () => {
  it('says nothing about a good answer', () => {
    expect(birthDateProblem('1999-07-23')).toBeNull()
    expect(birthTimeProblem('23:45')).toBeNull()
  })

  it('tells an empty answer from an unfinished one', () => {
    expect(birthDateProblem('')).toBe('Add your date of birth.')
    expect(birthDateProblem('', true)).toMatch(/not complete/)
    expect(birthTimeProblem('')).toMatch(/^Add your time of birth, or/)
    // Half of the day left unchosen reports as unfinished, never as morning.
    expect(birthTimeProblem('', true)).toMatch(/am or pm/)
  })
})

describe('BirthForm, before anything is typed', () => {
  const html = renderToStaticMarkup(createElement(BirthForm, { onSubmit: () => {}, loading: false }))

  it('chooses no date, time or half of the day for the reader', () => {
    expect(html).toMatch(/<input(?=[^>]*type="date")(?=[^>]*value="")/)
    expect(html).toMatch(/<input(?=[^>]*type="time")(?=[^>]*value="")/)
  })
})
