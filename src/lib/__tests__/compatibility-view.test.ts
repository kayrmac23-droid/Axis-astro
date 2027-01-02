// Compatibility has two doors: /synastry, where both people are entered, and a
// tab of someone's own chart, where only the other person is asked for.
import { describe, it, expect, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Compatibility from '@/components/Compatibility'
import SiteFooter from '@/components/SiteFooter'
import SiteHeader from '@/components/SiteHeader'
import { PLATE_REACH } from '@/lib/sky/plate'
import { rise } from '@/lib/sky/rise'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))

const YOU = { year: '1999', month: '7', day: '23', latitude: '-37.65', longitude: '145.02', location: 'Melbourne' }
const forms = (html: string) => html.match(/<form/g)?.length ?? 0

describe('Compatibility', () => {
  it('asks for both people on its own page', () => {
    const html = renderToStaticMarkup(createElement(Compatibility))
    expect(forms(html)).toBe(2)
    expect(html).toContain('<h1')
  })
  it('asks only for the other person inside a chart, and does not call the details "mine"', () => {
    const html = renderToStaticMarkup(createElement(Compatibility, { you: YOU }))
    expect(forms(html)).toBe(1)
    expect(html).not.toContain('<h1')   // the chart's own heading is the h1
    expect(html).toContain('know their time')
    expect(html).not.toContain('know my time')
  })
})

describe('the home page', () => {
  it('has Log in and nothing else in its header', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader, { variant: 'home' }))
    expect(html.match(/href="[^"]*"/g)).toEqual(['href="/login"'])
  })
  it('links to neither Compatibility nor the cut Sample page in its footer', () => {
    const html = renderToStaticMarkup(createElement(SiteFooter))
    expect(html).toContain('href="/method"')
    expect(html).not.toMatch(/\/synastry|\/sample/)
  })
  // Headline and wheel share a screen: the words are 47% of a wide one.
  it.each([[1100, 740], [1440, 740], [1920, 920]])('keeps its rings out of the words at %i by %i', (w, h) => {
    const r = rise(w, h)
    expect(r.side).toBe('left')
    expect(r.X - r.R * PLATE_REACH).toBeGreaterThan(w * 0.39)
  })
  it.each([360, 390, 820, 1000])('arches the wheel under the words in the stacked layout at %i wide', w => {
    expect(rise(w, 40 + 0.84 * w).side).toBe('top')   // PreviewLanding.module.css .wheel
  })
})
