// lib/letter/validate-plan.ts
//
// Deterministic checks on a letter plan (lib/letter/plan.ts). No model calls.
// Each failure is one plain sentence, because the list is sent back to the
// model on the retry and thrown to the caller on a second failure.
//
// What is checked, and why:
//  - shape: 3 or 4 themes (selection over coverage: a master reading keeps the
//    few consequential patterns, docs/research/whole-chart-synthesis.md), the fields each plan shape requires, unique theme ids;
//  - every evidence string appears in the context the plan was built from, so a
//    plan cannot carry a placement, degree or aspect the engine did not compute;
//  - the Tropical ledger covers every major aspect the context lists, once, and
//    each owner it names is a theme ("none" for a moderate or wide aspect the
//    plan leaves out, or one between two outer planets, which LENGTH (1) drops
//    as generational; a tight or close aspect always belongs to a theme);
//  - the Sidereal plan uses Jyotish technique only (FRAME TECHNIQUE 4): no
//    Western aspect names, no orb words, no domicile, detriment, fall or
//    peregrine, no Uranus, Neptune or Pluto;
//  - the chapter's lords, dates and houses equal the engine's;
//  - no theme title names a planet, sign, house or aspect;
//  - no banned inter-system vocabulary, using the scans the live path uses.
import { NAKSHATRAS, type DualChartData } from '@/lib/astro-calc'
import { computeVimshottariDasha, lordshipsOf, orbTier } from '@/lib/interpretation-engine'
import { detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { scanSectionRules } from '@/lib/reading-rule-scan'
import type { LetterFrame } from '@/lib/letter/plan'

export interface ValidatePlanInput {
  chartData: DualChartData
  frame:     LetterFrame
  // The exact context the plan was built from (buildLetterContext).
  context:   string
  // The clock the context's dasha block was computed with.
  now:       number
}

// ── Aspects the context lists ────────────────────────────────────────────────

const BODY = '(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Rahu|Ketu|Ascendant)'
const ASPECT_TYPES = ['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const
export type AspectType = typeof ASPECT_TYPES[number]
const GLYPH: Record<string, AspectType> = { '☌': 'conjunction', '⚹': 'sextile', '□': 'square', '△': 'trine', '☍': 'opposition' }
const OUTER = new Set(['Uranus', 'Neptune', 'Pluto'])
const ORB_RANK = { tight: 0, close: 1, moderate: 2, wide: 3 } as const
type OrbClass = keyof typeof ORB_RANK

export interface ContextAspect {
  key:      string        // "Mercury|Moon|trine": bodies sorted, then the type
  bodies:   [string, string]
  type:     AspectType
  orb:      number
  orbClass: OrbClass
}

function aspectType(word: string): AspectType | null {
  const w = word.toLowerCase()
  if (GLYPH[word]) return GLYPH[word]
  if (w === 'opposite' || w === 'opposes') return 'opposition'
  if (w === 'conjunct') return 'conjunction'
  const singular = w.replace(/s$/, '')
  return (ASPECT_TYPES as readonly string[]).includes(singular) ? singular as AspectType : null
}

export function aspectKey(a: string, b: string, type: AspectType): string {
  const [x, y] = [a, b].sort()
  return `${x}|${y}|${type}`
}

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase()

/**
 * Every major aspect the context lists, deduplicated. Reads the formats the
 * engine writes: a planet block's "ASPECTS (tightest first):" bullets
 * ("• Square Jupiter (3°, close, …)" under "── SUN ──"), the named form used by
 * the chart-shape block and the strengths/tensions lines ("Moon trine Mercury
 * (orb 0°, tight, …)", "Sun opposite Neptune (orb 2.8°, …)"), and the glyph
 * form ("• Ascendant ⚹ Uranus (orb 2.6°, close, …)", "Moon ☌ Pluto (orb 2.5°)").
 * Pinned against the reference chart in letter-plan.test.ts: reword one of
 * those formats and the test fails rather than the ledger silently shrinking.
 */
export function listContextAspects(context: string): ContextAspect[] {
  const found = new Map<string, ContextAspect>()
  const add = (a: string, b: string, typeWord: string, orbStr: string, cls?: string) => {
    const type = aspectType(typeWord)
    if (!type || a === b) return
    const orb = Number(orbStr)
    const orbClass = (cls && cls in ORB_RANK ? cls : orbTier(orb)) as OrbClass
    const key = aspectKey(a, b, type)
    const prev = found.get(key)
    if (!prev || ORB_RANK[orbClass] < ORB_RANK[prev.orbClass]) {
      const [x, y] = [a, b].sort() as [string, string]
      found.set(key, { key, bodies: [x, y], type, orb, orbClass })
    }
  }

  let blockBody: string | null = null
  const bulletRe = new RegExp(`^\\s*•\\s+(Conjunction|Sextile|Square|Trine|Opposition)\\s+${BODY}\\s+\\((\\d+(?:\\.\\d+)?)°,\\s*(tight|close|moderate|wide)`)
  const namedRe  = new RegExp(`\\b${BODY}\\s+(conjunction|conjunct|sextile|square|trine|opposition|opposite|☌|⚹|□|△|☍)\\s+${BODY}\\s+\\(orb\\s+(\\d+(?:\\.\\d+)?)°(?:,\\s*(tight|close|moderate|wide))?`, 'g')
  for (const line of context.split('\n')) {
    const header = line.match(/^── ([A-Z]+)\b/)
    if (header) blockBody = titleCase(header[1])
    const bullet = line.match(bulletRe)
    if (bullet && blockBody) add(blockBody, bullet[2], bullet[1], bullet[3], bullet[4])
    namedRe.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = namedRe.exec(line)) !== null) add(m[1], m[3], m[2], m[4], m[5])
  }
  return Array.from(found.values()).sort((x, y) => x.orb - y.orb)
}

