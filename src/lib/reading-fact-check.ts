// lib/reading-fact-check.ts
// Deterministic numeric fact-checking of generated prose against the chart
// context the model was actually given.
//
// WHY THIS EXISTS. The 2026-11-05 v10.37 eval run produced this sentence, in
// fluent, well-formed, second-person prose:
//
//   "Venus sits in Scorpio, in detriment, half a degree from your Sun and Pluto"
//
// Venus was 18.7° from the Sun. The half-degree pair in that chart is Sun-Pluto.
// The model took a real fact and reassigned it. `chart_evidence` scored that
// section 3-4, `scanSectionRules` saw nothing (it is not a string pattern), and
// the claim reached the reader as confident, specific and false.
//
// That is the worst failure class in the product: FACT DISCIPLINE exists to
// prevent exactly it, and nothing enforced it. It is also, unlike prose quality,
// fully checkable — the context block states every degree and orb the section is
// entitled to use, so a figure in the prose that is nowhere in the context is
// either imported, miscopied or invented.
//
// SCOPE, deliberately narrow. This checks numbers, not claims. It cannot tell
// whether an aspect was interpreted correctly, only whether the figure attached
// to it exists. Both checks are anchored on the context: a figure the context
// states is always allowed, however the prose uses it.
//
// FALSE POSITIVES ARE THE DESIGN CONSTRAINT, as in reading-rule-scan.ts. A
// checker that flags correct prose gets switched off, and this one would be
// flagging the most expensive thing to re-check by hand. So: rounding is
// tolerated, ordinal house numbers and non-degree numerals are ignored entirely,
// and a worded closeness claim is only reported when NO aspect among the planets
// named in its own sentence is anywhere near that close.
//
// Pure, never throws, makes no model calls. A measuring instrument first — it
// does not decide what to cache, repair or veto. Wiring it into the gate is a
// separate decision that wants real violation counts from the eval harness,
// which is the same path reading-rule-scan.ts took.

export type FactSeverity = 'hard' | 'soft'

export interface FactFinding {
  /** Stable id: 'unstated-degree' | 'unsupported-closeness' | 'exemplar-bleed' | 'uncertain-sign-asserted' | 'count-claim'. */
  check:    string
  severity: FactSeverity
  /** The offending figure or phrase. */
  match:    string
  /** The sentence it appeared in, for the report. */
  context:  string
}

/** Degrees the context block states, as numbers. */
function contextDegrees(chartContext: string): number[] {
  return degreeFigures(chartContext).map(f => f.value)
}

/**
 * Every orb the context states, paired with the bodies named on the same line.
 *
 * ⚠ Line-based and format-agnostic BY NECESSITY. The engine renders an orb in
 * three different shapes, and a regex written against any one of them silently
 * returns NOTHING for the other two — which does not fail loudly, it makes
 * `supported` unreachable, so a TRUE closeness claim about the chart's own
 * tightest aspect gets reported as `unsupported-closeness`:
 *
 *   formatPlanetBlock      • Sextile Saturn (3.6°, close, applying, cooperative) | Saturn H10
 *   formatAscendantBlock   • Ascendant △ Moon (orb 1.3°, tight, harmonising): …
 *   jupiter_saturn         Square (orb 2.1°, applying): …
 *
 * So: one orb per line, read from the parenthesis that opens it (with or
 * without the `orb` label), paired with every body named on that line. The
 * planet-block form names only the OTHER body — the subject is the block's own
 * planet and implicit — which is why the support test below matches on ANY
 * named body rather than requiring the pair.
 */
