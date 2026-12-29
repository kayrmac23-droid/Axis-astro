// lib/main-reading/bodies.ts
//
// The main reading's nine entries, in the order they are read. Client-safe: the
// Reading tab prints the headings from these, so nothing here may import the
// engine or the SDK.

export const MAIN_BODIES = ['asc', 'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu'] as const
export type MainBody = typeof MAIN_BODIES[number]

/** The name an entry is headed by. */
export const MAIN_BODY_NAME: Record<MainBody, string> = {
  asc: 'Rising sign', sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus',
  mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', rahu: 'North node',
}

/** An entry's heading. Printed by code from the chart, never by the model. */
export function mainHeading(name: string, tropicalSign: string, siderealSign: string): string {
  return `${name}: ${tropicalSign} (Tropical), ${siderealSign} (Sidereal)`
}
