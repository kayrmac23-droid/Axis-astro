// Jyotish sign status: the Sidereal frame's only dignity vocabulary.
//
// Client-safe (no server imports) so the reading context
// (interpretation-engine.ts) and the instruments (readout.ts) state the same
// Sidereal condition from one code path. The Western domicile/detriment/fall/
// peregrine scheme never describes a Sidereal placement: when both schemes
// reached the Sidereal surfaces, a section read a Sun "in a friend's sign" while
// the Divergence and the readout called the same Sun "peregrine" (audit 2026-12,
// P0-1).

export const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const

/** Not grahas: the Sidereal frame gives them no drishti, conjunction, tenancy or status. */
export const OUTER_PLANETS: ReadonlySet<string> = new Set(['Uranus', 'Neptune', 'Pluto'])

// Sign lords (the seven grahas; identical to the traditional Western rulers).
export const SIGN_LORDS: Record<string, string> = {
  Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon',
  Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Mars',
  Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Saturn', Pisces: 'Jupiter',
}

// Naisargika maitri — Parashara's natural friendships.
export const NATURAL_RELATIONS: Record<string, { friends: string[]; enemies: string[] }> = {
  Sun:     { friends: ['Moon', 'Mars', 'Jupiter'],  enemies: ['Venus', 'Saturn'] },
  Moon:    { friends: ['Sun', 'Mercury'],           enemies: [] },
  Mars:    { friends: ['Sun', 'Moon', 'Jupiter'],   enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'],             enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'],      enemies: ['Mercury', 'Venus'] },
  Venus:   { friends: ['Mercury', 'Saturn'],        enemies: ['Sun', 'Moon'] },
  Saturn:  { friends: ['Mercury', 'Venus'],         enemies: ['Sun', 'Moon', 'Mars'] },
}

export const VEDIC_EXALTATION: Record<string, string> = {
  Sun: 'Aries', Moon: 'Taurus', Mars: 'Capricorn', Mercury: 'Virgo',
  Jupiter: 'Cancer', Venus: 'Pisces', Saturn: 'Libra',
}
export const VEDIC_DEBILITATION: Record<string, string> = {
  Sun: 'Libra', Moon: 'Scorpio', Mars: 'Cancer', Mercury: 'Pisces',
  Jupiter: 'Capricorn', Venus: 'Virgo', Saturn: 'Aries',
}
// Moolatrikona sign and degree range within it.
export const MOOLATRIKONA: Record<string, { sign: string; from: number; to: number }> = {
  Sun: { sign: 'Leo', from: 0, to: 20 },        Moon: { sign: 'Taurus', from: 4, to: 30 },
  Mars: { sign: 'Aries', from: 0, to: 12 },     Mercury: { sign: 'Virgo', from: 16, to: 20 },
  Jupiter: { sign: 'Sagittarius', from: 0, to: 10 }, Venus: { sign: 'Libra', from: 0, to: 15 },
  Saturn: { sign: 'Aquarius', from: 0, to: 20 },
}

/**
 * Short Jyotish status for a label slot. Nodes and the outer planets are not
 * scored. `degree` matters only for moolatrikona.
 */
export function jyotishStatusShort(name: string, sign: string, degree = 15): string {
  if (!(GRAHAS as readonly string[]).includes(name)) return name === 'Rahu' || name === 'Ketu' ? 'node, not scored' : 'not a graha'
  if (VEDIC_EXALTATION[name] === sign) return 'exalted'
  if (VEDIC_DEBILITATION[name] === sign) return 'debilitated'
  const mt = MOOLATRIKONA[name]
  if (mt.sign === sign && degree >= mt.from && degree < mt.to) return 'moolatrikona'
  const lord = SIGN_LORDS[sign]
  if (lord === name) return 'own sign'
  const rel = NATURAL_RELATIONS[name]
  if (rel.friends.includes(lord)) return "friend's sign"
  if (rel.enemies.includes(lord)) return "enemy's sign"
  return 'neutral sign'
}
