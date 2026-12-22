// The present-tense repair (lib/letter/tense-repair.ts): "you'll" for a habit
// becomes the simple present, on the stream and on the whole text alike.
// No model calls.
import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { repairFutureHabitual, futureHabitualRepairer } from '@/lib/letter/tense-repair'
import { deterministicLetterFindings } from '@/lib/letter/critique'
import { writeLetterPart } from '@/lib/letter/write'
import { calculateDualChart } from '@/lib/astro-calc'

describe('repairFutureHabitual', () => {
  it.each([
    ["When the plan changes, you'll go quiet.", 'When the plan changes, you go quiet.'],
    ["You'll keep a light on for people.", 'You keep a light on for people.'],
    ["you'll be the one who notices", "you're the one who notices"],
    ["You’ll be tired by Thursday.", 'You’re tired by Thursday.'],
    ["you'll not find it in a list", "you don't find it in a list"],
    ["you’ll not be the first to say so", 'you’re not the first to say so'],
    ["you'll often find yourself waiting", 'you often find yourself waiting'],
    ["you'll never say it twice", 'you never say it twice'],
    ["you'll have to ask", 'you have to ask'],
    ["you'll notice it", 'you notice it'],              // "not" only as a whole word
    ["you'll\nbe", "you're"],
    // An adverb before "be" must not strand it ("You still be checking", reference chart 2026-12-21).
    ["You'll still be checking on an old housemate.", "You're still checking on an old housemate."],
    ["you'll always be the one", "you're always the one"],
    ["you'll never be sure", "you're never sure"],
    ["you’ll probably be tired", "you’re probably tired"],
    ["you'll quietly be counting", "you're quietly counting"],
    ["you'll not always be there", "you're not always there"],
    ["you'll still not be ready", "you're still not ready"],
    ["you'll still not find it", "you still don't find it"],
    ["you'll not always find it", "you don't always find it"],
    ["you'll still have to be asked", 'you still have to be asked'],
    ["you'll nothing be", "you nothing be"],             // "not" only as a whole word
  ])('%s', (input, out) => expect(repairFutureHabitual(input)).toBe(out))

  it('leaves what is not a habitual "you\'ll" alone', () => {
    for (const t of ['you will go', "YOU'LL GO", "and so you'll.", "you'll, in time", 'youll go', "your'll"]) {
      expect(repairFutureHabitual(t)).toBe(t)
    }
  })

  it('clears the critique\'s future-habitual finding', () => {
    const text = "You go quiet when the plan changes, and you'll be the last to say why. ".repeat(4)
    expect(deterministicLetterFindings('divergence', text).some(f => f.check === 'future-habitual')).toBe(true)
    expect(deterministicLetterFindings('divergence', repairFutureHabitual(text)).some(f => f.check === 'future-habitual')).toBe(false)
  })
})

const SAMPLE = [
  '## What you carry',
  '',
  "You keep a light on for people. When they leave, you'll go quiet, and you'll not be the first to say so.",
  "You’ll be tired by Thursday; you'll\tnotice it in your hands. you'll not find it in a list.",
  '',
  "### The second look",
  "If the plan changes, you'll have to ask twice, and you'll be right. \"You'll see,\" a friend says, and you'll.",
  "You'll still be checking on them, and you'll not always be thanked; you'll still not ask.",
  "you'll be",
].join('\n')

// A deterministic PRNG, so a failure reproduces.
function lcg(seed: number) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32 }

function chunked(text: string, rand: () => number): string[] {
  const out: string[] = []
  for (let i = 0; i < text.length;) { const n = 1 + Math.floor(rand() * 7); out.push(text.slice(i, i + n)); i += n }
  return out
}

describe('futureHabitualRepairer (the stream)', () => {
  it('emits exactly the whole-text repair, however the text is split', () => {
    const want = repairFutureHabitual(SAMPLE)
    for (let seed = 1; seed <= 300; seed++) {
      let got = ''
      const r = futureHabitualRepairer(t => { got += t })
      for (const c of chunked(SAMPLE, lcg(seed))) r.push(c)
      r.flush()
      expect(got, `seed ${seed}`).toBe(want)
    }
  })

  it('one character at a time', () => {
    let got = ''
    const r = futureHabitualRepairer(t => { got += t })
    for (const c of SAMPLE) r.push(c)
    r.flush()
    expect(got).toBe(repairFutureHabitual(SAMPLE))
  })

  it('holds back only a few words, so the part still streams', () => {
    let got = ''
    const r = futureHabitualRepairer(t => { got += t })
    const words = 'You keep a light on for people who have left the room long ago '.split(/(?<= )/)
    for (const w of words) r.push(w)
    // Everything but the last two whole words is out before flush.
    expect(got).toBe('You keep a light on for people who have left the room ')
    r.flush()
    expect(got).toBe(words.join(''))
  })
})

describe('writeLetterPart: reader, thread and cache hold the same repaired text', () => {
  const dual = calculateDualChart({ year: 1999, month: 7, day: 23, hour: 23, minute: 45, latitude: -37.65, longitude: 145.02, timezone: 10 })

  it('the streamed deltas join to the returned text, with no "you\'ll" left', async () => {
    const reply = "## Living with both\n\nYou'll go quiet when the plan changes. You’ll be the one who notices, and you'll not say so.\n"
    const deltas = chunked(reply, lcg(7))
    const client = {
      messages: {
        stream: vi.fn(() => ({
          async *[Symbol.asyncIterator]() { for (const d of deltas) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: d } } },
          finalMessage: async () => ({ content: [{ type: 'text', text: reply }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }),
        })),
      },
    } as unknown as Anthropic
    let streamed = ''
    const r = await writeLetterPart('divergence', dual, [], { client, onText: d => { streamed += d } })
    expect(streamed).toBe(r.text)
    expect(r.text).not.toMatch(/you['’]ll/i)
    expect(r.text).toContain("You go quiet when the plan changes. You’re the one who notices, and you don't say so.")
  })
})