/** Parse a ledger entry's aspect ("Moon trine Mercury", "Ascendant ⚹ Uranus"). */
export function parseLedgerAspect(text: string): string | null {
  const m = text.match(new RegExp(`${BODY}\\s+(conjunctions?|conjunct|sextiles?|squares?|trines?|oppositions?|opposite|opposes|☌|⚹|□|△|☍)\\s+${BODY}`, 'i'))
  if (!m) return null
  const type = aspectType(m[2])
  const a = titleCase(m[1]), b = titleCase(m[3])
  return type && a !== b ? aspectKey(a, b, type) : null
}

const fmtAspect = (a: ContextAspect) => `${a.bodies[0]} ${a.type} ${a.bodies[1]}`

// ── Vocabulary ───────────────────────────────────────────────────────────────

// Theme titles are plain words.
const TITLE_FORBIDDEN = new RegExp(String.raw`\b(?:` + [
  // planets, nodes and their adjectives
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'rahu', 'ketu', 'chiron',
  'nodes?', 'lunar', 'solar', 'mercurial', 'venusian', 'martian', 'jovian', 'saturnine', 'uranian', 'neptunian', 'plutonian',
  // signs, Western and Jyotish
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
  'mesha', 'vrishabha', 'mithuna', 'karka', 'karkata', 'simha', 'kanya', 'tula', 'vrischika', 'vrishchika', 'dhanu', 'makara', 'kumbha', 'meena',
  // houses and angles
  'houses?', 'bhavas?', 'h\\d{1,2}', 'ascendant', 'lagna', 'midheaven', 'descendant',
  // aspects
  'conjunctions?', 'conjunct', 'sextiles?', 'squares?', 'trines?', 'oppositions?', 'quincunx', 'aspects?', 'drishti',
].join('|') + String.raw`)\b`, 'i')

// FRAME TECHNIQUE 4: the Sidereal frame uses no Western degree aspects, no orb,
// no Western dignity and no outer planets. "Conjunction" is allowed: the
// same-sign conjunction is Jyotish technique.
const SIDEREAL_FORBIDDEN: Array<[RegExp, string]> = [
  [/\b(?:sextiles?|sextiled|squares?|squaring|trines?|trining|oppositions?|opposes|opposing|quincunx|inconjunct|semi-?sextiles?|sesqui-?quadrates?)\b|[⚹□△☍]/gi, 'a Western aspect name'],
  [/\b(?:orbs?|applying|separating|partile|from exact)\b|\b\d+(?:\.\d+)?° (?:orb|apart|from exact)\b/gi, 'an orb word'],
  [/\b(?:domicile|detriment|fall|peregrine)\b/gi, 'a Tropical dignity term'],
  [/\b(?:Uranus|Neptune|Pluto)\b/g, 'an outer planet (not a graha)'],
]

