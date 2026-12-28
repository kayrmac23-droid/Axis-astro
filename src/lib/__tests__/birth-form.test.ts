// The birth form's own checks (lib/birth-form.ts) and its first paint. A wrong
// date or half of the day casts a real-looking chart for someone else, so the
// form must catch both before anything is sent.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { checkBirthDate, checkBirthTime, to24Hour } from '@/lib/birth-form'
import BirthForm from '@/components/BirthForm'

const date = (day: string, month: string, year: string) => checkBirthDate({ day, month, year })
const time = (hour: string, minute: string, ampm: '' | 'AM' | 'PM') => checkBirthTime({ hour, minute, ampm })

describe('checkBirthDate', () => {
  it('accepts a real date, padded or not', () => {
    expect(date('23', '07', '1999').state).toBe('ok')
    expect(date('3', '7', '1999').state).toBe('ok')
    expect(date('29', '2', '2000').state).toBe('ok')
  })

  it('refuses a date that never happened', () => {
    for (const [d, m, y] of [['31', '02', '1990'], ['29', '02', '1999'], ['31', '4', '1985'], ['32', '1', '1990'], ['00', '5', '1990'], ['1', '1', '0000']]) {
      expect(date(d, m, y), `${d}.${m}.${y}`).toEqual({ state: 'invalid', note: 'There’s no such date' })
    }
  })

  it('tells a reader who typed the month first which way round it goes', () => {
    expect(date('12', '25', '1990')).toEqual({ state: 'invalid', note: 'Months go up to 12. The day goes first.' })
  })

  it('refuses anything that is not a number', () => {
    expect(date('1a', '5', '1990').state).toBe('invalid')
    expect(date('1', '-5', '1990').state).toBe('invalid')
    expect(date('1', '5', '19x0').state).toBe('invalid')
  })

  it('says nothing is wrong while the date is still being typed', () => {
    for (const [d, m, y] of [['', '', ''], ['3', '', ''], ['31', '2', ''], ['31', '2', '199'], ['0', '', ''], ['1', '0', '']]) {
      expect(date(d, m, y), `${d}.${m}.${y}`).toEqual({ state: 'incomplete', note: 'Day, month, year' })
    }
  })
})

describe('checkBirthTime', () => {
  it('is not complete until AM or PM is chosen', () => {
    expect(time('7', '30', '')).toEqual({ state: 'incomplete', note: 'Choose AM or PM' })
    expect(time('7', '30', 'PM').state).toBe('ok')
    expect(time('12', '0', 'AM').state).toBe('ok')
  })

  it('refuses a 24-hour time, which used to cast hour 26', () => {
    expect(time('14', '30', 'PM')).toEqual({ state: 'invalid', note: 'Hours go up to 12' })
    expect(time('14', '30', '')).toEqual({ state: 'invalid', note: 'Hours go up to 12' })
    expect(time('00', '15', 'AM')).toEqual({ state: 'invalid', note: 'Midnight is 12 AM' })
  })

  it('refuses minutes past 59 and anything that is not a number', () => {
    expect(time('7', '60', 'AM')).toEqual({ state: 'invalid', note: 'Minutes go up to 59' })
    expect(time('7', 'x', 'AM').state).toBe('invalid')
    expect(time('b', '10', 'AM').state).toBe('invalid')
  })

  it('says nothing is wrong while the time is still being typed', () => {
    for (const [h, m] of [['', ''], ['7', ''], ['0', ''], ['', '30']]) {
      expect(time(h, m, ''), `${h}:${m}`).toEqual({ state: 'incomplete', note: '' })
    }
  })
})

describe('to24Hour', () => {
  it('converts both halves of the day', () => {
    expect([to24Hour('12', 'AM'), to24Hour('1', 'AM'), to24Hour('11', 'AM')]).toEqual([0, 1, 11])
    expect([to24Hour('12', 'PM'), to24Hour('1', 'PM'), to24Hour('11', 'PM')]).toEqual([12, 13, 23])
  })
})

describe('BirthForm, before anything is typed', () => {
  const html = renderToStaticMarkup(createElement(BirthForm, { onSubmit: () => {}, loading: false }))

  it('chooses neither AM nor PM for the reader', () => {
    expect(html).toMatch(/aria-pressed="false"[^>]*>AM</)
    expect(html).toMatch(/aria-pressed="false"[^>]*>PM</)
  })
})