function contextAspectOrbs(chartContext: string): { bodies: string[]; orb: number }[] {
  const out: { bodies: string[]; orb: number }[] = []
  for (const line of chartContext.split('\n')) {
    // An aspect line states its orb inside parentheses, as "(3.6°" or
    // "(orb 3.6°". Anchoring on the parenthesis is what keeps an ordinary
    // position line ("Venus 14.2° Scorpio") out of the orb table.
    const m = /\((?:orb\s+)?(\d+(?:\.\d+)?)\s*°/.exec(line)
    if (!m) continue
    const bodies = Array.from(new Set(line.match(BODY_RE) ?? []))
    if (bodies.length > 0) out.push({ bodies, orb: Number(m[1]) })
  }
  return out
}

const BODY_RE = /\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu|Ascendant|Lagna|Midheaven|MC)\b/g

/** Sentence split that keeps "3.6°" and "e.g." intact. */
function sentences(text: string): string[] {
  const guarded = text
    .replace(/\b(?:e\.g|i\.e|etc|vs|cf)\./gi, s => s.replace(/\./g, '\u0000'))
    .replace(/(\d)\.(\d)/g, '$1\u0000$2')
  return guarded.split(/(?<=[.!?])\s+/).map(s => s.replace(/\u0000/g, '.')).filter(Boolean)
}

/** Prose with markdown headings stripped, so a heading's text is never checked. */
function proseOnly(text: string): string {
  return text.split('\n').filter(l => !/^\s*#{1,6}\s/.test(l)).join('\n')
}

/** Worded claims that two things are within about a degree of each other. */
// ⚠ "to the degree" is deliberately NOT here. It is overwhelmingly the
// intensifier ("fixed to the degree") or the idiom ("to the degree that…"), and
// it produced the one false positive in the 84-section replay that calibrated
// this file. Precision over recall: a checker that flags correct prose about the
// person's own chart is worse than one that misses a case, because the thing it
// costs is trust in every other line it reports.
const CLOSENESS_RE =
  /\b(?:half a degree|a half degree|within (?:half )?a degree|less than a degree|under a degree|a degree apart|exact(?:ly)? conjunct|partile)\b/i

/**
 * Spelled-out numerals, so a worded figure is checked like a glyphed one.
 *
 * ⚠ WHY: the check that motivated this file matched only the `°` glyph, and the
 * prose it was built to catch does not always use it — "twelve degrees from your
 * Sun" is the same invented figure as "12° from your Sun", stated in the
 * register the prompt actually asks for, and it passed BOTH checks. A worded
 * figure is the likelier form, not the rarer one.
 *
 * Bare "a"/"half" are deliberately absent: "half a degree" and "a degree apart"
 * are closeness CLAIMS, handled by CLOSENESS_RE, and counting them here would
 * report the same sentence twice under two checks.
 */
const NUMERAL_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, 'twenty-one': 21, 'twenty-two': 22, 'twenty-three': 23,
  'twenty-four': 24, 'twenty-five': 25, 'twenty-six': 26, 'twenty-seven': 27, 'twenty-eight': 28,
  'twenty-nine': 29, thirty: 30,
}

const NUMERAL_WORD_ALT = Object.keys(NUMERAL_WORDS).sort((a, b) => b.length - a.length).join('|')

/** `12°` and `12.5 °`. */
const GLYPH_DEGREE_RE = /\d+(?:\.\d+)?(?=\s*°)/g

/**
 * `12 degrees`, `twelve degrees`, `12 degree`. Requires an explicit figure, so
 * "a few degrees", "several degrees", "to varying degrees" and "degrees of
 * separation" stay silent — none of them asserts a number, and a checker that
 * flags them costs trust in every line it reports.
 */
const WORDED_DEGREE_RE = new RegExp(
  String.raw`\b(\d+(?:\.\d+)?|` + NUMERAL_WORD_ALT + String.raw`)\s+degrees?\b`,
  'gi',
)

