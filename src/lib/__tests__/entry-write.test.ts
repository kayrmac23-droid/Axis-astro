// The Chart tab's body entries: what the writer is given, what it must return,
// what the scan rejects. No model call: the SDK client is a stub.
import { describe, it, expect, vi } from 'vitest'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildBodyEntryFacts, ENTRY_BODIES } from '@/lib/interpretation-engine'
import {
  ENTRY_PROMPT_VERSION, ENTRY_BRIEF, buildEntryUserContent, parseEntry, entryFaults, writeBodyEntry, EntryUnavailableError,
} from '@/lib/entries/write-entry'
import { entryCacheKey, getCachedEntry, setCachedEntry, clearEntryMemoryCache } from '@/lib/entries/cache'
import { detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { entryBodyFor } from '@/components/BodyEntryPanel'

const BIRTH = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.02, timezone: 10, tzName: 'Australia/Melbourne',
}
const chart = calculateDualChart(BIRTH)
const NOW = Date.UTC(2026, 11, 10)

const REPLY = 'TROPICAL\nYou hold the Sun in your fifth house, in its own sign. That placement shows up as warmth you give freely.\nSIDEREAL\nYou hold the Sun in Cancer, in a friendly sign, in Pushya. That placement shows up as care that stays.'

function stubClient(text = REPLY) {
  const create = vi.fn(async () => ({
    stop_reason: 'end_turn',
    content: [{ type: 'text', text }],
    usage: { input_tokens: 10, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  }))
  return { client: { messages: { create } } as never, create }
}

describe('entry facts', () => {
  it('give each frame its own evidence and no other frame\'s', () => {
    const t = buildBodyEntryFacts(chart, 'tropical', 'moon', NOW)!
    const s = buildBodyEntryFacts(chart, 'sidereal', 'moon', NOW)!
    expect(t).toMatch(/ASPECTS/)
    expect(t).not.toMatch(/Nakshatra|DRISHTI/i)
    expect(s).toMatch(/Nakshatra/)
    expect(s).toMatch(/DRISHTI/i)
    expect(s).not.toMatch(/ASPECTS \(tightest first\)/)
  })

  it('name the dasha only for a body that is a period lord', () => {
    // Ketu mahadasha / Rahu antardasha on the reference chart at NOW.
    expect(buildBodyEntryFacts(chart, 'sidereal', 'ketu', NOW)).toMatch(/VIMSHOTTARI/)
    expect(buildBodyEntryFacts(chart, 'sidereal', 'rahu', NOW)).toMatch(/VIMSHOTTARI/)
    expect(buildBodyEntryFacts(chart, 'sidereal', 'sun', NOW)).not.toMatch(/VIMSHOTTARI/)
  })

  it('exist for every entry body in both frames', () => {
    for (const body of ENTRY_BODIES) {
      expect(buildBodyEntryFacts(chart, 'tropical', body, NOW), `tropical ${body}`).toBeTruthy()
      expect(buildBodyEntryFacts(chart, 'sidereal', body, NOW), `sidereal ${body}`).toBeTruthy()
    }
  })

  it('say the houses are unreliable when the birth time is unknown, and the brief says to name none', () => {
    const noTime = calculateDualChart({ ...BIRTH, hour: 12, minute: 0, birthTimeUnknown: true })
    for (const frame of ['tropical', 'sidereal'] as const) {
      expect(buildBodyEntryFacts(noTime, frame, 'sun', NOW)).toMatch(/BIRTH TIME UNKNOWN/)
      expect(buildBodyEntryFacts(chart, frame, 'sun', NOW)).not.toMatch(/BIRTH TIME UNKNOWN/)
    }
    expect(ENTRY_BRIEF).toMatch(/birth time is unknown, give no house/)
  })

  it('give no Ascendant entry without a birth time', () => {
    const noTime = calculateDualChart({ ...BIRTH, hour: 12, minute: 0, birthTimeUnknown: true })
    expect(buildBodyEntryFacts(noTime, 'tropical', 'ascendant', NOW)).toBeNull()
    expect(buildBodyEntryFacts(noTime, 'tropical', 'sun', NOW)).toBeTruthy()
  })
})

describe('writeBodyEntry', () => {
  it('makes one model call and returns both frames', async () => {
    const { client, create } = stubClient()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const entry = await writeBodyEntry(chart, 'sun', { client, now: NOW })
    expect(create).toHaveBeenCalledTimes(1)
    expect(entry.tropical).toMatch(/fifth house/)
    expect(entry.sidereal).toMatch(/Pushya/)
  })

  it('sends both frames\' facts in the one request', async () => {
    const { client, create } = stubClient()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await writeBodyEntry(chart, 'sun', { client, now: NOW })
    const sent = (create.mock.calls[0] as unknown as [{ messages: { content: string }[] }])[0].messages[0].content
    expect(sent).toContain('=== TROPICAL FACTS ===')
    expect(sent).toContain('=== SIDEREAL FACTS ===')
  })

  it('refuses a reply cut off at the token limit, even with both labels present', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const create = vi.fn(async () => ({
      stop_reason: 'max_tokens', content: [{ type: 'text', text: REPLY }],
      usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    }))
    await expect(writeBodyEntry(chart, 'sun', { client: { messages: { create } } as never, now: NOW })).rejects.toBeInstanceOf(EntryUnavailableError)
  })

  it('refuses a reply that lacks a frame', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    for (const bad of ['TROPICAL\nOnly this.', 'You hold the Sun.', 'TROPICAL\nOne.\nSIDEREAL\n']) {
      await expect(writeBodyEntry(chart, 'sun', { client: stubClient(bad).client, now: NOW })).rejects.toBeInstanceOf(EntryUnavailableError)
    }
  })

  it('names the faults when asked to rewrite', () => {
    const c = buildEntryUserContent(chart, 'sun', NOW, ['tropical: prediction "you will"'])!
    expect(c).toContain('REWRITE REQUIRED')
    expect(c).toContain('you will')
  })

  it('parses both accounts', () => {
    expect(parseEntry(REPLY)).toEqual({
      tropical: expect.stringContaining('fifth house'),
      sidereal: expect.stringContaining('Pushya'),
    })
  })
})

