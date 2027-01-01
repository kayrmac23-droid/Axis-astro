# Main Reading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A main reading of nine entries, one per planet, each describing what the planet's Tropical and Sidereal placements do together in the person.

**Architecture:** Code builds a list of facts per planet from both charts. One model call turns the facts into a plan, and a second streams the prose. It runs through `POST /api/letter` with `part: "main"`, behind its own flag, and shows in the Reading tab. Today's letter is unchanged while the flag is off.

**Tech Stack:** Next.js 16 App Router, TypeScript, Anthropic SDK, Upstash Redis, vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-main-reading-design.md`

## Global Constraints

- New code lives in `src/lib/main-reading/`. No change to `src/lib/letter/brief.ts`, `examples.ts`, `plan.ts` or `write.ts`.
- Bodies, in order: `asc, sun, moon, mercury, venus, mars, jupiter, saturn, rahu`. Display names: Rising sign, Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, North node.
- Model settings come from `reading-model-config.ts` and the letter (`MODEL`, `THINKING`, effort `medium`). Never send `temperature`, `top_p` or `top_k`.
- Words per entry: 400 for the three most divergent, 340 for the others, 200 where the sign is the same in both charts.
- The brief is positive instruction only, at most 600 words, and quotes nothing it bans.
- Flag: `NEXT_PUBLIC_AXIS_MAIN_READING=true`, off by default, on top of `AXIS_LETTER` and `NEXT_PUBLIC_AXIS_LETTER`.
- The Sidereal chart uses no outer planets, no degree aspects and no Western dignity.
- `CLAUDE.md` must stay under 30,000 bytes. It is at 29,967, so cut before adding.
- Before each commit: `npx vitest run`, `npm run lint`, `npx tsc --noEmit`.

## Review Focus

1. **No birth time.** No Rising sign entry, no house or house ruler anywhere, and a planet whose sign isn't fixed has no entry. (Tasks 1, 6)
2. **The same sign in both charts.** The heading still lists both, and the entry is short and never claims agreement. (Tasks 1, 4)
3. **The stream breaks halfway.** Finished entries stay on screen, the error marker never shows, and RETRY works. (Task 6)
4. **The writer varies its headings** ("### Moon", "## Ascendant", "## Rahu"). Prose still lands under the right planet. (Task 4)
5. **The flag is on but the letter is off.** The page falls back to the section reading, and the route refuses `part: "main"`. (Tasks 5, 6)

---

### Task 1: The facts

**Files:** Create `src/lib/main-reading/facts.ts`. Modify `src/lib/interpretation-engine.ts` (export `computeAspects` and its `Aspect` type). Test `src/lib/__tests__/main-reading-facts.test.ts`.

**Interfaces — Produces:**

```ts
export const MAIN_BODIES = ['asc','sun','moon','mercury','venus','mars','jupiter','saturn','rahu'] as const
export type MainBody = typeof MAIN_BODIES[number]
export const MAIN_BODY_NAME: Record<MainBody, string>
export type FactFrame = 'tropical' | 'sidereal'
export type FactKind = 'sign' | 'house' | 'condition' | 'ruler' | 'rules' | 'aspect' | 'conjunction' | 'drishti'
export interface Fact {
  id: string            // "moon.t.sign", "moon.t.opposition-uranus", "mercury.s.drishti-saturn"
  body: MainBody; frame: FactFrame; kind: FactKind
  text: string          // one plain line, no orb figure, no house meaning
  names: string[]       // planets, signs and "Nth house" the line contains
  pair?: string         // relationships: frame + both bodies sorted, e.g. "tropical:Moon|Uranus"
}
export interface BodyFacts { body: MainBody; signs: { tropical: string; sidereal: string }; held: boolean; facts: Fact[]; targetWords: number }
export function mainReadingFacts(chart: DualChartData): BodyFacts[]
export function omittedBodies(chart: DualChartData): MainBody[]   // sign not fixed without a birth time
```

Order each body's aspects closest first, and leave out any wider than 6°. `rules` gives house lordships, and says so when the planet rules the rising sign. `ruler` names the planet's ruler and that ruler's sign, because the Sun example uses it. `targetWords` ranks the planets that change sign by `buildDivergencePlan(chart).candidates`, reading `Ascendant` as `asc` and `Rahu` as `rahu`.

- [ ] **Step 1: Write the failing tests**, on `EXAMPLE_BIRTH` (`src/lib/letter/examples.ts`):

```ts
const by = (b: MainBody) => mainReadingFacts(chart).find(x => x.body === b)!
expect(mainReadingFacts(chart).map(x => x.body)).toEqual([...MAIN_BODIES])
expect(by('moon').signs).toEqual({ tropical: 'Cancer', sidereal: 'Gemini' })
expect(by('moon').facts.map(f => f.id)).toEqual(expect.arrayContaining(
  ['moon.t.sign', 'moon.s.sign', 'moon.t.opposition-uranus', 'moon.t.opposition-neptune', 'moon.t.trine-pluto', 'moon.s.conjunction-ketu']))
