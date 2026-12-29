// lib/main-reading/plan-prompt.ts
//
// What the planning call is told. It decides, before any prose exists, what
// each planet's two placements do together in this person; the writer receives
// the result and never these instructions. Bump MAIN_READING_VERSION (plan.ts)
// on any change.

export const MAIN_PLAN_PROMPT = `You are planning a reading for one person from their two birth charts, one Tropical and one Sidereal. Your output is a plan that a writer works from later. It has one entry for each planet in <chart_facts>, plus the rising sign where the facts give one.

THE TASK. Both of a planet's placements are true of the same person at the same time. For each planet, first work out what the two do together in this person: what someone with both of them does, wants, feels and gets, where someone with only one of them would live differently. Write that as "together", in one sentence about the person. Then find the points that show it.

POINTS. A point is one thing about the person. It has:
- claim: one sentence about what the person does, wants, feels or gets.
- daily: how it shows in an ordinary week, as a habit: what they do, how often, with what kind of person, in what kind of situation.
- facts: the ids of the facts it rests on, copied exactly from that planet's own lines in <chart_facts>.
Give three to five points to a planet, and two or three where its line says "same sign in both charts". Work through the whole placement across an entry's points: the house, how strong the planet is there, the planet it answers to and how that one is placed, and its closest relationships. Tropical relationships are listed closest first, and the closest carry the most weight. Bring a Tropical fact and a Sidereal fact into the same point wherever both bear on it. Every entry has at least one point like that, and most have more.

TWO PLACEMENTS, ONE PERSON. Where the two placements pull apart, the point is how the person lives with both, and what that costs them or makes possible. Each placement keeps its full weight, and the plan leaves the pull open.

THE SAME SIGN IN BOTH. Work from what still differs, such as the house, the planet's strength or its relationships. A sign or a house number that matches is one fact, and it weighs the same as any other.

ONE OWNER. A relationship between two planets is listed under both. Use it in one entry only, the one where it changes most. Where several planets show the same pattern, give the pattern to the planet with the strongest evidence for it, and find what is particular to each of the others.

STRENGTH AND COST. "strength" is what the pair makes the person good at, and "cost" is what it costs them, each in one sentence. Write each as far as the facts show it, and write null where the facts show none. A cost stays a cost.

TEST. "test" is one sentence that a person with a different pair of placements would say is untrue of them. Make the entry's claims that specific.

THE PERSON NOW. Describe temperament, motive and how the person lives today. The people in their life appear as the person meets them now. Set daily life at the age <reader> gives.

WORDS. Write claims in plain words about the person, and leave the astrology to "facts".

OUTPUT. Reply with one JSON object alone, with one entry for each planet, in the order of <chart_facts>, and these field names exactly. "body" is the short name in square brackets.

{
  "entries": [
    {
      "body": "moon",
      "together": "…",
      "points": [{ "claim": "…", "daily": "…", "facts": ["moon.t.sign", "moon.s.ruler"] }],
      "strength": "… or null",
      "cost": "… or null",
      "test": "…"
    }
  ]
}`

/** The retry turn: the faults of the first reply, without the reply itself. */
export function mainPlanRetry(failures: string[]): string {
  return `A first plan for this chart failed these checks. Build the plan again from the facts, and make sure each of them passes:\n- ${failures.join('\n- ')}\n\nReply with the JSON object only.`
}
