import { DualChartData, ChartData, PlanetPosition } from './astro-calc'
// Same formatter as the natal context: degree within the sign, clamped to the
// sign's last arcminute so 29.999° never prints as "30°00'" against its own sign.
import { fmtDeg } from './format-degree'

// ── Types ─────────────────────────────────────────────────────────────────────

export type AspectType = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition'

export interface SynastryAspect {
  planetA: string
  planetB: string
  aspect: AspectType
  angle: number   // exact: 0, 60, 90, 120, 180
  orb: number     // deviation from exact, always positive
  // ── Sidereal-divergence overlay (Model 3, criterion a — SIGN-SHIFT) ──
  // Populated by annotateSiderealDivergence() as a SEPARATE pass over the
  // tropical aspect list; the tropical math above is never touched. A contact
  // is `divergent` when either participating planet occupies a different sign
  // in that person's sidereal chart than in their tropical chart — that shift
  // changes what the contact means. This is NOT a re-run of the aspect grid on
  // sidereal longitudes; the aspect geometry stays tropical.
  tropicalSignA?: string
  siderealSignA?: string
  tropicalSignB?: string
  siderealSignB?: string
  divergent?: boolean
}

export interface SynastryData {
  personA: DualChartData
  personB: DualChartData
  interAspects: SynastryAspect[]
  composite: ChartData
  /** Unknown birth time only: composite bodies whose sign the birth date(s) do
   *  not fix. Set by buildSynastryDataServer (synastry-uncertainty.ts). */
  compositeUncertain?: CompositeUncertainSign[]
}

export interface CompositeUncertainSign {
  name: string
  /** Every sign the composite body takes across the birth day(s). */
  signs: string[]
}

// ── Constants ─────────────────────────────────────────────────────────────────

const ASPECT_DEFS: Array<{ aspect: AspectType; angle: number }> = [
  { aspect: 'conjunction',  angle: 0   },
  { aspect: 'sextile',      angle: 60  },
  { aspect: 'square',       angle: 90  },
  { aspect: 'trine',        angle: 120 },
  { aspect: 'opposition',   angle: 180 },
]

// Maximum orb per planet for synastry inter-aspects
const PLANET_ORBS: Record<string, number> = {
  Sun: 8, Moon: 8,
  Mercury: 6, Venus: 6, Mars: 6,
  Jupiter: 5, Saturn: 5,
  Uranus: 4, Neptune: 4, Pluto: 4,
  Rahu: 3, Ketu: 3,
}

// Note: Mercury is intentionally included here so Mercury inter-aspects land in
// the outer_planets section (mind/structure) rather than the venus_mars section.
// Rahu/Ketu (lunar nodes) are included because nodal contacts — especially Rahu
// conjunct the other person's Sun or Moon — are structurally significant.
// Ketu is always exactly opposite Rahu; both are included so contacts to either
// pole of the nodal axis are captured.
const SYNASTRY_PLANETS = [
  'Sun', 'Moon', 'Mercury', 'Venus', 'Mars',
  'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
  'Rahu', 'Ketu',
]

const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
]

// ── Utilities ─────────────────────────────────────────────────────────────────

function norm(deg: number): number {
  return ((deg % 360) + 360) % 360
}

function arcDist(a: number, b: number): number {
  const d = Math.abs(norm(a) - norm(b))
  return d > 180 ? 360 - d : d
}

// Shorter-arc midpoint (also used by synastry-uncertainty.ts)
export function midpointLon(a: number, b: number): number {
  const diff = norm(b - a)
  if (diff <= 180) return norm(a + diff / 2)
  return norm(a + diff / 2 + 180)
}

function lonToSignInfo(lon: number): { sign: string; signIndex: number; degree: number } {
  const n = norm(lon)
  const idx = Math.floor(n / 30)
  return { sign: SIGNS[idx], signIndex: idx, degree: n % 30 }
}

// ── Aspect calculation ────────────────────────────────────────────────────────

export function calculateInterAspects(a: ChartData, b: ChartData): SynastryAspect[] {
  const aspects: SynastryAspect[] = []
  const pA = a.planets.filter(p => SYNASTRY_PLANETS.includes(p.name))
  const pB = b.planets.filter(p => SYNASTRY_PLANETS.includes(p.name))

  for (const pa of pA) {
    for (const pb of pB) {
      // Use the more generous orb of the two planets
      const maxOrb = Math.max(PLANET_ORBS[pa.name] ?? 5, PLANET_ORBS[pb.name] ?? 5)
      const dist = arcDist(pa.longitude, pb.longitude)
      for (const { aspect, angle } of ASPECT_DEFS) {
        const orb = Math.abs(dist - angle)
        if (orb <= maxOrb) {
          aspects.push({
            planetA: pa.name,
            planetB: pb.name,
            aspect,
            angle,
            orb: Math.round(orb * 100) / 100,
          })
          // Each pair gets at most one aspect. With max orb of 8° and a minimum
          // gap of 30° between any two adjacent aspect angles, two aspects cannot
          // simultaneously be within orb for the same pair — so this break never
          // silently drops a valid second match.
          break
        }
      }
    }
  }

  return aspects.sort((x, y) => x.orb - y.orb)
}

