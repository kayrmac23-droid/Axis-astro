// lib/pair-focus.ts
//
// The reading of two people: which planets of each the sky lights for a
// section, the contact it draws between them, and a contact in words. Pure.
import type { AspectType, SynastryAspect } from './synastry-calc'

export const PAIR_SECTIONS = ['luminaries', 'venus_mars', 'outer_planets', 'composite_chart', 'central_dynamic', 'navigation'] as const
export type PairSection = typeof PAIR_SECTIONS[number]

const ABOUT: Record<PairSection, string[]> = {
  luminaries: ['sun', 'moon'], venus_mars: ['venus', 'mars'], outer_planets: ['mercury', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'],
  composite_chart: [], central_dynamic: [], navigation: [],
}

/** The bodies a section is about, and the closest contact among them. */
export function pairFocus(section: PairSection, contacts: readonly SynastryAspect[]): { yours: string[]; theirs: string[]; tie: string[] } {
  const about = ABOUT[section]
  const [near] = contacts.filter(c => about.includes(c.planetA.toLowerCase()) && about.includes(c.planetB.toLowerCase())).sort((a, b) => a.orb - b.orb)
  return { yours: about, theirs: about, tie: near ? [near.planetA.toLowerCase(), near.planetB.toLowerCase()] : [] }
}

const WORD: Record<AspectType, string> = { conjunction: 'conjunct', sextile: 'sextile', square: 'square', trine: 'trine', opposition: 'opposite' }
export const contactLine = (c: SynastryAspect): string => `Your ${c.planetA} ${WORD[c.aspect]} their ${c.planetB}`

/** Level 2 and 3 are headings, 0 a paragraph. */
export function pairSections(text: string): { level: 0 | 2 | 3; text: string }[] {
  return text.split(/\n{2,}|\n(?=#)/).flatMap(block => {
    const h = /^(##|###)\s+([^\n]*)\n?([\s\S]*)$/.exec(block.trim())
    const para = (h ? h[3] : block).split('\n').map(l => l.trim()).filter(l => l && !/^([*_])[^*_]+\1$/.test(l)).join(' ')
    return [...(h ? [{ level: h[1].length as 2 | 3, text: h[2].trim() }] : []), ...(para ? [{ level: 0 as const, text: para }] : [])]
  })
}