/** Every degree figure in `text`, as `{ raw, value }`, glyphed or worded. */
function degreeFigures(text: string): { raw: string; value: number }[] {
  const out: { raw: string; value: number }[] = []
  for (const raw of text.match(GLYPH_DEGREE_RE) ?? []) out.push({ raw: `${raw}°`, value: Number(raw) })
  // An exec loop with lastIndex reset, not matchAll: the regex is module-level
  // and reused across every section of every chart, so a stale lastIndex would
  // silently skip findings in the next section scanned — the failure
  // reading-rule-scan.test.ts pins for its own regexes.
  WORDED_DEGREE_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = WORDED_DEGREE_RE.exec(text)) !== null) {
    const token = m[1].toLowerCase()
    const value = token in NUMERAL_WORDS ? NUMERAL_WORDS[token] : Number(token)
    if (Number.isFinite(value)) out.push({ raw: m[0], value })
    if (m[0].length === 0) WORDED_DEGREE_RE.lastIndex++
  }
  return out
}

/** How close an aspect must be for a worded sub-degree claim to be supported. */
const CLOSENESS_LIMIT_DEG = 1.5

/**
 * Figures that are the definition of an aspect or of the zodiac, never a
 * measurement of this chart: a sextile is 60°, a square 90°, a sign spans 30°.
 * "The square, a 90° angle" was a hard `unstated-degree`. None of these can be
 * an orb, and none can be a position within a sign.
 */
const GEOMETRY_DEGREES = new Set([30, 60, 90, 120, 180, 360])

/** Rounding slack when matching a prose figure to a context figure. */
const DEGREE_TOLERANCE = 0.55

/**
 * Check `text` against the `chartContext` it was generated from.
 *
 * - `unstated-degree` (**hard**): a degree figure in the prose that the context
 *   does not state, glyphed (`12°`) or worded (`twelve degrees`). Either
 *   invented or miscopied; both are FACT DISCIPLINE breaches and a reader
 *   cannot tell them apart. Both spellings are checked because the prompt asks
 *   for prose, so the worded form is the likelier one, not the rarer one.
 * - `unsupported-closeness` (**soft**): a worded sub-degree claim ("half a
 *   degree", "exactly conjunct") where no aspect among the bodies named in that
 *   sentence is within CLOSENESS_LIMIT_DEG. Soft because the claim may be about
 *   a pair the section's own context block does not carry aspects for, which is
 *   a reporting gap rather than certainly a false claim.
 */
/**
 * The placements belonging to SCENE_EXEMPLAR in prompts.ts — the worked section
 * interpolated into SHARED_RULES PART 1.
 *
 * ⚠ WHY THIS LIST EXISTS. v10.37 added a concrete worked example because three
 * prompt versions of rule prose had failed to produce a scene. It worked, and it
 * carries a standing risk the prompt names in a prose warning and nothing
 * measured: a concrete example is a specific chart, so the model can carry its
 * placements into a reading about someone else. "Whether that holds is an eval
 * question" — and an eval question with no instrument is an open question
 * forever. The exemplar's chart is a closed, compile-time set, so the check is
 * deterministic: these pairs appear in a section either because the reader's own
 * chart contains them, which the context states, or because they bled out of the
 * example.
 *
 * Kept as an explicit constant rather than parsed out of SCENE_EXEMPLAR, so that
 * rewriting the exemplar fails a test (reading-fact-check.test.ts asserts every
 * pair still appears in it) instead of silently switching the check off.
 */
export const EXEMPLAR_PLACEMENTS: readonly { body: string; sign: string }[] = [
  { body: 'Mercury', sign: 'Aries' },
  { body: 'Mars',    sign: 'Aquarius' },
] as const

/** How far apart body and sign may sit and still read as one placement claim. */
const PLACEMENT_PROXIMITY_CHARS = 24

/**
 * True when `chartContext` states this body in this sign.
 *
 * Line-scoped, like contextAspectOrbs: the engine renders a placement as
 * "Mercury 12.3° Aries", "Mercury in Aries, House 12" and as a bare row, so the
 * reliable signal is the body and the sign appearing on ONE line of the context.
 * A context that genuinely carries the placement therefore always clears it,
 * whichever shape it was rendered in.
 */
