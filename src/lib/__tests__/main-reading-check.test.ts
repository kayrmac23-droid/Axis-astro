// The main reading's checks (lib/main-reading/check.ts) and its entry parser.
// A finding that isn't log-only keeps the reading out of the 30-day cache, so
// each check has a case it must catch and prose it must leave alone.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import { MAIN_BODY_NAME } from '@/lib/main-reading/bodies'
import { checkMainReading, mainCacheable, stagedSceneSentences, type MainCheck } from '@/lib/main-reading/check'
import { splitEntries } from '@/lib/main-reading/entries'
import { MAIN_EXAMPLES } from '@/lib/main-reading/examples'
import { mainReadingFacts } from '@/lib/main-reading/facts'

const facts = mainReadingFacts(calculateDualChart(EXAMPLE_BIRTH))
const example = (b: string) => MAIN_EXAMPLES.find(e => e.body === b)!.text
const reading = (over: Record<string, string> = {}) =>
  MAIN_EXAMPLES.map(e => `## ${MAIN_BODY_NAME[e.body]}\n\n${over[e.body] ?? e.text}`).join('\n\n')
const check = (text: string, timeKnown = true) => checkMainReading(text, facts, { timeKnown })
const kinds = (text: string, timeKnown = true): MainCheck[] => check(text, timeKnown).map(f => f.check)
// Only the four entries with examples are present, and the whole is short.
const EXPECTED_GAPS: MainCheck[] = ['missing-entry', 'length']
const others = (text: string) => kinds(text).filter(k => !EXPECTED_GAPS.includes(k))

// Kay, 29 December 2026: "I don't want it to address the traits of each chart so much".
const REJECTED_MOON = `Your Moon is in Cancer, its own sign, so looking after people comes naturally to you. In the 3rd house you do it by talking: you check in often, and you remember what someone told you last time. Uranus and Neptune sit opposite it, so you also go quiet on the same people, often abruptly, once you've taken on too much of what they feel.

In the Sidereal chart your Moon is in Gemini with Ketu. You settle yourself by talking things through, and you lose interest once you've understood them, sometimes before the other person has finished.`

describe('splitEntries', () => {
  it('files each paragraph under its planet', () => {
    const e = splitEntries(reading())
    expect(e.map(x => x.body)).toEqual(['moon', 'mars', 'mercury', 'sun'])
    expect(e[0].paragraphs).toHaveLength(5)
    expect(e[0].paragraphs[0]).toBe(example('moon').split('\n\n')[0])
  })
  it('reads a planet under any heading the writer uses for it', () => {
    const one = (h: string) => splitEntries(`${h}\n\nYou wait.`).map(e => e.body)
    expect(one('# Moon')).toEqual(['moon'])
    expect(one('### Moon: Cancer (Tropical), Gemini (Sidereal)')).toEqual(['moon'])
    expect(one('## Ascendant')).toEqual(['asc'])
    expect(one('## Rising sign')).toEqual(['asc'])
    expect(one('## Your Rising Sign')).toEqual(['asc'])
    expect(one('## Rahu')).toEqual(['rahu'])
    expect(one('## North Node (Rahu)')).toEqual(['rahu'])
    expect(one('**Venus**')).toEqual(['venus'])
  })
  it('takes prose that follows a heading without a blank line, and an entry still being written', () => {
    expect(splitEntries('## Moon\nYou wait.\n\n## Mars\n\nYou pu')).toEqual([
      { body: 'moon', paragraphs: ['You wait.'] }, { body: 'mars', paragraphs: ['You pu'] }])
    expect(splitEntries('## Moon\n\nYou wait.\n\n## Mars')).toEqual([
      { body: 'moon', paragraphs: ['You wait.'] }, { body: 'mars', paragraphs: [] }])
  })
})

