# CLAUDE.md

> **Canonical for:** commands, architecture, API routes, core libs, the reading pipeline (models, gate, cost), tests, deployment — **as they are now**. **Lives elsewhere:** product law → `DOCTRINE.md` (binding; it wins on what the product may say or do); human-facing overview, methodology and accuracy → `README.md`; why each rule exists and what was measured when it landed → `docs/PIPELINE-HISTORY.md`; `AGENTS.md` is a pointer here. See *Docs map*.

**Keep this file to current state** (`claude-md-size.test.ts` fails above 30 KB): it is loaded into every agent session. State what the code does and the constraint an editor must not break, in a sentence or two. How a rule was arrived at, eval numbers and version narrative go in `docs/PIPELINE-HISTORY.md` (append a dated entry) or a comment beside the code. Do not restate the prompt version here (`READING_PROMPT_VERSION`, `lib/reading-cache.ts`).

## Commands

```bash
npm run dev          # Dev server at http://localhost:5000
npm run build        # Production build
npm start            # Production server on port 5000
npm run lint         # ESLint (eslint.config.mjs)
npm run test         # Vitest unit tests (src/lib/__tests__/) — no API calls
npm run test:smoke   # ONE real, billable generation call (needs a real key)
npm run eval         # Batch eval harness over scripts/eval-charts.json — real spend
npm run openers      # Cross-chart opener diversity for one section — real spend
npm run rescore      # Re-score the 20 frozen sections in fixtures/rater-bench/ (evaluator calls only)
npm run rescore -- --audit   # Same bench, deterministic checks only, NO API
npm run letter:plan    # The letter's analysis pass for one chart — real spend
npm run letter:compare # Checks the saved letter in tmp/letter/ (--regenerate rewrites it) — real spend, $3.80 ceiling
```

Requires `.env.local`: `ANTHROPIC_API_KEY=your_key_here`

### Environment

Read in code; grep `process.env` to confirm. Integer vars go through `intEnv` (`lib/env.ts`), which falls back to the default on a non-integer.

| Variable | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | Required. Placeholder values from the docs are rejected as missing. |
| `UPSTASH_REDIS_REST_URL`/`_TOKEN` or `KV_REST_API_URL`/`_TOKEN` | Cache, rate limits, reading thread. In-memory / no-op fallback when absent. |
| `AXIS_LETTER=true` / `NEXT_PUBLIC_AXIS_LETTER=true` | The letter. The first turns on `/api/letter` and `/api/entry` (404 otherwise); the second gives the results page its Chart and Reading tabs. **Set both or neither**; the public one is inlined at build time. Off = the section pipeline. |
| `AXIS_LETTER_RUBRIC=true` / `AXIS_LETTER_REVISE=true` | Add one evaluator call, or one rewrite, per part after delivery. Both off by default. |
| `AXIS_READINGS_ENABLED=false` | Kill switch for all AI reading generation. |
| `AXIS_PAYWALL_ENABLED=true` | Locks every natal section after `FREE_SECTIONS` (`lib/paywall.ts`). Off by default. **No purchase path exists**, so nothing unlocks them. |
| `AXIS_PREFLIGHT_ENABLED=true` | Hot-path deterministic pre-flight. Off by default (it forces buffering). |
| `AXIS_LEAN_RULES=true` | Swaps in `SHARED_RULES_LEAN`. **Experiment only**; never in production without a measurement and a version bump. |
| `AXIS_DAILY_READING_CALL_CAP` / `AXIS_DAILY_SPEND_CEILING_USD` | Global daily model-call cap (default 2000, per Australia/Melbourne day, keyed by `VERCEL_ENV`) and dollar ceiling (whole USD, unset = off). |
| `AXIS_READING_RATE_LIMIT_MAX` | Per-IP limit per 60s on `/api/reading`, `/api/letter` and `/api/entry`, default 20. |
| `AXIS_READING_DAILY_PER_IP` / `_PER_CHART` | Uncached requests per day, defaults 120 / 40; the letter and entries spend the same buckets. |
| `NEXT_PUBLIC_POSTHOG_KEY`/`_HOST` | Analytics; no-op when absent. |

