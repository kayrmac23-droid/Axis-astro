// The results page: the combined reading first, each account and the chart in
// tabs, and nothing asked for until its tab is opened.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Results, { ChartTab } from '@/components/axis/Results'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { SAMPLE_BIRTH } from '@/lib/sample-reading'

const known = calculateDualChart(SAMPLE_BIRTH as never)
const unknown = calculateDualChart({ ...SAMPLE_BIRTH, hour: 12, minute: 0, birthTimeUnknown: true } as never)
const props = (data = known) => ({ data, rows: buildReadoutRows(data), line: '2 November 1987, 6:15 am, Chicago' })
const page = (data = known) => renderToStaticMarkup(createElement(Results, { ...props(data), onCastAnother: () => {} }))
const chart = (data = known, frame: 'tropical' | 'sidereal' = 'tropical') =>
  renderToStaticMarkup(createElement(ChartTab, { ...props(data), frame, onFrame: () => {}, actions: null })).split('<!-- -->').join('')

describe('the results page', () => {
  it('opens on the combined reading, with each account, the chart and synastry beside it', () => {
    const html = page()
    expect(Array.from(html.matchAll(/role="tab"[^>]*>([^<]+)</g)).map(m => m[1])).toEqual(['You', 'Tropical', 'Sidereal', 'Chart'])
    expect(html).toMatch(/aria-selected="true"[^>]*>You</)
    expect(html).toContain('href="/synastry"')
    expect(html).toContain('2 November 1987, 6:15 am, Chicago')
  })
  it('mounts only the open tab, so an account nobody opens is never written', () => {
    expect(page().match(/role="tabpanel"/g)).toHaveLength(1)
  })
  it('gives no invented time or percentage while the reading is prepared', () => {
    expect(page()).not.toMatch(/\d+ ?(%|seconds|minutes)/)
  })
  it('says what an unknown birth time leaves out, and nothing when the time is known', () => {
    expect(page(unknown)).toContain('no rising sign')
    expect(page()).not.toContain('no rising sign')
  })
})

describe('the Chart tab', () => {
  it('carries the dasha periods in either frame, headed as Sidereal', () => {
    for (const f of ['tropical', 'sidereal'] as const) expect(chart(known, f)).toContain('SIDEREAL · VIMSHOTTARI')
  })
  it('states the chart’s own offset in either frame', () => {
    for (const f of ['tropical', 'sidereal'] as const) expect(chart(known, f)).toContain(`${dms(known.ayanamsa)} apart`)
  })
  it('keeps every position and where the numbers come from', () => {
    expect(chart()).toContain('READOUT')
    expect(chart()).toContain('VSOP87')
  })
  it('shows no rising sign or house without a birth time', () => {
    expect(chart(unknown)).not.toContain('data-body="asc"')
    expect(chart(unknown)).toContain('there are no houses')
  })
})
