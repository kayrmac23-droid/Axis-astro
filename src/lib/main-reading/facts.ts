// lib/main-reading/facts.ts
//
// What the main reading is planned and written from: for each of nine bodies,
// its whole placement in both charts, one plain line per fact, each with an id.
// The plan cites the ids and code checks them, so a claim can always be traced
// to a line here. Kept apart from the section pipeline's context on purpose:
// that context carries a stock interpretation beside every fact, and a writer
// given one writes it out (lib/letter/context-filter.ts has the history).
//
// Technique stays inside its own chart (DOCTRINE: FRAME TECHNIQUE). Tropical:
// Western dignity and degree aspects. Sidereal: Jyotish sign status, drishti
// and same-sign conjunction, with no outer planet. No line states an orb, a
// motion or what a house means (NO SHOWN WORKING).
import type { ChartData, DualChartData } from '@/lib/astro-calc'
import {
  buildDivergencePlan, computeAscendantAspects, computeAspects, dispositorChain,
  drishtiHouses, frameDignityLabel, lordshipsOf, neechaBhangaConditions, NO_DIGNITY_SCHEME,
} from '@/lib/interpretation-engine'
import { GRAHAS } from '@/lib/jyotish-status'
import { dayEnds, uncertainSigns } from '@/lib/sign-range'
import { mainHeading, MAIN_BODIES, MAIN_BODY_NAME, type MainBody } from '@/lib/main-reading/bodies'

export { MAIN_BODIES, MAIN_BODY_NAME, type MainBody }

export type FactFrame = 'tropical' | 'sidereal'
export type FactKind = 'sign' | 'house' | 'condition' | 'ruler' | 'rules' | 'aspect' | 'conjunction' | 'drishti'

export interface Fact {
  /** "moon.t.sign", "moon.t.opposition-uranus", "mercury.s.drishti-saturn" */
  id:    string
  body:  MainBody
  frame: FactFrame
  kind:  FactKind
  /** One plain line. */
  text:  string
  /** The planets, signs and houses ("3rd house") the line contains. */
  names: string[]
  /** A relationship: its chart and both bodies, the same from either side. */
  pair?: string
}

export interface BodyFacts {
  body:        MainBody
  signs:       { tropical: string; sidereal: string }
  /** The sign is the same in both charts. */
  held:        boolean
  facts:       Fact[]
  targetWords: number
}

/** Words per entry: the one place the main reading's length is set. */
export const ENTRY_WORDS = { heaviest: 400, other: 340, held: 200 } as const
const HEAVIEST_COUNT = 3

/** The widest aspect used. Wider ones are too loose to rest a point on. */
const MAX_ORB = 6

const ENGINE_NAME: Record<MainBody, string> = {
  asc: 'Ascendant', sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus',
  mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', rahu: 'Rahu',
}
const FRAME_KEY: Record<FactFrame, 't' | 's'> = { tropical: 't', sidereal: 's' }

const ASPECT_VERB: Record<string, string> = {
  Conjunction: 'joins', Sextile: 'sextiles', Square: 'squares', Trine: 'trines', Opposition: 'sits opposite',
}

