// What the sky shows while the reading of two people is read.
import { describe, it, expect } from 'vitest'
import { contactLine, pairFocus, pairSections } from '@/lib/pair-focus'

const c = (planetA: string, planetB: string, orb: number, aspect = 'trine') => ({ planetA, planetB, orb, aspect, angle: 120 }) as never
const contacts = [c('Mars', 'Mercury', 0.2), c('Moon', 'Saturn', 1.5), c('Sun', 'Moon', 3), c('Venus', 'Mars', 2)]

describe('pairFocus', () => {
  it('draws the closest contact between the bodies a section is about', () => {
    expect(pairFocus('luminaries', contacts)).toEqual({ yours: ['sun', 'moon'], theirs: ['sun', 'moon'], tie: ['sun', 'moon'] })
    expect(pairFocus('venus_mars', contacts)).toEqual({ yours: ['venus', 'mars'], theirs: ['venus', 'mars'], tie: ['venus', 'mars'] })
  })
  it('draws none where there is none, and shows everything for the whole', () => {
    expect(pairFocus('venus_mars', [c('Sun', 'Moon', 1)]).tie).toEqual([])
    expect(pairFocus('composite_chart', contacts)).toEqual({ yours: [], theirs: [], tie: [] })
  })
})

describe('contactLine', () => {
  it('says whose is whose, in words', () => {
    expect(contactLine(c('Sun', 'Moon', 1))).toBe('Your Sun trine their Moon')
    expect(contactLine(c('Venus', 'Venus', 1, 'conjunction'))).toBe('Your Venus conjunct their Venus')
    expect(contactLine(c('Mars', 'Pluto', 1, 'opposition'))).toBe('Your Mars opposite their Pluto')
  })
})

describe('pairSections', () => {
  it('splits a section into its heading, sub-headings and paragraphs, and drops the divider lines', () => {
    expect(pairSections('## The Luminaries\n\nYou both\nwatch.\n\n### Together\n\n*x*\n\nYou talk.')).toEqual([
      { level: 2, text: 'The Luminaries' }, { level: 0, text: 'You both watch.' }, { level: 3, text: 'Together' }, { level: 0, text: 'You talk.' },
    ])
  })
})
