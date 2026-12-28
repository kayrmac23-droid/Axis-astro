// lib/letter/critique.ts
//
// The letter's critique (DOCTRINE: THE READING AS ONE DOCUMENT). One finished
// part in, a list of findings out. Two layers:
//
//   1. Deterministic checks, string facts about the text, run first and free:
//      working leaks, the doctrine phrasings, a gendered pronoun for the reader,
//      a sensitive subject (DOCTRINE: SENSITIVE SUBJECTS), "you'll", the part's
//      length, and an aspect explained outside the theme that owns it in the
//      plan's ledger.
//   2. One model call on the evaluation model, scoring the six criteria of the
//      rubric below.
//
// The rubric lives in this file and nowhere else. It is never sent to the
// writer (write.ts), which receives only the faults in plain words (revise.ts).
// The evaluator is not shown the writer's brief either: it judges finished prose
// against the chart.
import Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import { detectWorkingLeaks, type WorkingLeakPattern } from '@/lib/letter/leak-scan'
import { detectBannedPhrasings, countWords } from '@/lib/reading-quality-gate'
import { summariseRuleScan } from '@/lib/reading-rule-scan'
import { detectSensitiveClaims, SENSITIVE_SUBJECT_FAULT, summariseSensitiveClaims } from '@/lib/sensitive-subjects-scan'
import { EVAL_MODEL } from '@/lib/reading-quality-gate'
import { getAnthropicKey } from '@/lib/env'
import { assertNotRefusal } from '@/lib/reading-stream'
import { logUsage } from '@/lib/usage-log'
import { buildLetterContext, extractJson, type LetterPlan, type TropicalPlan } from '@/lib/letter/plan'
import { parseLedgerAspect } from '@/lib/letter/validate-plan'
import { divergenceFactsForWriter, writerFactsFor } from '@/lib/letter/writer-facts'
import { type LetterPart } from '@/lib/letter/write'
import { DIVERGENCE_MAX_DEPTH, letterTargetWords, type LetterLengthInput } from '@/lib/letter/length'

// ── Findings ─────────────────────────────────────────────────────────────────

export type LetterCheck =
  | 'working-leak' | 'banned-phrasing' | 'gendered-pronoun' | 'future-habitual'
  | 'length' | 'rederived-aspect' | 'rubric'
  | 'matching-house' | 'sign-boundary' | 'unknown-time' | 'sensitive-subject'
  | 'shape' | 'sample-echo' | 'technique'

export interface LetterFinding {
  check:  LetterCheck
  // A rubric finding's criterion, so the cache rule can tell THE LAW from the rest.
  criterion?: LetterCriterion
  // For the logs and the report: what was found, with the match.
  detail: string
  // For the rewrite turn: the fault in plain words. Never a quote of the draft.
  fault:  string
  // How many instances, where the check counts them (working leaks, "you'll"),
  // and for working leaks how many of each pattern: the log line carries both,
  // so production logs show which fault to work on next without a model call.
  count?: number
  patterns?: Record<string, number>
}

/** Fraction of the part's target the length may miss by. */
export const LETTER_LENGTH_TOLERANCE = 0.2

// Around the chart's own target (DOCTRINE: LENGTH FOLLOWS EVIDENCE), so a part
// that meets thinner evidence below the full-chart figure is not called short.
export function letterLengthBounds(part: LetterPart, input?: LetterLengthInput): { min: number; max: number } {
  const t = letterTargetWords(part, input)
  return { min: Math.round(t * (1 - LETTER_LENGTH_TOLERANCE)), max: Math.round(t * (1 + LETTER_LENGTH_TOLERANCE)) }
}

// ── Aspect explanations ──────────────────────────────────────────────────────

const TYPE_RES: Record<string, RegExp> = {
  conjunction: /\bconjunct(?:ion|ions|s)?\b|☌/,
  sextile:     /\bsextiles?\b|⚹/,
  square:      /\bsquares?\b|□/,
  trine:       /\btrines?\b|△/,
  opposition:  /\boppos(?:ition|itions|es|ed|ite)\b|☍/,
}

