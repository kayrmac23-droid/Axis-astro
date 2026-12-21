// lib/letter/tense-repair.ts
//
// The letter is written in the present tense (brief.ts: "Habits take the simple
// present"), and "you'll" for a habit is a prediction the critique counts as
// `future-habitual`. Measured on the reference chart (docs/PIPELINE-HISTORY.md,
// 2026-12-10) the writer still produced it 3, 5 and 2 times a part, and a
// model revision did not remove it. In the second person the simple present is
// the bare verb, so the repair is mechanical and needs no model call:
//
//   you'll go quiet    → you go quiet
//   you'll be tired    → you're tired
//   you'll not find    → you don't find
//   you'll not be      → you're not
//   you'll still be    → you're still         (up to two adverbs before "be")
//   you'll still not go → you still don't go
//
// An adverb between "you'll" and "be" must not strand the "be": dropping only
// the "'ll" turned "You'll still be checking" into "You still be checking" in a
// delivered letter (reference chart, 2026-12-21). An adverb is a word from
// ADVERB or one ending in -ly.
//
// Only "you'll" followed by whitespace and a word is touched; "you will",
// "YOU'LL" and a "you'll" before punctuation are left as written (the critique
// still counts the last). The apostrophe and the capital are kept as found.
//
// The repair runs on the stream (futureHabitualRepairer), so the reader, the
// thread and the cache all hold the same text: repairFutureHabitual(raw).

const ADVERB = 'also|always|never|often|still|soon|just|even|only|already|sometimes|seldom|ever|then|now|probably|likely|[a-z]+ly'
const MODIFIER = `(?:not|${ADVERB})\\b\\s+`
// you'll · whitespace · up to two modifiers ("not" or an adverb) · "be"?
// A match spans at most four words ("you'll still not be"); settledLength relies on it.
const YOULL = new RegExp(`\\b([Yy])ou(['’])ll(\\s+)((?:${MODIFIER}){0,2})(be\\b)?`, 'g')

/** The whole text with every habitual "you'll" put in the simple present. */
export function repairFutureHabitual(text: string): string {
  return text.replace(YOULL, (_m, y: string, apos: string, ws1: string, mods: string, be?: string) => {
    if (be) return `${y}ou${apos}re${mods ? ws1 + mods.trimEnd() : ''}`
    return `${y}ou${ws1}${mods.replace(/\bnot\b/, `don${apos}t`)}`
  })
}

const IS_YOULL = /^\W*[Yy]ou['’]ll$/

/**
 * How much of `s` can be repaired and emitted now. A match spans at most four
 * words ("you'll still not be"), so the last two whole words and any word still
 * arriving are held, and the cut never falls within three words after a
 * "you'll" whose following words have not all been seen. The cut is at the start of
 * a word, so the emitted piece ends on whitespace and the held piece starts on
 * a word: no match can straddle it.
 */
function settledLength(s: string): number {
  const spans: Array<[number, number]> = []
  for (const m of Array.from(s.matchAll(/\S+/g))) spans.push([m.index!, m.index! + m[0].length])
  let complete = spans.length
  if (complete > 0 && spans[complete - 1][1] === s.length) complete--   // the last word may continue
  let k = complete - 2
  // Step back past any "you'll" among the last three words to be emitted.
  for (let moved = true; moved && k > 0;) {
    moved = false
    for (let i = k - 1; i >= Math.max(0, k - 3); i--) {
      if (IS_YOULL.test(s.slice(spans[i][0], spans[i][1]))) { k = i; moved = true; break }
    }
  }
  return k > 0 ? spans[k][0] : 0
}

/**
 * The repair on a stream: push each delta, flush at the end. What it emits,
 * joined, is exactly repairFutureHabitual(everything pushed). It holds back at
 * most three words, so the reader still watches the part arrive.
 */
export function futureHabitualRepairer(emit: (text: string) => void) {
  let buf = ''
  return {
    push(chunk: string) {
      buf += chunk
      const n = settledLength(buf)
      if (n > 0) { emit(repairFutureHabitual(buf.slice(0, n))); buf = buf.slice(n) }
    },
    flush() {
      if (buf) { emit(repairFutureHabitual(buf)); buf = '' }
    },
  }
}
