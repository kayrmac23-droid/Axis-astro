// /api/sky-now: the landing hero's sky. No input, cast for Greenwich at the
// current UTC hour, held by the CDN for an hour.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { GET } from '@/app/api/sky-now/route'

afterEach(() => vi.useRealTimers())

describe('/api/sky-now', () => {
  it('casts for Greenwich at the UTC hour, rounded down, and is CDN-cacheable', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-02T14:47:31Z'))   // BST: London wall clock is 15:47
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('public, s-maxage=3600, stale-while-revalidate=600')
    const body = await res.json()
    expect(body.instantUtc).toBe('2026-07-02T14:00:00.000Z')
    expect(body.birthData).toMatchObject({ year: 2026, month: 7, day: 2, hour: 15, minute: 0, timezone: 1, tzName: 'Europe/London' })
    expect(body.birthData.latitude).toBeCloseTo(51.4778, 4)
    expect(body.birthData.longitude).toBeCloseTo(-0.0015, 4)
    expect(body.ayanamsa).toBeGreaterThan(24)
    expect(body.ayanamsa).toBeLessThan(25)
  })

  it('reads winter as GMT', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T03:59:59Z'))
    const body = await (await GET()).json()
    expect(body.instantUtc).toBe('2026-12-09T03:00:00.000Z')
    expect(body.birthData).toMatchObject({ hour: 3, timezone: 0 })
  })

  it('gives the same chart for the whole hour', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T10:00:00Z'))
    const a = await (await GET()).json()
    vi.setSystemTime(new Date('2026-12-09T10:59:59Z'))
    const b = await (await GET()).json()
    expect(b).toEqual(a)
  })
})
