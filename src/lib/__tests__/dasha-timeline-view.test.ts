// DOCTRINE.md: DASHA TIMELINE — the rendered Chart-tab timeline.
import { describe, it, expect } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DashaTimeline from '@/components/DashaTimeline'
import DossierView from '@/components/DossierView'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'

const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.03, timezone: 10 }
const chart = calculateDualChart(BIRTH as never)
const OCT_5_2026 = Date.UTC(2026, 9, 5)
// The heading sets SIDEREAL in its own face, so read the text without the tags.
const text = (html: string) => html.replace(/<[^>]+>/g, '')
const render = (c = chart, now = OCT_5_2026) => renderToStaticMarkup(createElement(DashaTimeline, { chartData: c, now }))

describe('DashaTimeline — DOCTRINE.md: DASHA TIMELINE', () => {
  const html = render()

  it('is headed as a Sidereal technique', () => {
    expect(text(html)).toContain('SIDEREAL · VIMSHOTTARI')
  })

  it('lists the mahadashas and the current antardashas, marking now and the transition', () => {
    expect(html).toContain('Mahadasha, the long periods')
    expect(html).toContain('Antardasha, within the Ketu mahadasha')
    expect(html.match(/aria-current="true"/g)).toHaveLength(2)
    expect(html).toContain('Now, TRANSITION, just began')
    expect(html).toMatch(/Rahu<\/th><td>[A-Z][a-z]{2} 2026<\/td>/)
  })

  it('shows months only, and carries no interpretive prose', () => {
    expect(html).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b/)
    expect(html).not.toMatch(/\b(will|brings|bring|expect|forecast|predict)\b/i)
  })

  it('shows a notice and no periods without a birth time', () => {
    const unknown = calculateDualChart({ ...BIRTH, hour: 12, minute: 0, birthTimeUnknown: true } as never)
    const u = render(unknown)
    expect(u).toContain('need a birth time')
    expect(u).not.toMatch(/mahadasha/i)
  })

  it('sits in the Chart tab, whichever frame is active', () => {
    for (const frame of ['tropical', 'sidereal'] as const) {
      const page = renderToStaticMarkup(createElement(DossierView, {
        chartData: chart, rootRef: createRef<HTMLDivElement>() as never,
        title: 'Chart', castLine: 'X', ayanamsa: dms(chart.ayanamsa), rows: buildReadoutRows(chart),
        frame, onFrameChange: () => {}, selected: null, onSelect: () => {},
        readingReady: false, onCastAnother: () => {}, letter: true,
      }))
      const chartPane = page.slice(page.indexOf('id="pane-chart"'))
      expect(text(chartPane)).toContain('SIDEREAL · VIMSHOTTARI')
    }
  })
})
