// The page's side of /api/letter: one part, streamed, retried once, and
// stopped for good by a quota or a fatal failure.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fetchPairSection, fetchPart, parseAccount } from '@/lib/reading-parts'
import { bodiesIn } from '@/lib/reading-focus'
import { ReadingUnavailableError, streamErrorSentinel } from '@/lib/reading-stream'

const stream = (chunks: string[], headers = {}) => new Response(new ReadableStream({
  start(c) { for (const x of chunks) c.enqueue(new TextEncoder().encode(x)); c.close() },
}), { headers: { 'X-Axis-Writer': 'v1', 'X-Axis-Target-Words': '1450', ...headers } })
const birth = { year: 1987, month: 11, day: 2 } as never

describe('fetchPart', () => {
  const calls = vi.fn()
  beforeEach(() => { vi.stubGlobal('fetch', calls); calls.mockReset(); vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 }) })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('hands over the text as it arrives, with who wrote it and how long it will be', async () => {
    calls.mockResolvedValue(stream(['LINE: You ', 'wait.']))
    const seen: string[] = []
    let info: unknown
    expect(await fetchPart({ birthData: birth, part: 'together-1', onText: t => seen.push(t), onStart: i => { info = i } })).toEqual({ text: 'LINE: You wait.', cutShort: false })
    expect(seen).toEqual(['LINE: You ', 'LINE: You wait.'])
    expect(info).toEqual({ writer: 'v1', target: 1450 })
    expect(JSON.parse(calls.mock.calls[0][1].body)).toMatchObject({ part: 'together-1' })
  })
  it('tries once more after a passing failure, and never shows its marker', async () => {
    calls.mockResolvedValueOnce(stream(['You wait.', streamErrorSentinel({ fatal: false, code: 'x', message: '' } as never)])).mockResolvedValueOnce(stream(['You go.']))
    const seen: string[] = []
    expect((await fetchPart({ birthData: birth, part: 'tropical', onText: t => seen.push(t) })).text).toBe('You go.')
    expect(seen.join()).not.toContain('AXIS_STREAM')
    expect(calls).toHaveBeenCalledTimes(2)
  })
  it('stops for good on a quota, and says why', async () => {
    calls.mockResolvedValue(new Response(JSON.stringify({ message: 'Come back tomorrow.' }), { status: 429, headers: { 'X-Axis-Quota': 'chart' } }))
    await expect(fetchPart({ birthData: birth, part: 'tropical', onText: () => {} })).rejects.toBeInstanceOf(ReadingUnavailableError)
    expect(calls).toHaveBeenCalledTimes(1)
  })
  it('says when a part was cut short', async () => {
    calls.mockResolvedValue(stream(['You wait.', '\n\n[AXIS_TRUNCATED]']))
    expect(await fetchPart({ birthData: birth, part: 'tropical', onText: () => {} })).toEqual({ text: 'You wait.', cutShort: true })
  })
})

describe('an account on its own', () => {
  it('takes its title from its first heading, and each section’s placements from its words', () => {
    const a = parseAccount('## You live at full depth\n\nYou feel it.\n\n## The late answer\n\nYour Moon squares Saturn, and Saturn waits. Your Moon does too.\n\nYou wait.')
    expect(a.heading).toBe('You live at full depth')
    expect(a.sections).toEqual([
      { bodies: [], heading: '', paragraphs: ['You feel it.'] },
      { bodies: ['moon', 'saturn'], heading: 'The late answer', paragraphs: ['Your Moon squares Saturn, and Saturn waits. Your Moon does too.', 'You wait.'] },
    ])
  })
  it('looks at one placement when the others are asides', () => {
    expect(bodiesIn('Your Sun leads. The Sun is yours, the Sun stays, the Sun goes. Mars passes.')).toEqual(['sun'])
    expect(bodiesIn('Scorpio was rising, and your Ascendant is there.')).toEqual(['asc'])
    expect(bodiesIn('A quiet day. The sunny moonlit kitchen.')).toEqual([])
  })
})

describe('fetchPairSection', () => {
  it('asks for a section with both births, and each chart’s own Pluto', async () => {
    const calls = vi.fn(async (_u: string, _i: RequestInit) => stream(['## The Luminaries\n\nYou both wait.']))
    vi.stubGlobal('fetch', calls)
    const who = (year: number) => ({ birthData: { year }, plutoLongitude: year / 10, plutoSource: 'local-meeus' })
    const got = await fetchPairSection({ pair: { personA: who(1987), personB: who(1985) } as never, section: 'luminaries', onText: () => {} })
    expect(got.text).toContain('You both wait.')
    expect(calls.mock.calls[0][0]).toBe('/api/reading')
    expect(JSON.parse(calls.mock.calls[0][1].body as string)).toEqual({
      birthA: { year: 1987 }, birthB: { year: 1985 }, section: 'synastry', planetSection: 'luminaries',
      plutoLongitudeA: 198.7, plutoSourceA: 'local-meeus', plutoLongitudeB: 198.5, plutoSourceB: 'local-meeus',
    })
    vi.unstubAllGlobals()
  })
})
