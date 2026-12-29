// Shared readout data source. The per-body positional data shown in the wheel's
// READOUT table (FrameShiftWheel) and beside each reading section (ReadingPanel)
// is derived here, once, from DualChartData — so both surfaces render identical
// numbers with no drift. Formatting helpers and the dignity table live here too.
//
// DOCTRINE.md — THE LAW: this module only *derives and formats* both frames as
// distinct data. It never reconciles Tropical and Sidereal into one value.
import { DualChartData } from './astro-calc'
import { ASC_MARGIN_MARK_MINUTES, ASC_MARGIN_SEARCH_MINUTES, type AscendantMargin, type AscendantMarginSide } from './ascendant-margin'
import { ZODIAC_SIGNS } from './zodiac-constants'
import { jyotishStatusShort, OUTER_PLANETS } from './jyotish-status'

export const VS = '︎'
// Zodiac sign glyphs, VS-15 flat (index 0 = Aries).
export const ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map(g => g + VS)

export const PLANET_GLYPH: Record<string, string> = {
  Sun: '☉' + VS, Moon: '☽' + VS, Mercury: '☿' + VS, Venus: '♀' + VS, Mars: '♂' + VS,
  Jupiter: '♃' + VS, Saturn: '♄' + VS, Uranus: '♅' + VS, Neptune: '♆' + VS,
  Pluto: '♇' + VS, Rahu: '☊' + VS, Ketu: '☋' + VS,
}
/** Sign names, index 0 = Aries — shared with the wheel and the flip tables. */
export const SIGN_NAMES = ZODIAC_SIGNS.map(s => s.name)

export const PLANET_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Rahu', 'Ketu']

const DIGNITIES: Record<string, { domicile: string[]; exaltation: string; detriment: string[]; fall: string }> = {
  Sun: { domicile: ['Leo'], exaltation: 'Aries', detriment: ['Aquarius'], fall: 'Libra' },
  Moon: { domicile: ['Cancer'], exaltation: 'Taurus', detriment: ['Capricorn'], fall: 'Scorpio' },
  Mercury: { domicile: ['Gemini', 'Virgo'], exaltation: 'Virgo', detriment: ['Sagittarius', 'Pisces'], fall: 'Pisces' },
  Venus: { domicile: ['Taurus', 'Libra'], exaltation: 'Pisces', detriment: ['Aries', 'Scorpio'], fall: 'Virgo' },
  Mars: { domicile: ['Aries', 'Scorpio'], exaltation: 'Capricorn', detriment: ['Taurus', 'Libra'], fall: 'Cancer' },
  Jupiter: { domicile: ['Sagittarius', 'Pisces'], exaltation: 'Cancer', detriment: ['Gemini', 'Virgo'], fall: 'Capricorn' },
  Saturn: { domicile: ['Capricorn', 'Aquarius'], exaltation: 'Libra', detriment: ['Cancer', 'Leo'], fall: 'Aries' },
}

export function dignityOf(planet: string, sign: string): string {
  const d = DIGNITIES[planet]
  if (!d) return ''
  if (d.domicile.includes(sign)) return 'domicile'
  if (d.exaltation === sign) return 'exaltation'
  if (d.detriment.includes(sign)) return 'detriment'
  if (d.fall === sign) return 'fall'
  return ''
}

const SIDEREAL_MARKS = new Set(['exalted', 'moolatrikona', 'own sign', 'debilitated'])
const siderealMark = (status: string) => (SIDEREAL_MARKS.has(status) ? status : '')

export const norm = (x: number) => ((x % 360) + 360) % 360

export function dms(v: number): string {
  v = Math.max(0, v)
  let d = Math.floor(v)
  let m = Math.round((v - d) * 60)
  if (m === 60) { d++; m = 0 }
  return d + '°' + String(m).padStart(2, '0') + '′'
}

