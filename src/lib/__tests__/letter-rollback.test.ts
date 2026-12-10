// Rollback: with AXIS_LETTER and NEXT_PUBLIC_AXIS_LETTER both off, the page and
// the routes are what they were before the letter existed. The steps for the
// switch-over are in the PR that prepares it; this pins the way back.
import { describe, it, expect, afterEach } from 'vitest'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextRequest } from 'next/server'
import DossierView from '@/components/DossierView'
import { POST as letterPost } from '@/app/api/letter/route'
import { POST as entryPost } from '@/app/api/entry/route'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows, dms } from '@/lib/readout'
import { letterEnabled, letterFixtureEnabled } from '@/lib/letter-flag'

const BIRTH = { year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 }
const chart = calculateDualChart(BIRTH)

const page = (letter: boolean) => renderToStaticMarkup(createElement(DossierView, {
  chartData: chart, rootRef: createRef<HTMLDivElement>() as never,
  title: 'Chart', castLine: 'X', ayanamsa: dms(chart.ayanamsa), rows: buildReadoutRows(chart),
  frame: 'tropical', onFrameChange: () => {}, selected: null, onSelect: () => {},
  deltaRef: createRef<HTMLSpanElement>() as never, readingReady: true, onCastAnother: () => {}, letter,
}))

const req = (url: string, body: unknown) => new NextRequest(url, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
})

describe('both flags off', () => {
  const prior = process.env.AXIS_LETTER
  afterEach(() => { if (prior === undefined) delete process.env.AXIS_LETTER; else process.env.AXIS_LETTER = prior })

  it('the client flags default to off', () => {
    expect(letterEnabled({})).toBe(false)
    expect(letterFixtureEnabled({})).toBe(false)
  })

  it('the results page is the stacked dossier: no tabs, the section reading mounted', () => {
    const html = page(false)
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('READ YOUR DOSSIER')
    expect(html).toContain('READOUT')
    expect(html).toContain('CAST ANOTHER CHART')
    // The section pipeline's panel is mounted: the page is longer with it than the letter page is.
    expect(html.length).toBeGreaterThan(page(true).length)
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
