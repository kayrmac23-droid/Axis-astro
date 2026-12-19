// lib/ascendant-margin.ts
//
// The Ascendant's margin (DOCTRINE: BIRTH-TIME PRECISION): its types and
// constants, client-safe (no ephemeris), so the readout can format a margin
// the server computed (astro-calc.ts, ascendantMargin) without bundling the
// calculation.

/** One side of the margin: the first whole minute at which the Ascendant's sign
 *  differs from the stated time's, and the sign it is in then. */
export interface AscendantMarginSide { minutes: number; sign: string }
export interface AscendantFrameMargin { before: AscendantMarginSide | null; after: AscendantMarginSide | null }
export interface AscendantMargin { tropical: AscendantFrameMargin; sidereal: AscendantFrameMargin }

/** How far either side of the stated time the margin is searched. The
 *  Ascendant crosses every sign within about four hours outside the polar
 *  circles, so a side with no change inside six is reported as null. */
export const ASC_MARGIN_SEARCH_MINUTES = 360
/** A side at or within this many minutes is marked in the readout (DOCTRINE 2). */
export const ASC_MARGIN_MARK_MINUTES = 5
