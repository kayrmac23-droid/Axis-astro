// lib/letter/examples.ts
//
// The letter writer's two worked examples (DOCTRINE: THE READING AS ONE
// DOCUMENT). On this model example outranks rule (docs/PIPELINE-HISTORY.md,
// v10.34, v10.35, v10.37), so these two passages teach the letter's voice more
// than any line of the brief. Each is held to the rules it teaches:
//  - every chart fact in it is true of EXAMPLE_BIRTH, computed by the engine and
//    checked claim by claim in letter-examples.test.ts;
//  - detectWorkingLeaks and scanSectionRules return zero findings on it;
//  - it is about 250 words.
//
// The chart is the one SCENE_EXEMPLAR already uses: Perth, 14 Mar 1992. Never an
// eval chart or the reference chart. SCENE_EXEMPLAR records the date and city
// only; 10:45 AWST is pinned here because it reproduces every placement and
// aspect SCENE_EXEMPLAR states (Taurus rising holds from about 9:30 to 11:30),
// and because at that minute the current antardasha sits clear of a boundary on
// the date the chapter is read for (EXAMPLE_NOW), so the chapter carries no
// TRANSITION flag.
//
// The fence and the line outside it follow the v10.40 pattern: the anti-import
// instruction is stated positively and stands outside the fenced text, since the
// fenced text is formatted exactly like the writer's own output.
import type { BirthData } from '@/lib/astro-calc'

export const EXAMPLE_BIRTH: BirthData = {
  year: 1992, month: 3, day: 14, hour: 10, minute: 45,
  latitude: -31.95, longitude: 115.86, timezone: 8, tzName: 'Australia/Perth',
}

// The date the Sidereal chapter is read for. computeVimshottariDasha is
// evaluated at this instant in the fact test, so the passage stays true.
export const EXAMPLE_NOW = Date.UTC(2026, 11, 9)

/**
 * Example A: one Tropical theme, from its plain-language heading to its close.
 * Owns the Moon's oppositions to Neptune and Uranus and its trine to Pluto.
 */
export const EXAMPLE_TROPICAL_THEME = `## The Harbour Mouth

Your Moon is at home in Cancer, answerable to nothing but itself, and no other planet in your chart leans on it, so you carry your own shelter wherever you go. Because it sits in your third house, you build that shelter out of ordinary talk: the daily call, the running joke, the message sent before breakfast. The people near you feel held, often without knowing why.

A harbour needs a mouth, and yours stands open, because Neptune and Uranus sit opposite your Moon, so the sea comes in on every tide. You walk into a room and take on its weather before anyone has spoken, and a friend's low mood is in your chest by the end of lunch. Then the tide turns: you slip the mooring and go quiet, sometimes on people you love, because the open water calls louder for an afternoon. You notice it later, usually at night, and you can't always say what moved you.

Pluto, trine your Moon from your seventh house, keeps the harbour deep. Whatever comes in, you keep, and the people you pair with change the shape of the water most.

The open mouth is one pattern seen from two sides. It lets in the strangers, ideas and griefs a closed harbour never meets, so your sympathy reaches further than your own street. It also keeps the water moving, and the calm you give other people is work you do every day, mostly where nobody sees it.`

/**
 * Example B: the close of the Sidereal part, the chapter. The mahadasha and
 * antardasha lords read through their natal condition and the houses they rule
 * and occupy, ending on the question the sub-period asks.
 */
export const EXAMPLE_SIDEREAL_CHAPTER = `## The Chapter You Are In

You are in Mercury's mahadasha, which runs until September 2036, and inside it the Moon's sub-period, from October 2026 to March 2028. Mercury is debilitated in Pisces in your twelfth house, sitting with the Sun, so this whole chapter thinks in images and reaches its conclusions in private. Saturn's drishti from your tenth presses on it, and the pressure helps: a deadline someone else sets is what brings your private thinking to the surface.

The debilitation is tempered, because Mercury, lord of Virgo, its own sign of exaltation, stands in a kendra from your Moon, and the precision you lack at the start of a task arrives by its end. Mercury is also lord of your sixth, placed in your twelfth, and that is a Harsha yoga: the problems you work through alone and unseen are the ones that come good.

The Moon sits in Gemini, a guest in Mercury's own sign, so in this sub-period your feelings move into the rooms where you do your thinking. As lord of your fourth living in your third beside Ketu, it has you making a home out of conversations and stepping back from each one as soon as it settles. Its drishti falls on Rahu in your ninth, and a far-off belief keeps tugging at your attention.

The Moon is in Punarvasu, Aditi's nakshatra of return, and that gives the sub-period its question: of all the conversations you have made into a home, which one do you come back to, and do you say so out loud?`

/** The placements the examples state, for a future exemplar-bleed check in the letter. */
export const LETTER_EXAMPLE_PLACEMENTS: readonly { frame: 'tropical' | 'sidereal'; body: string; sign: string }[] = [
  { frame: 'tropical', body: 'Moon',    sign: 'Cancer' },
  { frame: 'sidereal', body: 'Mercury', sign: 'Pisces' },
  { frame: 'sidereal', body: 'Moon',    sign: 'Gemini' },
] as const

/** What the writer receives: the instruction outside the fence, then both examples fenced. */
export const LETTER_EXAMPLES = `Two worked examples follow, written for a different chart from the one you are reading. Take the method, leave the facts: the voice, the single image built on, the reason inside the sentence and the close. Every placement in your letter comes from your own chart block and plan.

<worked_example>
${EXAMPLE_TROPICAL_THEME}
</worked_example>

<worked_example>
${EXAMPLE_SIDEREAL_CHAPTER}
</worked_example>`
