import { describe, it, expect } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows } from '@/lib/readout'
import { SAMPLE_BIRTH, SAMPLE_CHAPTERS, SAMPLE_LINE, SAMPLE_OPENING } from '@/lib/sample-reading'
import { chaptersFor, chaptersOfPart, closestPair, partWords, TOGETHER_PARTS } from '@/lib/together/chapters'
import { formatChapter, parseTogether } from '@/lib/together/format'

const rowsOf = (over = {}) => buildReadoutRows(calculateDualChart({ ...SAMPLE_BIRTH, ...over } as never))
const rows = rowsOf()

describe('which chapters a reading has', () => {
  const keys = chaptersFor(rows).map(c => c.key)
  it('opens on the rising sign and ends on the whole', () => {
    expect(keys[0]).toBe('asc')
    expect(keys[keys.length - 1]).toBe('whole')
    expect(chaptersFor(rows).at(-1)!.bodies).toEqual([])
  })
  it('gives every placement a chapter, and the closest pair one together', () => {
    for (const id of ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu']) expect(keys).toContain(id)
    expect(keys[1]).toBe('moon-venus')   // trine, within a degree
    expect(keys).toHaveLength(11)
  })
  it('orders the rest by the chart, so two charts do not read in the same order', () => {
    const other = chaptersFor(rowsOf({ year: 1975, month: 3, day: 9, hour: 14 })).map(c => c.key)
    expect(other.filter(k => !k.includes('-'))).not.toEqual(keys.filter(k => !k.includes('-')))
  })
  it('has no rising sign without a birth time, and never pairs the Moon then', () => {
    const c = chaptersFor(rowsOf({ birthTimeUnknown: true }))
    expect(c.map(x => x.key)).not.toContain('asc')
    expect(c.some(x => x.bodies.length === 2 && x.bodies.includes('moon'))).toBe(false)
  })
  it('falls back to Mars and Venus when nothing is close', () => {
    const at: Record<string, number> = { sun: 150, moon: 345, mercury: 80, venus: 235, mars: 300, jupiter: 40, saturn: 5 }
    expect(closestPair(rows.map(r => ({ ...r, tLon: at[r.id] ?? 0 })))).toEqual(['mars', 'venus'])
  })
  it('is written in three parts that cover every chapter once, in order', () => {
    const all = chaptersFor(rows)
    expect(TOGETHER_PARTS.flatMap(p => chaptersOfPart(all, p))).toEqual(all)
    expect(chaptersOfPart(all, 'together-1').length).toBeLessThanOrEqual(3)   // the first words come sooner
  })
  it('asks for about as many words as the sample has', () => {
    const total = TOGETHER_PARTS.reduce((n, p) => n + partWords(chaptersFor(rows), p), 0)
    expect(total).toBeGreaterThan(4300)
    expect(total).toBeLessThan(5200)
  })
})

describe('the text between the writer and the page', () => {
  const [asc, pair] = SAMPLE_CHAPTERS
  const text = [`LINE: ${SAMPLE_LINE}`, ...SAMPLE_OPENING, formatChapter('asc', asc), formatChapter('mars-venus', pair)].join('\n\n')
  it('survives the round trip', () => {
    const t = parseTogether(text)
    expect(t.line).toBe(SAMPLE_LINE)
    expect(t.opening).toEqual(SAMPLE_OPENING)
    expect(t.chapters.map(c => c.bodies)).toEqual([['asc'], ['mars', 'venus']])
    expect(t.chapters[1]).toMatchObject({ heading: pair.heading, tropical: pair.tropical, sidereal: pair.sidereal, paragraphs: pair.paragraphs, keep: pair.keep })
  })
  it('reads the question that closes the last chapter', () => {
    const t = parseTogether('## whole: Two kinds of silence\n\nYou go quiet.\n\nQUESTION: Which of the two is it?')
    expect(t.chapters[0]).toMatchObject({ bodies: [], heading: 'Two kinds of silence', question: 'Which of the two is it?' })
  })
  it('never shows a label or a half-written heading while it streams', () => {
    for (let n = 1; n < text.length; n += 7) {
      const t = parseTogether(text.slice(0, n), { open: true })
      const shown = [t.line, ...t.opening, ...t.chapters.flatMap(c => [c.heading, c.tropical, c.sidereal, ...c.paragraphs, c.keep ?? ''])].join('\n')
      expect(shown).not.toMatch(/TROPICAL|SIDEREAL|KEEP|LINE|##|^(?:asc|mars-venus):/m)
      expect(t.chapters.every(c => c.heading)).toBe(true)
    }
  })
  it('names a chapter by its placements when its heading is lost', () => {
    expect(parseTogether('## mars-venus:\n\nYou wait.').chapters[0].heading).toBe('Mars and Venus')
  })
  it('keeps a heading with no key, and a paragraph with a word in capitals', () => {
    const t = parseTogether('## You wait\n\nNASA: that was your first word.')
    expect(t.chapters[0]).toMatchObject({ bodies: [], heading: 'You wait', paragraphs: ['NASA: that was your first word.'] })
  })
})
