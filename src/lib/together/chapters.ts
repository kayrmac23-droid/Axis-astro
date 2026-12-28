// lib/together/chapters.ts
//
// Which chapters a combined reading has, in what order, and how they are split
// between its three requests. Decided from the chart, in code: the server tells
// the writer, and the page reads the same list. Pure and client-safe.
//
// The rising sign opens it, the closest pair comes next, and the rest are
// ordered by how much the chart gives them, so no two readings share a running
// order by default. A chapter is about a placement, never about a department of
// life: love, money and work turn up inside all of them.
import type { ReadoutRow } from '@/lib/readout'

export const TOGETHER_PARTS = ['together-1', 'together-2', 'together-3'] as const
export type TogetherPart = typeof TOGETHER_PARTS[number]
export const isTogetherPart = (p: unknown): p is TogetherPart => (TOGETHER_PARTS as readonly unknown[]).includes(p)

export interface ChapterSpec {
  /** Row ids joined by "-", or "whole". The writer puts it in the heading. */
  key: string
  bodies: string[]
}

const spec = (...bodies: string[]): ChapterSpec => ({ key: bodies.join('-') || 'whole', bodies })

const ASPECTS = [0, 60, 90, 120, 180]
const PAIR_ORB = 3

/** The two planets in the closest Tropical aspect. Mars and Venus if none is close. */
export function closestPair(rows: readonly ReadoutRow[]): [string, string] {
  // Without a birth time the Moon's degree is a guess of up to seven degrees.
  const noTime = !rows.some(r => r.id === 'asc')
  const on = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn']
    .filter(id => !(noTime && id === 'moon')).flatMap(id => rows.find(r => r.id === id) ?? [])
  let best: { pair: [string, string]; orb: number } = { pair: ['mars', 'venus'], orb: PAIR_ORB }
  on.forEach((a, i) => on.slice(i + 1).forEach(b => {
    const d = Math.abs(a.tLon - b.tLon) % 360, apart = d > 180 ? 360 - d : d
    const orb = Math.min(...ASPECTS.map(x => Math.abs(apart - x)))
    if (orb < best.orb) best = { pair: [a.id, b.id], orb }
  }))
  return best.pair
}

const WEIGHT: Record<string, number> = { sun: 5, moon: 5, mercury: 3, venus: 3, mars: 3, saturn: 2, jupiter: 2, rahu: 2 }
const STRONG = new Set(['domicile', 'exaltation', 'detriment', 'fall', 'own sign', 'exalted', 'moolatrikona', 'debilitated'])

/** How much the chart gives a placement: what it is, and how far its two accounts part. */
const weigh = (r: ReadoutRow) => WEIGHT[r.id] + (r.flip ? 2 : 0) + (r.tHouse !== r.sHouse ? 1 : 0)
  + (STRONG.has(r.tDignity) ? 1 : 0) + (STRONG.has(r.sDignity) ? 1 : 0)

export function chaptersFor(rows: readonly ReadoutRow[]): ChapterSpec[] {
  const alone = Object.keys(WEIGHT).flatMap(id => rows.find(r => r.id === id) ?? []).sort((a, b) => weigh(b) - weigh(a))
  return [
    ...(rows.some(r => r.id === 'asc') ? [spec('asc')] : []),
    spec(...closestPair(rows)),
    ...alone.map(r => spec(r.id)),
    spec(),
  ]
}

/** A part's chapters. The first part is the shortest, so the reader waits least for it. */
export function chaptersOfPart(all: readonly ChapterSpec[], part: TogetherPart): ChapterSpec[] {
  const i = TOGETHER_PARTS.indexOf(part), base = Math.floor(all.length / 3), left = all.length % 3
  const size = (n: number) => base + (n >= 3 - left ? 1 : 0)
  const from = [0, 1, 2].filter(n => n < i).reduce((s, n) => s + size(n), 0)
  return all.slice(from, from + size(i))
}

// The sample's own lengths (lib/sample-reading.ts), rounded.
export const OPENING_WORDS = 220, CHAPTER_WORDS = 410, WHOLE_WORDS = 330

/** How many words a part is asked for. */
export const partWords = (all: readonly ChapterSpec[], part: TogetherPart): number =>
  (part === TOGETHER_PARTS[0] ? OPENING_WORDS : 0)
  + chaptersOfPart(all, part).reduce((n, c) => n + (c.bodies.length ? CHAPTER_WORDS : WHOLE_WORDS), 0)
