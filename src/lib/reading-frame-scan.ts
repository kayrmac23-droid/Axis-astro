// lib/reading-frame-scan.ts
// Deterministic checks for the failure classes the 2026-12 prompt audit found
// the live path could not see (docs/audits/2026-12-prompt-audit.md, §4). Each
// one is a string fact about the finished prose, scoped so ordinary reading
// prose cannot trip it. Called from scanSectionRules, so the pre-flight, the
// cache scan and `rescore --audit` all see the findings.
//
// SEVERITY. `hard` findings regenerate a section on the live path (one extra
// call), so a pattern is `hard` only where the attribution is explicit in the
// sentence itself. Where it rests on inference (a frame carried forward from
// an earlier sentence), the finding is `doctrine`: reported for audit, never a
// regeneration.
//
// FRAME ATTRIBUTION in The Divergence. A sentence belongs to the Sidereal
// account when it names it (Sidereal, Sidereally, Jyotish, Vedic) and not the
// Tropical one, and the reverse. A sentence that names neither inherits the
// last frame named in the same paragraph — inferred, so `doctrine` only.

import type { RuleFinding, RuleSeverity } from './reading-rule-scan'

export type Frame = 'tropical' | 'sidereal' | 'synthesis' | 'synastry' | string | undefined

const SIDEREAL_MARK = /\b(?:sidereal(?:ly)?|jyotish|vedic)\b/i
const TROPICAL_MARK = /\b(?:tropical(?:ly)?|western)\b/i

interface Sentence { text: string; line: number; frame: 'tropical' | 'sidereal' | null; inferred: boolean }