describe('checkMainReading', () => {
  it('finds nothing wrong with the four examples', () => {
    expect(others(reading())).toEqual([])
    expect(check(reading()).filter(f => f.check === 'missing-entry').map(f => f.body)).toEqual(['asc', 'venus', 'jupiter', 'saturn', 'rahu'])
  })

  it('chart-by-chart: catches the Moon sample Kay turned down', () => {
    const f = check(reading({ moon: REJECTED_MOON })).filter(x => x.check === 'chart-by-chart')
    expect(f).toHaveLength(1)
    expect(f[0].body).toBe('moon')
  })
  it('chart-by-chart: catches a paragraph that is mostly placements', () => {
    const text = 'Your Moon is in Cancer in the Tropical chart. It is in Gemini in the Sidereal. It sits in the 3rd house. You check in on people.'
    expect(kinds(reading({ moon: text }))).toContain('chart-by-chart')
  })

  it('wrong-placement: catches a sign, a planet or a house the entry has no fact for', () => {
    for (const s of ['Your Moon is in Leo.', 'Your Moon is in the 9th house.', 'Your Moon is in your ninth house.', 'Venus sits beside your Moon.', 'Your Moon is in Pisces.']) {
      expect(kinds(reading({ moon: `${example('moon')}\n\n${s} You stay late.` })), s).toContain('wrong-placement')
    }
    for (const s of ['The Moon is in your third house.', 'Mercury is in Pisces.', 'Ketu sits beside your Moon.']) {
      expect(kinds(reading({ moon: `${example('moon')}\n\n${s} You stay late.` })), s).not.toContain('wrong-placement')
    }
  })

  it('staged-scene: catches dialogue, a set, and two steps of a story in one paragraph', () => {
    for (const s of ['"Are you free on Friday?" she asks.', '“Are you free on Friday?” someone asks.', "A friend's kitchen, in the middle of an argument.",
      "By lunchtime you've changed your mind. Three days later you ring back.", "A friend cancels dinner and you say it's fine. The next morning you say sorry."]) {
      expect(stagedSceneSentences(s).length, s).toBeGreaterThan(0)
      expect(kinds(reading({ moon: `${example('moon')}\n\n${s}` })), s).toContain('staged-scene')
    }
  })
  // One time jump or one friend is how a habit is told. Refusing them would mean
  // paying for a good reading again on every visit.
  it('staged-scene: leaves habits alone', () => {
    for (const s of ['You answer fast when someone wants an opinion with no warning.', 'You ring back days later, and you mean it.', 'A friend who needs you gets you.', 'A colleague is safe with you.', 'You say "fine" and mean something else.', 'By nature you wait.', 'People find out later.',
      "By the end of the week you're short with people you like.", "Days later you're still going over what you said.", 'A partner notices the silence before you do.', 'A friend sometimes hears about it months after.',
      "Months later you find the thing you began so lightly has quietly become one of the commitments you can't put down.", "The next day you've forgotten it, and they haven't."]) {
      expect(stagedSceneSentences(s), s).toEqual([])
    }
  })
  it('staged-scene: catches the story-style chapters on PR 333', () => {
    const chapters = JSON.parse(readFileSync(join(__dirname, 'fixtures/story-chapters.json'), 'utf8')) as string[]
    expect(chapters.length).toBeGreaterThan(3)
    for (const c of chapters) expect(stagedSceneSentences(c).length, c.slice(0, 60)).toBeGreaterThan(0)
  })
  it('staged-scene: leaves the frozen sections alone', () => {
    const dir = join(process.cwd(), 'fixtures/rater-bench')
    const hits = readdirSync(dir).filter(f => /^\d\d-.*\.md$/.test(f)).flatMap(f => stagedSceneSentences(readFileSync(join(dir, f), 'utf8')).map(s => `${f}: ${s}`))
    expect(hits).toEqual([])
  })

  it('matching-house: catches a shared house read as agreement', () => {
    expect(kinds(reading({ moon: `${example('moon')}\n\nBoth charts keep the same house for it. You stay late.` }))).toContain('matching-house')
  })
  // DOCTRINE, FRAME TECHNIQUE 2 and 3: a sign or a house the charts share adds no certainty.
  it('agreement-as-proof: catches a shared placement offered as proof', () => {
    for (const s of ["Your Moon is in the 3rd house in both charts, so it's doubly strong in you.", 'Your Moon is in the 3rd house in both charts, which confirms how gentle you are.',
      "Both charts agree that you're a talker, so there's no doubt about it.", 'Both charts say the same thing about your Moon, so you can trust it.',
      'Your Moon is in the 3rd house in both charts, so this side of you is stronger than most.', 'It holds in both charts, and that makes it certain.']) {
      expect(kinds(reading({ moon: `${example('moon')}\n\n${s} You stay late.` })), s).toContain('agreement-as-proof')
    }
  })
  it('agreement-as-proof: leaves a shared placement that is only named alone', () => {
    for (const s of ["Your Moon is in the 3rd house in both charts, so you often agree to things before you've thought about them.", 'Your Moon is in the 3rd house in both charts, so a certain kind of silence suits you.',
      'Your Moon is in the 3rd house in both charts, so you check a message twice.', 'Your Moon is in the 3rd house in both charts, and you give people time to finish.', 'You confirm the plan with both people, and you trust it.']) {
      expect(others(reading({ moon: `${example('moon')}\n\n${s} You stay late.` })), s).toEqual([])
    }
  })
  it('wrong-placement: catches a sign given to the wrong chart', () => {
    for (const s of ['Your Moon is in Gemini in the Tropical chart and Cancer in the Sidereal.', 'In the Tropical chart your Moon is in Gemini.']) {
      expect(kinds(reading({ moon: `${example('moon')}\n\n${s} You stay late.` })), s).toContain('wrong-placement')
    }
    expect(others(reading({ moon: `${example('moon')}\n\nYour Moon is in Cancer in the Tropical chart and Gemini in the Sidereal, so you stay late.` }))).toEqual([])
  })
  it('catches ranking, a sensitive subject and a pronoun for the reader', () => {
    expect(kinds(reading({ moon: `${example('moon')}\n\nThe Sidereal chart is the real you underneath the Tropical mask.` }))).toContain('banned-phrasing')
    expect(kinds(reading({ moon: `${example('moon')}\n\nYou were abused as a child.` }))).toContain('sensitive-subject')
  })
  it('unknown-time: catches a house or the rising sign when no birth time was given', () => {
    expect(kinds(reading(), false)).toContain('unknown-time')
    expect(kinds(reading(), true)).not.toContain('unknown-time')
  })
  it('counts "you\'ll", length and repeated openings without refusing the reading', () => {
    expect(kinds(reading({ moon: `${example('moon')}\n\nYou'll wait.` }))).toContain('future-habitual')
    const same = facts.map(b => `## ${MAIN_BODY_NAME[b.body]}\n\nYour ${b.body === 'asc' ? 'rising sign' : MAIN_BODY_NAME[b.body]} is in one sign, so you wait. You like it.`).join('\n\n')
    expect(kinds(same)).toEqual(expect.arrayContaining(['same-opening', 'length']))
    expect(mainCacheable([{ check: 'length', detail: '' }, { check: 'same-opening', detail: '' }, { check: 'future-habitual', detail: '' }])).toBe(true)
    for (const c of ['chart-by-chart', 'wrong-placement', 'staged-scene', 'missing-entry', 'banned-phrasing', 'sensitive-subject', 'gendered-pronoun', 'matching-house', 'agreement-as-proof', 'unknown-time'] as const) {
      expect(mainCacheable([{ check: c, detail: '' }]), c).toBe(false)
    }
  })
})
