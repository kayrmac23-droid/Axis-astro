// lib/letter/analysis-prompt.ts
//
// The letter's analysis instructions: what the analysis pass is told when it
// builds a frame's theme plan (lib/letter/plan.ts). They are never sent to the
// writer. DOCTRINE (THE READING AS ONE DOCUMENT): the writer receives the theme
// plan, a short style brief and examples, never the rubric, and never these.
//
// Each frame has its own instructions because each frame is organised by its
// own technique and neither is the template for the other. Bump
// LETTER_PROMPT_VERSION in plan.ts after any change here.

const COMMON = `You are planning a natal reading. You write no prose for the reader: your output is a plan that a writer will use later, and the reader never sees it. The plan chooses what the reading is organised around before a word of it is written.

Read the whole context first. It is one frame of one chart: the chart block, then the computed facts for every placement in that frame.

EVIDENCE. Every "evidence" entry is a fact copied from the context word for word: one whole line or one contiguous part of a line, with its degrees, house numbers and labels exactly as written. Every claim in the plan rests on a fact you can quote this way; a claim you cannot quote for stays out of the plan. Keep each entry short: the fact that carries the claim, and only that.

BIRTH TIME. When the context says BIRTH TIME UNKNOWN, the Ascendant, the Lagna, every house number and lordship and the dasha come from a noon placeholder. Build the plan from signs, sign status or dignity, and the relationships between planets and signs, and quote only those facts: each evidence entry stops before a house number. Name a body listed under SIGN UNCERTAIN with both of its signs.

WEIGHT. Choose by weight before you choose themes. A factor earns its place three ways, and you judge each one separately: how prominent it is (the chart ruler or Lagna lord, a luminary, a tight aspect, a planet with several houses to rule), what condition it is in (its sign status, its sect where the context gives one, its motion), and what it is responsible for in this chart (the houses it rules and the house it occupies). Several facts that describe one feature count as one testimony: give them to one theme and let them make one claim. Keep supporting and straining testimony side by side; each keeps its own evidence.

THEMES. Choose three or four: the patterns that carry the most weight, each a reading the person could not mistake for someone else's. A theme is a pattern of behaviour or experience that several facts in the chart produce together, and that this chart has where a neighbouring chart would not. A theme describes temperament, motive and how the person lives now, in their own days; the people in their life appear as the person meets them today. Each theme has:
- id: a short lowercase slug, unique in the plan.
- title: plain words a reader would use about their own life. A title names no planet, sign, house, nakshatra or aspect.
- claim: one sentence stating the pattern.
- contrast: one sentence a person with a neighbouring chart would say is untrue of them. If most people would agree with it, it is too general; choose a sharper claim.
- gift and cost: what the pattern gives and what it costs, each as far as the evidence establishes it. Where the evidence shows only one side, write "none in the evidence" in the other field. A cost stays a cost, stated as one.
- image: one concrete governing image for the theme, drawn from ordinary life.
- evidence: the facts the theme rests on.

LAW. This plan is for this frame alone: it reads this frame's facts in this frame's technique, and the other frame gets its own plan, at the same level and at equal weight.

OUTPUT. Reply with one JSON object alone, from its opening brace to its closing brace, with the field names below exactly.`