expect(by('mercury').facts.map(f => f.id)).toEqual(expect.arrayContaining(['mercury.t.sextile-saturn', 'mercury.s.drishti-saturn']))
expect(by('sun').held).toBe(true)
expect(by('sun').targetWords).toBe(200)
expect(by('moon').targetWords).toBe(400)
expect(by('mercury').targetWords).toBe(340)
// The Sidereal chart names no outer planet and no Western dignity.
for (const f of mainReadingFacts(chart).flatMap(b => b.facts).filter(f => f.frame === 'sidereal'))
  expect(f.text).not.toMatch(/Uranus|Neptune|Pluto|domicile|detriment|peregrine/i)
for (const f of mainReadingFacts(chart).flatMap(b => b.facts)) expect(f.text).not.toMatch(/\d°|\borb\b/i)
```

  And with no birth time (`birthTimeUnknown: true`): no `asc`, no fact of kind `house` or `rules`, and with `signUncertain` set for the Moon, `omittedBodies` is `['moon']` and `moon` has no entry.
- [ ] **Step 2:** Run `npx vitest run src/lib/__tests__/main-reading-facts.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `facts.ts` from `computeAspects`, `computeAscendantAspects`, `drishtiHouses`, `frameDignityLabel`, `jyotishSignStatus`, `dispositorChain` and `lordshipsOf`.
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit: "Main reading: per-planet facts from both charts".

### Task 2: The brief and the examples

**Files:** Create `src/lib/main-reading/brief.ts`, `src/lib/main-reading/examples.ts`. Test `src/lib/__tests__/main-reading-brief.test.ts`.

**Interfaces — Produces:** `MAIN_BRIEF: string` · `MAIN_EXAMPLES: Array<{ body: MainBody; text: string; facts: string[] }>` (fact ids from Task 1) · `MAIN_EXAMPLES_BLOCK: string` (wrapped in `<worked_examples>`, ending with the letter's note that the reader's facts come only from their own chart).

- [ ] **Step 1: Write the failing tests.** Copy the constraints in `letter-brief.test.ts` (600 words, no negation, no scan findings). Then for each example:

```ts
for (const ex of MAIN_EXAMPLES) {
  const body = mainReadingFacts(chart).find(b => b.body === ex.body)!
  for (const id of ex.facts) expect(body.facts.map(f => f.id)).toContain(id)
  expect(detectBannedPhrasings(ex.text)).toEqual([])
  expect(detectRescuePhrasings(ex.text)).toEqual([])
  expect(detectWorkingLeaks(ex.text)).toEqual([])
  expect(detectSensitiveClaims(ex.text)).toEqual([])
  expect(Math.abs(countWords(ex.text) - body.targetWords) / body.targetWords).toBeLessThanOrEqual(0.15)
}
```

- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Copy the brief and the four examples from the spec, word for word. Set each `facts` list from its *Rests on* line.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Commit: "Main reading: brief and worked examples".

### Task 3: The plan

**Files:** Create `src/lib/main-reading/plan-prompt.ts`, `src/lib/main-reading/plan.ts`. Test `src/lib/__tests__/main-reading-plan.test.ts`.

