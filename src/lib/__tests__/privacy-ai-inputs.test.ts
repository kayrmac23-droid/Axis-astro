// /privacy says what the AI service receives. These tests hold the page and the
// requests to each other: what is sent is named, and the birth date, time and
// place it says are not sent are in no request.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PrivacyPage from '@/app/privacy/page'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildLetterContext } from '@/lib/letter/plan'
import { letterUserBlocks } from '@/lib/letter/write'
import { buildSectionRequest } from '@/lib/reading-request'
import { NATAL_SECTION_ORDER } from '@/lib/reading-order'
import { buildEntryUserContent } from '@/lib/entries/write-entry'
import { buildSynastryDataServer } from '@/lib/synastry-uncertainty'
import { formatSynastryBlock } from '@/lib/synastry-calc'

const NOW = Date.UTC(2026, 11, 27)
const chart = calculateDualChart({
  year: 1987, month: 11, day: 2, hour: 6, minute: 15,
  latitude: 41.8781, longitude: -87.6298, timezone: -6, tzName: 'America/Chicago',
})
const page = renderToStaticMarkup(createElement(PrivacyPage)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

const requests: [string, string][] = [
  ['letter plan, Tropical', buildLetterContext(chart, 'tropical', { now: NOW })],
  ['letter plan, Sidereal', buildLetterContext(chart, 'sidereal', { now: NOW })],
  ['letter, The Divergence', letterUserBlocks({
    part: 'divergence', chartData: chart, now: NOW,
    priorParts: [{ part: 'tropical', text: 'a' }, { part: 'sidereal', text: 'b' }],
  }).map(b => b.text).join('\n')],
  ...(['tropical', 'sidereal', 'synthesis'] as const).flatMap(frame =>
    NATAL_SECTION_ORDER[frame].map((s): [string, string] =>
      [`section ${frame}/${s}`, JSON.stringify(buildSectionRequest(chart, frame, s, []).params.messages)])),
  ['chart entry', buildEntryUserContent(chart, 'moon', NOW) ?? ''],
  ['synastry', formatSynastryBlock(buildSynastryDataServer(chart, chart), 'luminaries')],
]

describe('/privacy and the AI requests', () => {
  it('no request carries the birth date, time or place', () => {
    for (const [name, sent] of requests) {
      expect(sent.length, name).toBeGreaterThan(200)
      expect(sent, name).not.toMatch(/1987|\bNovember\b|\b0?6:15\b|Chicago|41\.8|87\.6/)
    }
  })

  it('the page names the age the letter sends', () => {
    expect(requests.find(([n]) => n === 'letter, The Divergence')![1]).toContain('Age: 39.')
    expect(page).toMatch(/receives[^.]*your age in years/)
  })

  it('the page names the dates of the current planetary period', () => {
    expect(requests.find(([n]) => n === 'letter plan, Sidereal')![1]).toMatch(/Mahadasha: \w+ \(until \d{4}-\d{2}\)/)
    expect(page).toMatch(/receives[^.]*the dates of your current planetary period/)
  })
})