## Architecture

Next.js 16 App Router, TypeScript. Vercel, auto-deploys from `main`.

**Data flow:** `BirthForm` → `/api/geocode` + `/api/timezone` → `/api/calculate` → `DualChartData` → `DossierView`. Letter on: a CHART tab (`FrameShiftWheel` + `ReadoutRail` + `BodyEntryPanel` → `/api/entry`) and a READING tab (`LetterPanel` → `/api/letter`, three parts, sequential). Letter off: the stacked dossier (`ReadingPanel` → `/api/reading`, one request per section, sequential). Synastry: two births → `/api/synastry` → `SynastryAspectsPanel` + `SynastryReadingPanel`.

Page routes: `/` (main app), `/method`, `/guides`, `/sample`, `/synastry`, `/privacy`.

**Sections** (the section pipeline: the natal fallback, and synastry). Tropical: overview (The Shape of Your Chart, from the computed CHART SHAPE block), sun, moon, ascendant, mercury, venus, mars, jupiter_saturn, rahu_ketu · Sidereal: lagna, sun, moon, mercury, venus, mars, jupiter_saturn, rahu_ketu · Synthesis (The Divergence): agree, diverge, tension, closing · Synastry: luminaries, venus_mars, outer_planets, composite_chart, central_dynamic, navigation. A natal reading is 21 sections, read in that order (`NATAL_SECTION_ORDER`); the free tier (`FREE_SECTIONS`) is overview, sun, moon, ascendant.

### API routes

- **`/api/calculate`** (`maxDuration=30`): validates birth data, 30/60s, DST-accurate offset via `Intl.DateTimeFormat`. Pluto comes from JPL Horizons only for births outside 1885–2099 (`plutoNeedsJpl`; inside that span local Meeus agrees with DE440 to ~2″), 5s timeout, Meeus fallback. Returns `DualChartData` with `plutoSource`.
- **`/api/synastry`** (`maxDuration=30`): 20/60s. Two natal charts, inter-aspects, midpoint composite.
- **`/api/geocode`**: two upstreams, both cached 30 days. `mode=suggest` is type-ahead via Photon (`lib/place-suggest.ts`), 90/60s per IP, debounced in `BirthForm`. The default is Nominatim, 30/60s per IP plus one app-wide 1 req/s gate, reached only on Enter or the SEARCH button: **Nominatim forbids autocomplete, so type-ahead must never be routed to it.**
- **`/api/timezone`**: `tz-lookup`, offline. 60/60s.
- **`/api/sky-now`** (GET, no input): the landing wheel's sky, cast for Greenwich on the hour, CDN-cached 1h.
- **`/api/reading`** (`maxDuration=120`): see *The reading pipeline*.
- **`/api/letter`** (`maxDuration=300`) and **`/api/entry`** (`maxDuration=60`), both 404 unless `AXIS_LETTER=true`: see *The letter*.

All routes parse bodies through `lib/request-security.ts` (16 KB cap, content-type check) and birth data through `lib/birth-data-validation.ts`.

## The reading pipeline

### Request order in `/api/reading`

1. Validate section/planetSection against allow-lists; parse birth data; **recompute the chart server-side**. The only client-supplied position is the Pluto hint (longitude + source), range- and enum-checked, and folded into the cache key so a bad hint can only poison its own row.
   Then the paywall: a locked section returns 402 + `X-Axis-Paywall: locked` **before the thread load and the cache check**, since the cache is keyed on birth data and a hit would serve a paid section to anyone. The free tier must stay a prefix of `NATAL_SECTION_ORDER`. `ReadingPanel` treats the header as an ending: it stops the run and renders the wall.