function lonParts(lon: number): { deg: string; sign: number } {
  // Round to whole arcminutes FIRST, then split into sign/degree/minute. Deriving
  // the sign from the raw longitude and formatting the remainder separately lets a
  // value like 29.996° into a sign round its minutes up to 60 → an impossible
  // "30°00′" printed against the OLD sign's glyph, instead of rolling cleanly into
  // 0°00′ of the next sign.
  const total  = Math.round(norm(lon) * 60)   // whole arcminutes, 0..21600
  const within = total % 1800                  // arcminutes into the sign
  const s = Math.floor(total / 1800) % 12
  const d = Math.floor(within / 60)
  const m = within % 60
  return { deg: d + '°' + String(m).padStart(2, '0') + '′', sign: s }
}

/** "12°05′ ♎︎" */
export function lonStr(lon: number): string {
  const { deg, sign } = lonParts(lon)
  return deg + ' ' + ZODIAC_GLYPHS[sign]
}

export interface ReadoutRow {
  id: string
  glyph: string
  name: string
  tLon: number
  sLon: number
  tSign: number
  sSign: number
  flip: boolean
  tHouse: number | null
  sHouse: number | null
  retro: boolean
  tDignity: string
  sDignity: string
  nakshatra: string
  nakPada: number | null
  isAngle: boolean
  /** Unknown birth time: the two sign indices the body takes across the birth
   *  day in that frame, when the date does not fix one. null = the sign holds. */
  tRange: [number, number] | null
  sRange: [number, number] | null
}

export type SignRanges = Map<string, { tropical?: [number, number]; sidereal?: [number, number] }>

/** Row id → the sign indices an unknown-time body may hold, per frame
 *  (from DualChartData.signUncertain, set by the API). Empty when the time is known. */
export function signRanges(data: DualChartData): SignRanges {
  const out: SignRanges = new Map()
  if (data.birthData?.birthTimeUnknown !== true) return out
  for (const u of data.signUncertain ?? []) {
    const a = (SIGN_NAMES as readonly string[]).indexOf(u.signs[0]), b = (SIGN_NAMES as readonly string[]).indexOf(u.signs[1])
    if (a < 0 || b < 0) continue
    const id = u.name.toLowerCase()
    out.set(id, { ...out.get(id), [u.frame]: [a, b] })
  }
  return out
}

/** "♊︎/♋︎" for a sign range. */
export const rangeStr = (r: [number, number]) => ZODIAC_GLYPHS[r[0]] + '/' + ZODIAC_GLYPHS[r[1]]

/** A row's position in one frame: degree and sign, or both possible signs and
 *  no degree when the birth day does not fix the sign. */
export function posStr(r: ReadoutRow, frame: 'tropical' | 'sidereal'): string {
  const range = frame === 'tropical' ? r.tRange : r.sRange
  if (range) return rangeStr(range)
  return lonStr(frame === 'tropical' ? r.tLon : r.sLon)
}

/** posStr with the sign written out, for a table a newcomer reads: "12°05′ Libra",
 *  or "Virgo or Libra" when the birth day does not fix the sign. */
export function posWords(r: ReadoutRow, frame: 'tropical' | 'sidereal'): string {
  const range = frame === 'tropical' ? r.tRange : r.sRange
  if (range) return `${SIGN_NAMES[range[0]]} or ${SIGN_NAMES[range[1]]}`
  const { deg, sign } = lonParts(frame === 'tropical' ? r.tLon : r.sLon)
  return `${deg} ${SIGN_NAMES[sign]}`
}

/** "1st house" */
export function houseWords(house: number): string {
  return `${house}${['st', 'nd', 'rd'][house - 1] ?? 'th'} house`
}

/** The change-of-sign cell: the shift, the hold with its margin, or that it turns on the birth time. */
export function deltaStr(r: ReadoutRow, ayanamsa: number): string {
  if (r.tRange || r.sRange) return 'Not fixed'
  return r.flip
    ? `${ZODIAC_GLYPHS[r.tSign]} → ${ZODIAC_GLYPHS[r.sSign]}`
    : `Holds, ${dms(Math.abs((norm(r.tLon) % 30) - ayanamsa))}`
}

