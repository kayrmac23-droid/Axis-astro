# Whole-chart synthesis: what the letter's analysis pass is built against

A digest of an external research report on how experienced Western astrologers synthesise a natal chart (8 December 2026, 13 pages, practitioner sources: Demetra George, Chris Brennan, Deborah Houlding, Stephen Arroyo, Liz Greene and Alois Treindl, Steven Forrest, Bernadette Brady, Joseph Crane, Tracy Marks; professional codes of the AFA and NCGR). The report is not in the repo. This file records only what AXIS adopts from it and where, so the planning prompt can be checked against its source.

Scope: Western technique only. The report does not cover Jyotish, and nothing here changes the Sidereal frame (DOCTRINE: FRAME TECHNIQUE 4).

## The finding

The defining skill is **selective integration**: decide which factors deserve emphasis, trace how they depend on one another, and explain a small number of substantial themes. More placements, more jargon and more pages do not make a better reading.

## What AXIS adopts, and where

| Principle (report section) | Where it lives |
|---|---|
| Judge a planet three ways, kept separate: how prominent it is, what condition it is in, what it is responsible for in this chart (§5) | `analysis-prompt.ts`, WEIGHT |
| Several descriptions of one feature are one testimony, not several (§11) | `analysis-prompt.ts`, WEIGHT |
| Keep supporting and straining testimony side by side (§8) | `analysis-prompt.ts`, WEIGHT; `brief.ts`, a theme's close |
| Two to four organising themes; completeness is not centrality (§10, §12) | `validate-plan.ts`: 3 or 4 themes |
| Identify important planets before scanning every aspect; add a minor factor only if it changes the interpretation (§8) | `validate-plan.ts`: a moderate or wide aspect may be left out (owner `none`) |
| Sect changes the treatment of the luminaries, benefics and malefics; use the real horizon, not the whole-sign house line (§4) | `sect.ts`; the Tropical plan context and writer facts |
| A planet in a condition is not one stock interpretation for everyone (§5); avoid "square = bad, trine = good" (§8) | `context-filter.ts` removes the section pipeline's per-aspect and per-placement stock glosses from the plan's context |
| "Every placement treated equally" and "generic paragraphs joined by transitions" are warning signs (§14) | the brief's shape lines (`brief.ts`, THEMES) |

## Recorded, not yet adopted

- **Timing by time-lord method** (§13): annual profections activate a house and its ruler for the year. This is the Tropical counterpart to the dasha chapter, and DOCTRINE FRAME TECHNIQUE 4 requires its own ruling before it is computed or written.
- **The consultation** (§12): present provisional themes, invite concrete examples and disagreement, then apply what survives. A one-way letter cannot do this; per-paragraph "that's me / not me" marks are the first step toward it.
- **Accountability** (§1, §14): a reader who feels accurately described is not evidence the reading identifies them (the Forer effect). The measure AXIS should use is the share of claims strangers mark true, not the evaluator's score.

## Not adopted

The report's hedged consultation register ("one possible pattern", "might") is written for a spoken session that can be corrected as it goes. The letter keeps the present indicative (`brief.ts`, VOICE), and the report is never sent to the writer (DOCTRINE: THE READING AS ONE DOCUMENT; the brief stays under 600 words).