// ── Composite chart (midpoint method) ────────────────────────────────────────

export function calculateComposite(a: ChartData, b: ChartData): ChartData {
  const mapA = Object.fromEntries(a.planets.map(p => [p.name, p]))
  const mapB = Object.fromEntries(b.planets.map(p => [p.name, p]))

  const compAsc = midpointLon(a.ascendant, b.ascendant)
  const compMC  = midpointLon(a.midheaven, b.midheaven)

  // Whole Sign houses from composite ascendant
  const ascIdx = Math.floor(norm(compAsc) / 30)
  const houses = Array.from({ length: 12 }, (_, i) => norm((ascIdx + i) * 30))

  function getHouse(lon: number): number {
    const rel = norm(norm(lon) - ascIdx * 30)
    return Math.floor(rel / 30) + 1
  }

  const allNamesSet = new Set([...Object.keys(mapA), ...Object.keys(mapB)])
  const allNames = Array.from(allNamesSet)
  const planets: PlanetPosition[] = []
  const skippedPlanets: string[] = []
  for (const name of allNames) {
    const pa = mapA[name]
    const pb = mapB[name]
    if (!pa || !pb) { skippedPlanets.push(name); continue }
    const lon = midpointLon(pa.longitude, pb.longitude)
    const { sign, signIndex, degree } = lonToSignInfo(lon)
    planets.push({
      name, longitude: lon, sign, signIndex, degree,
      house: getHouse(lon), retrograde: false, dailyMotion: 0,
    })
  }

  const ascInfo = lonToSignInfo(compAsc)
  const mcInfo  = lonToSignInfo(compMC)
  return {
    ascendant: compAsc, ascendantSign: ascInfo.sign, ascendantDegree: ascInfo.degree,
    midheaven: compMC,  midheavenSign: mcInfo.sign,  midheavenDegree: mcInfo.degree,
    planets, houses, system: 'tropical',
    ...(skippedPlanets.length > 0 ? { _skippedPlanets: skippedPlanets } : {}),
  } as ChartData & { _skippedPlanets?: string[] }
}

// ── Sidereal-divergence annotation (Model 3, criterion a — sign-shift) ─────────

function signOf(chart: ChartData, planetName: string): string | undefined {
  return chart.planets.find(p => p.name === planetName)?.sign
}

// Separate pass: annotate each tropical inter-aspect with the sidereal sign each
// participating planet occupies in its own chart, and flag `divergent` when
// either planet shifts sign between the two systems. The tropical aspect list is
// mapped, not mutated in place; the geometry, orbs, and ordering are untouched.
export function annotateSiderealDivergence(
  aspects: SynastryAspect[],
  personA: DualChartData,
  personB: DualChartData,
): SynastryAspect[] {
  return aspects.map(a => {
    const tropicalSignA = signOf(personA.tropical, a.planetA)
    const siderealSignA = signOf(personA.sidereal, a.planetA)
    const tropicalSignB = signOf(personB.tropical, a.planetB)
    const siderealSignB = signOf(personB.sidereal, a.planetB)
    const shiftA = tropicalSignA !== undefined && siderealSignA !== undefined && tropicalSignA !== siderealSignA
    const shiftB = tropicalSignB !== undefined && siderealSignB !== undefined && tropicalSignB !== siderealSignB
    return {
      ...a,
      tropicalSignA, siderealSignA,
      tropicalSignB, siderealSignB,
      divergent: shiftA || shiftB,
    }
  })
}

// ── Entry point ───────────────────────────────────────────────────────────────

export function buildSynastryData(personA: DualChartData, personB: DualChartData): SynastryData {
  return {
    personA,
    personB,
    // Tropical spine (unchanged), then the sidereal sign-shift overlay is layered
    // on as a separate annotation pass. Composite stays tropical-only by ruling
    // (see DOCTRINE.md — a sidereal composite is an undefined object, excluded).
    interAspects: annotateSiderealDivergence(
      calculateInterAspects(personA.tropical, personB.tropical),
      personA, personB,
    ),
    composite: calculateComposite(personA.tropical, personB.tropical),
  }
}