// Builds the readout rows (both frames, always) from a dual chart. ASC and MC
// come first, then the bodies in PLANET_ORDER. Any body missing from a frame
// falls back to the other frame's longitude for display (never reconciled — the
// fallback only prevents a blank cell when an ephemeris omits a body).
//
// With no birth time the angles and every Whole Sign house follow from a noon
// placeholder, so the ASC/MC rows are left out and every house is null. The
// reading withholds them; the instruments must not state them as fact either.
export function buildReadoutRows(data: DualChartData): ReadoutRow[] {
  const { tropical, sidereal } = data
  const timeKnown = data.birthData?.birthTimeUnknown !== true
  const tMap = Object.fromEntries(tropical.planets.map(p => [p.name, p]))
  const sMap = Object.fromEntries(sidereal.planets.map(p => [p.name, p]))
  const ranges = signRanges(data)
  const out: ReadoutRow[] = !timeKnown ? [] : [
    {
      id: 'asc', glyph: '', name: 'Ascendant', tLon: tropical.ascendant, sLon: sidereal.ascendant,
      tSign: Math.floor(norm(tropical.ascendant) / 30), sSign: Math.floor(norm(sidereal.ascendant) / 30),
      flip: false, tHouse: null, sHouse: null, retro: false, tDignity: '', sDignity: '', nakshatra: '', nakPada: null, isAngle: true, tRange: null, sRange: null,
    },
    {
      id: 'mc', glyph: '', name: 'Midheaven', tLon: tropical.midheaven, sLon: sidereal.midheaven,
      tSign: Math.floor(norm(tropical.midheaven) / 30), sSign: Math.floor(norm(sidereal.midheaven) / 30),
      flip: false, tHouse: null, sHouse: null, retro: false, tDignity: '', sDignity: '', nakshatra: '', nakPada: null, isAngle: true, tRange: null, sRange: null,
    },
  ]
  out.forEach(r => { r.flip = r.tSign !== r.sSign })
  for (const name of PLANET_ORDER) {
    const t = tMap[name], s = sMap[name]
    if (!t && !s) continue
    const tp = t ?? s!   // tropical-or-fallback (guard guarantees one exists)
    const sp = s ?? t!   // sidereal-or-fallback
    const tSign = Math.floor(norm(tp.longitude) / 30)
    const sSign = Math.floor(norm(sp.longitude) / 30)
    // With no birth time a body that changes sign during the day has no single
    // sign: the noon one is a placeholder. Nothing that depends on which sign
    // it is (the shift, the dignity, the nakshatra) is shown for that frame.
    const tRange = ranges.get(name.toLowerCase())?.tropical ?? null
    const sRange = ranges.get(name.toLowerCase())?.sidereal ?? null
    out.push({
      id: name.toLowerCase(), glyph: PLANET_GLYPH[name] ?? '', name,
      tLon: tp.longitude, sLon: sp.longitude,
      tSign, sSign, flip: !tRange && !sRange && tSign !== sSign,
      tRange, sRange,
      tHouse: t && timeKnown ? t.house : null, sHouse: s && timeKnown ? s.house : null,
      retro: tp.retrograde,
      // Each frame in its own scheme: Western dignity for Tropical, Jyotish
      // sign status for Sidereal (never the Western table under SIDEREAL).
      tDignity: t && !tRange ? dignityOf(name, t.sign) : '',
      // Like the Tropical column, only a marked condition is shown (exalted,
      // moolatrikona, own sign, debilitated); friend's/neutral/enemy's sign stay blank.
      sDignity: s && !sRange && !OUTER_PLANETS.has(name) ? siderealMark(jyotishStatusShort(name, s.sign, s.degree)) : '',
      nakshatra: sRange ? '' : s?.nakshatra ?? '', nakPada: sRange ? null : s?.nakshatraPada ?? null,
      isAngle: false,
    })
  }
  return out
}

/** One body that changes sign between the frames, formatted for the
 *  "WHERE THEY PART" tables (dossier Divergence, sample dossier).
 *  Angles are excluded: the Ascendant and MC shift by construction, so they
 *  carry no divergence signal of their own. */