describe('entry scan', () => {
  it('passes the reference reply', () => {
    expect(entryFaults(parseEntry(REPLY)!)).toEqual([])
  })
  it('lets the technique show: orbs, houses, nakshatras are not faults on this tab', () => {
    const shown = { tropical: 'You have the Moon trine Mercury at an orb of 0°, in your ninth house.', sidereal: 'Your Moon sits in Anuradha, ruled by Saturn, in Scorpio.' }
    expect(entryFaults(shown)).toEqual([])
  })
  it('rejects ranking between the two accounts', () => {
    const faults = entryFaults({ tropical: 'You hold the Sun in Leo.', sidereal: 'Underneath that, the deeper truth is Cancer. This is what the Tropical account misses.' })
    expect(faults.length).toBeGreaterThan(0)
  })
  it('rejects a prediction', () => {
    expect(entryFaults({ tropical: 'You will meet someone soon.', sidereal: 'You hold Cancer.' }).length).toBeGreaterThan(0)
  })
})

describe('the brief', () => {
  it('names both frames, shows the technique, and states THE LAW', () => {
    expect(ENTRY_BRIEF).toMatch(/Tropical account/)
    expect(ENTRY_BRIEF).toMatch(/Sidereal account/)
    expect(ENTRY_BRIEF).toMatch(/technique is shown/)
    expect(ENTRY_BRIEF).toMatch(/Neither is the deeper/)
  })
  it('contains no phrase the doctrine scan bans', () => {
    expect(detectBannedPhrasings(ENTRY_BRIEF)).toEqual([])
  })
  it('asks for British spelling and about 180 words', () => {
    expect(ENTRY_BRIEF).toMatch(/British English/)
    expect(ENTRY_BRIEF).toMatch(/180 words/)
  })
})

describe('entry cache', () => {
  it('keys on body, prompt version, chart and dasha', () => {
    const a = entryCacheKey(chart.birthData, 'sun', 'Ketu/Rahu')
    expect(a).toBe(entryCacheKey(chart.birthData, 'sun', 'Ketu/Rahu'))
    expect(a).not.toBe(entryCacheKey(chart.birthData, 'moon', 'Ketu/Rahu'))
    expect(a).not.toBe(entryCacheKey(chart.birthData, 'sun', 'Ketu/Venus'))
    expect(a).not.toBe(entryCacheKey({ ...chart.birthData, minute: 46 }, 'sun', 'Ketu/Rahu'))
    expect(ENTRY_PROMPT_VERSION).toBe('entry-v3')
  })
  it('round-trips an entry and drops nothing', async () => {
    clearEntryMemoryCache()
    const key = entryCacheKey(chart.birthData, 'sun', 'x')
    expect(await getCachedEntry(key)).toBeNull()
    const entry = parseEntry(REPLY)!
    await setCachedEntry(key, entry)
    expect(await getCachedEntry(key)).toEqual(entry)
  })
})

describe('which taps open an entry', () => {
  it('maps readout rows to entry bodies, and leaves the rest closed', () => {
    expect(entryBodyFor('asc')).toBe('ascendant')
    expect(entryBodyFor('sun')).toBe('sun')
    expect(entryBodyFor('ketu')).toBe('ketu')
    for (const closed of ['mc', 'uranus', 'neptune', 'pluto', null]) expect(entryBodyFor(closed)).toBeNull()
    for (const body of ENTRY_BODIES) expect(entryBodyFor(body === 'ascendant' ? 'asc' : body)).toBe(body)
  })
})
