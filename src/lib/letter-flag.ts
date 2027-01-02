// lib/letter-flag.ts
//
// The one place the browser reads the letter flags. NEXT_PUBLIC_* values are
// inlined into the client bundle only where the literal `process.env.NAME`
// appears, so each is read here by its full name and nowhere else in src/.
//
//   NEXT_PUBLIC_AXIS_LETTER=true          the results page offers CHART and
//                                         READING tabs; READING is the letter.
//   NEXT_PUBLIC_AXIS_LETTER_FIXTURE=true  READING shows placeholder text
//                                         instead of calling /api/letter.
//                                         For layout work on previews only: it
//                                         is ignored in production.
//   NEXT_PUBLIC_AXIS_MAIN_READING=false   puts the letter's three parts back.
//                                         Otherwise READING is the main reading,
//                                         one entry per planet across both
//                                         charts. /api/letter reads it too:
//                                         switched off, "main" is not a part.
//
// The server flag (AXIS_LETTER) is separate and is what actually gates
// /api/letter. This one only decides what the page renders.

export interface LetterClientEnv {
  letter?: string
  fixture?: string
  mainReading?: string
  /** 'production' | 'preview' | 'development', whichever the build knows. */
  vercelEnv?: string
}

function clientEnv(): LetterClientEnv {
  return {
    letter: process.env.NEXT_PUBLIC_AXIS_LETTER,
    fixture: process.env.NEXT_PUBLIC_AXIS_LETTER_FIXTURE,
    mainReading: process.env.NEXT_PUBLIC_AXIS_MAIN_READING,
    // next.config.js copies VERCEL_ENV into this at build time, because the
    // browser cannot see VERCEL_ENV itself.
    vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV,
  }
}

export function letterEnabled(env: LetterClientEnv = clientEnv()): boolean {
  return env.letter === 'true'
}

/** The main reading in place of the letter's parts: the default wherever the letter is on. */
export function mainReadingEnabled(env: LetterClientEnv = clientEnv()): boolean {
  return letterEnabled(env) && env.mainReading !== 'false'
}

/** The fixture switch, honoured only with the letter on and never in production. */
export function letterFixtureEnabled(env: LetterClientEnv = clientEnv()): boolean {
  return letterEnabled(env) && env.fixture === 'true' && env.vercelEnv !== 'production'
}