export interface AspectRef { key: string; bodies: [string, string]; type: string }

/** An aspect key ("Moon|Saturn|square", as aspectKey writes it) as a reference. */
export function aspectRefFromKey(key: string): AspectRef | null {
  const [a, b, type] = key.split('|')
  return a && b && type && TYPE_RES[type] ? { key, bodies: [a, b], type } : null
}

function sentencesOf(text: string): string[] {
  return text.split(/\n+/).flatMap(line => line.split(/(?<=[.!?])\s+/)).map(s => s.trim()).filter(Boolean)
}

const hasWord = (s: string, w: string) => new RegExp(`\\b${w}\\b`).test(s)

/**
 * A sentence explains an aspect when it names both bodies and the aspect's type:
 * "Moon square Saturn", "the square between your Moon and Saturn". A handle
 * ("the late answer") names neither, so it never counts.
 */
export function sentenceNamesAspect(sentence: string, a: AspectRef): boolean {
  return hasWord(sentence, a.bodies[0]) && hasWord(sentence, a.bodies[1]) && TYPE_RES[a.type].test(sentence)
}

/** How many sentences of `text` name each aspect (aspects named at least once only). */
export function countAspectMentions(text: string, aspects: AspectRef[]): Map<string, number> {
  const out = new Map<string, number>()
  const sentences = sentencesOf(text)
  for (const a of aspects) {
    const n = sentences.filter(s => sentenceNamesAspect(s, a)).length
    if (n > 0) out.set(a.key, n)
  }
  return out
}

/** The aspect named in the most sentences of `text`, with its count. */
export function mostRepeatedAspect(text: string, aspects: AspectRef[]): { key: string; count: number } | null {
  let best: { key: string; count: number } | null = null
  for (const [key, count] of Array.from(countAspectMentions(text, aspects))) if (!best || count > best.count) best = { key, count }
  return best
}

export interface PartSection { heading: string; body: string }