/** Split prose into sentences, each attributed to a frame where it can be. */
export function attributedSentences(text: string, sectionFrame: Frame): Sentence[] {
  const out: Sentence[] = []
  const paragraphs = text.split(/\n\s*\n/)
  let lineNo = 1
  for (const para of paragraphs) {
    let carried: 'tropical' | 'sidereal' | null = null
    const paraStart = lineNo
    lineNo += para.split('\n').length + 1
    if (/^\s*#/.test(para)) continue
    for (const raw of para.replace(/\n/g, ' ').split(/(?<=[.!?])\s+/)) {
      const s = raw.trim()
      if (!s) continue
      if (sectionFrame === 'sidereal' || sectionFrame === 'tropical') {
        out.push({ text: s, line: paraStart, frame: sectionFrame, inferred: false })
        continue
      }
      const sid = SIDEREAL_MARK.test(s), trop = TROPICAL_MARK.test(s)
      if (sid && !trop) { carried = 'sidereal'; out.push({ text: s, line: paraStart, frame: 'sidereal', inferred: false }) }
      else if (trop && !sid) { carried = 'tropical'; out.push({ text: s, line: paraStart, frame: 'tropical', inferred: false }) }
      else if (sid && trop) { carried = null; out.push({ text: s, line: paraStart, frame: null, inferred: false }) }
      else out.push({ text: s, line: paraStart, frame: carried, inferred: carried !== null })
    }
  }
  return out
}

const clip = (s: string) => (s.length > 160 ? s.slice(0, 157) + '…' : s)

// ── C/D: Western dignity in the Sidereal account ────────────────────────────
// The Sidereal frame's condition vocabulary is Jyotish sign status (exalted,
// debilitated, moolatrikona, own / friend's / neutral / enemy's sign). "fall"
// alone is an ordinary verb ("falls in Pushya"), so only "in fall" / "in its
// fall" count; "peregrine", "detriment" and "domicile" have no ordinary use.
const WESTERN_DIGNITY_RE = /\b(?:in (?:its )?(?:detriment|fall)|peregrine|domicile|in western terms)\b/gi
// A Sidereal section is told to refer back to the Tropical reading. A sentence
// that names the Tropical frame is that reference ("the Pluto square you met in
// the Tropical reading", "where the Tropical chart called this Venus
// peregrine"), not Western technique applied to a graha, so its findings are
// `doctrine`: reported, never a regeneration. "In Western terms" applies the
// Western scheme to the Sidereal placement and stays `hard` (PR #283 review).
const TROPICAL_NAMED = /\btropical(?:ly)?\b/i
const APPLIES_WESTERN = /\bin western terms\b/i

// ── D: Jyotish technique only in the Sidereal account ───────────────────────
// Uranus, Neptune and Pluto are not grahas. "Plutonian" does not match \bPluto\b.
const OUTER_GRAHA_RE = /\b(?:Uranus|Neptune|Pluto)\b/g
// Degree aspects. Sextile, quincunx and an orb have no Jyotish reading, so they
// are explicit. Trine, square and opposition also name Jyotish ideas (trikona
// houses, the 7th-sign drishti, "opposite signs") and ordinary English
// ("squares up", "opposition from family"), so they count only as a verb or
// noun joined to a graha, and only at `doctrine`.
// Degree separation inside one sign ("4° apart") is left alone: Jyotish reads
// it too (combustion, graha yuddha).
const DEGREE_ASPECT_RE = /\b(?:sextiles?|sextiled|quincunx|inconjunct|semi-?sextile|sesqui-?quadrate|orb of|orbs? (?:of|under|within))\b|\b(?:within|inside) (?:an? )?\d+(?:\.\d+)?°(?= orb| of exact)|\b\d+(?:\.\d+)?° (?:orb|from exact)\b/gi
const GRAHA = '(?:Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Rahu|Ketu|Lagna lord)'
const GRAHA_ASPECT_RE = new RegExp(
  `\\b${GRAHA}(?:['’]s)?\\b[^.;]{0,30}?\\b(?:squares?|squaring|trines?|trining|opposes|opposing|in (?:a )?(?:square|trine|opposition) (?:to|with))\\b(?! up\\b)[^.;]{0,30}?\\b${GRAHA}\\b`,
  'g',
)
// A relationship claimed for both frames: one fact counted twice.
const BOTH_FRAMES = '(?:in both (?:frames|charts|systems|readings|accounts|zodiacs)|across both (?:frames|charts|systems|zodiacs)|in each (?:frame|chart|system)|survives? the (?:ayanamsa|ayanamsha|shift)|unchanged across (?:the )?(?:frames|systems|zodiacs|ayanamsa))'
const RELATION = '(?:aspects?|square|trine|sextile|opposition|conjunction|conjunct|drishti|squares|trines|opposes)'
const CROSS_FRAME_TIGHT = new RegExp(`\\b${RELATION}\\b[^.;]{0,70}?${BOTH_FRAMES}|${BOTH_FRAMES}[^.;]{0,70}?\\b${RELATION}\\b`, 'gi')

// ── E: a matching house number is arithmetic ────────────────────────────────
// Under Whole Sign houses a body keeps its house number iff it and the
// Ascendant both change sign or both stay, so a match is never content. The
// sentence must say the house stayed AND name the cross-frame comparison (two
// planets "in the same house" is ordinary chart prose). A sentence that calls
// the match arithmetic is the required wording and is left alone. `hard` when
// the sentence, or the next one in its paragraph, gives the match weight.
const ORD = String.raw`(?:\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)`
const HOUSE_STAYS_RE = new RegExp(String.raw`\b(?:(?:keeps?|kept|holds?|held|retains?|stays? in|stayed in|remains? in) (?:its|the same|your|the|their) (?:${ORD} |own )?houses?|(?:same|identical|unchanged) (?:${ORD} )?houses?|house (?:is |stays |remains |number )?(?:unchanged|the same|holds|stays put|doesn['’]t move|does not move|didn['’]t move|did not move|matches)|(?:in|from|to) (?:the|your) ${ORD} house in both)\b`, 'i')
const CROSS_FRAME_MARK = /\b(?:in both\b|both (?:frames|charts|systems|zodiacs|readings|accounts)|either (?:frame|chart|system|zodiac)|each (?:frame|chart|system)|across (?:the |both )?(?:frames|systems|zodiacs|charts)|sidereal(?:ly)?|tropical(?:ly)?|ayanamsa|frame shift|as before)/i
const HOUSE_MATCH_LABELLED = /\b(?:arithmetic|by construction|whole sign)\b/i
// Weight: in the sentence itself or the one after it in the same paragraph,
// where the reference reading put it ("…in both charts. So the same arena…").
const HOUSE_MATCH_WEIGHT = /\b(?:anchor\w*|stab\w*|constant|fixed|certain\w*|confirm\w*|reinforc\w*|agree\w*|non-?negotiable|negotiable|settled|steady|bedrock|ground\w*|weight\w*|double[sd]?|twice|firm\w*|unwavering|consisten\w*|secure|solid|holds? true|same (?:arena|domain|area|part of life)|is the same|holds steady|lit here|read here)\b/i

function scanHouseMatch(text: string, frame: Frame, push: (r: string, s: RuleSeverity, m: string, l: number) => void) {
  const ss = attributedSentences(text, frame)
  ss.forEach((s, i) => {
    const m = s.text.match(HOUSE_STAYS_RE)
    if (!m || !CROSS_FRAME_MARK.test(s.text) || HOUSE_MATCH_LABELLED.test(s.text)) return
    const next = ss[i + 1] && ss[i + 1].line === s.line ? ss[i + 1].text : ''
    push('house-match-interpreted', HOUSE_MATCH_WEIGHT.test(s.text) || HOUSE_MATCH_WEIGHT.test(next) ? 'hard' : 'doctrine', `"${m[0]}" — in: ${s.text}`, s.line)
  })
}

// ── B: agreement between the frames claimed as certainty ────────────────────
// THE LAW forbids confirming: a sign held in both frames is read twice and adds
// no weight. "fixed" alone is a modality ("a fixed sign"), so only the phrases
// that make agreement into certainty count. "Both frames agree" can describe two
// readings landing close together, which the Concordance may say, so it is
// `doctrine`; the rest are `hard`.
const FIXITY_HARD_RE = /\b(?:(?:fixed|constant|certain|settled|confirmed|guaranteed) (?:across|in) both|holds? (?:no matter|whichever|regardless of) (?:which )?(?:frame|framework|system|zodiac)|both (?:frames|frameworks|systems|zodiacs|charts) (?:insist|confirm|guarantee)|(?:doubly|double-) ?confirm\w*|confirmed twice)\b/gi
// Words with an ordinary use in single-frame prose ("you treat your time as
// non-negotiable", "the bedrock you build on"). In The Divergence every sentence
// sits inside the comparison, so they count there; in a Tropical or Sidereal
// section only when the same sentence compares the frames (PR #283 review).
const FIXITY_WORD_RE = /\b(?:(?:least|most|non-?) ?negotiable|fixed ground|bedrock)\b/gi
const BOTH_FRAMES_MARK = /\b(?:in both\b|both (?:frames|frameworks|charts|systems|zodiacs|readings|accounts)|either (?:frame|framework|chart|system|zodiac)|each (?:frame|framework|chart|system)|across (?:the |both )?(?:frames|frameworks|systems|zodiacs|charts)|ayanamsa)/i
const FIXITY_SOFT_RE = /\bboth (?:frames|frameworks|systems|zodiacs|charts) agree\b/gi

// ── G: the dasha as context, never a forecast ───────────────────────────────
// A dasha is named as the period in effect. A sentence that has the period
// bringing, loosening or sharpening something is a forecast in present tense,
// which PREDICTION_RES (future tense only) cannot see. `hard` when the verb
// follows the period within the clause; `doctrine` when they only share the
// sentence.
const DASHA_MARK = String.raw`(?:\b(?:maha|antar)?dasha\b|\bbhukti\b|\bsub-?period\b|\b(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)(?:['’]s)? (?:period|sub-?period|stretch|chapter|years)\b|\bthe (?:long )?period (?:you['’]re|you are|they['’]re|they are|she['’]s|he['’]s) in\b)`
const FORECAST_VERB = String.raw`\b(?:brings?|bringing|brought|loosen(?:s|ing)?|sharpen(?:s|ing)?|turns? (?:up|over|toward|towards|into|the|a|an|you|your|it|them|this|that|her|his|their)|turns? (?!on\b)[^.;]{0,40}?\b(?:into|towards?)\b|turning (?:up|over|toward|towards|into|the|a|an|you|your|it|them|this|that|her|his|their)|turning (?!on\b)[^.;]{0,40}?\b(?:into|towards?)\b|gathering pace|under review|accelerat\w+|intensif\w+|activat\w+|triggers?|triggering|ripen(?:s|ing)?|is (?:pulling|pushing|opening|testing|asking|forcing|loosening|stirring|waking)|makes? [^.;]{0,60}?(?:sharper|stronger|louder|heavier|more))\b`
const DASHA_FORECAST_TIGHT = new RegExp(`${DASHA_MARK}[^.;]{0,60}?${FORECAST_VERB}`, 'gi')
const DASHA_MARK_RE = new RegExp(DASHA_MARK, 'i')
const FORECAST_VERB_RE = new RegExp(FORECAST_VERB, 'i')

// ── Undecidable ending in The Divergence (P0-5 / P1-9) ──────────────────────
// "They can't tell whether they gave it or it was taken from them": the two
// accounts set up as rival claims about one fact, with the reader left unable
// to choose. It assumes there is a true answer that one frame gets wrong, which
// THE LAW forbids from the other side. `soft`: a person can honestly not know
// something, so this steers and is counted, never a regeneration.
const UNDECIDABLE_RE = /\b(?:can(?:['’]t|not)|can not|could(?:n['’]t| not)|never|do(?:n['’]t| not)|does(?:n['’]t| not)|no way to|impossible to|unable to)\s+(?:quite\s+|really\s+|ever\s+|fully\s+)?(?:tell|know|say|settle|decide|be sure|work out|determine)\s+(?:whether|which|if)\b/gi

export function scanFrameRules(text: string, frame: Frame): RuleFinding[] {
  const out: RuleFinding[] = []
  const push = (rule: string, severity: RuleSeverity, match: string, line: number) =>
    out.push({ rule, severity, match: clip(match), line })
  if (frame === 'tropical' || frame === 'sidereal' || frame === 'synthesis') {
    scanHouseMatch(text, frame, push)
    for (const s of attributedSentences(text, frame)) {
      for (const m of s.text.match(FIXITY_HARD_RE) ?? []) push('global-fixity-claim', 'hard', `"${m}" — in: ${s.text}`, s.line)
      if (frame === 'synthesis' || BOTH_FRAMES_MARK.test(s.text))
        for (const m of s.text.match(FIXITY_WORD_RE) ?? []) push('global-fixity-claim', 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(FIXITY_SOFT_RE) ?? []) push('global-fixity-claim', 'doctrine', `"${m}" — in: ${s.text}`, s.line)
    }
  }
  if (frame !== 'sidereal' && frame !== 'synthesis') return out

  for (const s of attributedSentences(text, frame)) {
    const tight = s.text.match(DASHA_FORECAST_TIGHT)
    if (tight) for (const m of tight) push('dasha-forecast', 'hard', `"${m}" — in: ${s.text}`, s.line)
    else if (DASHA_MARK_RE.test(s.text) && FORECAST_VERB_RE.test(s.text)) push('dasha-forecast', 'doctrine', s.text, s.line)
    if (s.frame === 'sidereal') {
      const soft = s.inferred || (frame === 'sidereal' && TROPICAL_NAMED.test(s.text))
      for (const m of s.text.match(WESTERN_DIGNITY_RE) ?? [])
        push('western-dignity-in-sidereal', soft && !APPLIES_WESTERN.test(m) ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(OUTER_GRAHA_RE) ?? [])
        push('outer-graha', soft ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(DEGREE_ASPECT_RE) ?? [])
        push('western-aspect-in-sidereal', soft ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(GRAHA_ASPECT_RE) ?? [])
        push('western-aspect-in-sidereal', 'doctrine', `"${m}" — in: ${s.text}`, s.line)
    }
    if (frame === 'synthesis') {
      for (const m of s.text.match(UNDECIDABLE_RE) ?? [])
        push('undecidable-ending', 'soft', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(CROSS_FRAME_TIGHT) ?? [])
        push('cross-frame-aspect', 'hard', `"${m}" — in: ${s.text}`, s.line)
    }
  }
  return out
}
