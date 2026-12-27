// lib/wheel-aspects.ts
// The aspect web both wheel treatments draw. Pure and client-safe.
//
// Major aspects, frame-invariant (both systems shift by the same ayanamsa).
// The SAME set and orbs the interpretation engine reads (interpretation-engine.ts
// ASPECT_DEFS, and its 5° orb for an angle), so the web on the wheel is the web
// the reading discusses. It used to omit conjunctions and run tighter orbs.
export type AspectKind = 'hard' | 'soft' | 'conj'

const ASPECT_DEFS: [number, number, AspectKind][] = [
  [0, 8, 'conj'], [180, 8, 'hard'], [120, 8, 'soft'], [90, 8, 'hard'], [60, 6, 'soft'],
]
const ANGLE_ORB = 5
const ANGLE_IDS = new Set(['asc', 'mc'])
const wrap = (x: number) => ((x % 360) + 360) % 360

export function computeAspects(lonOf: Record<string, number>): [string, string, AspectKind][] {
  const ids = Object.keys(lonOf)
  const out: [string, string, AspectKind][] = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const angular = ANGLE_IDS.has(ids[i]) || ANGLE_IDS.has(ids[j])
      if (ANGLE_IDS.has(ids[i]) && ANGLE_IDS.has(ids[j])) continue
      let d = Math.abs(wrap(lonOf[ids[i]] - lonOf[ids[j]]))
      if (d > 180) d = 360 - d
      for (const [ang, orb, kind] of ASPECT_DEFS) {
        if (Math.abs(d - ang) <= (angular ? Math.min(orb, ANGLE_ORB) : orb)) { out.push([ids[i], ids[j], kind]); break }
      }
    }
  }
  return out
}