2. Load the reading thread (earlier sections) — it is part of the cache key.
3. Deterministic notices, no model call: unknown birth time + `ascendant`/`lagna` (`lib/unknown-time-notice.ts`); `agree` when no body holds its sign (`lib/concordance-notice.ts`).
4. Cache check. A hit is free and bypasses every limit.
5. Per-minute IP limit → per-chart daily quota → per-IP daily quota → global daily budget, **in that order** (a source over its own allowance is stopped before it counts against the shared cap). Refusals carry `X-Axis-Quota: chart|ip|global`, fatal for the run (`quotaFailure`). Per-instance without Redis.
6. Build the request with `buildSectionRequest` (`lib/reading-request.ts`, also the eval harness's builder; synastry is assembled inline).
7. Generate, deliver, store in the thread, close the stream, then scan and cache under `after()`.

### Models and request shape

- Generation (and the offline gate's repairs): `claude-opus-5-5` (`MODEL`, `lib/reading-model-config.ts`), `thinking: { type: 'adaptive' }`, `output_config: { effort: 'low' }` (`EFFORT`), except the opening section at `medium` (`outputConfigFor`; the route and the eval builder use it, the gate's repairs do not). Thinking **cannot be disabled** on this model (400). Thinking tokens count against `max_tokens`, so `maxTokensFor(planetSection)` = the prose budget + `THINKING_HEADROOM_TOKENS`; size prose in the prose table, never by trimming the headroom.
- Evaluation (offline only): `claude-sonnet-5-5` (`EVAL_MODEL`), adaptive thinking, effort `medium`, `EVAL_MAX_TOKENS` 4000.
- **Never send `temperature`, `top_p` or `top_k`** — these models return a 400. `thinking: disabled` is likewise a 400 on both the generator and the eval model. `npm run test:smoke` exists because a mocked SDK cannot catch a rejected request shape.
- Prompt caching: system = `[SHARED_RULES, frame prompt]`, both cached; user = one block per earlier section (cache breakpoint on the last) + an uncached tail of chart context, phrases-already-used, section instruction and scene clause. **Only the tail is paid at full price**, so a character cut from a section instruction is worth about ten in `SHARED_RULES`. The real cost term is the reading so far, resent on every later section.

### Delivery

A section **streams** token by token unless something will inspect it before the reader sees it; then it is **buffered**. Buffer ⇔ a check runs — keep the two coupled. The route sends `X-Axis-Delivery: stream|buffered` and `ReadingPanel` shows its "checked before you see it" note only on `buffered`.

- **Pre-flight** (`lib/reading-preflight.ts`, off by default): runs the deterministic checks on the buffered section and regenerates once on a hard finding, serving the attempt with fewer findings (`pickBetter`; ties keep the first). The rewrite turn names the faults, not the failed draft.
- A mid-stream failure cannot be a status code, so the route writes a sentinel (`lib/reading-stream.ts`): `[AXIS_STREAM_ERROR: generation failed]` is retryable, `[AXIS_STREAM_ERROR: unavailable:<code>]` is fatal (billing/auth — an exhausted balance arrives as a **400**, so the message is read, not just the status) and unwinds the whole run.

### What gets cached

**No LLM gate on the live path.** After the stream closes, `after()` runs `cacheScan` (`reading-preflight.ts`): the pre-flight's hard findings plus the doctrine scan. Clean → the first pass is cached for 30 days. A finding → **one** `cache-regen` call naming the faults, cached only if it scans clean; the reader keeps what they saw. Truncated, refused or still-unclean text is never cached. **Cost per uncached section: 1 call, 2 on a finding.** `reading-route-budget.test.ts` pins this.

- **Refusals:** `assertNotRefusal` throws on `stop_reason: "refusal"` at every call site; live, that writes `[AXIS_STREAM_ERROR: refused]` and nothing is threaded or cached. **Timeouts:** every generation call ends by `GENERATION_HARD_DEADLINE_MS`, three SDK retries. **Empty output** throws, so the client gets the retryable sentinel, not a blank section.
- **Spend:** each call's dollar cost (`lib/model-pricing.ts`) feeds a daily counter; `readGlobalDailyBudget` refuses on the call cap or the dollar ceiling.
- **Doctrine scan** (`detectBannedPhrasings`): literal lists (`BANNED_HIERARCHY_PHRASINGS`, `BANNED_RESCUE_PHRASINGS`, `BANNED_META_PHRASINGS`) plus a contextual pass (`contextualHierarchySpans`: ordinary words such as "underneath" only near identity language or a frame name, within `HIERARCHY_PROXIMITY_CHARS` / `HIERARCHY_SYSTEM_PROXIMITY_CHARS`). Keep bare ordinary words out of the literal lists: a false positive costs a regeneration.

### The quality gate — offline only (`lib/reading-quality-gate.ts`)

`gateForCache` (evaluate → surgical doctrine edit or one full repair → re-score) is a **measuring tool** for `npm run eval -- --gate`; `npm run rescore` runs the evaluator on frozen prose. Nothing it returns reaches a reader.

- **Pass rule** (`computePassFromScores`): ten criteria, average ≥ `MIN_PASS_AVERAGE` (3.40) and every criterion ≥ `MIN_INDIVIDUAL` (3). Nine are scored by the evaluator; `length` is computed (`scoreLength` against the chart-scaled band). The evaluator is not told the bar and is not asked for a verdict.
- **Deterministic clamps, before the pass rule and again on the re-score:** banned opener → `specificity`; antithesis density and `hard` rule-scan findings → `voice_quality`; `hard` fact finding → `chart_evidence`; rescue phrasing → `contradiction_handling`.
- `doctrineRepairTargets` takes its contextual hits from `contextualHierarchySpans`, the scan's own implementation; do not give it a second copy of the window.

**Known state, measured — read before trusting a score:**

- The evaluator awarded no 5s on the frozen rater bench under three rubrics; treat it as a 2–4 scale.
- It has not been validated against a human rating. The one human reading on record (2026-11-10) contradicted it on sentence length, hence PART 4's FINISH EVERY THOUGHT. **Do not re-add a sentence-length target without a human reading.**

### Logs

One greppable line each: `[AXIS_USAGE]` (every model call: tokens, cache read/write, stop reason, `ms`), `[AXIS_CACHE]` (what the cache kept, and why), `[AXIS_GATE]` (eval runs only), `[AXIS_LEN]` (generated words vs band), `[AXIS_LETTER_CHECK]` (the letter's findings by count and pattern, and whether it cached), `[AXIS_RULES]`, `[AXIS_FACTS]`, `[AXIS_PREFLIGHT]`, `[AXIS_QUOTA]`, `[AXIS_PAYWALL]`, `[AXIS_GEN_FAIL]`, `[AXIS_DOCTRINE_UNCACHED]`.

## The letter (`/api/letter`, `lib/letter/`)

The natal reading when `AXIS_LETTER` is on (DOCTRINE: THE READING AS ONE DOCUMENT): three parts (`tropical`, `sidereal`, `divergence`), about 7,500 words (`LETTER_PART_TARGET_WORDS`, ±10%), one request per part in that order. A missing prior part is a 409.

- **Plan** (`plan.ts`): Tropical and Sidereal each get one call (`medium`) returning 3–4 themes, evidence and an aspect ledger. Its context is the frame's facts minus the section pipeline's stock glosses (`context-filter.ts`), plus sect for Tropical (`sect.ts`). `validatePlan` rejects evidence not in it; a moderate or wide aspect may go unused (owner `none`). Cached 30 days. Divergence: `buildDivergencePlan`.
- **Writer** (`write.ts`): `MODEL`, adaptive thinking, `EFFORT`, streamed. It gets `LETTER_STYLE_BRIEF` (at most 600 words, **positive instruction only**), two worked examples, the plan (`planForWriter`), the facts block (with sect, Tropical) and the reader's age. **Never `SHARED_RULES` or the rubric** (tested; the rubric lives only in `critique.ts`). Prompt rule 2 applies to the brief and examples.
- **Checking** runs in `after()`, deterministic only (`critique.ts`: working leaks, banned phrasings, gendered pronoun, length, a re-derived aspect, a shared house as agreement, a boundary qualifier). The reader keeps the first pass; it is cached 30 days unless truncated or carrying a doctrine finding (`isDoctrineFinding`). A habitual "you'll" is rewritten on the stream (`tense-repair.ts`), so reader, thread and cache agree.
- **Guards** are `/api/reading`'s, in its order and buckets; a counting client reserves and prices every call. An uncached letter is 2 plans + 3 writes; a cache hit is free and bypasses every limit. Same failure sentinels. The paywall locks the whole letter. `thread.ts` holds earlier parts 24h, bound to the chart, dasha and both versions.
- **Versions:** bump `LETTER_WRITER_VERSION` on any change to the writer's inputs and `LETTER_PROMPT_VERSION` on the plan prompt, shapes or validation.
- **`/api/entry`** (`lib/entries/`): on a tap, a Tropical and a Sidereal account of one body (Ascendant, Sun to Saturn, the nodes), about 180 words each, one call, cached 30 days (`ENTRY_PROMPT_VERSION`). The Chart tab is the only place technique is shown (NO SHOWN WORKING). No houses or lordships with an unknown birth time.

## Prompts (`lib/prompts.ts`)

The section pipeline's `SHARED_RULES` (cached) is a persona, THE VOICE, five numbered PRIORITIES, then eight PARTs: 1 THE SCENE REQUIREMENT (with `SCENE_EXEMPLAR` inside `<worked_example>`), 2 EVIDENCE, 3 HONESTY, 4 VOICE, 5 PROSE FAILURE MODES, 6 ONE CONTINUOUS READING, 7 DEPTH AND LENGTH, 8 FORMATTING, then the AXIS INTERPRETIVE STANCES appendix. Precedence follows the PRIORITY numbers, not the PART numbers. Frame prompts (`TROPICAL_`/`SIDEREAL_`/`SYNTHESIS_`/`SYNASTRY_SYSTEM_PROMPT`) carry only what is specific to the frame. The letter writes from `lib/letter/brief.ts` instead.

**Rules for editing prompts.** Each was learned by breaking it (`docs/PIPELINE-HISTORY.md`).

1. **Bump `READING_PROMPT_VERSION`** after any change to prompt text or context format. `SYNASTRY_PROMPT_REVISION` invalidates synastry rows only.
2. **The prompt must not demonstrate what it bans.** Example outranks rule on this model. Rule prose is written in the register it requires (second person, present tense) and does not use the capped antithesis construction or a `BANNED_META_PHRASINGS` collocation — in the frame prompts, section instructions and scene clauses as well as `SHARED_RULES`. Tests enforce it.
3. **Banned-phrase lists stay out of the generation prompt.** They are exported for the gate and the scans only; the prompt states the general form and a positive example.
4. **`SCENE_EXEMPLAR` obeys every rule it teaches** (zero rule-scan findings, in band) and its chart is not an eval chart. `EXEMPLAR_PLACEMENTS` in `reading-fact-check.ts` pins its placements for the bleed check — update both together.
5. **Never read `SECTION_INSTRUCTIONS` directly.** Use `renderSectionInstruction`: it substitutes the chart's length band, appends `UNKNOWN_TIME_CLAUSE` for a natal section with no birth time, and ends on `TENSE_CLAUSE` (the habitual "you'll" is a hard prediction finding).
6. **Nothing per-section goes in `SHARED_RULES`** — it must be byte-identical across a reading or the cache is lost.
7. **Section instructions cite PARTs by name**; rename a PART and rename the citations (`SHARED_RULES_LEAN` is sliced on the same headings).
8. **An opener mode names a chart quantity to look up, never a thing to invent.** `OPENER_MODES`/`CLOSER_MODES` are keyed by frame and planet.
9. **No sign-boundary rule.** `DOCTRINE.md` deregistered cusps; a test and `scripts/verify-state.sh` fail if one returns.
10. **Synastry is second person plural**; every other section, The Divergence included, addresses the reader as "you".
11. **A worked example transmits form, not the hardest thing in it.** An example added to fix `specificity` failed twice.
12. When a prompt rule changes, update the matching skill in `.claude/skills/` in the same PR.

**Scene expectation** (`lib/scene-expectation.ts`): PART 1's moment is required only where the evidence names a trigger. `sceneExpectation` returns `yes` (Tropical with an aspect; Sidereal with a drishti received; synastry), `no` (nothing to build one from; `agree` always) or `divergence` (the other Divergence sections). The generator gets it as `sceneClause` in the uncached tail, the evaluator as `scene_expected`.

**Length bands.** `SECTION_WORD_BANDS` is the one table (target, full-marks band, hard cap per class); the prompt's length clause and the gate's `length` score both read it. Edit the table, not the prompt. Aspect-driven bands scale with the chart's aspect count (`scaleBand`; target, floor and ceiling all move). `agree` and `diverge` scale on plan evidence instead (`scaleBandByEvidence`), in both directions, capped upward; an empty allocation uses `EMPTY_PLAN_BAND`. Synastry bands never scale. Under the floor is a hard fail; over the ceiling costs marks and hard-fails only on runaway length. `countAspectsInContext` parses the `ASPECTS (tightest first):` format — reword it and every scaled band silently zeroes (`aspect-count-coupling.test.ts`).

## Core libs

- **`astro-calc.ts`**: VSOP87B planets, ELP2000 Moon, Meeus Ch.37 Pluto, true node, Lahiri ayanamsa (`lib/ayanamsa.ts`, client-safe), Whole Sign houses. **Planets are evaluated in TT (ΔT added), angles in UT.** Polar Ascendant: the eastern horizon point (`polarAscendant`). Pluto is J2000-frame: subtract Earth's `position2000()` and precess only the result. Exports `calculateDualChart(BirthData, overrides?)`.
- **`interpretation-engine.ts`**: derives the facts and formats the context block every section is written from.
  - The opening section gets `formatChartShapeBlock` (ruler chain, dispositor endings, receptions, angular planets, stelliums, balance, tight and close aspects). Its aspect header is deliberately not `ASPECTS (tightest first):`, so the opening band is never aspect-scaled. No houses, angles or ruler chain with an unknown birth time.
  - Tropical blocks carry Western aspects with orb classes (tight ≤2°, close ≤4°, moderate ≤6°, wide >6°), `NEAR STATION` flags and Ascendant aspects at a 5° orb.
  - Sidereal blocks carry Jyotish evidence only (`frameDignityLabel`, `lib/jyotish-status.ts`): sign status, lordships, drishti and same-sign conjunction, neecha bhanga, yogas, nakshatra lord and deity, `FRAME SHIFT`. **No Western dignity, degree aspects or outer planets in the Sidereal frame.** A matching house number is labelled arithmetic.
  - `buildDivergencePlan` is the *only* evidence The Divergence receives: seven planets and the nodes, each held sign one `SIGN HELD` entry, each relationship labelled with its one frame. Divergences are ranked in code (condition by `conditionTier`), max 4 in depth, the rest named in one clause. `SIGN_RULERS_VEDIC` equals the traditional rulers, so a changed ruler is never independent evidence.
  - **Unknown birth time:** no dasha, Lagna-derived yogas or lordships; a body that changes sign during the day is `SIGN UNCERTAIN` (`lib/sign-range.ts`) and left out of the plan.
  - The dasha block marks a `⚠ TRANSITION` within 60 days of a boundary.
  - `computeVimshottariTimeline` gives the Chart tab's timeline (`components/DashaTimeline.tsx`, DOCTRINE *DASHA TIMELINE*): the nine mahadashas from birth and the current mahadasha's antardashas, months only, no prose, no model call. It shares `dashaCycle` with `computeVimshottariDasha`, so its "now" is the reading's period.
- **`synastry-calc.ts`**: inter-aspects and composite. With either birth time unknown it withholds that person's angles and houses and the composite's. Built by `buildSynastryDataServer`.
- **`reading-request.ts`**: `buildSectionRequest`, the single assembly of a natal request.
- **`reading-thread.ts`** + **`reading-order.ts`**: the server holds the text of every section the reader has read (Redis, 24h, bound to the chart) and sends it ahead of each later section. Stored **before** the stream closes, because the client requests the next at once. `priorDigest` — in the cache key — digests **which** sections preceded this one, not their text. `phrasesAlreadyUsed`/`overusedTics` name the refrains the next section must not reuse. Synastry is not threaded.
- **`reading-cache.ts`**: Upstash, 30-day TTL. The key carries birth data, section, prompt version, prior digest, `plutoSource` and Pluto longitude (0.01°), and for Sidereal/Divergence the current dasha period.
- **`reading-rule-scan.ts`**: deterministic scan for stated rules that are string facts (prescription, prediction, spelling, bullets, register drift, antithesis density, smoke-detector terms; frame rules in `reading-frame-scan.ts`). Severities `hard` / `doctrine` (candidates only — THE LAW decides) / `soft`. `register-drift` needs `{ frame }` and fails closed. **False positives are the design constraint**: matches are scoped to second-person constructions and exclude relative and subordinate clauses.
- **`reading-fact-check.ts`**: `unstated-degree`, `exemplar-bleed`, `uncertain-sign-asserted`, `count-claim` (hard), `unsupported-closeness` (soft). Checks against the context the model was given; it cannot judge interpretation.
- **`route-rate-limiter.ts`**: Redis fixed-window limiter (atomic Lua), daily quotas, the global budget. IPv6 is bucketed by /64.
- **`readout.ts`**: the single source of per-body positions for the wheel, the rail and the placement cards. Omits angles and houses when the birth time is unknown; an unfixed sign shows as both (`signUncertain`, server-set).

## React components

- **`BirthForm.tsx`**: geocode search, `birthTimeUnknown` toggle, AM/PM → 24h.
- **`DossierView.tsx`** (`app/page.tsx` renders it): `DossierHeader` → `FrameControl` → `FrameShiftWheel` + `ReadoutRail` → the reading → actions row; frame and selection are page state. Letter on, CHART opens first and the zodiac turns once (`ROTATION_DELAY_MS`); READING mounts `LetterPanel` the first time it opens and **keeps it mounted**, so the print carries it. Selecting a body opens `BodyEntryPanel`.
- **`LetterPanel.tsx`**: the three parts in order, one retry each, stopping at the first failure; a quota or fatal sentinel ends the run. `PART_TIMEOUT_MS` must stay above the route's `maxDuration`. The Divergence ends with a link back to the chart. Done paragraphs carry THAT'S ME / NOT ME marks (`lib/letter-marks.ts`) when analytics is on.
- **`ReadingPanel.tsx`** (letter off): sequential fetch per section with one retry; `SECTION_TIMEOUT_MS` must stay above the route's `maxDuration`. The prose is **stacked in reading order** (PART 1 Tropical, PART 2 Sidereal, collapsed by default, PART 3 The Divergence), each part written assuming the earlier ones were read. **PART 2 is always in the DOM and collapsed with CSS**, never `hidden` or a conditional render: SAVE DOSSIER · PDF is `window.print()`, and anything absent from the DOM is absent from it.
- **`FrameShiftWheel.tsx`**, **`ReadoutRail.tsx`**: the instrument and the both-frames readout; no angles or houses with an unknown birth time. Close glyphs are fanned apart (`lib/wheel-layout.ts`); the pointer line marks the true longitude.
- **Print** (SAVE DOSSIER · PDF, DOCTRINE *PRINT SURFACE*): `globals.css` `@media print` keeps the screen theme, backgrounds forced. Wheel paint is inline-CSS tokens via `mk()`, never SVG attributes (`var()` there is unreliable). Verify by rendering a PDF.
- **`SynastryReadingPanel.tsx`**, **`SynastryAspectsPanel.tsx`**, chrome (`SiteHeader`, `SiteFooter`, `Starfield`, `ComputationInterstitial`), landing (`HeroWheel`, `landing/PreviewLanding`).

## Tests

`npm test` runs everything in `src/lib/__tests__/` with the SDK mocked. Files worth knowing before you edit:

| Editing | Run / read |
|---|---|
| Prompts | `reading-review-fixes`, `prompt-self-consistency`, `prompts-length-wiring`, `divergence-prompts`, `scene-expectation`, `chart-shape` |
| The gate (offline) | `reading-quality-gate` (incl. *scale reachability*), `gate-for-cache` (its own file so the SDK mock cannot leak) |
| The letter | `letter-write`, `letter-brief`, `letter-critique`, `letter-route-revise`, `letter-tense-repair`, `letter-dossier-view`, `letter-rollback` (the flag off restores the stacked dossier), `entry-route` |
| The route | `reading-route-budget`, `-quota`, `-thread`, `-preflight`, `eval-harness-parity`, `paywall` |
| Scans | `reading-rule-scan`, `reading-fact-check`, `reading-preflight`, `audit-2026-12-*` — false-positive controls are first-class cases |
| Calculation | `astro-calc` (pinned to JPL reference values), `pluto-source`, `interpretation-engine`, `synastry-calc`, `tz`, `readout` |
| Security / limits | `security-hardening`, `api-routes`, `route-rate-limiter`, `place-suggest` |

Fixtures that include prose must contain a second-person sentence, or `register-drift` fires on every one.

Outside vitest: `scripts/verify-state.sh` (greps `main` for ratified rulings; do not rename the `DOCTRINE.md` headings it looks for) and `scripts/verify-thesis.sh` (scans hand-authored copy for resolution-by-hierarchy). `.github/workflows/smoke.yml` is manual-only.

**Measuring a change.** Rubric → `npm run rescore -- --repeats=2` (noise floor ~0.2 per criterion; the prose is frozen, so movement is the evaluator). Section prompt → `npm run eval -- --gate --charts=control-chicago-1987` (about $2; `--through=tropical` for Tropical only). Opener → `npm run openers`. Letter → `npm run letter:compare`. One change per run.

## Docs map

One fact, one home.

| File | Canonical for |
|---|---|
| `CLAUDE.md` | How the code works now (this file); hosts the `next dev` agent-rules block |
| `docs/PIPELINE-HISTORY.md` | Why each rule, clamp and band exists; dated measurements. Not loaded by default |
| `DOCTRINE.md` | Product law. Binding sections end at its *SUPERSEDED / NON-BINDING DRAFTS* appendix; only Kay ratifies law |
| `README.md` | What AXIS is, methodology, accuracy, design tokens, setup |
| `AUDIT.md`, `BENCHMARK.md`, `docs/PROMPT-REVIEW-*.md` | Dated snapshots |
| `DESIGN.md` | Design direction |

`AGENTS.md` is a stub, never a symlink (Windows checkouts break it) or a copy (drifts). The `nextjs-agent-rules` block stays **only** in this file; keep its markers out of `AGENTS.md` or `next dev` will write the block there instead.

## Project skills

`.claude/skills/axis-output-quality/` and `.claude/skills/tropical-sidereal-framework/` summarise the shipped prompts for reading-copy work and defer to `src/lib/prompts.ts`.

## Deployment

Set `ANTHROPIC_API_KEY` in the project's Environment Variables. `maxDuration` is an `export const` in each route file.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