**Interfaces — Consumes:** `mainReadingFacts`, `BodyFacts`; `extractJson` (`letter/plan.ts`); `readerAge` (`letter/sect.ts`). **Produces:**

```ts
export const MAIN_READING_VERSION = 'main-v1'   // in both cache keys; bump on any prompt, fact or check change
export interface MainPoint { claim: string; daily: string; facts: string[] }
export interface MainEntryPlan { body: MainBody; together: string; points: MainPoint[]; strength: string | null; cost: string | null; test: string }
export interface MainPlan { entries: MainEntryPlan[] }
export function validateMainPlan(raw: unknown, facts: BodyFacts[]): string[]   // [] = valid; each failure in plain words
export function mainPlanCacheKey(chart: DualChartData): string                  // birth data, Pluto source and longitude, version; no dasha
export async function buildMainPlan(chart: DualChartData, o?: { client?: Anthropic; now?: number }): Promise<MainPlan>
```

The prompt gives the task, the JSON shape, and these rules: work out what the two placements do together before writing any point; pair evidence from both charts wherever both bear on a point; give a pattern several planets share to the planet with the stronger evidence; never treat a match as proof; describe temperament in the present, never events (SENSITIVE SUBJECTS). The user turn is the facts with their ids, then the reader's age.

- [ ] **Step 1: Write the failing tests** for `validateMainPlan`. A valid plan fixture returns `[]`. One test each for: a missing planet; an unknown fact id; a fact belonging to another planet; one `pair` used by two planets; an entry with fewer than two facts beyond `kind: 'sign'`; an entry with no point resting on both charts; 3–5 points (2–3 where `held`). For `buildMainPlan` with a mocked client: an invalid first reply makes a second call that names the faults and leaves out the failed reply; a second failure throws; a cached plan makes no call and is validated again.
- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement, following `buildLetterPlan`'s request shape (`LETTER_PLAN_MAX_TOKENS`, usage log label `main-plan`, `assertNotRefusal`). The 30-day cache uses `getCachedReading` and `setCachedReading`.
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5:** Commit: "Main reading: one plan from both charts".

### Task 4: The writer and the checks

**Files:** Create `src/lib/main-reading/entries.ts`, `write.ts`, `check.ts`. Test `src/lib/__tests__/main-reading-write.test.ts`, `main-reading-check.test.ts`.

**Interfaces — Produces:**

```ts
// entries.ts — pure and client-safe
export interface EntryText { body: MainBody; paragraphs: string[] }
export function splitEntries(text: string): EntryText[]          // accepts #–###, "Ascendant", "Rahu", "North Node (Rahu)"
export function mainHeading(name: string, tropicalSign: string, siderealSign: string): string   // "Moon: Cancer (Tropical), Gemini (Sidereal)"
// write.ts
export function mainWriterBlocks(facts: BodyFacts[], plan: MainPlan): Anthropic.TextBlockParam[]
export async function writeMainReading(chart: DualChartData, o: { client?: Anthropic; now?: number; onText?: (d: string) => void; onPlan?: (p: MainPlan) => void }): Promise<{ text: string; stopReason: string | null; truncated: boolean }>
// check.ts
export type MainCheck = 'banned-phrasing' | 'sensitive-subject' | 'gendered-pronoun' | 'matching-house' | 'unknown-time'
  | 'chart-by-chart' | 'wrong-placement' | 'staged-scene' | 'missing-entry' | 'future-habitual' | 'length' | 'same-opening'
export interface MainFinding { check: MainCheck; body?: MainBody; detail: string }
export function checkMainReading(text: string, facts: BodyFacts[], o: { timeKnown: boolean }): MainFinding[]
export function mainCacheable(f: MainFinding[]): boolean          // false on any check but future-habitual, length, same-opening
```