export interface FlipRow {
  id: string
  glyph: string
  name: string
  tCell: string
  sCell: string
  /** 'Sign and house' when the whole-sign house moves too, else 'Sign'. */
  signal: string
}

const cell = (sign: number, house: number | null) =>
  SIGN_NAMES[sign] + (house != null ? ` · H${house}` : '')

export function buildFlips(rows: ReadoutRow[]): FlipRow[] {
  return rows
    .filter(r => r.flip && !r.isAngle)
    .map(r => ({
      id: r.id,
      glyph: r.glyph,
      name: r.name,
      tCell: cell(r.tSign, r.tHouse),
      sCell: cell(r.sSign, r.sHouse),
      signal: r.tHouse != null && r.sHouse != null && r.tHouse !== r.sHouse
        ? 'Sign and house'
        : 'Sign',
    }))
}

/** Bodies counted for the "N of your M placements change sign" line — angles excluded,
 *  matching buildFlips, and so is a body whose sign the birth day does not fix:
 *  whether it changes sign is not known, so it is in neither number. */
export function countBodies(rows: ReadoutRow[]): number {
  return rows.filter(r => !r.isAngle && !r.tRange && !r.sRange).length
}

/** Bodies left out of countBodies because the birth day does not fix their sign. */
export function countUnfixed(rows: ReadoutRow[]): number {
  return rows.filter(r => !r.isAngle && (r.tRange || r.sRange)).length
}

const COUNT_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const count = (n: number) => COUNT_WORDS[n] ?? String(n)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Seven of your twelve placements change sign." `whose` is "your", or "the"
 *  where the chart is not the reader's. With bodies the date does not fix, the
 *  total is left out: unfixedNote gives the rest. */
export function signChangeLine(rows: ReadoutRow[], whose = 'your'): string {
  const n = rows.filter(r => r.flip && !r.isAngle).length
  if (countUnfixed(rows)) return `${capital(count(n))} of ${whose} placements ${n < 2 ? 'changes' : 'change'} sign.`
  if (n === countBodies(rows)) return `All ${count(n)} of ${whose} placements change sign.`
  return `${capital(count(n))} of ${whose} ${count(countBodies(rows))} placements ${n < 2 ? 'changes' : 'change'} sign.`
}

/** The sentence after it when some bodies are unfixed, else ''. */
export const unfixedNote = (n: number) =>
  n > 0 ? `${capital(count(n))} more ${n === 1 ? 'depends' : 'depend'} on the birth time.` : ''

// ── The Ascendant's margin (DOCTRINE: BIRTH-TIME PRECISION 2) ────────────────
//
// Data only, as the polar-circle flag is: for each frame, how many minutes
// before and after the stated time the Ascendant changes sign, and into which
// sign. Shown on every chart with a known birth time; a side within
// ASC_MARGIN_MARK_MINUTES is marked. No
// threshold guesses how exact the reader's time is: the reader reads the
// margin against what they know of it. Nothing here reaches the reading.

export interface MarginSideView {
  /** "Gemini 12 minutes earlier", or "no change in the 6 hours before". */
  label: string
  tight: boolean
}
export interface MarginFrameView {
  frame: 'tropical' | 'sidereal'
  before: MarginSideView
  after: MarginSideView
}

export function ascendantMarginView(m: AscendantMargin | undefined): MarginFrameView[] | null {
  if (!m) return null
  const side = (s: AscendantMarginSide | null, when: 'earlier' | 'later'): MarginSideView => s
    ? { label: `${s.sign} ${s.minutes} ${s.minutes === 1 ? 'minute' : 'minutes'} ${when}`, tight: s.minutes <= ASC_MARGIN_MARK_MINUTES }
    : { label: `no change in the ${ASC_MARGIN_SEARCH_MINUTES / 60} hours ${when === 'earlier' ? 'before' : 'after'}`, tight: false }
  return (['tropical', 'sidereal'] as const).map(frame => ({
    frame, before: side(m[frame].before, 'earlier'), after: side(m[frame].after, 'later'),
  }))
}
