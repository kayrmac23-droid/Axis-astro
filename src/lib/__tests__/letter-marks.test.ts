// The reader's paragraph marks (lib/letter-marks.ts) and the gate that shows
// them only where an event can be recorded (analyticsActive, lib/analytics.ts).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { markTargets, letterMarkProperties, MARK_TEXT_MAX, LETTER_MARK_EVENT } from '@/lib/letter-marks'
import { parseLetterBlocks } from '@/components/LetterPanel'

describe('markTargets', () => {
  it('numbers paragraphs only, and carries the heading each sits under', () => {
    const blocks = parseLetterBlocks('Opening line.\n\n## First Theme\n\nOne.\n\nTwo.\n\n## Second Theme\n\nThree.')
    expect(markTargets(blocks)).toEqual([
      { theme: '', paragraph: 0 },
      null,
      { theme: 'First Theme', paragraph: 1 },
      { theme: 'First Theme', paragraph: 2 },
      null,
      { theme: 'Second Theme', paragraph: 3 },
    ])
  })
})

describe('letterMarkProperties', () => {
  const base = { part: 'tropical' as const, theme: 'A Theme', paragraph: 3, verdict: 'yes' as const, text: 'You start things.', writer: 'letter-writer-v5' }

  it('carries part, theme, paragraph, verdict, text and writer, and never birth data', () => {
    const p = letterMarkProperties(base)
    expect(p).toEqual({ part: 'tropical', theme: 'A Theme', paragraph: 3, verdict: 'yes', text: 'You start things.', writer: 'letter-writer-v5' })
    expect(Object.keys(p).sort()).toEqual(['paragraph', 'part', 'text', 'theme', 'verdict', 'writer'])
  })

  it('caps the text and names an unknown writer', () => {
    const p = letterMarkProperties({ ...base, text: 'x'.repeat(MARK_TEXT_MAX + 50), writer: '' })
    expect((p.text as string).length).toBe(MARK_TEXT_MAX)
    expect(p.writer).toBe('unknown')
  })

  it('is one named event', () => {
    expect(LETTER_MARK_EVENT).toBe('letter_mark')
  })
})

describe('analyticsActive: marks show only where they can be recorded', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.NEXT_PUBLIC_POSTHOG_KEY })

  it('is false on the server', async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_test'
    const { analyticsActive } = await import('@/lib/analytics')
    expect(analyticsActive()).toBe(false)
  })

  it('is false without a key', async () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', {})
    const { analyticsActive } = await import('@/lib/analytics')
    expect(analyticsActive()).toBe(false)
  })

  it('is false when the browser sends Do Not Track, true otherwise', async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_test'
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', { doNotTrack: '1' })
    const { analyticsActive } = await import('@/lib/analytics')
    expect(analyticsActive()).toBe(false)
    vi.stubGlobal('navigator', { doNotTrack: null })
    expect(analyticsActive()).toBe(true)
  })
})

describe('the privacy page states what a mark sends', () => {
  it('names the mark, the paragraph text, and the absence of birth details', () => {
    const page = readFileSync(join(process.cwd(), 'src/app/privacy/page.tsx'), 'utf8')
    expect(page).toMatch(/Your marks on your reading/)
    expect(page).toMatch(/with the text of that paragraph/)
    expect(page).toMatch(/never sent with your birth details/)
  })
})
