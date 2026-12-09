// lib/concordance-notice.ts
// Deterministic stand-in for the Concordance section ("One Sign, Two Readings")
// when no body holds its sign across the two frames. There is then nothing for
// the section to read, and every sentence a model could write about it would be
// invented (audit 2026-12, P0-2: the reference chart's model-written section
// declared fixed ground on a chart where nothing holds). True by construction:
// it is assembled from the same plan the Divergence sections receive.
//
// Second person, as every Divergence section is (DOCTRINE: FRAME TECHNIQUE 5).
// Lives here rather than in the route so the eval harness emits identical text.

import type { DualChartData } from './astro-calc'
import { buildDivergencePlan } from './interpretation-engine'
import { SYNTHESIS_DESCRIPTORS_HEADINGS } from './prompts'
import { uncertainBodies } from './sign-range'

/** The notice, or null when at least one body holds its sign (the model writes the section). */
export function emptyConcordanceNotice(dual: DualChartData): string | null {
  const plan = buildDivergencePlan(dual)
  if (plan.allocation.agree.length > 0) return null

  const unknown = dual.birthData.birthTimeUnknown === true
  const ascMoved = !unknown && dual.tropical.ascendantSign !== dual.sidereal.ascendantSign
  const houseMatches = !unknown && dual.tropical.planets.some(t => {
    const s = dual.sidereal.planets.find(p => p.name === t.name)
    return s && plan.candidates.some(c => c.subject === t.name) && s.house === t.house
  })

  const uncertain = Array.from(uncertainBodies(dual))
  const named = uncertain.map(n => (n === 'Sun' || n === 'Moon' ? `the ${n}` : n))
  const listed = named.length > 1 ? `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}` : named.join('')
  const paras = [
    `## ${SYNTHESIS_DESCRIPTORS_HEADINGS.agree}`,
    `In your chart, none of the bodies compared here (the seven visible planets and the lunar nodes${uncertain.length ? `, apart from ${listed}` : ''}) keeps its sign between the two frames. The ayanamsa carries each of them back into the sign before it${ascMoved ? ', and the Ascendant with them' : ''}. With no sign held in both, there is nothing here to read twice, and this part of The Divergence is left unwritten.`,
  ]
  if (uncertain.length) {
    paras.push(`Without a birth time, ${listed} ${uncertain.length > 1 ? 'change' : 'changes'} sign during the birth day, so ${uncertain.length > 1 ? 'they are' : 'it is'} left out: neither sign can be named as yours.`)
  }
  if (houseMatches) {
    paras.push('Where a house number is the same in both of your charts, it is the same because the Ascendant moved back a sign along with the body. That is arithmetic, and it carries no meaning.')
  }
  return paras.join('\n\n')
}
