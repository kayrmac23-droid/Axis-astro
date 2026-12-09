// app/api/sky-now/route.ts
// The sky as it is right now, for the landing hero's frame-shift wheel
// (DOCTRINE: FRAME-SHIFT WHEEL 7). No input: the chart is cast for the Royal
// Observatory, Greenwich at the current UTC time rounded down to the hour, so
// every visitor in that hour gets the same body and the CDN holds it. The
// engine runs at most once an hour whatever the traffic.
import { NextResponse } from 'next/server'
import { calculateDualChart, type DualChartData } from '@/lib/astro-calc'
import { parseBirthDataInput } from '@/lib/birth-data-validation'

// Without this, a GET that reads no request data is prerendered at build time
// and the sky would be frozen at the moment of the deploy.
export const dynamic = 'force-dynamic'

const GREENWICH = { latitude: 51.4778, longitude: -0.0015, tzName: 'Europe/London' } as const
const HOUR_MS = 3_600_000

export type SkyNowData = DualChartData & {
  /** The instant the chart is cast for, ISO 8601 UTC, on the hour. */
  instantUtc: string
}

// The wall clock in Europe/London at a UTC instant, and the offset in force.
// Read from the instant, not guessed from the wall clock, so the hour a DST
// change repeats cannot resolve to the wrong side.
function londonWallClock(utcMs: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: GREENWICH.tzName, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(utcMs))
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value)
  const [year, month, day, hour, minute] = [get('year'), get('month'), get('day'), get('hour'), get('minute')]
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  return { year, month, day, hour, minute, timezone: (wallAsUtc - utcMs) / HOUR_MS }
}

export async function GET() {
  try {
    const utcMs = Math.floor(Date.now() / HOUR_MS) * HOUR_MS
    const parsed = parseBirthDataInput(
      { ...londonWallClock(utcMs), ...GREENWICH },
      // The offset above is already the one in force at this instant.
      { label: 'Sky now', resolveTzName: false },
    )
    if (!parsed.ok) throw new Error(parsed.error)

    // The current year is inside 1885–2099, so Pluto is local (no JPL call).
    const chart = calculateDualChart(parsed.data, { plutoSource: 'local-meeus' })
    const body: SkyNowData = { ...chart, instantUtc: new Date(utcMs).toISOString() }
    return NextResponse.json(body, {
      headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' },
    })
  } catch (error) {
    console.error('Sky-now error:', error instanceof Error ? error.message : error)
    return NextResponse.json(
      { error: 'SKY_UNAVAILABLE' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
