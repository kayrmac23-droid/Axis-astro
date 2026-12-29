// lib/main-reading/check.ts
//
// What code checks once a main reading is delivered. The reader keeps what they
// saw; a finding that isn't log-only keeps the text out of the 30-day cache.
// No model call. Four checks are this reading's own (DOCTRINE: THE MAIN READING,
// PLANET BY PLANET): one chart described and then the other, a placement the
// facts don't hold, agreement between the charts offered as proof, a staged
// scene, a missing entry. The rest are the letter's. A reading refused here is
// paid for again on every visit, so each check leaves ordinary prose alone.
import { countWords, detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { summariseRuleScan } from '@/lib/reading-rule-scan'
import { detectSensitiveClaims, summariseSensitiveClaims } from '@/lib/sensitive-subjects-scan'
import { sharedHouseSentences, unknownTimeSentences } from '@/lib/letter/critique'
import { splitEntries, type EntryText } from '@/lib/main-reading/entries'
import { ordinalHouse, type BodyFacts, type MainBody } from '@/lib/main-reading/facts'

export type MainCheck =
  | 'banned-phrasing' | 'sensitive-subject' | 'gendered-pronoun' | 'matching-house' | 'agreement-as-proof' | 'unknown-time'
  | 'chart-by-chart' | 'wrong-placement' | 'staged-scene' | 'missing-entry'
  | 'future-habitual' | 'length' | 'same-opening'

export interface MainFinding { check: MainCheck; body?: MainBody; detail: string }

/** Counted and logged; a reading with only these is still cached. */
const LOG_ONLY = new Set<MainCheck>(['future-habitual', 'length', 'same-opening'])

export function mainCacheable(findings: MainFinding[]): boolean {
  return findings.every(f => LOG_ONLY.has(f.check))
}

const SIGNS = 'Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces'
const PLANETS = 'Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu'
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth']
const HOUSE_RE = new RegExp(`\\b(?:(\\d{1,2})(?:st|nd|rd|th)|(${ORDINALS.join('|')})) house\\b`, 'gi')
const NAME_RE = new RegExp(`\\b(?:${SIGNS}|${PLANETS})\\b`, 'g')
const NODE_RE = /\b(North|South)(?:ern)? node\b/gi
const PLANET_IN_SIGN_RE = new RegExp(`\\b(${PLANETS})\\b(?:['’]s)?(?: is| sits| stands)? in (${SIGNS})\\b`, 'g')
const SIGN_BY_CHART_RES: readonly RegExp[] = [
  new RegExp(`\\b(?<sign>${SIGNS}) in (?:the|your) (?<chart>Tropical|Sidereal)\\b`, 'g'),
  new RegExp(`\\b(?<chart>Tropical|Sidereal)(?: chart)?,? (?:your |the )?(?:${PLANETS})(?: is| sits)? in (?<sign>${SIGNS})\\b`, 'g'),
]
const PLACEMENT_RE = new RegExp(`\\b(?:${SIGNS}|${PLANETS}|Tropical|Sidereal|rising sign)\\b|\\bnode\\b|\\bhouse\\b(?= in\\b|[,.;:]|$)|${HOUSE_RE.source}`)

const sentencesOf = (p: string) => p.split(/(?<=[.!?]["”’]?)\s+/).map(s => s.trim()).filter(Boolean)
const quote = (s: string) => `"${s.slice(0, 140)}"`

// ── A staged scene ───────────────────────────────────────────────────────────
// Speech in quotation marks or a set is a scene by itself. A sentence that opens on
// a jump in time, or on a person who does something, is also how a habit is told
// ("Days later you're still going over it"), so those count only where one
// paragraph has two: that is a story moving.
const PERSON = 'friend|colleague|stranger|neighbour|neighbor|partner|boss|manager|sister|brother|cousin|mother|father|parent|child|woman|man|waiter|client|customer|guest|teacher'
const UNIT = 'minutes?|hours?|days?|evenings?|nights?|weeks?|months?|years?'
const SCENE_RES: readonly RegExp[] = [
  // A set: "A friend's kitchen, in the middle of a family argument."
  new RegExp(`^(?:A|An|The) (?:${PERSON})['’]s [a-z]+, `, 'i'),
  // A spoken sentence, so three words or more, on a capital or after a verb of
  // saying: a habit quotes a word or a thought.
  /["“][A-Z][^"“”]*\s[^"“”]*\s[^"“”]*["”]/,
  /\b(?:say|says|said|ask|asks|asked|answer|answers|answered|reply|replies|replied|tell|tells|told)\b[^.!?"“”]{0,20}["“][^"“”]*\s[^"“”]*\s[^"“”]*["”]/i,
]
const STORY_STEP_RES: readonly RegExp[] = [
  new RegExp(`^(?:(?:about|almost|only|some|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|half|few|couple|of|several|\\d+) ){1,4}(?:${UNIT}) later\\b`, 'i'),
  new RegExp(`^(?:minutes|hours|days|weeks|months|years) later\\b`, 'i'),
  /^By (?:lunch(?:time)?|dinner(?:time)?|noon|midday|midnight|evening|nightfall|morning|supper|breakfast|the end of the (?:night|evening|day|week)|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\b/i,
  /^(?:The )?(?:next|following) (?:morning|day|evening|night|week)\b/i,
  /^(?:That|One|Later that) (?:morning|afternoon|evening|night)\b/i,
  new RegExp(`^(?:A|An|One) (?:[a-z]+ )?(?:${PERSON}) (?!is\\b|was\\b|has\\b|as\\b|needs\\b|likes\\b|gets\\b|always\\b)[a-z]+s\\b`, 'i'),
]
export function stagedSceneSentences(text: string): string[] {
  return text.split(/\n+/).flatMap(p => {
    const sentences = sentencesOf(p)
    const steps = sentences.filter(s => STORY_STEP_RES.some(re => re.test(s)))
    return sentences.filter(s => SCENE_RES.some(re => re.test(s)) || (steps.length > 1 && steps.includes(s)))
  })
}

// ── Agreement offered as proof ───────────────────────────────────────────────
// A sign or a house the charts share adds no certainty and no strength (DOCTRINE,
// FRAME TECHNIQUE). The proof has to be about the match: "so you often agree to
// things" and "a certain kind of silence" are about the person.
const SHARED_RE = /\bboth (?:of your )?charts\b|\bin both\b|\bthe (?:two )?charts (?:agree|say)\b/i
const PROOF_RES: readonly RegExp[] = [
  /\b(?:both|the two|the) charts (?:agree|confirm|say the same|tell the same|point (?:to|the same))\b/i,
  /\b(?:which|that|this|it) (?:only )?(?:confirms|proves|reinforces|strengthens|doubles)\b/i,
  /\b(?:doubly|twice as|no doubt|beyond doubt|all the stronger|even stronger)\b/i,
  /\bstronger (?:than (?:most|usual|average)|in you|for it)\b/i,
  /\b(?:makes? (?:it|this|that)|(?:it|this|that)(?:['’]s| is)) (?:certain|definite|undeniable|doubled)\b/i,
  /\byou can (?:trust|rely on|count on|be sure of) (?:it|this|that)\b/i,
]
const agreementAsProof = (s: string) => SHARED_RE.test(s) && PROOF_RES.some(re => re.test(s))

// ── One chart, then the other ────────────────────────────────────────────────

/** The charts a paragraph is about: a chart it names, or a sign the planet holds in one chart only. */
function chartsNamed(paragraph: string, b: BodyFacts): Set<'tropical' | 'sidereal'> {
  const out = new Set<'tropical' | 'sidereal'>()
  for (const frame of ['tropical', 'sidereal'] as const) {
    const named = new RegExp(`\\b${frame}\\b`, 'i').test(paragraph)
    if (named || (!b.held && new RegExp(`\\b${b.signs[frame]}\\b`).test(paragraph))) out.add(frame)
  }
  return out
}

function chartByChart(e: EntryText, b: BodyFacts): string | null {
  for (const p of e.paragraphs) {
    const sentences = sentencesOf(p)
    const technical = sentences.filter(s => PLACEMENT_RE.test(s)).length
    if (technical >= 2 && technical > sentences.length / 2) return `mostly placements: ${quote(p)}`
  }
  const only = e.paragraphs.map(p => { const c = chartsNamed(p, b); return c.size === 1 ? Array.from(c)[0] : null })
  const i = only.findIndex((c, n) => n > 0 && c && only[n - 1] && c !== only[n - 1])
  return i < 0 ? null : `${only[i - 1]} then ${only[i]}: ${quote(e.paragraphs[i])}`
}

// ── A placement the facts don't hold ─────────────────────────────────────────

function wrongPlacements(e: EntryText, b: BodyFacts, signsOf: Map<string, Set<string>>): string[] {
  const text = e.paragraphs.join('\n')
  const known = new Set(b.facts.flatMap(f => f.names))
  // The nodes are one axis: a fact about either end licenses naming both.
  if (known.has('Rahu') || known.has('Ketu')) { known.add('Rahu'); known.add('Ketu') }
  const out = new Set<string>()
  for (const [name] of Array.from(text.matchAll(NAME_RE))) if (!known.has(name)) out.add(name)
  for (const m of Array.from(text.matchAll(NODE_RE))) if (!known.has('Rahu')) out.add(m[0])
  for (const m of Array.from(text.matchAll(HOUSE_RE))) {
    const n = m[1] ? Number(m[1]) : ORDINALS.indexOf(m[2].toLowerCase()) + 1
    if (!known.has(ordinalHouse(n))) out.add(m[0])
  }
  for (const m of Array.from(text.matchAll(PLANET_IN_SIGN_RE))) {
    const signs = signsOf.get(m[1])
    if (signs && !signs.has(m[2])) out.add(m[0])
  }
  // A sign the facts give to the other chart only.
  for (const re of SIGN_BY_CHART_RES) for (const m of Array.from(text.matchAll(re))) {
    const { sign, chart } = m.groups!
    const holds = (frame: string) => b.facts.some(f => f.frame === frame && f.names.includes(sign))
    if (known.has(sign) && !holds(chart.toLowerCase())) out.add(m[0])
  }
  return Array.from(out)
}

// ── All of them ──────────────────────────────────────────────────────────────

const LENGTH_TOLERANCE = 0.2
/** How many entries may open on the same three words before it is counted. */
const SAME_OPENING_MAX = 3

export function checkMainReading(text: string, facts: BodyFacts[], options: { timeKnown: boolean }): MainFinding[] {
  const out: MainFinding[] = []
  const entries = splitEntries(text)
  const prose = entries.flatMap(e => e.paragraphs).join('\n\n')

  for (const p of detectBannedPhrasings(prose)) out.push({ check: 'banned-phrasing', detail: quote(p) })
  const sensitive = detectSensitiveClaims(prose)
  if (sensitive.length) out.push({ check: 'sensitive-subject', detail: `${summariseSensitiveClaims(sensitive)}: ${quote(sensitive[0].sentence)}` })
  const pronoun = summariseRuleScan(prose, { frame: 'synthesis' }).findings.find(f => f.rule === 'gendered-pronoun' && f.severity === 'hard')
  if (pronoun) out.push({ check: 'gendered-pronoun', detail: pronoun.match })
  const sentences = prose.split(/\n+/).flatMap(sentencesOf)
  const shared = sentences.filter(s => sharedHouseSentences(s).length > 0)
  if (shared.length) out.push({ check: 'matching-house', detail: quote(shared[0]) })
  const proof = sentences.filter(agreementAsProof)
  if (proof.length) out.push({ check: 'agreement-as-proof', detail: quote(proof[0]) })
  if (!options.timeKnown) {
    const stated = unknownTimeSentences(prose)
    if (stated.length) out.push({ check: 'unknown-time', detail: quote(stated[0]) })
  }
  const future = prose.match(/\byou['’]ll\b/gi) ?? []
  if (future.length) out.push({ check: 'future-habitual', detail: `${future.length} × "you'll"` })

  const signsOf = new Map<string, Set<string>>()
  for (const f of facts.flatMap(b => b.facts).filter(f => f.kind === 'sign' || f.kind === 'ruler')) {
    // "ruler" lines name the planet, its ruler and the ruler's sign, in that order.
    const [planet, sign] = f.kind === 'sign' ? f.names : [f.names[1], f.names[2]]
    if (sign) signsOf.set(planet, (signsOf.get(planet) ?? new Set()).add(sign))
  }
  for (const b of facts) {
    const e = entries.find(x => x.body === b.body)
    if (!e || e.paragraphs.length === 0) { out.push({ check: 'missing-entry', body: b.body, detail: `no entry for ${b.body}` }); continue }
    const byChart = chartByChart(e, b)
    if (byChart) out.push({ check: 'chart-by-chart', body: b.body, detail: byChart })
    const wrong = wrongPlacements(e, b, signsOf)
    if (wrong.length) out.push({ check: 'wrong-placement', body: b.body, detail: wrong.join(', ') })
    const scenes = stagedSceneSentences(e.paragraphs.join('\n'))
    if (scenes.length) out.push({ check: 'staged-scene', body: b.body, detail: `${scenes.length}: ${quote(scenes[0])}` })
  }

  const words = countWords(prose)
  const target = facts.reduce((n, b) => n + b.targetWords, 0)
  if (Math.abs(words - target) / target > LENGTH_TOLERANCE) out.push({ check: 'length', detail: `${words} words, target ${target}` })
  const openings = new Map<string, number>()
  for (const e of entries.filter(x => x.paragraphs.length)) {
    const three = e.paragraphs[0].replace(new RegExp(`\\b(?:${PLANETS}|rising sign|North node)\\b`, 'gi'), '#').split(/\s+/).slice(0, 3).join(' ').toLowerCase()
    openings.set(three, (openings.get(three) ?? 0) + 1)
  }
  for (const [three, n] of Array.from(openings)) if (n > SAME_OPENING_MAX) out.push({ check: 'same-opening', detail: `${n} entries open "${three}"` })
  return out
}