// ── Prompt formatting ─────────────────────────────────────────────────────────


// housesKnown=false drops the house number: with no birth time the Ascendant is
// a noon placeholder, so every Whole Sign house follows from a guess.
// `uncertain` lists the signs a body takes across the birth day when the time
// is unknown and the day does not fix one: the noon sign and degree are then a
// placeholder, so neither is printed.
function fmtPlanet(p: PlanetPosition, housesKnown = true, uncertain?: string): string {
  if (uncertain) return `  ${p.name.padEnd(10)} ${uncertain}${p.retrograde ? ' ℞' : ''}`
  return `  ${p.name.padEnd(10)} ${(p.sign + ' ' + fmtDeg(p.degree)).padEnd(18)}${housesKnown ? ` H${p.house}` : ''}${p.retrograde ? ' ℞' : ''}`
}

// True when either chart was cast without a birth time — the composite's
// Ascendant, MC and houses are midpoints of a guessed angle in that case.
export function synastryTimeUnknown(data: SynastryData): { a: boolean; b: boolean; composite: boolean } {
  const a = data.personA.birthData.birthTimeUnknown === true
  const b = data.personB.birthData.birthTimeUnknown === true
  return { a, b, composite: a || b }
}

// The same notice the natal context carries (interpretation-engine.ts), so the
// shared BIRTH TIME UNCERTAINTY rule in SHARED_RULES fires for synastry too.
// Without it the synastry block stated noon-derived angles and houses as facts.
function synastryBirthTimeCaveat(u: { a: boolean; b: boolean }): string {
  if (!u.a && !u.b) return ''
  const who = u.a && u.b ? 'Person A and Person B' : u.a ? 'Person A' : 'Person B'
  return `⚠ BIRTH TIME UNKNOWN — ${who.toUpperCase()} — NOON APPROXIMATION USED
No birth time was provided for ${who}; 12:00 noon was used. For ${u.a && u.b ? 'both charts' : 'that chart'}:
  • Ascendant, Midheaven and every house placement are unknown and are omitted below.
  • The Moon may be several degrees from the position shown (it moves ~0.5°/hour), so
    Moon contacts and their orbs are approximate.
  • The composite Ascendant, Midheaven and houses are omitted: they are midpoints of an unknown angle.
Do NOT interpret Ascendant, Descendant, Midheaven or house overlays for ${who}. Work from
signs, dignities and the planet-to-planet contacts. A sign is fixed by the birth date
except where a body is marked SIGN UNCERTAIN below: it changed sign during the birth
day, so name both signs or read only what they share, and never state either one as
that person's, or give a dignity or sign-shift that depends on which it is.

`
}

export const ASPECT_SYMBOLS: Record<AspectType, string> = {
  conjunction:  '☌',
  sextile:      '⚹',
  square:       '□',
  trine:        '△',
  opposition:   '☍',
}