// The plan's own claims, run through the scans the live path runs on prose:
// the doctrine scan (hierarchy, rescue and meta phrasings, contextual
// hierarchy) and the rule scan's THE SMOKE DETECTOR and THE LAW claim checks.
function interSystemFindings(text: string): string[] {
  const out = detectBannedPhrasings(text).map(p => `"${p}"`)
  for (const f of scanSectionRules(text)) {
    if (f.rule === 'smoke-detector' || f.rule === 'law-claim') out.push(f.match)
  }
  return out
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Whitespace, case and typographic quotes/primes do not count against a quote. */
export function normalizeForQuote(s: string): string {
  return s
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

const MIN_EVIDENCE_CHARS = 6

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

interface Ctx {
  failures: string[]
  normContext: string
  evidence: (where: string, v: unknown) => void
  str: (where: string, v: unknown) => v is string
}

function makeCtx(context: string): Ctx {
  const failures: string[] = []
  const normContext = normalizeForQuote(context)
  return {
    failures,
    normContext,
    str(where, v): v is string {
      if (isStr(v)) return true
      failures.push(`${where} is missing or empty`)
      return false
    },
    evidence(where, v) {
      if (!Array.isArray(v) || v.length === 0) { failures.push(`${where} has no evidence; quote at least one fact from the context`); return }
      v.forEach((e, i) => {
        if (!isStr(e)) { failures.push(`${where}[${i}] is not a string`); return }
        const n = normalizeForQuote(e)
        if (n.length < MIN_EVIDENCE_CHARS) failures.push(`${where}[${i}] "${e}" is too short to be a quotation; copy the whole fact`)
        else if (!normContext.includes(n)) failures.push(`${where}[${i}] "${e}" does not appear in the context; evidence is copied from the context word for word`)
      })
    },
  }
}

/** Every string in a value, with its path, for the vocabulary scans. */
function strings(v: unknown, path: string, out: Array<{ path: string; text: string }> = []) {
  if (typeof v === 'string') out.push({ path, text: v })
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${path}[${i}]`, out))
  else if (isObj(v)) for (const [k, x] of Object.entries(v)) strings(x, path ? `${path}.${k}` : k, out)
  return out
}

function checkThemes(c: Ctx, themes: unknown): string[] {
  if (!Array.isArray(themes)) { c.failures.push('themes is missing'); return [] }
  if (themes.length < 3 || themes.length > 4) c.failures.push(`themes has ${themes.length} entries; it needs 3 or 4`)
  const ids: string[] = []
  themes.forEach((t, i) => {
    const w = `themes[${i}]`
    if (!isObj(t)) { c.failures.push(`${w} is not an object`); return }
    if (c.str(`${w}.id`, t.id)) {
      if (ids.includes(t.id)) c.failures.push(`${w}.id "${t.id}" is used by another theme`)
      if (t.id.trim().toLowerCase() === 'none') c.failures.push(`${w}.id may not be "none"`)
      ids.push(t.id)
    }
    if (c.str(`${w}.title`, t.title)) {
      const m = t.title.match(TITLE_FORBIDDEN)
      if (m) c.failures.push(`${w}.title "${t.title}" names "${m[0]}"; a title is plain words with no planet, sign, house or aspect name`)
    }
    for (const f of ['claim', 'contrast', 'gift', 'cost', 'image'] as const) c.str(`${w}.${f}`, t[f])
    c.evidence(`${w}.evidence`, t.evidence)
  })
  return ids
}

// ── Frame checks ─────────────────────────────────────────────────────────────

function checkLedger(c: Ctx, ledger: unknown, ids: string[], context: string) {
  const listed = listContextAspects(context)
  const byKey = new Map(listed.map(a => [a.key, a]))
  if (!Array.isArray(ledger)) { c.failures.push('aspectLedger is missing'); return }
  const seen = new Map<string, string>()
  ledger.forEach((e, i) => {
    const w = `aspectLedger[${i}]`
    if (!isObj(e) || !isStr(e.aspect) || !isStr(e.owner)) { c.failures.push(`${w} needs an aspect and an owner`); return }
    const key = parseLedgerAspect(e.aspect)
    if (!key) { c.failures.push(`${w} "${e.aspect}" is not written as "<body> <conjunction|sextile|square|trine|opposition> <body>"`); return }
    const a = byKey.get(key)
    if (!a) { c.failures.push(`${w} "${e.aspect}" is not an aspect the context lists`); return }
    const owner = e.owner.trim()
    const prev = seen.get(key)
    if (prev !== undefined) { c.failures.push(`${w} "${e.aspect}" is listed twice (owners "${prev}" and "${owner}"); each aspect belongs to one theme`); return }
    seen.set(key, owner)
    if (owner.toLowerCase() === 'none') {
      const generational = OUTER.has(a.bodies[0]) && OUTER.has(a.bodies[1])
      const minor = a.orbClass === 'wide' || a.orbClass === 'moderate'
      if (!minor && !generational) c.failures.push(`${w} "${fmtAspect(a)}" is ${a.orbClass}; a tight or close aspect belongs to a theme, and only a moderate or wide one may have the owner "none"`)
    } else if (!ids.includes(owner)) {
      c.failures.push(`${w} "${e.aspect}" names the owner "${owner}", which is not a theme id`)
    }
  })
  const missing = listed.filter(a => !seen.has(a.key))
  if (missing.length > 0) c.failures.push(`aspectLedger is missing ${missing.length} aspect(s) the context lists: ${missing.map(fmtAspect).join('; ')}`)
}

function checkSidereal(c: Ctx, p: Obj, input: ValidatePlanInput) {
  const chart = input.chartData.sidereal
  const timeKnown = input.chartData.birthData.birthTimeUnknown !== true
  c.str('centralSentence', p.centralSentence)

  // The Lagna lord.
  if (p.lagnaLord == null) {
    if (timeKnown) c.failures.push('lagnaLord is missing')
  } else if (!isObj(p.lagnaLord)) {
    c.failures.push('lagnaLord is not an object')
  } else {
    const lord = chart.planets.find(pl => lordshipsOf(chart, pl.name).includes(1))?.name
    if (c.str('lagnaLord.lord', p.lagnaLord.lord) && lord && p.lagnaLord.lord.trim() !== lord) {
      c.failures.push(`lagnaLord.lord is "${p.lagnaLord.lord}"; the Lagna lord is ${lord}`)
    }
    c.str('lagnaLord.condition', p.lagnaLord.condition)
    c.str('lagnaLord.carries', p.lagnaLord.carries)
    c.evidence('lagnaLord.evidence', p.lagnaLord.evidence)
  }

  checkThemes(c, p.themes)

  // Indications.
  if (!isObj(p.indications)) c.failures.push('indications is missing')
  else {
    const d = p.indications.direction
    if (d !== 'same' && d !== 'tilt') c.failures.push(`indications.direction is ${JSON.stringify(d)}; it is "same" or "tilt"`)
    if (d === 'tilt') c.str('indications.toward', p.indications.toward)
    c.str('indications.summary', p.indications.summary)
    c.evidence('indications.evidence', p.indications.evidence)
  }

  // The nakshatra image: the Moon's or the Lagna's.
  if (p.nakshatraImage == null) {
    if (timeKnown) c.failures.push('nakshatraImage is missing')
  } else if (!isObj(p.nakshatraImage)) {
    c.failures.push('nakshatraImage is not an object')
  } else {
    const moonN  = chart.planets.find(pl => pl.name === 'Moon')?.nakshatra
    const lagnaN = NAKSHATRAS[Math.floor(chart.ascendant / (360 / 27)) % 27]
    const n = p.nakshatraImage
    const expected = n.of === 'Moon' ? moonN : n.of === 'Lagna' ? lagnaN : undefined
    if (n.of !== 'Moon' && n.of !== 'Lagna') c.failures.push(`nakshatraImage.of is ${JSON.stringify(n.of)}; it is "Moon" or "Lagna"`)
    else if (c.str('nakshatraImage.nakshatra', n.nakshatra) && n.nakshatra.trim().toLowerCase() !== (expected ?? '').toLowerCase()) {
      c.failures.push(`nakshatraImage names ${n.nakshatra} for the ${n.of}; the ${n.of}'s nakshatra is ${expected}`)
    }
    c.str('nakshatraImage.image', n.image)
    c.evidence('nakshatraImage.evidence', n.evidence)
  }

  // The chapter: lords, dates and houses exactly as the engine gives them.
  const dasha = computeVimshottariDasha(input.chartData, input.now)
  if (!dasha) {
    if (p.chapter != null) c.failures.push('chapter must be null: the dasha cannot be computed for this chart')
    return
  }
  if (!isObj(p.chapter)) { c.failures.push('chapter is missing'); return }
  const ch = p.chapter
  const lordCheck = (which: 'mahadasha' | 'antardasha', lord: string, dates: Record<string, string>) => {
    const v = ch[which]
    if (!isObj(v)) { c.failures.push(`chapter.${which} is missing`); return }
    if (v.lord !== lord) c.failures.push(`chapter.${which}.lord is ${JSON.stringify(v.lord)}; the engine gives ${lord}`)
    for (const [field, want] of Object.entries(dates)) {
      if (v[field] !== want) c.failures.push(`chapter.${which}.${field} is ${JSON.stringify(v[field])}; the engine gives "${want}"`)
    }
    c.str(`chapter.${which}.natalCondition`, v.natalCondition)
    const planet = chart.planets.find(pl => pl.name === lord)
    const rules = lordshipsOf(chart, lord)
    const got = Array.isArray(v.rules) ? [...v.rules].map(Number).sort((a, b) => a - b) : null
    if (!got || got.join(',') !== rules.join(',')) c.failures.push(`chapter.${which}.rules is ${JSON.stringify(v.rules)}; ${lord} rules [${rules.join(', ')}]`)
    if (planet && Number(v.occupies) !== planet.house) c.failures.push(`chapter.${which}.occupies is ${JSON.stringify(v.occupies)}; ${lord} is in house ${planet.house}`)
  }
  lordCheck('mahadasha', dasha.mahadasha, { until: dasha.mahaDashaEndDate })
  lordCheck('antardasha', dasha.antardasha, { from: dasha.antarDashaStartDate, until: dasha.antarDashaEndDate })
  c.str('chapter.foreground', ch.foreground)
  c.str('chapter.question', ch.question)
  c.evidence('chapter.evidence', ch.evidence)

  // FRAME TECHNIQUE 4 over every string in the plan, evidence included.
  for (const { path, text } of strings(p, '')) {
    for (const [re, what] of SIDEREAL_FORBIDDEN) {
      re.lastIndex = 0
      for (const m of text.match(re) ?? []) c.failures.push(`${path} uses ${what} ("${m}"); the Sidereal plan uses Jyotish technique only`)
    }
  }
}

