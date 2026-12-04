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
const CROSS_FRAME_TIGHT = new RegExp(`\\b${RELATION}\\b[^.;]{0,50}?${BOTH_FRAMES}|${BOTH_FRAMES}[^.;]{0,50}?\\b${RELATION}\\b`, 'gi')

export function scanFrameRules(text: string, frame: Frame): RuleFinding[] {
  const out: RuleFinding[] = []
  const push = (rule: string, severity: RuleSeverity, match: string, line: number) =>
    out.push({ rule, severity, match: clip(match), line })
  if (frame !== 'sidereal' && frame !== 'synthesis') return out

  for (const s of attributedSentences(text, frame)) {
    if (s.frame === 'sidereal') {
      for (const m of s.text.match(WESTERN_DIGNITY_RE) ?? [])
        push('western-dignity-in-sidereal', s.inferred ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(OUTER_GRAHA_RE) ?? [])
        push('outer-graha', s.inferred ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(DEGREE_ASPECT_RE) ?? [])
        push('western-aspect-in-sidereal', s.inferred ? 'doctrine' : 'hard', `"${m}" — in: ${s.text}`, s.line)
      for (const m of s.text.match(GRAHA_ASPECT_RE) ?? [])
        push('western-aspect-in-sidereal', 'doctrine', `"${m}" — in: ${s.text}`, s.line)
    }
    if (frame === 'synthesis') {
      for (const m of s.text.match(CROSS_FRAME_TIGHT) ?? [])
        push('cross-frame-aspect', 'hard', `"${m}" — in: ${s.text}`, s.line)
    }
  }
  return out
}