export function ordinalHouse(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${suffix} house`
}

/** The planet as the reader sees it named in that chart. */
function shown(name: string, frame: FactFrame): string {
  if (frame === 'tropical' && name === 'Rahu') return 'the North node'
  if (frame === 'tropical' && name === 'Ketu') return 'the South node'
  return name === 'Sun' || name === 'Moon' ? `the ${name}` : name
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function pairKey(frame: FactFrame, a: string, b: string): string {
  return `${frame}:${[a, b].sort().join('|')}`
}

/** How strong a planet is in its sign, in its own chart's terms and in plain words. */
function conditionText(chart: ChartData, frame: FactFrame, name: string, timeKnown: boolean): string | null {
  const p = chart.planets.find(x => x.name === name)
  if (!p) return null
  const label = frameDignityLabel(frame, name, p.sign, p.degree)
  if (frame === 'tropical') {
    if (label === NO_DIGNITY_SCHEME) return null
    if (label.startsWith('DOMICILE')) return label.includes('EXALTATION') ? 'in its own sign and exalted there: as strong as it can be' : 'in its own sign: strong'
    if (label === 'EXALTATION') return 'exalted: very strong'
    if (label === 'DETRIMENT') return 'in detriment, the sign opposite its own: it works against the grain'
    if (label === 'FALL') return 'in fall: weak'
    return 'neither strong nor weak there'
  }
  if (/^exalted/.test(label)) return 'exalted: as strong as it can be'
  if (/^moolatrikona/.test(label)) return 'in the strongest part of its own sign'
  if (/^own sign/.test(label)) return 'in its own sign: strong'
  if (/^debilitated/.test(label)) {
    const eased = neechaBhangaConditions(chart, p, timeKnown).length > 0
    return `debilitated: weak${eased ? ', though something else in the chart eases it' : ''}`
  }
  if (/^friend's/.test(label)) return "in a friend's sign: comfortable"
  if (/^enemy's/.test(label)) return "in an enemy's sign: uncomfortable"
  if (/^neutral/.test(label)) return 'in a neutral sign: neither strong nor weak there'
  return null
}

/** Bodies with an entry of their own whose sign the birth date does not fix (no birth time). */
export function omittedBodies(chart: DualChartData): MainBody[] {
  const loose = new Set(uncertainSigns(chart).map(u => u.name))
  return MAIN_BODIES.filter(b => loose.has(ENGINE_NAME[b]))
}

function targetWords(chart: DualChartData, bodies: Array<{ body: MainBody; held: boolean }>): Map<MainBody, number> {
  const score = new Map(buildDivergencePlan(chart).candidates.map(c => [c.subject, c.score]))
  const heaviest = new Set(
    bodies.filter(b => !b.held)
      .sort((a, b) => (score.get(ENGINE_NAME[b.body]) ?? 0) - (score.get(ENGINE_NAME[a.body]) ?? 0))
      .slice(0, HEAVIEST_COUNT)
      .map(b => b.body),
  )
  return new Map(bodies.map(b => [b.body, b.held ? ENTRY_WORDS.held : heaviest.has(b.body) ? ENTRY_WORDS.heaviest : ENTRY_WORDS.other]))
}

/** Every entry the chart can give, in reading order. Pure: no model call. */
export function mainReadingFacts(chart: DualChartData): BodyFacts[] {
  const timeKnown = chart.birthData.birthTimeUnknown !== true
  // Without a birth time these take two signs on the day, so no line names where they are.
  const loose = new Set(uncertainSigns(chart).map(u => u.name))
  // ... and an aspect at noon may be gone by evening: keep the ones that hold all day.
  const heldAllDay = timeKnown ? null : dayEnds(chart).map(end => new Set(
    computeAspects(end.tropical.planets).filter(a => a.orb <= MAX_ORB).map(a => `${a.planet1}|${a.planet2}|${a.aspectName}`)))
  const aspects = computeAspects(chart.tropical.planets).filter(a =>
    a.orb <= MAX_ORB && !loose.has(a.planet1) && !loose.has(a.planet2)
    && (heldAllDay?.every(s => s.has(`${a.planet1}|${a.planet2}|${a.aspectName}`)) ?? true))

  const factsFor = (body: MainBody, frame: FactFrame): Fact[] => {
    const c = chart[frame]
    const name = ENGINE_NAME[body]
    const planet = c.planets.find(p => p.name === name)
    const sign = body === 'asc' ? c.ascendantSign : planet!.sign
    const subject = body === 'asc' ? 'the rising sign' : shown(name, frame)
    const where = frame === 'tropical' ? 'Tropical chart' : 'Sidereal chart'
    const out: Fact[] = []
    const add = (key: string, kind: FactKind, text: string, names: string[], pair?: string) =>
      out.push({ id: `${body}.${FRAME_KEY[frame]}.${key}`, body, frame, kind, text: `${where}: ${text}.`, names, ...(pair ? { pair } : {}) })

    add('sign', 'sign', `${subject} is ${body === 'asc' ? '' : 'in '}${sign}`, [name, sign])
    if (planet && timeKnown) add('house', 'house', `${subject} is in the ${ordinalHouse(planet.house)}`, [name, ordinalHouse(planet.house)])
    const condition = planet ? conditionText(c, frame, name, timeKnown) : null
    if (condition) add('condition', 'condition', `${subject} is ${condition}`, [name, sign])

    // The planet it answers to, and how that planet is placed.
    const ruler = body === 'asc' ? c.planets.find(p => lordshipsOf(c, p.name).includes(1))!.name : dispositorChain(c, name).chain[1]
    if (!ruler) {
      add('ruler', 'ruler', `${subject} is in its own sign and answers to no other planet`, [name, sign])
    } else {
      const r = c.planets.find(p => p.name === ruler)!
      const fixed = !loose.has(ruler)
      const state = fixed ? conditionText(c, frame, ruler, timeKnown) : null
      const at = !fixed ? '' : `, which is in ${r.sign}${timeKnown ? ` in the ${ordinalHouse(r.house)}` : ''}${state ? ` (${state})` : ''}`
      add('ruler', 'ruler', `${subject} answers to ${shown(ruler, frame)}${at}`,
        [name, ruler, ...(fixed ? [r.sign, ...(timeKnown ? [ordinalHouse(r.house)] : [])] : [])])
    }

    const rules = planet && timeKnown ? lordshipsOf(c, name) : []
    if (rules.length) {
      add('rules', 'rules', `${subject} rules the ${rules.map(ordinalHouse).join(' and the ')}${rules.includes(1) ? ', so it rules the rising sign' : ''}`,
        [name, ...rules.map(ordinalHouse)])
    }

    if (frame === 'tropical') {
      const own = body === 'asc'
        ? computeAscendantAspects(c.ascendant, c.planets).map(a => ({ other: a.planet, aspectName: a.aspectName }))
        : aspects.filter(a => a.planet1 === name || a.planet2 === name).map(a => ({ other: a.planet1 === name ? a.planet2 : a.planet1, aspectName: a.aspectName }))
      for (const a of own) {
        add(`${a.aspectName.toLowerCase()}-${a.other.toLowerCase()}`, 'aspect',
          `${shown(a.other, frame)} ${ASPECT_VERB[a.aspectName] ?? a.aspectName.toLowerCase()} ${subject}`, [name, a.other], pairKey(frame, name, a.other))
      }
    } else {
      const seen = (other: string) => other !== name && !loose.has(other)
      const house = planet?.house ?? 1
      for (const o of c.planets.filter(p => seen(p.name) && ([...GRAHAS, 'Rahu', 'Ketu'] as string[]).includes(p.name) && p.sign === sign)) {
        add(`conjunction-${o.name.toLowerCase()}`, 'conjunction', `${shown(o.name, frame)} is in the same sign as ${subject}`, [name, o.name, sign], pairKey(frame, name, o.name))
      }
      for (const o of c.planets.filter(p => seen(p.name) && drishtiHouses(p.name, p.house).some(d => d.house === house))) {
        add(`drishti-${o.name.toLowerCase()}`, 'drishti', `${shown(o.name, frame)} looks onto ${subject} (its drishti falls there)`, [name, o.name], pairKey(frame, name, o.name))
      }
    }
    return out.map(f => ({ ...f, text: f.text.replace(/: (.)/, (_, ch: string) => `: ${cap(ch)}`) }))
  }

  const omitted = new Set(omittedBodies(chart))
  const bodies = MAIN_BODIES.filter(b => !omitted.has(b) && (b !== 'asc' || timeKnown)).map(body => {
    const signOf = (f: FactFrame) => body === 'asc' ? chart[f].ascendantSign : chart[f].planets.find(p => p.name === ENGINE_NAME[body])!.sign
    const signs = { tropical: signOf('tropical'), sidereal: signOf('sidereal') }
    return { body, signs, held: signs.tropical === signs.sidereal, facts: [...factsFor(body, 'tropical'), ...factsFor(body, 'sidereal')] }
  })
  const words = targetWords(chart, bodies)
  return bodies.map(b => ({ ...b, targetWords: words.get(b.body)! }))
}

/** The facts as both calls receive them: one block per body, each line led by its id. `only` keeps the ids a plan cites. */
export function formatChartFacts(facts: BodyFacts[], only?: Set<string>): string {
  return facts.map(b => {
    const lines = b.facts.filter(f => !only || only.has(f.id)).map(f => `${f.id}: ${f.text}`)
    const head = `[${b.body}] ${mainHeading(MAIN_BODY_NAME[b.body], b.signs.tropical, b.signs.sidereal)}${b.held ? ' (same sign in both charts)' : ''}`
    return [head, ...lines].join('\n')
  }).join('\n\n')
}
