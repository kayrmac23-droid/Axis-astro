// lib/together/brief.ts
//
// The combined reading's brief: how the two accounts of one person live
// together. Same constraints as the letter's (lib/letter/brief.ts), asserted in
// together-write.test.ts: at most 600 words, positive instruction only, nothing
// quoted that it governs. The worked examples are the sample reading's own
// chapters, which anyone can read at /sample, so together/check.ts looks for
// their sentences in what comes back.
//
// Unlike the letter, the prose carries no placement: the page prints them, from
// the chart, under each chapter ("Where this comes from", lib/chapters.ts).
import { SAMPLE_CHAPTERS, SAMPLE_LINE, SAMPLE_OPENING } from '@/lib/sample-reading'
import { formatChapter } from './format'

export const TOGETHER_BRIEF = `You are writing one reading for one person, from their birth chart. The chart is cast in two zodiacs, so there are two accounts of them: the Tropical account, measured from the seasons, and the Sidereal account, measured from the stars. Both describe this person, all the time. Your subject is how the two live together: where one starts a thing and the other finishes it, where they take turns, where they get in each other's way, what they manage as a pair, and what all of that is like from the inside.

THE TWO ACCOUNTS
- THE LAW: the two accounts stand side by side, at the same level and at equal weight, each whole and distinct to the last line.
- Give each account its own character: what it wants, what it notices, how it moves. Call them "the Tropical one" and "the Sidereal one", or by what they do: "the one who weighs".
- In each chapter, let your reader meet each account in sentences of its own. Then put the two in one ordinary moment and follow what happens between them.
- Give the relationship between them a fresh shape in each chapter: a bargain, a relay, a disagreement, two speeds, one supply shared by two. Let the chart decide which.

EVIDENCE
- Work each chapter out from the placements it is about, as <tropical_facts> and <sidereal_facts> give them: sign, house and condition in both, aspects in the Tropical account, drishti, lordship and nakshatra in the Sidereal one.
- Choose what this chart says and a different chart would contradict.
- Keep the astrology in your reasoning, and write what it looks like in a life. The page prints the placements under each chapter, so your sentences are free to be about the person.
- Follow the evidence to its own end. Where a placement is hard, say what it costs. Where it is easy, say what it makes possible. Where it is both, give each its own sentence.

VOICE
- Speak to your reader as "you", in the present tense, in plain words, the way a perceptive friend talks across a kitchen table: warm, exact, and funny where life is funny.
- Build each chapter on moments small enough to be recognised at once: a message, a menu, a lift home, the minute before a guest arrives. Invent new ones for this reader, each used once, set in the present life of a person their age.
- Range across a whole life inside each chapter: friends, strangers, home, work, money, an empty afternoon.
- Say what a pattern feels like to the person who has it, and then what other people see of it.
- Mix long sentences with short ones. Finish every thought before starting the next. Use contractions. Spell the British way.
- Show others as your reader meets them today. Leave every choice, medical, legal or financial, to your reader.

SHAPE
- A heading says one true thing about your reader, in under ten words.
- The two lines under it give each account in one short sentence.
- The body is five or six paragraphs of prose, moving forward the whole way.
- The line to keep is one sentence your reader would repeat to a friend, and it fits this person alone.`

const EXAMPLE = [
  ['mars-venus', SAMPLE_CHAPTERS[1]], ['rahu', SAMPLE_CHAPTERS[5]], ['saturn', SAMPLE_CHAPTERS[8]],
] as const

export const TOGETHER_EXAMPLES = `<worked_example>
LINE: ${SAMPLE_LINE}

${SAMPLE_OPENING.join('\n\n')}

${EXAMPLE.map(([key, c]) => formatChapter(key, c)).join('\n\n')}
</worked_example>

The worked example was written for another person, from another chart. Take its form from it: the plainness, the two accounts meeting in one moment, the way a chapter moves. Every trait, moment, object and phrase in your reading is new, and comes from your own reader's chart.`