export function formatSynastryBlock(data: SynastryData, planetSection: string): string {
  const { personA, personB, interAspects, composite } = data

  const PLANET_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']

  const unknown = synastryTimeUnknown(data)

  // Tropical sign ranges per person and for the composite (the block is
  // tropical; the overlay below marks sidereal ones).
  const range = (d: DualChartData, frame: 'tropical' | 'sidereal') => new Map(
    (d.signUncertain ?? []).filter(u => u.frame === frame).map(u => [u.name, u]))
  const uA = range(personA, 'tropical'), uB = range(personB, 'tropical')
  const uAs = range(personA, 'sidereal'), uBs = range(personB, 'sidereal')
  const uComp = new Map((data.compositeUncertain ?? []).map(u => [u.name, u.signs]))
  const personRange = (m: Map<string, { signs: [string, string]; crossesAt: string }>) => (name: string) => {
    const u = m.get(name)
    return u && `${u.signs[0]} or ${u.signs[1]} — SIGN UNCERTAIN (${u.signs[0]} before about ${u.crossesAt} local time, ${u.signs[1]} after)`
  }
  const compRange = (name: string) => {
    const s = uComp.get(name)
    return s && `${s.join(' or ')} — SIGN UNCERTAIN (a midpoint of a body whose sign the birth day does not fix)`
  }

  function chartLines(chart: ChartData, anglesKnown: boolean, uncertain: (name: string) => string | undefined): string {
    const lines = anglesKnown
      ? [
          `Ascendant: ${chart.ascendantSign} ${fmtDeg(chart.ascendantDegree)}`,
          `Midheaven: ${chart.midheavenSign} ${fmtDeg(chart.midheavenDegree)}`,
        ]
      : ['Ascendant / Midheaven / houses: UNKNOWN (no birth time)']
    for (const name of PLANET_ORDER) {
      const p = chart.planets.find(x => x.name === name)
      if (p) lines.push(fmtPlanet(p, anglesKnown, uncertain(name)))
    }
    return lines.join('\n')
  }

  // Filter aspects relevant to the current section
  const sectionAspects = filterAspectsForSection(interAspects, planetSection)

  const aspectLines = sectionAspects.map(a =>
    `  ${a.planetA.padEnd(10)} ${ASPECT_SYMBOLS[a.aspect]} ${a.planetB.padEnd(10)} ${a.aspect.padEnd(12)} orb ${a.orb.toFixed(1)}°`
  ).join('\n')

  // ── Sidereal-divergence overlay (criterion a — sign-shift) ──────────────────
  // For this section, list ONLY the contacts flagged `divergent`, naming for each
  // the planet(s) whose sign shifts and their tropical→sidereal signs. This is an
  // overlay on the tropical spine above, not a second sidereal synastry: no full
  // sidereal charts, only the sign shifts that change what a tropical contact means.
  const divergentAspects = sectionAspects.filter(a => a.divergent)
  const divergenceLines = divergentAspects.map(a => {
    const shifts: string[] = []
    // A shift computed from a noon sign the birth day does not fix is not a fact.
    const unsure = (t: Map<string, unknown>, s: Map<string, unknown>, name: string) =>
      t.has(name) || s.has(name) ? ' (SIGN UNCERTAIN without a birth time: this shift may not hold — do not read it as fact)' : ''
    if (a.tropicalSignA && a.siderealSignA && a.tropicalSignA !== a.siderealSignA) {
      shifts.push(`Person A ${a.planetA} ${a.tropicalSignA} → ${a.siderealSignA}${unsure(uA, uAs, a.planetA)}`)
    }
    if (a.tropicalSignB && a.siderealSignB && a.tropicalSignB !== a.siderealSignB) {
      shifts.push(`Person B ${a.planetB} ${a.tropicalSignB} → ${a.siderealSignB}${unsure(uB, uBs, a.planetB)}`)
    }
    return `  ${a.planetA} (A) ${ASPECT_SYMBOLS[a.aspect]} ${a.planetB} (B) — ${shifts.join('; ')}`
  }).join('\n')

  const compLines = chartLines(composite, !unknown.composite, compRange)
  const skipped = (composite as ChartData & { _skippedPlanets?: string[] })._skippedPlanets
  const skippedNote = skipped && skipped.length > 0
    ? `\n  ⚠ INCOMPLETE: ${skipped.join(', ')} excluded from composite — position data missing from one chart (birth time unknown or planet not computed)`
    : ''

  return `${synastryBirthTimeCaveat(unknown)}PERSON A — TROPICAL CHART
${chartLines(personA.tropical, !unknown.a, personRange(uA))}

PERSON B — TROPICAL CHART
${chartLines(personB.tropical, !unknown.b, personRange(uB))}

SYNASTRY INTER-ASPECTS (Person A → Person B, section: ${planetSection})
${aspectLines || '  (no aspects within orb for this section)'}

SIDEREAL DIVERGENCE OVERLAY (sign-shift contacts, section: ${planetSection})
${divergenceLines || '  (no sidereal sign-shifts among this section\'s contacts)'}

COMPOSITE CHART (midpoint method, Whole Sign houses) — TROPICAL ONLY
${compLines}${skippedNote}`
}

// Which planets are relevant for each reading section.
// Mercury is in outer_planets (mind/structure) not venus_mars (attraction/desire) — intentional.
// Rahu/Ketu are in outer_planets: nodal contacts are structurally significant and
// belong with the transformative/structural group rather than personal-planet sections.
const SECTION_PLANET_GROUPS: Record<string, string[]> = {
  luminaries:     ['Sun', 'Moon'],
  venus_mars:     ['Venus', 'Mars'],
  outer_planets:  ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Mercury', 'Rahu', 'Ketu'],
  composite_chart: [],  // composite section — show all aspects
  central_dynamic: [],   // show all aspects
}

function filterAspectsForSection(aspects: SynastryAspect[], section: string): SynastryAspect[] {
  const planets = SECTION_PLANET_GROUPS[section]
  if (!planets || planets.length === 0) return aspects
  // Include aspects where either planet is in the group, plus cross-aspects from group members
  return aspects.filter(a => planets.includes(a.planetA) || planets.includes(a.planetB))
}
