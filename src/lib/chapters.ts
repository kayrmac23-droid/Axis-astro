// lib/chapters.ts
//
// The reading's shape on the page: chapters, each about how the two accounts of
// one or two placements live together. The facts under a chapter ("Where this
// comes from") are built here from the chart. Only the sentences are written.
import { bodyName, plainHouse, plainPlace, type Frame } from './plain-place'
import type { ReadoutRow } from './readout'

export interface SourceHalf { facts: string[]; says?: string }
export interface Source {
  bodies: string[]
  label: string
  tropical: SourceHalf
  sidereal: SourceHalf
  together?: string
  notes: string[]
}

export interface Chapter {
  /** The placements it is about; the sky turns to them. */
  bodies: string[]
  heading: string
  /** One line per account. */
  tropical: string
  sidereal: string
  paragraphs: string[]
  /** The line to keep. */
  keep?: string
  /** Or the question it leaves. */
  question?: string
  source?: Source
}

const CONDITION: Record<Frame, Record<string, string>> = {
  tropical: { domicile: 'in its own sign', exaltation: 'exalted', detriment: 'in detriment', fall: 'in fall' },
  sidereal: { 'own sign': 'in its own sign', exalted: 'exalted', moolatrikona: 'moolatrikona', debilitated: 'debilitated' },
}

function factsOf(r: ReadoutRow, f: Frame, naming: boolean): string[] {
  const place = plainPlace(r, f), house = plainHouse(r, f)
  if (naming) return [`${bodyName(r.id)} ${place}${house && r.id !== 'asc' ? `, ${house}` : ''}`]
  if (r.id === 'asc') return [place]
  const more = [
    house,
    CONDITION[f][f === 'tropical' ? r.tDignity : r.sDignity] ?? '',
    r.retro && r.id !== 'rahu' && r.id !== 'ketu' ? 'retrograde' : '',
    f === 'sidereal' && r.nakshatra ? `in ${r.nakshatra}` : '',
  ].filter(Boolean).join(' · ')
  return more ? [place, more] : [place]
}

export function sourceFor(
  rows: readonly ReadoutRow[], bodies: readonly string[],
  words: { tropical?: string; sidereal?: string; together?: string },
): Source {
  const shown = bodies.map(id => rows.find(r => r.id === id)).filter((r): r is ReadoutRow => !!r)
  const half = (f: Frame): SourceHalf => ({ facts: shown.flatMap(r => factsOf(r, f, shown.length > 1)), says: words[f] })
  const notes: string[] = []
  const planets = shown.filter(r => !r.isAngle)
  if (planets.some(r => r.tHouse === null)) {
    notes.push('Without a birth time there is no rising sign and no house here.')
  } else if (planets.some(r => r.flip && r.tHouse === r.sHouse)) {
    notes.push(planets.length > 1
      ? 'Where a house number matches, it’s because the rising sign moves back a sign too.'
      : 'The house number matches only because the rising sign moves back a sign too.')
  }
  return {
    bodies: shown.map(r => r.id), label: shown.map(r => bodyName(r.id)).join(' and '),
    tropical: half('tropical'), sidereal: half('sidereal'), together: words.together, notes,
  }
}
