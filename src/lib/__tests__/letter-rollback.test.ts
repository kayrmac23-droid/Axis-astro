// Rollback: with AXIS_LETTER off, the page and the routes are what they were
// before the letter existed. This pins the way back.
import { describe, it, expect, afterEach } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextRequest } from 'next/server'
import DossierView from '@/components/DossierView'
import { POST as letterPost } from '@/app/api/letter/route'
import { POST as entryPost } from '@/app/api/entry/route'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { readFileSync } from 'node:fs'

const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 }
const chart = calculateDualChart(BIRTH)

const page = (readingReady: boolean) => renderToStaticMarkup(createElement(DossierView, {
  chartData: chart, rootRef: createRef<HTMLDivElement>() as never,
  title: 'Chart', castLine: 'X', ayanamsa: dms(chart.ayanamsa), rows: buildReadoutRows(chart),
  frame: 'tropical', onFrameChange: () => {}, selected: null, onSelect: () => {},
  readingReady, onCastAnother: () => {},
}))

const req = (url: string, body: unknown) => new NextRequest(url, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
})

describe('the flag off', () => {
  const prior = process.env.AXIS_LETTER
  afterEach(() => { if (prior === undefined) delete process.env.AXIS_LETTER; else process.env.AXIS_LETTER = prior })

  it('the results page is the stacked dossier: no tabs, the section reading mounted', () => {
    const html = page(true)
    expect(html).not.toContain('role="tablist"')
    expect(html).toContain('READOUT')
    expect(html).toContain('Frame-shift chart wheel')
    expect(html).toContain('CAST ANOTHER CHART')
    expect(html).toContain('SAVE DOSSIER · PDF')
    // The section pipeline's panel is mounted: the page is longer with it.
    expect(html.length).toBeGreaterThan(page(false).length)
  })

  it('/cast shows it whenever the flag is off, and only then', () => {
    const flow = readFileSync('src/components/axis/CastFlow.tsx', 'utf8')
    expect(flow).toMatch(/&& letter && \(\s*<Results/)
    expect(flow).toMatch(/&& !letter && \(\s*<DossierView/)
  })

  it('/api/letter and /api/entry answer 404', async () => {
    delete process.env.AXIS_LETTER
    expect((await letterPost(req('https://x/api/letter', { birthData: BIRTH, part: 'tropical' }))).status).toBe(404)
    expect((await entryPost(req('https://x/api/entry', { birthData: BIRTH, body: 'sun' }))).status).toBe(404)
    process.env.AXIS_LETTER = 'false'
    expect((await letterPost(req('https://x/api/letter', { birthData: BIRTH, part: 'tropical' }))).status).toBe(404)
    expect((await entryPost(req('https://x/api/entry', { birthData: BIRTH, body: 'sun' }))).status).toBe(404)
  })
})