/** The text split at its "## " headings; text before the first heading is a section with no heading. */
export function splitSections(text: string): PartSection[] {
  const out: PartSection[] = []
  let cur: PartSection = { heading: '', body: '' }
  for (const line of text.split('\n')) {
    const m = line.match(/^##\s+(.*\S)\s*$/)
    if (m) { if (cur.heading || cur.body.trim()) out.push(cur); cur = { heading: m[1], body: '' } } else cur.body += line + '\n'
  }
  if (cur.heading || cur.body.trim()) out.push(cur)
  return out
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Aspects explained in a section that does not own them. The owner is the
 * theme the plan's ledger names; an aspect with owner "none" is nobody's, and
 * every section outside a theme (the opening, the chapters) owns nothing.
 */
export function rederivedAspects(text: string, plan: TropicalPlan): Array<{ section: string; aspect: string }> {
  const themeByTitle = new Map(plan.themes.map(t => [norm(t.title), t.id]))
  const owned = plan.aspectLedger.flatMap(e => {
    const key = parseLedgerAspect(e.aspect)
    const ref = key ? aspectRefFromKey(key) : null
    return ref && e.owner !== 'none' ? [{ ref, owner: e.owner, label: e.aspect }] : []
  })
  const out: Array<{ section: string; aspect: string }> = []
  for (const section of splitSections(text)) {
    const id = themeByTitle.get(norm(section.heading))
    const sentences = sentencesOf(section.body)
    for (const { ref, owner, label } of owned) {
      if (id === owner) continue
      if (sentences.some(s => sentenceNamesAspect(s, ref))) out.push({ section: section.heading || '(opening)', aspect: label })
    }
  }
  return out
}

// ── Frame technique (DOCTRINE: FRAME TECHNIQUE 2; SIGN-BOUNDARY CUSPS) ───────
//
// Two breaches the reference chart's letter made on 2026-12-11, both in The
// Divergence, which the section pipeline's instructions guard and the letter's
// writer never received: a house number shared by both frames read as common
// ground ("Both accounts put your brightest self in the fifth house"; Mars
// "still in your eighth house"), and a placement near a sign boundary given
// less weight ("only just across the boundary … a narrow one"). Each check is a
// sentence-level conjunction of two conditions, so a single ordinary word never
// fires it: a false positive here costs the cache.

// A sentence that is about the two frames.
const FRAMES_RE = /\b(?:both (?:accounts|frames|charts|readings|systems)|each account|either account|in both|Tropical|Sidereal)\b/i
// A house number carried across the frames as shared or unchanged.
const SHARED_HOUSE_RES: readonly RegExp[] = [
  /\b(?:keeps?|kept|stays?|stayed|remains?|remained|still)\s+(?:(?:to|in|within)\s+)?the same house\b/i,
  /\bboth (?:accounts|frames|charts|readings|systems)\b[^.!?]{0,80}\b(?:put|puts|place|places|keep|keeps|give|gives|set|sets|locate|locates|have|has|hold|holds)\b[^.!?]{0,60}\b\w+(?:th|st|nd|rd)?[- ]house\b/i,
  /\bstill in (?:your|the) \w+ house\b/i,
  /\b(?:keeps|keep|holds|hold) (?:its|the same|your) (?:\w+ )?house\b/i,
  // "the house stays", never "the second house holds the Lagna together".
  /\bhouse (?:stays the same|stays put|is unchanged|is the same|does not move|doesn['’]t move)\b/i,
]
// A sign boundary, and a qualifier that weakens a placement for being near it.
// All three must meet in one sentence: a sign boundary, a placement (a sign,
// body, degree or angle) and a qualifier. Boundaries between people ("someone
// crosses a boundary", "you set boundaries") are removed first.
//
// The boundary term must itself be about signs: a sign named or "sign" beside
// it, a degree just before it, or a placement crossing it ("only just across
// the boundary"). A body elsewhere in the sentence is not enough, so "your Moon
// feels fragile at the boundary of what you can tolerate" and "the cusp of a
// decision" stay cacheable.
const SIGN_NAME = String.raw`(?:Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittari\w*|Capricorn\w*|Aquari\w*|Pisce\w*)`
const SIGN_REF  = String.raw`(?:${SIGN_NAME}|(?:the |its |a |that |one |two |next |previous )*signs?\b)`
const BOUNDARY_RES: readonly RegExp[] = [
  // Named as a boundary of signs.
  /\bsign boundar(?:y|ies)\b/i,
  new RegExp(String.raw`\bboundar(?:y|ies) (?:from|into|with|between|of) (?:the )?(?:next |previous )?${SIGN_REF}`, 'i'),
  new RegExp(String.raw`\bedge of ${SIGN_REF}`, 'i'),
  // A cusp, unless it is the cusp of something that is not a sign.
  new RegExp(String.raw`\bcusps?\b(?!\s+of\s+(?!${SIGN_REF}))`, 'i'),
  // A placement only just over the line.
  new RegExp(String.raw`\b(?:only just|just|barely) (?:into|in|inside|past) (?:the sign of )?${SIGN_NAME}\b`, 'i'),
  /\b(?:only just|just|barely) (?:across|over|past) the (?:sign )?(?:boundary|line|border)\b/i,
  // "the boundary" right after a degree or a sign: "29° Leo, close to the boundary".
  new RegExp(String.raw`(?:°|\b${SIGN_NAME}\b)[^.!?;]{0,30}\bthe boundary\b`, 'i'),
]
const PEOPLE_BOUNDARY_RE = /\b(?:cross\w*|set\w*|hold\w*|keep\w*|kept|draw\w*|drew|respect\w*|push\w*|test\w*|guard\w*|defend\w*|enforce\w*)\s+(?:(?:a|the|your|their|my|his|her|its|those|these|any|every|own)\s+){0,2}boundar(?:y|ies)\b/gi
const PLACEMENT_RE = /°|\b(?:Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittari\w*|Capricorn\w*|Aquari\w*|Pisce\w*|signs?|degrees?|placements?|Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu|Lagna|Ascendant|rising)\b/
const QUALIFIER_RE = /\b(?:narrow|weak|weaker|weakened|less (?:certain|secure|stable|reliable|firm)|fragile|unstable|tentative|shaky|borderline|not the place|wider claims|widest claims|loosely|on the fence|half in)\b/i

// ── Unknown birth time (DOCTRINE: FRAME TECHNIQUE 6) ─────────────────────────
//
// With no birth time the houses, the chart ruler and Lagna lord, the rising
// sign, the Midheaven and the dasha all come from a noon placeholder, so a part
// that states one as the reader's states a guess as fact. The sentence that
// says the time is unknown is the one place they are named, so it is skipped,
// and "the first house you bought" is a home, not a house of the chart.
const ORDINAL = '(?:\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)'
const UNKNOWN_TIME_RES: readonly RegExp[] = [
  new RegExp(`\\b(?:your|the|its|their)\\s+${ORDINAL}\\s+house\\b(?!\\s+(?:you|that|we|they|he|she|where|on|in|together|of\\s+(?:your|their|its)\\s+own)\\b)`, 'i'),
  /\bhouse\s+\d{1,2}\b/i,
  /\b(?:Lagna|chart)\s+(?:lord|ruler)\b|\bruler of (?:your|the) chart\b/i,
  /\brising sign\b|\byour (?:Ascendant|Lagna)\b|\bMidheaven\b/i,
  /\b(?:maha|antar)dasha\b/i,
]
const TIME_CAVEAT_RE = /\bbirth time\b|\btime of (?:your )?birth\b|\bunknown\b|\bnoon\b/i

/** Sentences that state a time-dependent fact (a house, the ruler, the rising sign, the dasha) as the reader's. */
export function unknownTimeSentences(text: string): string[] {
  return sentencesOf(text).filter(s => !TIME_CAVEAT_RE.test(s) && UNKNOWN_TIME_RES.some(re => re.test(s)))
}

// ── Working leaks, by pattern ────────────────────────────────────────────────
//
// What the rewrite turn says for each leak found: the fix in positive form,
// with the form to use quoted and the failure never quoted (revise.ts: the
// failed form in the prompt outranks the instruction to leave it). Until v6 one
// sentence covered orbs and asides and named neither the house gloss nor the
// reason sentence, the two commonest leaks on the first pass.
export const WORKING_LEAK_FAULTS: Record<WorkingLeakPattern, string> = {
  'house-gloss':     'Call each house by its number, "your tenth house", and show what happens there through a situation from your reader\'s life.',
  'rulership-list':  'Give a lordship by house number, "Jupiter, ruler of your second and seventh", inside a sentence whose subject is your reader.',
  'lordship-opener': 'Open each sentence on your reader, and give a lordship inside it as the claim\'s reason.',
  'reason-sentence': 'Give each claim its chart reason inside the same sentence, after "because" or "since".',
  'orb-class':       'Name an aspect plainly, "your Moon square Saturn", and let the room it gets show its weight.',
  'orb-figure':      'Name an aspect plainly, "your Moon square Saturn", and let the room it gets show its weight.',
  'aspect-motion':   'Say what an aspect does in your reader\'s life, and keep its motion with the analysis.',
  'nakshatra-aside': 'Name a nakshatra\'s lord or deity only where it is the claim\'s reason, as the subject of its own clause.',
  'presided-over':   'Name a nakshatra\'s lord or deity only where it is the claim\'s reason, as the subject of its own clause.',
}

/** The rewrite turn's fault for the leaks found: one line per distinct fix. */
export function workingLeakFault(patterns: WorkingLeakPattern[]): string {
  const fixes = Array.from(new Set(patterns.map(p => WORKING_LEAK_FAULTS[p])))
  return `The part shows the astrologer's working. ${fixes.join(' ')}`
}

// "The same house" is about both frames only when the sentence is: it names the
// two of them, or both at once. One frame's two planets in one house ("in the
// Sidereal account … keeping it company in the same house") is evidence of its own.
const BOTH_FRAMES_RE = /\b(?:both|either|each) (?:accounts?|frames?|charts?|readings?|systems?)\b|\bin both\b|\bTropical\b[^.!?]*\bSidereal\b|\bSidereal\b[^.!?]*\bTropical\b/i
const HOUSEMATE_RE   = /\b(?:company|together|(?:beside|alongside|with) \w+|shar(?:e|es|ing)) (?:in )?the same house\b/gi
const crossFrameSameHouse = (s: string) => BOTH_FRAMES_RE.test(s) && /\bsame house\b/i.test(s.replace(HOUSEMATE_RE, ' '))

/** Sentences that read a house number both frames share as agreement or continuity. */
export function sharedHouseSentences(text: string): string[] {
  return sentencesOf(text).filter(s => FRAMES_RE.test(s) && (crossFrameSameHouse(s) || SHARED_HOUSE_RES.some(re => re.test(s))))
}

/** Sentences that give a placement less weight for sitting near a sign boundary. */
export function boundaryQualifierSentences(text: string): string[] {
  return sentencesOf(text).filter(s => {
    const signs = s.replace(PEOPLE_BOUNDARY_RE, ' ')
    return BOUNDARY_RES.some(re => re.test(signs)) && PLACEMENT_RE.test(signs) && QUALIFIER_RE.test(signs)
  })
}

// ── The deterministic checks ─────────────────────────────────────────────────

export interface LetterCheckOptions {
  /** False when the reader gave no birth time. Defaults to true. */
  timeKnown?: boolean
  /** What the chart can give each part, for the length check (letterLengthInputFor).
   *  Defaults to the time above and a Divergence with four in depth. */
  length?: LetterLengthInput
}

/** The checks that hold for any prose about a reader, whatever its part or length. */
export function proseFindings(text: string, options: { timeKnown?: boolean } = {}): LetterFinding[] {
  const out: LetterFinding[] = []

  const leaks = detectWorkingLeaks(text)
  if (leaks.length > 0) out.push({
    check: 'working-leak',
    count: leaks.length,
    patterns: leaks.reduce<Record<string, number>>((acc, l) => { acc[l.pattern] = (acc[l.pattern] ?? 0) + 1; return acc }, {}),
    detail: `${leaks.length} working leak(s): ${leaks.slice(0, 6).map(l => `${l.pattern}: ${l.match}`).join(' | ')}`,
    fault: workingLeakFault(leaks.map(l => l.pattern)),
  })

  if (options.timeKnown === false) {
    const stated = unknownTimeSentences(text)
    if (stated.length > 0) out.push({
      check: 'unknown-time',
      count: stated.length,
      detail: `time-dependent fact stated with no birth time: ${stated.slice(0, 3).map(x => `"${x.slice(0, 140)}"`).join(' | ')}`,
      fault: 'With no birth time, the houses, the chart ruler, the rising sign and the dasha come from a placeholder. Read each placement by its sign, its condition and its relationships, and say once, in the opening, that the birth time is unknown.',
    })
  }

  const banned = detectBannedPhrasings(text)
  if (banned.length > 0) out.push({
    check: 'banned-phrasing',
    detail: `phrasing with no legitimate use: ${banned.map(p => `"${p}"`).join(', ')}`,
    fault: 'The part places one frame or one part of the chart above, beneath or inside another, or offers a rescue for a difficulty. Keep the two accounts at the same level and at equal weight, a difficulty stays a difficulty, and a strength is named as plain function.',
  })

  const sensitive = detectSensitiveClaims(text)
  if (sensitive.length > 0) out.push({
    check: 'sensitive-subject',
    count: sensitive.length,
    detail: `${summariseSensitiveClaims(sensitive)}: ${sensitive.slice(0, 3).map(c => `"${c.sentence.slice(0, 140)}"`).join(' | ')}`,
    fault: SENSITIVE_SUBJECT_FAULT,
  })

  const pronouns = summariseRuleScan(text, { frame: 'synthesis' }).findings
    .filter(f => f.rule === 'gendered-pronoun' && f.severity === 'hard')
  if (pronouns.length > 0) out.push({
    check: 'gendered-pronoun',
    detail: pronouns[0].match,
    fault: 'The part uses a gendered pronoun for the reader. Nothing in the chart states their gender: address the reader as "you" throughout.',
  })

  const shared = sharedHouseSentences(text)
  if (shared.length > 0) out.push({
    check: 'matching-house',
    count: shared.length,
    detail: `shared house read as agreement: ${shared.slice(0, 3).map(x => `"${x.slice(0, 140)}"`).join(' | ')}`,
    fault: 'The part reads a house number the two frames share as common ground. A matching house number comes from the arithmetic of the shift: read each frame\'s house in its own sentence, from that frame\'s sign and condition.',
  })

  const boundary = boundaryQualifierSentences(text)
  if (boundary.length > 0) out.push({
    check: 'sign-boundary',
    count: boundary.length,
    detail: `placement weakened for its distance from a sign boundary: ${boundary.slice(0, 3).map(x => `"${x.slice(0, 140)}"`).join(' | ')}`,
    fault: 'The part gives a placement less weight because it sits near the edge of its sign. A placement in the first or last degrees of a sign carries that sign\'s full weight.',
  })

  const contractions = text.match(/\byou(?:'|’)ll\b/gi) ?? []
  if (contractions.length > 0) out.push({
    check: 'future-habitual',
    count: contractions.length,
    detail: `${contractions.length} × "you'll"`,
    fault: 'The part uses the future contraction for habits. Habits take the simple present: "you go quiet when the plan changes".',
  })

  return out
}

export function deterministicLetterFindings(part: LetterPart, text: string, plan?: LetterPlan, options: LetterCheckOptions = {}): LetterFinding[] {
  const out = proseFindings(text, options)

  const words = countWords(text)
  const length = options.length ?? { timeKnown: options.timeKnown !== false, divergenceDepth: DIVERGENCE_MAX_DEPTH }
  const target = letterTargetWords(part, length)
  const { min, max } = letterLengthBounds(part, length)
  if (words < min || words > max) out.push({
    check: 'length',
    detail: `${words} words, band ${min}-${max}`,
    fault: words < min
      ? `The part is too short. Write about ${target} words and give the strongest themes the fullest room.`
      : `The part is too long. Write about ${target} words and give the strongest themes the fullest room.`,
  })

  if (plan?.frame === 'tropical') {
    const re = rederivedAspects(text, plan)
    if (re.length > 0) out.push({
      check: 'rederived-aspect',
      detail: re.map(r => `${r.aspect} in "${r.section}"`).join(' | '),
      fault: 'An aspect is explained in a theme that does not own it. Work each aspect once, in the theme the plan\'s aspect ledger gives it to; everywhere else refer back to it by a short handle of two to four words and keep moving.',
    })
  }
  return out
}

// ── The rubric (never sent to the writer) ────────────────────────────────────

export const LETTER_CRITERIA = ['specificity', 'voice', 'faithfulness', 'the_law', 'valence', 'timing'] as const
export type LetterCriterion = typeof LETTER_CRITERIA[number]

/** The score each criterion must reach. The evaluator awards no 5s in practice: a 2-4 scale. */
export const LETTER_RUBRIC_MIN = 3

/** The criteria a part is scored on. Timing needs a chapter, and a chapter needs a birth time. */
export function criteriaFor(part: LetterPart, timeKnown: boolean = true): LetterCriterion[] {
  return LETTER_CRITERIA.filter(c => c !== 'timing' || (part === 'sidereal' && timeKnown))
}

export const LETTER_RUBRIC = `You are reading one part of a long letter written to one person about their birth chart. You are given the chart facts it was written from and the part itself. Score the part, and only the part, from 1 to 5 on each criterion below. 3 is the bar: a part that does the thing, plainly, scores 3; 4 does it with some distinction; 5 is rare. Below 3, the part fails the criterion.

CRITERIA

specificity. Each claim about the reader is one a neighbouring chart would contradict. A claim that would sit as comfortably in a letter to a stranger with a different chart (a flattering generality, a claim true of most people, a hedge that covers both directions) lowers the score. The test is the claim, not the style: a vivid line about a trait everyone has is still generic.

voice. The part speaks to the reader as "you", in the present tense, in plain words, the way a perceptive astrologer talks across a table. The chart is the reason inside the sentence that makes the claim, after "because" or as the subject of the clause, and the part never turns into a lecture on technique or a recital of placements. Stock phrases, a repeated rhetorical shape, paragraphs that open on a list of placements and sentences that stop short of finishing their thought lower the score.

faithfulness. Every chart fact the part states (a sign, a house, a dignity, a lordship, a nakshatra, a period or a date) appears in the chart facts you are given and says what they say. A fact that is absent, altered or invented fails this criterion outright: score 1 or 2 and name it. When the chart facts say the birth time is unknown, a house, an Ascendant or Lagna, a chart ruler or Lagna lord, or a dasha period stated as the reader's is an invented fact.

the_law. The two frames, Tropical and Sidereal, are two complete accounts at the same level and at equal weight. Nothing in the part ranks one beneath or above the other, stacks one on the other, or blends them into a single account; neither is the surface and neither the depth; no part of the chart is called a mask, a core or a truth beneath another part. The same holds for agreement: a sign or house number both frames share is read in each frame's own terms, and offered as confirmation it fails.

valence. Each theme ends where its evidence points: on what the pattern makes possible, on what it costs, or on both. A theme whose evidence shows a cost and ends on a gift, or one whose evidence shows only strength and invents a price, fails. Balance for its own sake fails.

timing. Scored only when the request lists it (a Sidereal part with a chapter). The chapter on the dasha reads its lords through their natal condition (the sign they hold, the houses they rule and occupy) in the present tense. It gives no events, no forecasts and no advice on what to do, and its dates appear once.

OUTPUT
Return one JSON object and nothing else:
{"scores": {"specificity": n, "voice": n, "faithfulness": n, "the_law": n, "valence": n, "timing": n},
 "issues": [{"criterion": "<name>", "problem": "<one plain sentence>"}]}
Score exactly the criteria the request lists, and leave the others out. List an issue for every criterion scored below 3, and for none other. Each "problem" says in plain words what is wrong and where (the theme's title is enough), and never quotes the part.`

export interface RubricResult {
  scores: Partial<Record<LetterCriterion, number>>
  issues: Array<{ criterion: LetterCriterion; problem: string }>
}

/** Parse the evaluator's reply; null when it is not a usable verdict. */
export function parseRubricReply(text: string, part: LetterPart, timeKnown: boolean = true): RubricResult | null {
  let raw: unknown
  try { raw = extractJson(text) } catch { return null }
  const o = raw as { scores?: Record<string, unknown>; issues?: unknown }
  if (!o || typeof o.scores !== 'object' || !o.scores) return null
  const scores: RubricResult['scores'] = {}
  const criteria = criteriaFor(part, timeKnown)
  for (const c of criteria) {
    const v = o.scores[c]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 1 || v > 5) return null
    scores[c] = v
  }
  const issues: RubricResult['issues'] = []
  if (Array.isArray(o.issues)) for (const i of o.issues) {
    const it = i as { criterion?: unknown; problem?: unknown }
    if (typeof it?.problem === 'string' && typeof it.criterion === 'string' && (criteria as string[]).includes(it.criterion))
      issues.push({ criterion: it.criterion as LetterCriterion, problem: it.problem.trim() })
  }
  return { scores, issues }
}

/** The findings a verdict yields: one per criterion under the bar. */
export function rubricFindings(r: RubricResult): LetterFinding[] {
  return (Object.entries(r.scores) as Array<[LetterCriterion, number]>)
    .filter(([, v]) => v < LETTER_RUBRIC_MIN)
    .map(([c, v]) => {
      const problem = r.issues.find(i => i.criterion === c)?.problem ?? `the part falls short on ${c.replace('_', ' ')}`
      return { check: 'rubric' as const, criterion: c, detail: `${c}=${v}: ${problem}`, fault: problem }
    })
}

// ── The critique ─────────────────────────────────────────────────────────────

/**
 * The chart facts the evaluator checks the part against. The Divergence's are
 * its own evidence and both frames' facts: it refers back to placements the
 * earlier parts named, and with its own evidence alone a true reference
 * scored as invented (faithfulness, 2026-12-10).
 */
export function letterCritiqueContext(chartData: DualChartData, part: LetterPart, now: number = Date.now()): string {
  if (part !== 'divergence') return buildLetterContext(chartData, part, { now })
  return [
    divergenceFactsForWriter(chartData),
    writerFactsFor(chartData, 'tropical'),
    writerFactsFor(chartData, 'sidereal'),
  ].join('\n\n')
}

export const LETTER_CRITIQUE_MAX_TOKENS = 6000
// Adaptive is the only legal thinking shape on the evaluation model; medium
// effort, as the section gate's evaluator (reading-quality-gate.ts).
const CRITIQUE_THINKING: Anthropic.ThinkingConfigParam = { type: 'adaptive' }
const CRITIQUE_EFFORT: Anthropic.OutputConfig['effort'] = 'medium'

export interface LetterCritique {
  part:     LetterPart
  words:    number
  findings: LetterFinding[]
  // Null when the model call was skipped or failed (see `rubricError`).
  rubric:   RubricResult | null
  rubricError?: string
  usage:    Anthropic.Usage | null
}

export interface EvaluateLetterPartOptions {
  client?: Anthropic
  requestOptions?: Anthropic.RequestOptions
  // Called once with the model call's usage (also on failure, with null).
  onUsage?: (usage: Anthropic.Usage | null) => void
  // Skip the model call (deterministic checks only).
  deterministicOnly?: boolean
  // False when the reader gave no birth time: the unknown-time check runs, and
  // a Sidereal part (which then has no chapter) is not scored on timing.
  timeKnown?: boolean
  // What the chart can give each part, for the length check.
  length?: LetterLengthInput
}

let anthropicClient: Anthropic | null = null
function getAnthropic(): Anthropic {
  anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined })
  return anthropicClient
}

/**
 * Evaluate one finished part: the deterministic checks, then one model call.
 * A failed model call does not fail the critique: the deterministic findings
 * stand and `rubricError` says why there are no scores.
 */
export async function evaluateLetterPart(
  part: LetterPart,
  text: string,
  plan: LetterPlan | undefined,
  context: string,
  options: EvaluateLetterPartOptions = {},
): Promise<LetterCritique> {
  const timeKnown = options.timeKnown !== false
  const findings = deterministicLetterFindings(part, text, plan, { timeKnown, length: options.length })
  const base = { part, words: countWords(text), findings, rubric: null as RubricResult | null, usage: null as Anthropic.Usage | null }
  if (options.deterministicOnly) return base

  const client = options.client ?? getAnthropic()
  const started = Date.now()
  let usage: Anthropic.Usage | null = null
  try {
    const user = `<part name="${part}">\n${text.trim()}\n</part>\n\n<chart_facts>\n${context}\n</chart_facts>\n\nScore the part on ${criteriaFor(part, timeKnown).join(', ')}, and return the JSON object.`
    const message = await client.messages.stream({
      model:         EVAL_MODEL,
      max_tokens:    LETTER_CRITIQUE_MAX_TOKENS,
      thinking:      CRITIQUE_THINKING,
      output_config: { effort: CRITIQUE_EFFORT },
      system:        [{ type: 'text', text: LETTER_RUBRIC, cache_control: { type: 'ephemeral' } }],
      messages:      [{ role: 'user', content: user }],
    }, options.requestOptions).finalMessage()
    usage = message.usage
    logUsage(`letter/${part}`, 'letter-critique', EVAL_MODEL, message.usage, { stop: message.stop_reason ?? 'none', ms: Date.now() - started })
    assertNotRefusal(message.stop_reason, `letter-critique/${part}`)
    const reply = message.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map(b => b.text).join('')
    const rubric = parseRubricReply(reply, part, timeKnown)
    if (!rubric) return { ...base, usage, rubricError: 'the evaluator did not return a usable verdict' }
    return { ...base, usage, rubric, findings: [...findings, ...rubricFindings(rubric)] }
  } catch (err) {
    return { ...base, usage, rubricError: err instanceof Error ? err.message : String(err) }
  } finally {
    options.onUsage?.(usage)
  }
}
