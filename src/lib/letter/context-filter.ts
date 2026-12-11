// lib/letter/context-filter.ts
//
// The letter's analysis context, without the section pipeline's stock
// interpretations. buildLetterContext concatenates the context every section
// of a frame is written from, and that context carries, beside the facts, a
// gloss for every placement and aspect: the same words for every square ("This
// conflict recurs without clean resolution"), for every Moon in the 9th ("cannot
// survive prolonged confinement"), for every planet in fall. The plan must quote
// its evidence word for word, so it quoted the glosses, and the writer turned
// them into prose: on the reference chart the 9th-house Moon gloss reached both
// frames' parts and The Divergence then called the two accounts "similar", an
// agreement the chart never made (docs/PIPELINE-HISTORY.md, 2026-12-11).
//
// What is removed: keyword lists, a house's topic gloss, a sign's "core need",
// a dignity's stock description, the Moon attachment/detachment gloss block,
// the strengths and tensions blocks (one stock sentence per aspect type), the
// situational-frame block, the other frame's cross-chart lines, and framing
// lines written for a section writer. What stays: every position, dignity
// label, rulership and dispositor chain, aspect with its orb, the chart shape,
// Jyotish sign status, lordships, drishti, nakshatra lord, deity and theme,
// yogas, neecha bhanga and the dasha. Each aspect stays listed in its planet
// block, so listContextAspects finds the same set (letter-context-filter.test.ts
// pins that on every eval chart).
//
// Repeated paragraphs (the dasha and yoga blocks appear once per section) are
// kept once: the plan quotes text, and one copy quotes the same.

// A block that runs from its header to the next blank line.
const DROP_BLOCK_TO_BLANK: readonly RegExp[] = [
  /^SITUATIONAL FRAME\b/,
  /^STRENGTHS \/ CAPACITIES:/,
  /^TENSIONS \/ CONTRADICTIONS:/,
  /^CROSS-CHART (?:ACCURACY )?NOTE:/,
]
// The Moon gloss block has blank lines inside it; it ends on "Evidence balance:".
const MOON_BLOCK_START = /^MOON EMOTIONAL EVIDENCE\b/
const MOON_BLOCK_END   = /^Evidence balance:/

const DROP_LINE: readonly RegExp[] = [
  // A bare rule under a section: it makes two copies of one block look different.
  /^─{10,}$/,
  /^\(First-principles reasoning scaffold/,
  /^CORE FUNCTION OF /,
  /^HOUSE H\d+:/,
  /^Keywords:/,
  /^Ruler operates in:/,
  /^Psychological quality:/,
  /^FRAME SHIFT:/,
  /^A count from these lines\b/,
  /^Note: the period in effect is context only\b/,
]

/** One line with its gloss trimmed; null to drop the line. */
export function trimGloss(line: string): string | null {
  const bare = line.trim()
  if (DROP_LINE.some(re => re.test(bare))) return null
  let out = line
  // "SIGN (Leo): Fire Fixed | Ruler: Sun | Core need: … | Keywords: …" → up to the ruler.
  // "SIGN CHARACTER: Water Mutable | Core need: …" → the element and modality.
  if (/^\s*SIGN(?: \([A-Za-z]+\)| CHARACTER)?:/.test(out)) out = out.replace(/\s*\|\s*Core need:.*$/, '').replace(/\s*\|\s*Keywords:.*$/, '')
  // "DIGNITY: DOMICILE — Sun in its own sign — full access …" → "DIGNITY: DOMICILE".
  if (/^\s*DIGNITY:/.test(out)) out = out.replace(/\s+—\s.*$/, '')
  // "… [DOMICILE] — the sign of Sun is governed by …; whatever … deliver" → the chain.
  out = out.replace(/\s+—\s+the sign of \w+ is governed by .*$/, '')
  // "⚠ NEAR STATION: Venus is barely moving (0.235°/day) — it is about to turn … A station is itself significant: …"
  if (/^\s*⚠ NEAR STATION:/.test(out)) out = out.replace(/\s+A station is itself significant.*$/, '')
  // "• Ascendant ⚹ Uranus (orb 2.6°, close, cooperative): Uranus — disruption, …" → the aspect.
  out = out.replace(/^(\s*•\s+Ascendant\s+\S+\s+\w+\s+\([^)]*\)):.*$/, '$1')
  // "Ruler dignity: Mars in its own sign — full access to …" → the dignity.
  if (/^\s*Ruler dignity:/.test(out)) out = out.replace(/\s+—\s.*$/, '')
  // "KETU IN AQUARIUS: the qualities of Aquarius (independence, …) are …" → no keyword list.
  out = out.replace(/^(\s*(?:KETU|RAHU) IN [A-Z]+: the qualities of \w+) \([^)]*\)/, '$1')
  // "• Opposition Neptune (2.8°, close, applying, polarizing) | Neptune H11" stays as it is.
  return out
}

/** The letter's analysis context: the facts, without the stock glosses. */
export function filterLetterContext(context: string): string {
  const kept: string[] = []
  let dropToBlank = false
  let inMoonBlock = false
  for (const line of context.split('\n')) {
    const bare = line.trim()
    if (inMoonBlock) { if (MOON_BLOCK_END.test(bare)) inMoonBlock = false; continue }
    if (dropToBlank) { if (bare === '') dropToBlank = false; else continue }
    if (MOON_BLOCK_START.test(bare)) { inMoonBlock = true; continue }
    if (DROP_BLOCK_TO_BLANK.some(re => re.test(bare))) { dropToBlank = true; continue }
    const t = trimGloss(line)
    if (t !== null) kept.push(t)
  }
  return dedupeParagraphs(kept.join('\n'))
}

/** Every paragraph (text between blank lines) kept at its first appearance only; rules and headers always kept. */
export function dedupeParagraphs(text: string): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const para of text.split(/\n{2,}/)) {
    const key = para.trim()
    // A rule, a header or a short label is kept every time; any paragraph with
    // content in it is a candidate for the de-duplication.
    const structural = key.length < 40 || key.split('\n').every(l => /^\s*(?:[═─]+|###? .*|STRUCTURED INTERPRETATION CONTEXT)\s*$/.test(l))
    if (!structural) {
      if (seen.has(key)) continue
      seen.add(key)
    }
    out.push(para)
  }
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n')
}
