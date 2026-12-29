import { describe, it, expect } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DossierView from '@/components/DossierView'
import { parseLetterBlocks } from '@/components/LetterPanel'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { LETTER_FIXTURE } from './fixtures/letter-placeholder'

const chart = calculateDualChart({
  year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02,
  timezone: 10, birthTimeUnknown: false,
} as never)

function render(letter: boolean, readingReady = false) {
  return renderToStaticMarkup(createElement(DossierView, {
    chartData: chart,
    rootRef: createRef<HTMLDivElement>() as never,
    title: 'Chart', castLine: 'X', ayanamsa: dms(chart.ayanamsa),
    rows: buildReadoutRows(chart),
    frame: 'tropical', onFrameChange: () => {},
    selected: null, onSelect: () => {},
    readingReady, onCastAnother: () => {},
    letter,
  }))
}

describe('DossierView, flag off', () => {
  const html = render(false)
  it('renders the dossier with no tabs, no letter controls', () => {
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('Open your reading')
    expect(html).not.toContain('Watch the zodiac turn again')
    expect(html).not.toContain('role="tabpanel"')
  })
  it('keeps the wheel, the frame control, the readout and the actions', () => {
    expect(html).toContain('Choose one and the wheel marks it.')
    expect(html).toContain('Frame-shift chart wheel')
    expect(html).toContain('Cast another chart')
    expect(html).toContain('SAVE DOSSIER · PDF')
  })
  it('mounts the section reading, not the letter, once ready', () => {
    expect(render(false, true).length).toBeGreaterThan(html.length)
  })
})

describe('DossierView, flag on', () => {
  const html = render(true, true)
  it('has Chart and Reading tabs and opens on Chart', () => {
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/id="tab-chart"[^>]*aria-selected="true"/)
    expect(html).toMatch(/id="tab-reading"[^>]*aria-selected="false"/)
    expect(html).toContain('Open your reading')
  })
  it('keeps the wheel and readout on Chart', () => {
    expect(html).toContain('Choose one and the wheel marks it.')
    expect(html).toContain('Frame-shift chart wheel')
  })
  it('does not request the letter until Reading is opened', () => {
    expect(html).not.toContain('id="pane-reading"')
  })
})

describe('letter fixture and block parsing', () => {
  it('has three short placeholder parts in the streamed shape', () => {
    for (const part of ['tropical', 'sidereal', 'divergence'] as const) {
      const blocks = parseLetterBlocks(LETTER_FIXTURE[part])
      expect(blocks.some(b => b.kind === 'heading')).toBe(true)
      expect(blocks.some(b => b.kind === 'paragraph')).toBe(true)
      expect(LETTER_FIXTURE[part].split(/\s+/).length).toBeLessThan(150)
    }
  })
  it('parses "## " headings and paragraphs', () => {
    expect(parseLetterBlocks('## A\n\nOne.\n\nTwo.')).toEqual([
      { kind: 'heading', text: 'A' }, { kind: 'paragraph', text: 'One.' }, { kind: 'paragraph', text: 'Two.' },
    ])
  })
})
