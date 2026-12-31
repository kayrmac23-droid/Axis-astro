// The READING tab with the main reading on: headings come from the chart and
// are there before any prose, prose lands under its planet, and nothing the
// reader has seen is lost to a failure.
import { afterEach, describe, it, expect, vi } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DossierView from '@/components/DossierView'
import { MainReadingView, type MainReadingViewProps } from '@/components/MainReadingPanel'
import { calculateDualChart, type DualChartData } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { fetchLetterPart } from '@/lib/letter-fetch'
import { acrossAttempts, splitEntries } from '@/lib/main-reading/entries'
import { mainReadingFacts } from '@/lib/main-reading/facts'
import { buildReadoutRows, dms } from '@/lib/readout'
import { uncertainSigns } from '@/lib/sign-range'

const known = calculateDualChart(EXAMPLE_BIRTH)
/** As /api/calculate returns it: no birth time, with the unfixed signs listed. */
function untimed(day: number): DualChartData {
  const c = calculateDualChart({ ...EXAMPLE_BIRTH, day, hour: 12, minute: 0, birthTimeUnknown: true })
  return { ...c, signUncertain: uncertainSigns(c) }
}
const view = (chart: DualChartData, over: Partial<MainReadingViewProps> = {}) => renderToStaticMarkup(createElement(MainReadingView, {
  rows: buildReadoutRows(chart), timeKnown: chart.birthData.birthTimeUnknown !== true,
  text: '', status: 'streaming', onRetry: () => {}, onSeeRotation: () => {}, ...over,
}))
/** The words between the tags, one space apart. */
const words = (html: string) => html.split('<').map(piece => piece.slice(piece.indexOf('>') + 1).trim()).filter(Boolean).join(' ')
/** Each heading as it reads aloud: "Moon : TROPICAL Cancer SIDEREAL Gemini". */
const headings = (html: string) => html.split('<h2').slice(1).map(h => words(h.slice(h.indexOf('>') + 1, h.indexOf('</h2>'))))
/** The markup between one planet's heading and the next. */
const entry = (html: string, name: string) => html.split(/<h2/).find(s => s.includes(`>${name}<`)) ?? ''

