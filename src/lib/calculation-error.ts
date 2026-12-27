// lib/calculation-error.ts
//
// What a reader is told when /api/calculate or /api/synastry refuses or fails.
// A failed calculation sends a sentence in `message`. A refused request sends
// its reason in `error`, written for a developer ("Birth data: day out of range
// for month/year"), so the birth-data reasons are put in plain words here.

const REASONS: [RegExp, string][] = [
  [/^(?:invalid (?:year|month|day)|day out of range)/, "date of birth isn't a real date. Check the day, month and year."],
  [/^invalid (?:hour|minute)/, "time of birth isn't valid. Check the hour, the minutes and AM or PM."],
  [/^invalid (?:latitude|longitude|timezone)/, "place of birth wasn't recognised. Search for it again and choose a result."],
]

/** `body` is the parsed response, or anything at all when it did not parse. */
export function calculationErrorMessage(status: number, body: unknown, fallback: string): string {
  const { message, error } = (body && typeof body === 'object' ? body : {}) as { message?: unknown; error?: unknown }
  if (typeof message === 'string' && message) return message
  if (typeof error !== 'string') return fallback
  // The rate limit's own words are already for the reader.
  if (status === 429) return error
  // "Birth data: …" for one chart, "Person A: …" in synastry.
  const [, who, reason] = /^(Birth data|Person [AB]): (.+)$/.exec(error) ?? []
  const plain = reason && REASONS.find(([re]) => re.test(reason))?.[1]
  if (!plain) return fallback
  return who === 'Birth data' ? `The ${plain}` : `${who}: the ${plain}`
}
