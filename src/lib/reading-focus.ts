// lib/reading-focus.ts
//
// What the sky shows while a page is read. Pure: the components measure the
// page and draw; this decides which passage is being read, where the camera
// goes for it, and what the two names above the sky say.
import { bodyName, plainPlace } from './plain-place'
import type { ReadoutRow } from './readout'
import type { Framing } from './sky-wheel/views'

/** The passage being read: the last whose top has passed the reading line.
 *  At the foot of the page it is the last one, which may never get that far. */
export function passageAt(tops: readonly number[], line: number, atFoot: boolean): number {
  if (atFoot) return tops.length - 1
  let hit = -1
  tops.forEach((t, i) => { if (t < line) hit = i })
  return hit
}

export function viewFor(ids: readonly string[]): Framing {
  if (ids.length === 1) return { kind: 'near', id: ids[0] }
  if (ids.length === 2) return { kind: 'pair', ids: [ids[0], ids[1]] }
  return { kind: 'beside' }
}

export interface Caption { name: string; tropical: string; sidereal: string }

/** `narrow`: a phone, where two placements only fit with short sign names. */
export function captionFor(rows: readonly ReadoutRow[], ids: readonly string[], narrow: boolean): Caption {
  const shown = ids.map(id => rows.find(r => r.id === id)).filter((r): r is ReadoutRow => !!r)
  if (!shown.length) return { name: '', tropical: 'by the seasons', sidereal: 'by the stars' }
  const at = (f: 'tropical' | 'sidereal') => shown.map(r => plainPlace(r, f, { short: narrow && shown.length > 1 })).join('\n')
  return { name: shown.map(r => bodyName(r.id)).join(' and '), tropical: at('tropical'), sidereal: at('sidereal') }
}

const NAMED: [string, RegExp][] = [
  ['asc', /\b(?:Ascendant|Lagna|rising sign|(?:was|is) rising)\b/g], ['sun', /\bSun\b/g], ['moon', /\bMoon\b/g], ['mercury', /\bMercury\b/g],
  ['venus', /\bVenus\b/g], ['mars', /\bMars\b/g], ['jupiter', /\bJupiter\b/g], ['saturn', /\bSaturn\b/g], ['rahu', /\b(?:Rahu|Ketu|[Nn]orth [Nn]ode)\b/g],
]

/** The placement a passage talks about most, and a second when it is named at
 *  least half as often. For an account, whose sentences name them. */
export function bodiesIn(text: string): string[] {
  const n = NAMED.map(([id, re]) => ({ id, n: (text.match(re) ?? []).length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
  return n.slice(0, 2).filter(x => x.n * 2 >= n[0].n).map(x => x.id)
}
