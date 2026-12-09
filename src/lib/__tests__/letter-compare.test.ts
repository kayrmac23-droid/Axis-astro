import { describe, it, expect } from 'vitest'
import { versionMetrics, meanScores, firstWords, lastSection, extractDivergence } from '@/lib/letter/compare'
import { aspectRefFromKey } from '@/lib/letter/critique'

const refs = [aspectRefFromKey('Moon|Saturn|square')!]

describe('versionMetrics', () => {
  it('counts words, leaks, "this person", mahadasha and the most-repeated aspect', () => {
    const text = [
      'This person keeps a light on. This person goes quiet.',
      'The Moon square Saturn is a close square, applying.',
      'Your Moon square Saturn holds the reply back.',
      'The mahadasha of Venus and the Mahadasha of Venus again; a maha-dasha too.',
    ].join('\n\n')
    const m = versionMetrics(text, refs)
    expect(m.thisPerson).toBe(2)
    expect(m.mahadasha).toBe(3)
    expect(m.topAspect).toEqual({ key: 'Moon|Saturn|square', count: 2 })
    expect(m.workingLeaks).toBeGreaterThan(0)
    expect(m.words).toBe(text.split(/\s+/).length)
  })
  it('a clean text scores zero everywhere', () => {
    expect(versionMetrics('You keep a light on.', refs)).toEqual({ words: 5, workingLeaks: 0, thisPerson: 0, mahadasha: 0, topAspect: null })
  })
})

describe('helpers', () => {
  it('meanScores averages per criterion over the verdicts that exist', () => {
    expect(meanScores([{ voice: 4, valence: 3 }, null, { voice: 3 }])).toEqual({ voice: 3.5, valence: 3 })
    expect(meanScores([null])).toEqual({})
  })
  it('firstWords cuts at n words', () => {
    expect(firstWords('a b c d', 2)).toBe('a b …')
    expect(firstWords('a b', 5)).toBe('a b')
  })
  it('lastSection is the last "## " section', () => {
    expect(lastSection('intro\n\n## A\n\nx\n\n## The Chapter\n\ny z')).toBe('## The Chapter\n\ny z')
  })
  it('extractDivergence finds the part from its heading to the end, or null', () => {
    expect(extractDivergence('# Part 1\n\nx\n\n## THE DIVERGENCE\n\ny\n\nz')).toBe('## THE DIVERGENCE\n\ny\n\nz')
    expect(extractDivergence('PART 3: THE DIVERGENCE\nbody')).toBe('PART 3: THE DIVERGENCE\nbody')
    expect(extractDivergence('Nothing here.')).toBeNull()
  })
})