describe('MainReadingView', () => {
  it('shows all nine headings, from the chart, before any prose', () => {
    expect(headings(view(known))).toEqual([
      'Rising sign : TROPICAL Taurus SIDEREAL Aries',
      'Sun : TROPICAL Pisces SIDEREAL Pisces',
      'Moon : TROPICAL Cancer SIDEREAL Gemini',
      ...mainReadingFacts(known).slice(3).map(b => expect.stringMatching(new RegExp(`: TROPICAL ${b.signs.tropical} SIDEREAL ${b.signs.sidereal}$`))),
    ])
  })
  it('puts prose under its own planet, whatever heading the writer used', () => {
    const html = view(known, { text: '### Moon\n\nYou keep in touch.\n\n## Rahu\n\nYou want more.', status: 'done' })
    expect(entry(html, 'Moon')).toContain('You keep in touch.')
    expect(entry(html, 'North node')).toContain('You want more.')
    expect(entry(html, 'Sun')).not.toContain('You ')
  })
  it('leaves out the rising sign with no birth time, and says so', () => {
    const fixed = [10, 11, 12, 13, 14, 15, 16].map(untimed).find(c => !c.signUncertain?.length)!
    const html = view(fixed)
    expect(headings(html)).toHaveLength(8)
    expect(html).not.toContain('>Rising sign<')
    expect(html).toContain('Your birth time is unknown, so this reading leaves out the rising sign and the houses.')
    expect(html).not.toContain('left out too')
    expect(view(known)).not.toContain('Your birth time is unknown')
  })
  it('leaves out a planet that changes sign on the birth day, and says which', () => {
    const c = [10, 11, 12, 13, 14, 15, 16].map(untimed).find(x => x.signUncertain?.some(u => u.name === 'Moon'))!
    const html = view(c)
    expect(headings(html).some(h => h.startsWith('Moon'))).toBe(false)
    expect(html).toContain('The Moon changes sign on your birth day, so it is left out too.')
    expect(headings(html)).toHaveLength(mainReadingFacts(c).length)
  })
  it('keeps what the reader has when the reading fails, and offers a retry', () => {
    const text = '## Rising sign\n\nYou arrive early.\n\n## Sun\n\nYou keep promises.\n\n[AXIS_STREAM_ERROR: generation failed]'
    const html = view(known, { text, status: 'failed', error: 'The connection dropped.' })
    expect(html).toContain('You arrive early.')
    expect(html).toContain('You keep promises.')
    expect(html).toContain('Try again')
    expect(html).toContain('The connection dropped.')
    expect(html).not.toContain('AXIS_STREAM_ERROR')
  })
  it('ends on the way back to the chart, once done', () => {
    expect(view(known, { text: '## Sun\n\nYou wait.', status: 'done' })).toContain('Watch the zodiac turn again')
    expect(view(known)).not.toContain('Watch the zodiac turn again')
  })
  it('tells the wheel what each written passage is about, and nothing for a heading still waiting', () => {
    const html = view(known, { text: '## Moon\n\nYou keep in touch.\n\nUranus sits opposite your Moon, so you go quiet.', status: 'done' })
    expect(html).toContain('data-part="main"')
    expect(Array.from(entry(html, 'Moon').matchAll(/data-bodies="([^"]*)"/g)).map(m => m[1]).filter(b => b.startsWith('moon'))).toEqual(['moon', 'moon', 'moon,uranus'])   // the heading, then each paragraph
    expect(view(known)).not.toContain('data-bodies')
  })
  it('offers a mark under each finished paragraph where marks are on', () => {
    const text = '## Sun\n\nYou wait.\n\nYou finish.'
    expect((view(known, { text, status: 'done', marks: {}, onMark: () => {} }).match(/That’s me/g) ?? []).length).toBe(2)
    expect(view(known, { text, status: 'done' })).not.toMatch(/That’s me/)
  })
})

// A request that breaks is made again, and the second answer starts from the
// first planet in different words. What the reader has finished stays put.
describe('a reading that breaks and starts again', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const entries = (say: string, names: string[]) => names.map(n => `## ${n}\n\n${say} ${n}.`).join('\n\n')
  const BROKEN = '\n\n[AXIS_STREAM_ERROR: generation failed]'
  /** Every text the page shows, through the real request loop. */
  async function shownFor(replies: string[]) {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(replies.shift())))
    const page = acrossAttempts()
    const seen: string[] = []
    const full = await fetchLetterPart({ birthData: known.birthData, part: 'main', onText: t => { seen.push(page.add(t)) }, onResponse: page.begin }).catch(() => null)
    return { seen, last: full === null ? seen[seen.length - 1] : page.add(full), failed: full === null }
  }
  const said = (text: string) => splitEntries(text).map(e => e.paragraphs.join(' '))

  it('keeps five finished entries when the second attempt breaks in its first', async () => {
    const { last, failed } = await shownFor([entries('First', ['Rising sign', 'Sun', 'Moon', 'Mercury', 'Venus']) + '\n\n## Mars\n\nYou pu' + BROKEN, '## Rising sign\n\nSecond Ri' + BROKEN])
    expect(failed).toBe(true)
    expect(said(last)).toEqual(['First Rising sign.', 'First Sun.', 'First Moon.', 'First Mercury.', 'First Venus.', 'You pu'])
  })
  it('takes only what is missing from an attempt that finishes', async () => {
    const { seen, last } = await shownFor([entries('First', ['Rising sign', 'Sun']) + '\n\n## Moon\n\nHalf a' + BROKEN, entries('Second', ['Rising sign', 'Sun', 'Moon', 'Mercury'])])
    expect(said(last)).toEqual(['First Rising sign.', 'First Sun.', 'Second Moon.', 'Second Mercury.'])
    expect(seen.slice(1).every(t => t.includes('First Rising sign.'))).toBe(true)
  })
  it('shows a reading that never breaks exactly as it came', async () => {
    const whole = entries('First', ['Rising sign', 'Sun'])
    expect((await shownFor([whole])).last).toBe(whole)
  })
})

describe('DossierView', () => {
  const render = (over: Record<string, unknown>) => renderToStaticMarkup(createElement(DossierView, {
    chartData: known, rootRef: createRef<HTMLDivElement>() as never, title: 'Chart', castLine: 'X', ayanamsa: dms(known.ayanamsa),
    rows: buildReadoutRows(known), frame: 'tropical', onFrameChange: () => {}, selected: null, onSelect: () => {},
    readingReady: true, onCastAnother: () => {}, letter: true, ...over,
  }))
  it('is unchanged with the main reading off', () => {
    expect(render({ mainReading: false })).toBe(render({}))
    expect(render({ letter: false, mainReading: true })).toBe(render({ letter: false }))
  })
})
