// The Δ chip is labelled LAHIRI OFFSET and DOCTRINE (FRAME-SHIFT WHEEL 3) calls
// it persistent. It is the chart's own offset in either frame, never the angle
// the wheel happens to be at: that read 0°00′ in the Tropical frame and every
// value in between while the wheel turned.
import { describe, it, expect } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DossierView from '@/components/DossierView'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'

const chart = calculateDualChart({
  year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6,
})

const dossier = (frame: 'tropical' | 'sidereal') => renderToStaticMarkup(createElement(DossierView, {
  chartData: chart, rootRef: createRef<HTMLDivElement>() as never,
  title: 'Chart', castLine: 'X', ayanamsa: dms(chart.ayanamsa), rows: buildReadoutRows(chart),
  frame, onFrameChange: () => {}, selected: null, onSelect: () => {},
  readingReady: false, onCastAnother: () => {}, letter: true,
}))

describe('the LAHIRI OFFSET chip', () => {
  for (const frame of ['tropical', 'sidereal'] as const) {
    it(`shows the chart's offset, and only that, in the ${frame} frame`, () => {
      // React separates adjacent text with an empty comment in server markup.
      const html = dossier(frame).split('<!-- -->').join('')
      expect(html).toContain(`Δ ${dms(chart.ayanamsa)}</span><small>LAHIRI OFFSET</small>`)
    })
  }
})
