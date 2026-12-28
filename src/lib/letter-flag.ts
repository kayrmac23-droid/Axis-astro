// lib/letter-flag.ts
//
// AXIS_LETTER=true turns the readings on: /api/letter and /api/entry answer, and
// /cast shows the combined reading in tabs. Off, both routes 404 and /cast shows
// the stacked dossier. Server only: the page passes it down, so what the page
// offers and what the routes serve cannot disagree. /cast is prerendered, so a
// change takes a redeploy.
export const letterEnabled = (): boolean => process.env.AXIS_LETTER === 'true'