- [ ] **Step 1: Write the failing check tests.** The four examples, assembled under their headings, return no finding except `missing-entry` for the other five planets. Then:
  - `chart-by-chart` fires on the Moon sample Kay turned down (below). A paragraph belongs to a chart when it names that chart, or that chart's sign for the planet where the signs differ. It fires on neighbouring paragraphs that each belong to one chart, a different one each, and on a paragraph where more than half the sentences name a placement.
  - `wrong-placement` fires on "Your Moon is in Leo" in the Moon entry.
  - `staged-scene` fires on: `"Are you free on Friday?" she asks.`, `By lunchtime you've changed your mind.`, `Three days later you ring back.`, `A friend cancels dinner and you say it's fine.` It does not fire on `someone wants an opinion with no warning`, or on any file in `fixtures/rater-bench/`.
  - `matching-house` fires on "in the 3rd house in both charts, which confirms it".

  The Moon sample Kay turned down, as the fixture:

  > Your Moon is in Cancer, its own sign, so looking after people comes naturally to you. In the 3rd house you do it by talking: you check in often, and you remember what someone told you last time. Uranus and Neptune sit opposite it, so you also go quiet on the same people, often abruptly, once you've taken on too much of what they feel.
  >
  > In the Sidereal chart your Moon is in Gemini with Ketu. You settle yourself by talking things through, and you lose interest once you've understood them, sometimes before the other person has finished.

- [ ] **Step 2: Write the failing writer tests.** The system block is `MAIN_BRIEF` and the examples, cached, with no `SHARED_RULES`. The user blocks hold the plan without `test`, the facts it cites, and each entry's word count, with the task last. With a mocked stream, `onText` receives the same text that is returned, "you'll" is already in the present, an empty reply throws, and a refusal throws `ModelRefusalError`.
- [ ] **Step 3:** Run both. Expected: FAIL, modules not found.
- [ ] **Step 4:** Implement. Reuse `repairFutureHabitual`, `futureHabitualRepairer`, `sharedHouseSentences`, `unknownTimeSentences`, `detectBannedPhrasings` and `detectSensitiveClaims`. Token budget: twice the total target words, plus `LETTER_THINKING_HEADROOM_TOKENS`.
- [ ] **Step 5:** Run both. Expected: PASS.
- [ ] **Step 6:** Commit: "Main reading: writer and deterministic checks".

### Task 5: The route

**Files:** Create `src/lib/letter/route-guards.ts`. Modify `src/app/api/letter/route.ts`, `src/lib/letter-flag.ts`, `src/lib/letter/cache.ts`. Test `src/lib/__tests__/main-reading-route.test.ts`.

**Interfaces — Produces:** `mainReadingEnabled(env?: LetterClientEnv): boolean` in `letter-flag.ts`, true only when the letter flag is on too · `mainReadingCacheKey(chart: DualChartData): string` · `limitGeneration(req: NextRequest, birth: BirthData, label: string): Promise<NextResponse | null>`, the rate limit, both quotas and the budget, moved out of the route unchanged · `countingClient(base: Anthropic, startedAt: number, records: Promise<void>[]): Anthropic`, moved the same way.

- [ ] **Step 1:** Move the two pieces and run the existing suite. Expected: PASS with no test edited. Commit: "Letter route: share its limits and counting client".
- [ ] **Step 2: Write the failing tests** for `part: "main"`: 400 `Invalid part` with the flag off; 404 with `AXIS_LETTER` off; a 200 stream with no earlier part stored; still served with `AXIS_PAYWALL_ENABLED=true`, while `part: "tropical"` still returns 402; a cache hit makes no model call and spends no quota; a clean reading is cached and one with a `staged-scene` finding is not; the headers carry `X-Axis-Writer: main-v1` and `X-Axis-Target-Words`; a model failure writes the existing error marker.
- [ ] **Step 3:** Run it. Expected: FAIL.
- [ ] **Step 4:** Add the `main` branch. The paywall check runs before the body is read today, so move it to just after `part` is parsed and skip it for `main`. Log one `[AXIS_MAIN_CHECK]` line with the findings and whether it was cached.
- [ ] **Step 5:** Run the full suite. Expected: PASS.
- [ ] **Step 6:** Commit: "Letter route: serve the main reading behind its flag".