function contextHasPlacement(chartContext: string, body: string, sign: string): boolean {
  const b = new RegExp(`\\b${body}\\b`, 'i')
  const g = new RegExp(`\\b${sign}\\b`, 'i')
  return chartContext.split('\n').some(line => b.test(line) && g.test(line))
}

/**
 * Placements from the prompt's worked example asserted about THIS reader.
 *
 * Runs on the WHOLE text, headings included — unlike the numeric checks, which
 * use proseOnly. A bled placement's likeliest home is the sub-header the
 * exemplar models ("### Mercury in Aries, House 12"), so stripping headings
 * would blind the check to its most probable form.
 *
 * `hard`: the chart in front of the model does not contain the placement, so the
 * sentence is a confident, specific falsehood about this person's chart — the
 * failure class FACT DISCIPLINE exists to prevent.
 */
export function checkExemplarBleed(text: string, chartContext: string): FactFinding[] {
  const out: FactFinding[] = []
  if (!text || !chartContext) return out

  for (const { body, sign } of EXEMPLAR_PLACEMENTS) {
    if (contextHasPlacement(chartContext, body, sign)) continue
    const gap = PLACEMENT_PROXIMITY_CHARS
    const forward = new RegExp(`\\b${body}\\b[\\s\\S]{0,${gap}}\\b${sign}\\b`, 'i')
    const reverse = new RegExp(`\\b${sign}\\b[\\s\\S]{0,${gap}}\\b${body}\\b`, 'i')
    // Scoped to a SENTENCE, not a line. Across a line the proximity window
    // reaches over a full stop — "your Mercury works in private. The Aries
    // emphasis belongs to Mars" put the two 23 characters apart in unrelated
    // sentences and reported as a placement claim. A heading is its own
    // sentence, so headings stay in scope.
    const units = text.split('\n').flatMap(line => sentences(line))
    const hit = units.find(u => forward.test(u) || reverse.test(u))
    if (hit) {
      out.push({
        check: 'exemplar-bleed',
        severity: 'hard',
        match: `${body} in ${sign}`,
        context: hit.trim(),
      })
    }
  }

  return out
}

export function checkNumericFacts(text: string, chartContext: string): FactFinding[] {
  const out: FactFinding[] = []
  if (!text || !chartContext) return out

  const allowed = contextDegrees(chartContext)
  const orbs    = contextAspectOrbs(chartContext)
  const prose   = proseOnly(text)

  for (const sentence of sentences(prose)) {
    // ── 1. Degree figures the context never states.
    for (const fig of degreeFigures(sentence)) {
      if (GEOMETRY_DEGREES.has(fig.value)) continue
      if (!allowed.some(a => Math.abs(a - fig.value) <= DEGREE_TOLERANCE)) {
        out.push({
          check: 'unstated-degree',
          severity: 'hard',
          match: fig.raw,
          context: sentence.trim(),
        })
      }
    }

    // ── 2. Worded closeness with nothing in the context to support it.
    const worded = sentence.match(CLOSENESS_RE)
    if (worded) {
      const named = Array.from(new Set(sentence.match(BODY_RE) ?? []))
      const supported = named.some(b => orbs.some(o => o.bodies.includes(b) && o.orb <= CLOSENESS_LIMIT_DEG))
      // TWO bodies, not one: closeness is a relation, so a sentence naming a
      // single body is making some other kind of claim ("fixed to the degree")
      // and is none of this check's business.
      if (named.length >= 2 && !supported) {
        out.push({
          check: 'unsupported-closeness',
          severity: 'soft',
          match: `${worded[0]} — ${named.join('/')}`,
          context: sentence.trim(),
        })
      }
    }
  }

  // Placements carried out of the prompt's worked example. Appended here rather
  // than left as a separate call so every existing caller — the eval harness,
  // the gate — picks it up without a wiring change.
  out.push(...checkExemplarBleed(text, chartContext))
  out.push(...checkUncertainSignAsserted(text, chartContext))
  out.push(...checkCountClaims(text, chartContext))

  return out
}

