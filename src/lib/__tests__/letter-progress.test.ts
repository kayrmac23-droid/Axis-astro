// The READING tab's progress while the letter is written (lib/letter-progress.ts).
import { describe, it, expect } from 'vitest'
import { LETTER_PART_TARGET_WORDS } from '@/lib/letter/write'
import {
  LETTER_DISPLAY_TARGET_WORDS, STREAMING_CEILING, countLetterWords, letterPartProgress,
  letterOverallFraction, formatElapsed,
} from '@/lib/letter-progress'

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ')

describe('letter progress', () => {
  it('restates the writer targets exactly', () => {
    expect(LETTER_DISPLAY_TARGET_WORDS).toEqual(LETTER_PART_TARGET_WORDS)
  })

  it('counts words, and none in blank text', () => {
    expect(countLetterWords('')).toBe(0)
    expect(countLetterWords('  \n\n ')).toBe(0)
    expect(countLetterWords('## A theme\n\nOne two.')).toBe(5)
  })

  it('maps each status to a phase', () => {
    expect(letterPartProgress('queued', '', 'tropical').phase).toBe('next')
    expect(letterPartProgress('streaming', '', 'tropical')).toEqual({ phase: 'preparing', words: 0, fraction: 0 })
    expect(letterPartProgress('streaming', words(1500), 'tropical')).toEqual({ phase: 'writing', words: 1500, fraction: 0.5 })
    expect(letterPartProgress('done', words(2700), 'tropical')).toEqual({ phase: 'written', words: 2700, fraction: 1 })
    expect(letterPartProgress('failed', words(300), 'tropical').phase).toBe('stopped')
  })

  it('never fills a streaming bar, even past the target', () => {
    expect(letterPartProgress('streaming', words(3400), 'tropical').fraction).toBe(STREAMING_CEILING)
  })

  it('weights the whole letter by each part', () => {
    const none = letterPartProgress('queued', '', 'tropical')
    const all = { tropical: none, sidereal: letterPartProgress('queued', '', 'sidereal'), divergence: letterPartProgress('queued', '', 'divergence') }
    expect(letterOverallFraction(all)).toBe(0)
    const first = { ...all, tropical: letterPartProgress('done', words(3000), 'tropical') }
    expect(letterOverallFraction(first)).toBeCloseTo(3000 / 7500)
  })

  it('formats elapsed time as m:ss', () => {
    expect(formatElapsed(0)).toBe('0:00')
    expect(formatElapsed(9_400)).toBe('0:09')
    expect(formatElapsed(83_000)).toBe('1:23')
    expect(formatElapsed(-5)).toBe('0:00')
  })
})