### Task 6: The Reading tab

**Files:** Create `src/components/MainReadingPanel.tsx`, `MainReadingPanel.module.css`, `src/lib/letter-fetch.ts`. Modify `src/components/LetterPanel.tsx`, `src/components/DossierView.tsx`, `src/app/page.tsx`, `src/lib/letter-marks.ts` (add `'main'` to `MarkPart`). Test `src/lib/__tests__/main-reading-panel.test.ts`.

**Interfaces — Consumes:** `splitEntries`, `mainHeading`, `MAIN_BODIES`, `ReadoutRow`. **Produces:** `fetchLetterPart(input: { birthData: BirthData; part: string; onText: (t: string) => void; onHeaders: (h: Headers) => void }): Promise<string>`, moved out of `LetterPanel` unchanged · `MainReadingPanel` with `LetterPanel`'s props · `DossierView` prop `mainReading?: boolean`.

- [ ] **Step 1:** Move the fetch loop into `letter-fetch.ts` and run the existing suite. Expected: PASS with no test edited. Commit: "Letter panel: share its fetch loop".
- [ ] **Step 2: Write the failing tests** (`renderToStaticMarkup`, as in `letter-dossier-view.test.ts`), giving the panel its text through an exported `MainReadingView({ rows, text, status, ... })`:
  - All nine headings render with no text, reading exactly `Moon: Cancer (Tropical), Gemini (Sidereal)` for `EXAMPLE_BIRTH`.
  - Prose lands under its own planet when the headings are `### Moon` and `## Rahu`.
  - With no birth time there is no Rising sign heading, a planet with an unfixed sign has no heading, and one line says: "Your birth time is unknown, so this reading leaves out the rising sign and the houses." It adds the planet when one is left out: "The Moon changes sign on your birth day, so it is left out too."
  - With `status: 'failed'` and two finished entries, both stay, RETRY shows, and `AXIS_STREAM_ERROR` appears nowhere.
  - `DossierView` with `mainReading` off renders exactly what it renders today.
- [ ] **Step 3:** Run it. Expected: FAIL.
- [ ] **Step 4:** Implement. Keep the panel mounted once opened, so the PDF carries it. Reuse the letter's surface styles and tokens, its marks, its progress callback and the SEE THE ROTATION link.
- [ ] **Step 5:** Run the full suite. Expected: PASS.
- [ ] **Step 6:** With the model calls mocked, open the results page in Chromium at 1440 and 390 px, with and without a birth time, and save the PDF. Look at each: headings, prose in place, no sideways scroll, all nine entries in the PDF.
- [ ] **Step 7:** Commit: "Reading tab: show the main reading behind its flag".

### Task 7: The law and the docs

**Files:** Modify `DOCTRINE.md`, `CLAUDE.md`, `README.md`, `docs/PIPELINE-HISTORY.md`, `.claude/skills/axis-output-quality/SKILL.md`.

- [ ] **Step 1:** Put the spec's ruling into `DOCTRINE.md`. Move the points it replaces to a new appendix entry, A11, and make the three amendments. Status: "implemented behind `NEXT_PUBLIC_AXIS_MAIN_READING`, not measured against the model".
- [ ] **Step 2:** `CLAUDE.md`: add the flag, `[AXIS_MAIN_CHECK]` and a short *Main reading* section. Cut at least as many bytes elsewhere.
- [ ] **Step 3:** `PIPELINE-HISTORY.md`: a dated entry with the audit's findings and why themes were dropped. `README.md`: the flag. The skill: a section on the main reading, and a correction that staged scenes left the section prompts in v10.57 but not the letter's.
- [ ] **Step 4:** Run `npx vitest run`, `bash scripts/verify-state.sh`, `bash scripts/verify-thesis.sh`, `npm run lint` and `npm run build`. Expected: all pass.
- [ ] **Step 5:** Commit: "Doctrine and docs: the main reading".

---

**After the build, not a task:** set the three flags on a Preview deployment and cast three charts: an ordinary one, one with no birth time, and one with several planets in the same sign. Kay reads them before the flag goes on in production.