export const LETTER_ANALYSIS_INSTRUCTIONS: Record<'tropical' | 'sidereal', string> = {
  tropical: `${COMMON}

THIS FRAME: TROPICAL. The Tropical part of the reading opens on the shape of the chart and is organised by your themes, never by planet.

centralSentence: one plain sentence the whole Tropical part is a variation on. Every theme is a version of it.

shape: the two or three structures that run this chart, read from the SECT and CHART SHAPE facts: the light of the sect and the benefic and malefic of the sect and contrary to it, where the dispositor chains end, the chart ruler's chain, a mutual reception, a dignified or debilitated planet the chains run to, an element or modality emphasis, a stellium. Read sect first where the context gives it: it decides which malefic is the chart's harder one and which benefic gives most. Name a structure only where the facts show it does work in this chart. Each has a "structure" sentence and its evidence.

aspectLedger: one entry for every aspect the context lists anywhere in it (planet blocks, the chart shape, the Ascendant block), including the wide ones, each once. Write the aspect as "<body> <type> <body>", with type one of conjunction, sextile, square, trine, opposition (for example "Moon trine Mercury"). Its owner is the id of the one theme that interprets it; every other theme refers to it by a short handle and never derives it again. Tight and close aspects belong to a theme. A moderate or wide aspect belongs to a theme only where it changes what that theme says; otherwise its owner is "none" and the letter leaves it out. An aspect between two of Uranus, Neptune and Pluto is generational and excludes almost no one: its owner is "none".

{
  "frame": "tropical",
  "centralSentence": "…",
  "shape": [{ "structure": "…", "evidence": ["…"] }],
  "themes": [{ "id": "…", "title": "…", "claim": "…", "contrast": "…", "gift": "…", "cost": "…", "image": "…", "evidence": ["…"] }],
  "aspectLedger": [{ "aspect": "Moon trine Mercury", "owner": "<theme id or none>" }]
}`,

  sidereal: `${COMMON}

THIS FRAME: SIDEREAL (Jyotish). The Sidereal part of the reading is organised by its own technique: the Lagna lord as the spine, the house lords, and whether the strongest indications point the same way or tilt. It ends on the current chapter.

Use Jyotish technique only: Jyotish sign status (exalted, moolatrikona, own, friend's, neutral, enemy's, debilitated), neecha bhanga, house lordship from the Lagna, whole-sign graha drishti, same-sign conjunction, nakshatra lord and deity, and the yogas the context lists. Every string in this plan, evidence included, avoids Western aspect names (sextile, square, trine, opposition and the rest), orbs and degree aspects, the words domicile, detriment, fall and peregrine, and Uranus, Neptune and Pluto.

centralSentence: one plain sentence the whole Sidereal part is a variation on.

lagnaLord: the planet that rules the Lagna sign; its condition (sign status, house, what it receives and casts) and what it carries through the reading, with evidence. With the birth time unknown there is no Lagna, and lagnaLord is null.

themes: built from the technique above. The Lagna lord and the house lords are the spine they hang from.

indications: whether the strongest indications point the same way ("same") or tilt ("tilt"); "toward" says which way they tilt and is empty when they point the same way; "summary" is one sentence; evidence.

nakshatraImage: one nakshatra, the Moon's or the Lagna's, used as a source of imagery. "of" is "Moon" or "Lagna". With the birth time unknown, nakshatraImage is null.

chapter: the current period, read as a chapter. Copy the lords and dates exactly as the ACTIVE VIMSHOTTARI DASHA block gives them ("until" and "from" in the same YYYY-MM form). For each lord give its natal condition, the houses it rules from the Lagna ("rules", a list of house numbers, empty for Rahu and Ketu), and the house it occupies ("occupies", a number). "foreground" says what the period brings to the foreground of the life the chart describes, in the present tense, naming no event and making no forecast. "question" is the question the sub-period asks. When the context holds no ACTIVE VIMSHOTTARI DASHA block, chapter is null.

{
  "frame": "sidereal",
  "centralSentence": "…",
  "lagnaLord": { "lord": "…", "condition": "…", "carries": "…", "evidence": ["…"] },
  "themes": [{ "id": "…", "title": "…", "claim": "…", "contrast": "…", "gift": "…", "cost": "…", "image": "…", "evidence": ["…"] }],
  "indications": { "direction": "same | tilt", "toward": "…", "summary": "…", "evidence": ["…"] },
  "nakshatraImage": { "nakshatra": "…", "of": "Moon | Lagna", "image": "…", "evidence": ["…"] },
  "chapter": {
    "mahadasha":  { "lord": "…", "until": "YYYY-MM", "natalCondition": "…", "rules": [0], "occupies": 0 },
    "antardasha": { "lord": "…", "from": "YYYY-MM", "until": "YYYY-MM", "natalCondition": "…", "rules": [0], "occupies": 0 },
    "foreground": "…",
    "question": "…",
    "evidence": ["…"]
  }
}`,
}

/**
 * The retry turn: the failures of the first reply, named. The failed reply is
 * not included (the pre-flight's rewrite turn works the same way), so the
 * model rebuilds the plan from the context instead of patching a draft.
 */
export function retryClause(failures: string[]): string {
  return `A first plan for this chart failed these checks. Build the plan again from the context, and make sure each of them passes:\n- ${failures.join('\n- ')}\n\nReply with the JSON object only.`
}