/**
 * Every failure in a plan, as plain sentences; empty when it passes. Pure: no
 * model calls, no I/O.
 */
export function validatePlan(raw: unknown, input: ValidatePlanInput): string[] {
  const c = makeCtx(input.context)
  if (!isObj(raw)) return ['the plan is not a JSON object']
  if (raw.frame !== input.frame) c.failures.push(`frame is ${JSON.stringify(raw.frame)}; this is the ${input.frame} plan`)

  if (input.frame === 'tropical') {
    c.str('centralSentence', raw.centralSentence)
    if (!Array.isArray(raw.shape) || raw.shape.length < 2 || raw.shape.length > 3) {
      c.failures.push(`shape needs 2 or 3 structures; it has ${Array.isArray(raw.shape) ? raw.shape.length : 'none'}`)
    }
    if (Array.isArray(raw.shape)) raw.shape.forEach((s, i) => {
      if (!isObj(s)) { c.failures.push(`shape[${i}] is not an object`); return }
      c.str(`shape[${i}].structure`, s.structure)
      c.evidence(`shape[${i}].evidence`, s.evidence)
    })
    const ids = checkThemes(c, raw.themes)
    checkLedger(c, raw.aspectLedger, ids, input.context)
  } else {
    checkSidereal(c, raw, input)
  }

  // Inter-system vocabulary, over the plan's own claims. Evidence strings are
  // quotations of computed context and have already been checked against it.
  for (const { path, text } of strings(raw, '')) {
    if (/\.evidence\[\d+\]$/.test(path)) continue
    for (const hit of interSystemFindings(text)) c.failures.push(`${path} uses banned inter-system vocabulary: ${hit}`)
  }
  return c.failures
}