// ── Counts (audit 2026-12, P0-4) ─────────────────────────────────────────────
// The CHART SHAPE block tallies elements and modalities over a named population
// (the seven traditional planets, plus the Ascendant when the time is known). A
// prose count of an element or modality is checked against that tally: a wrong
// number is `hard`; a right number over an unnamed, vaguer population ("five of
// your placements", which reads as every body) is `hard` too, since it is false
// of the population the reader hears. "planets" with no population named is
// `soft`. Counts of "personal planets" use a population the tally does not
// carry and are left alone. Only runs where the context carries the tally.
const NUM_WORDS: Record<string, number> = { no: 0, none: 0, zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
const TALLY_LINE_RE = /^(?:ELEMENTS|MODALITIES), of [^:]*: (.*)\.$/gm
const COUNT_CLAIM_RE = /\b(no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b (?:of (?:your|the|their|her|his|this chart['’]s) )?((?:personal |traditional |visible )?(?:placements|planets|bodies|points))\b[^.]{0,50}?\b(fire|earth|air|water|cardinal|fixed|mutable)\b/gi
const POPULATION_NAMED_RE = /\b(?:traditional|seven planets|the seven|and the Ascendant)\b/i
// "Five of the seven traditional planets are in fixed signs": the general
// pattern above cannot read it (the number is not followed by the noun), so it
// is matched here. A count of planets is checked against the planets. "…and the
// Ascendant" is read as a reader reads it: N planets, plus the Ascendant, so
// the Ascendant must share the quality too. It is never one of N (PR #283
// review: reading it as N of eight points failed the true "three of the seven
// traditional planets and the Ascendant are in fire signs" and passed a false
// "four …").
const NAMED_COUNT_RE = /\b(no|none|zero|one|two|three|four|five|six|seven|\d)\b of the seven (?:traditional )?planets( and the Ascendant)?\b[^.]{0,50}?\b(fire|earth|air|water|cardinal|fixed|mutable)\b/gi

/** Why a count of planets (optionally "and the Ascendant") is false of the tally, or null. */
function countFault(claimed: number, members: string[], withAsc: boolean, ascTallied: boolean): string | null {
  const planets = members.filter(x => x !== 'Ascendant').length
  if (claimed !== planets) return `planets in tally: ${planets}`
  if (withAsc && ascTallied && !members.includes('Ascendant')) return 'the Ascendant is not in it'
  return null
}

export function checkCountClaims(text: string, chartContext: string): FactFinding[] {
  const out: FactFinding[] = []
  // Each quality's members, so a count of planets is checked against the
  // planets alone: the tally includes the Ascendant when the time is known.
  const tally = new Map<string, string[]>()
  for (const [, body] of Array.from(chartContext.matchAll(TALLY_LINE_RE)))
    for (const [, name, members] of Array.from(body.matchAll(/(\w+) \d+(?: \(([^)]*)\))?/g)))
      tally.set(name.toLowerCase(), members ? members.split(/,\s*/) : [])
  if (!tally.size) return out
  // The Ascendant is in the tally only when the birth time is known.
  const ascTallied = Array.from(tally.values()).some(ms => ms.includes('Ascendant'))
  for (const sentence of sentences(proseOnly(text))) {
    for (const m of Array.from(sentence.matchAll(NAMED_COUNT_RE))) {
      const [raw, num, withAsc, quality] = m
      const members = tally.get(quality.toLowerCase())
      if (members === undefined) continue
      const claimed = NUM_WORDS[num.toLowerCase()] ?? Number(num)
      const fault = countFault(claimed, members, Boolean(withAsc), ascTallied)
      if (fault) out.push({ check: 'count-claim', severity: 'hard', match: `${raw} (${fault})`, context: sentence.trim() })
    }
    for (const m of Array.from(sentence.matchAll(COUNT_CLAIM_RE))) {
      const [raw, num, noun, quality] = m
      // "of the seven traditional planets" names the population, not a count.
      if (/personal/i.test(noun) || /\bof the\s*$/i.test(sentence.slice(0, m.index))) continue
      const claimed = NUM_WORDS[num.toLowerCase()] ?? Number(num)
      const members = tally.get(quality.toLowerCase())
      if (members === undefined || Number.isNaN(claimed)) continue
      // "planets" counts planets, and "N planets and the Ascendant" is N planets
      // plus the Ascendant. A wider noun ("placements", "bodies", "points") is
      // checked against the whole tally.
      const named = POPULATION_NAMED_RE.test(sentence)
      let fault: string | null
      if (/planets/i.test(noun)) {
        const afterNoun = raw.slice(raw.toLowerCase().lastIndexOf(noun.toLowerCase()) + noun.length)
        fault = countFault(claimed, members, /^ and the Ascendant\b/i.test(afterNoun), ascTallied)
      } else {
        fault = claimed !== members.length ? `tally: ${members.length}` : null
      }
      const severity: FactSeverity | null = fault ? 'hard'
        : named ? null
        : /placements|bodies|points/i.test(noun) ? 'hard' : 'soft'
      if (severity) out.push({ check: 'count-claim', severity, match: `${raw} (${fault ?? `tally: ${members.length}`})`, context: sentence.trim() })
    }
  }
  return out
}

// ── Unknown birth time: a sign the day does not fix (audit 2026-12, P0-3) ────
// The context lists, under SIGN UNCERTAIN, each body that changes sign between
// 00:00 and 23:59 on the birth date (lib/sign-range.ts). A sentence or heading
// that places the body in one of its two signs, without the other and without
// a condition ("if", "before", "after", "either", "depending"), states as the
// person's a sign the data cannot give. `hard`.
const UNCERTAIN_LINE_RE = /•\s*(\w+) \((?:Tropical|Sidereal)\): (\w+) or (\w+) —/g
const HEDGE_RE = /\b(?:if|before|after|either|depending|whichever|uncertain|unknown|or)\b/i

export function checkUncertainSignAsserted(text: string, chartContext: string): FactFinding[] {
  const out: FactFinding[] = []
  if (!text || !chartContext.includes('SIGN UNCERTAIN')) return out
  const units = text.split('\n').flatMap(line => sentences(line))
  const seen = new Set<string>()
  for (const [, body, a, b] of Array.from(chartContext.matchAll(UNCERTAIN_LINE_RE))) {
    for (const [sign, other] of [[a, b], [b, a]]) {
      const gap = PLACEMENT_PROXIMITY_CHARS
      const forward = new RegExp(`\\b${body}\\b[^.]{0,${gap}}\\b${sign}\\b`, 'i')
      const reverse = new RegExp(`\\b${sign}\\b[^.]{0,${gap}}\\b${body}\\b`, 'i')
      const otherRe = new RegExp(`\\b${other}\\b`, 'i')
      for (const u of units) {
        if (seen.has(u) || !(forward.test(u) || reverse.test(u)) || otherRe.test(u) || HEDGE_RE.test(u)) continue
        seen.add(u)
        out.push({ check: 'uncertain-sign-asserted', severity: 'hard', match: `${body} in ${sign}`, context: u.trim() })
      }
    }
  }
  return out
}

/** One greppable line in the `[AXIS_*]` family. */
export function formatFactCheckLog(section: string, findings: FactFinding[]): string {
  const hard = findings.filter(f => f.severity === 'hard').length
  const soft = findings.filter(f => f.severity === 'soft').length
  const by = findings.map(f => f.check).reduce<Record<string, number>>((a, c) => ((a[c] = (a[c] ?? 0) + 1), a), {})
  const detail = Object.entries(by).map(([k, v]) => `${k}=${v}`).join(' ')
  return `[AXIS_FACTS] section=${section} hard=${hard} soft=${soft}${detail ? ' ' + detail : ''}`
}
