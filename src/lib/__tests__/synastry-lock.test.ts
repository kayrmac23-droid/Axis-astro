// Synastry comes with the subscription, which does not exist yet, so both
// routes refuse every request: before the body is parsed or a chart is cast
// (/api/synastry), and before the cache is read (/api/reading, covered in
// paywall.test.ts beside the natal wall). AXIS_PAYWALL_ENABLED has no say.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

const calculate = vi.hoisted(() => vi.fn())
vi.mock('@/lib/astro-calc', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/astro-calc')>()
  return { ...actual, calculateDualChart: calculate }
})

import { POST } from '@/app/api/synastry/route'
import SynastryPage from '@/app/synastry/page'
import { sectionLocked, isPaywallResponse } from '@/lib/paywall'

const birth = { year: 1990, month: 3, day: 4, hour: 9, minute: 30, latitude: 51.5, longitude: -0.12, timezone: 0 }
const post = (body: string) => POST(new NextRequest('https://x/api/synastry', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body,
}))

describe('synastry lock', () => {
  beforeEach(() => calculate.mockClear())
  afterEach(() => { delete process.env.AXIS_PAYWALL_ENABLED })

  for (const flag of [undefined, 'false', 'true']) {
    it(`refuses with AXIS_PAYWALL_ENABLED=${flag}, and casts no chart`, async () => {
      if (flag) process.env.AXIS_PAYWALL_ENABLED = flag
      const res = await post(JSON.stringify({ personA: birth, personB: birth }))
      expect(isPaywallResponse(res)).toBe(true)
      expect((await res.json()).message).toMatch(/subscription/)
      expect(calculate).not.toHaveBeenCalled()
      expect(sectionLocked('synastry', 'luminaries')).toBe(true)
    })
  }

  it('refuses before it parses the body', async () => {
    expect((await post('not json')).status).toBe(402)
  })

  it('the page shows the locked state: no form, button, price or date', () => {
    const html = renderToStaticMarkup(createElement(SynastryPage))
    expect(html).toMatch(/subscription/)
    expect(html).not.toMatch(/<(form|input|button)\b/)
    expect(html).not.toMatch(/[$£€]|\b20\d\d\b|soon/i)
  })
})
