# AXIS prompt review: 18 Dec 2026 (letter-v2, letter-writer-v5, entry-v2)

A dated snapshot, like the 29 Nov review. **Nothing here is measured**: this session has no API key. Every recommendation except V1 is a hypothesis for `npm run letter:compare`.

**Status (same day): applied** on `claude/exciting-faraday-pl59rk` as `letter-writer-v6`, `letter-v3` and synastry `s3`; see the 2026-12-18 entry in `docs/PIPELINE-HISTORY.md` for exactly what changed and what stayed open. Applied: V1 (unknown birth time), the tagged writer turn with one cached block per earlier part (A, C3), the conditional part shapes (B), the letter's own Divergence rules and a Divergence evidence block without the repeated rule sentences (C), the brief's house line and tag referents (F), the analysis prompt's null fields, per-pattern working-leak faults, the unknown-time critique check, the rubric's scope, and the synastry patch (E). Not applied: `ENTRY_BRIEF` and its JSON schema (D, outside the six files reviewed), structured outputs for the plan (a request-shape change needs a smoke call), and anything in `SHARED_RULES`.

**Scope.** The letter is the production reading (DOCTRINE: THE READING AS ONE DOCUMENT, live since December), so this review covers its writer, its plan, the Chart tab's entries, and synastry. The 29 Nov review applied the same four criteria to `SHARED_RULES` and the section pipeline. That pipeline now serves only synastry and the letter-off fallback, so it is covered here only where it reaches a live request.

## How the review was done

- Read `DOCTRINE.md`, `CLAUDE.md` and `docs/PIPELINE-HISTORY.md` (letter-v1 to 2026-12-17). Read `letter/brief.ts`, `examples.ts`, `write.ts`, `analysis-prompt.ts`, `plan.ts`, `writer-facts.ts`, the Divergence slice of `SYNTHESIS_SYSTEM_PROMPT`, `entries/write-entry.ts`, `SYNASTRY_SYSTEM_PROMPT` and the parts of `SHARED_RULES` it overlaps.
- Rendered the real Sidereal writer request for an unknown-birth-time chart (Chicago, 15 Jun 1990) through `letterUserBlocks`. No model call.
- Ran the scans `letter-brief.test.ts` applies to the brief over the current texts and over every rewrite below: the positive-form regex, `detectWorkingLeaks`, the antithesis scans, banned, rescue and opener phrasings, plus a grep for smoke-detector and depth words.

| Text | Words | Negative lines | Smoke/depth words | Other scans |
|---|---|---|---|---|
| `LETTER_STYLE_BRIEF` (current) | 595 | 0 | 0 | clean (tested) |
| Divergence evidence rules the letter gets (current) | 207 | 4 | "resolved" | clean |
| `ENTRY_BRIEF` (current) | 357 | 5 | deeper, truer, underlying, blend, reconcile | clean |
| `SYNASTRY_SYSTEM_PROMPT` (current) | 817 | 11 | resolve, reconcile, blend | clean |
| Every rewrite in *Optimized version* | — | 0 | 0 | clean |

## Sizes and cost

| Block | Size | Cached? |
|---|---|---|
| Letter system (brief + examples) | 6,331 chars, about 1,600 tokens | yes; identical for every part and chart (Opus 5.5 caches from 512 tokens) |
| Earlier parts resent | Tropical about 4,000 tokens, Sidereal about 3,800 | written on each call, never read (C3) |
| Plan system (analysis instructions) | about 1,600 tokens per frame | yes |
| Plan user turn (filtered context) | Tropical about 1,400 words, Sidereal about 2,000 | no |
| `SHARED_RULES` + `SYNASTRY_SYSTEM_PROMPT` | about 12,000 + 1,450 tokens | yes |

**Prompt text is not the cost lever.** The bill is output and thinking tokens: the two plans alone measured about $0.44 a chart (12-09), mostly output. The one free saving in the prompts is the cache layout (C3), about 2¢ a letter.

## The four criteria (the letter unless stated)

**1. Structural clarity: fair.** The system prompt is well built: the brief, two examples inside `<worked_example>`, and the anti-import line outside the fence. The user turn separates blocks with capitals and box rules, and it mixes instruction into data. The Divergence's evidence rules sit in the same block as the evidence, and the evidence itself carries orders ("say so plainly and briefly; do not invent material"). Names also drift: the brief says "the chart block", the turn says "EXACT CHART FACTS", and the brief's "the plan" (the theme plan) is a different thing from the Divergence's "SHARED DIVERGENCE PLAN". Tags fix both (A).

**2. Instruction enforcement: the brief is the best prompt in the repo, and what surrounds it undoes some of it.** The brief is positive-only and test-enforced. The weak points are around it: instructions in different blocks that contradict each other (V2, V5), instructions that assume data that is not there (V1), and section-pipeline text spliced in without the brief's rules (V3). `ENTRY_BRIEF` and the synastry prompt break prompt rules 2 and 3 outright (table above).

**3. Persona & role: good everywhere. Leave it alone.** "Write the way a master astrologer talks across a table", followed by each frame's technique, is specific enough. The plan's "You write no prose for the reader: your output is a plan that a writer will use later" is exactly the right role statement for a pipeline stage.

**4. Token & cost efficiency: lean.** See above. The plan JSON is pretty-printed, which adds a few hundred uncached tokens per part. That is not worth a change on cost grounds alone.

## Vulnerabilities (most serious first)

**V1. Unknown birth time: the writer gets a noon chart as fact and is told to use it. (P0, live bug.)** What the Sidereal writer receives for an unknown-time chart, rendered:

```
YOUR READER: 36 years old.
THE SIDEREAL PLAN (...)  { ..., "lagnaLord": null, ..., "chapter": null }
EXACT CHART FACTS — SIDEREAL
Ascendant: Leo 21°27' · House 1
MC (Midheaven): Taurus 18°50' · ...
Sun: Gemini 0°37' · House 11 · ...        (a house on every graha)
LAGNA LORD: Ascendant Leo · Ruler: Sun · Sun in House 11, Gemini, neutral sign
---
Write the Sidereal part. Open on the Lagna lord ... End on the chapter ... with its dates given once ...
```

- `formatWriterFactsBlock` calls `formatEliteChartBlock`, which has no unknown-time branch. It prints the noon Ascendant, the MC, a house for every body and the CHART RULER or LAGNA LORD line.
- `PART_SHAPE.sidereal` always asks for the Lagna lord and the dated chapter. The plan sends `lagnaLord: null` and `chapter: null` (`validate-plan` enforces that), so the instruction asks for exactly what the plan withholds, and the facts block supplies it from a noon cast.
- The word "unknown" appears nowhere in the request. The section pipeline's ⚠ BIRTH TIME UNKNOWN caveat lives in `buildInterpretationContext`, which the writer never receives. Bodies whose sign changes during the day (SIGN UNCERTAIN) are not flagged either.
- `DossierView` mounts `LetterPanel` whatever the birth time. No letter check treats a house or an Ascendant in an unknown-time part as a doctrine finding, so such a letter is cached for 30 days.
- This breaks FRAME TECHNIQUE 6 and the README's promise that AXIS "flags readings with an unknown birth time and discloses which elements are unreliable". The Tropical part has the same exposure: Ascendant, MC, houses and chart ruler.

**V2. The Divergence's instructions contradict each other.** `PART_SHAPE.divergence` says: "Read the signs both frames agree on, then the ranked divergences ..., then the tension between the leading ones". It also sets the length as "a hard requirement: 1,700 words, between 1,550 and 1,850". The evidence block it is given says "NOTHING ALLOCATED — say so plainly and briefly; do not invent material to fill the section, and do not pad" and "A thin plan means a shorter section, honestly." On a quiet chart the model has to break one of the two. A hard word count usually wins, and padding is where invention starts. The December rulings (2) ask for one tension, the one the evidence supports; PART_SHAPE asks for a tension regardless. "The signs both frames agree on" also frames a held sign as agreement, which FRAME TECHNIQUE 3 rules out and which the 12-11 production letter did ("similar"). The Tropical and Sidereal bands are fixed too, where the section pipeline scales its bands by evidence. That matters less there, because the plan always holds 3–4 themes.

**V3. The Divergence gets section-pipeline rules that the letter was designed to leave out.** `divergenceEvidenceRules()` slices `SYNTHESIS_SYSTEM_PROMPT`: 4 negative lines and "resolved". Its referents are stale. "name no dasha period, because the Lagna section has already named it": the letter has no Lagna section, and the dasha closes the Sidereal part. It also says "to fill a section", and "The SHARED DIVERGENCE PLAN". `letter-brief.test.ts` holds the brief to positive form, and nothing holds this slice to it. The Divergence is where both doctrine breaches in the 12-11 letter happened.

**V4. The plan hands the writer the template the brief was edited to remove. (Medium confidence.)** The 12-11 entry traced "nearly every theme carried a simile" and the two-sided closes to "one image per theme" and the gift/cost pairing, and fixed the brief. But every plan theme still carries `image`, `gift` and `cost`, and `planForWriter` passes them through verbatim. So the writer reads a ready-made image and a gift/cost pair for every theme, beside a brief that says "Keep images for where a plain sentence falls short." On this model, data and examples outrank rules. Where the evidence establishes no cost, the plan writes a sentence saying so, and the writer can turn that into a meta line about the absence of a cost. To verify, count similes and two-sided closes per theme in the measurement run.

**V5. Synastry gets two opposite orders about orbs in one request.** `SHARED_RULES` (system block 1): "your prose never contains an orb figure, an orb class". `SYNASTRY_SYSTEM_PROMPT` (block 2): "every present inter-aspect named, its houses and orb stated" and, with an unknown time, "name the signs and the orb instead". `SHARED_RULES` has no synastry exemption, and NO SHOWN WORKING is not scoped to natal readings. The synastry prompt also quotes banned phrases ("soulmate", "twin flame", "fated connection", "past-life bond", "carries both", "holds both at once"), against prompt rule 3. It describes a Rahu contact as "fated intensity" two paragraphs before banning "fated connection". Its "Every relationship has both contact and friction" is the kind of coverage quota VALENCE FOLLOWS EVIDENCE retired. On top of that, every synastry call carries about 12k tokens of natal rules (dasha naming, Jyotish, The Divergence) that it then has to override.

**V6. Entries: the negative register and a brittle output format.** `ENTRY_BRIEF` says: "Neither is the deeper, truer or underlying one. Do not rank them, stack them, blend them or reconcile them." That is the phrasing the letter brief was written to avoid (rule 2). The output is two labelled blocks parsed by `/^\s*TROPICAL\s*\n…\n\s*SIDEREAL\s*\n/`. A bolded `**TROPICAL**`, a `## Tropical` heading or a title-case label fails the parse, and the tap shows an error.

**V7. The plan's JSON comes back as free text.** `extractJson` takes the outermost braces. Malformed or cut-off JSON costs a full second plan call at medium effort. Structured outputs remove that failure class. They cannot check that evidence is quoted verbatim, so `validatePlan` stays.

**V8 (known, restated).** The validator checks what a plan quotes, not what its claims assert (12-09). The evaluator has no human validation. The THAT'S ME / NOT ME marks are the first human signal, and none had been read as of 12-11.

## The question to ask first

Every writer and plan change since letter-writer-v3 (12-10) is marked "Not measured" in PIPELINE-HISTORY. Production is running letter-writer-v5 and letter-v2 with no measurement behind them. The repo's own record shows unmeasured prompt changes regressing: v10.30 overran its bands, and the 12-10 revision raised leaks. So the most valuable next step is not a rewrite. Run `npm run letter:compare -- --regenerate` on the reference chart and two eval charts (the ceiling is $3.80). Grep production `[AXIS_LETTER_CHECK]` for `outcome=cached` and the leak counts, and read the PostHog marks. Then change one thing at a time. V1 is the exception: it is a correctness bug and needs no measurement to justify fixing it.

## Recommendations (in order)

1. **Fix V1** in one PR, with a `LETTER_WRITER_VERSION` bump.
   - Give `formatWriterFactsBlock(chart, system, { timeKnown })` an unknown-time branch that leaves out the Ascendant, the MC, every House field and the CHART RULER / LAGNA LORD line, and appends `formatSignUncertainBlock`.
   - Have `<reader>` state that the birth time is unknown (A).
   - Make `PART_SHAPE` a function of part and time (B).
   - Add a letter check: an Ascendant, a house number, a lordship or a dasha date in an unknown-time part is a doctrine finding and is not cached.
   - Add a test in `letter-write.test.ts`: with `birthTimeUnknown`, no "House", "Ascendant", "MC" or "LAGNA LORD" appears in `letterUserBlocks`, and the unknown line does.
   - Give an unknown-time Sidereal part a shorter band. It loses the Lagna lord, the house lords and the chapter, and a hard 2,500–3,100 words with that material gone is an instruction to pad.
2. **Measure the current letter** (above) before items 3–7.
3. **Divergence.** Make the shape conditional (B), move positive evidence rules into the task block (C), and scale the band by the plan weight `formatSynthesisBlock` already prints, as `scaleBandByEvidence` does for the section pipeline. Call them "held signs", never "the signs both frames agree on".
4. **What the plan hands the writer.** As an experiment, have `planForWriter` drop each theme's `image` (keep `nakshatraImage`), and let the plan leave `gift` or `cost` empty where the evidence establishes none (plan prompt: "leave it empty"). Bump `LETTER_PROMPT_VERSION` and `LETTER_WRITER_VERSION`. Measure similes and two-sided closes per theme against the run from step 2.
5. **Tags and cache layout for the writer turn (A).** One cache block per earlier part; otherwise the same input.
6. **Entries.** Use the proposed brief (D) and a structured output `{tropical, sidereal}` through `output_config.format`. Bump `ENTRY_PROMPT_VERSION`. Make one real call first (the `test:smoke` pattern), because a mocked SDK cannot catch a rejected request shape. Structured outputs are unavailable to an organization using customer-managed encryption keys.
7. **Plan.** Use `output_config.format` with the plan schema (nullable objects through `anyOf`). Keep `validatePlan` and its retry for semantic failures. Same smoke-call caveat, plus a `LETTER_PROMPT_VERSION` bump.
8. **Synastry.** Apply the minimal patch now (E) and bump `SYNASTRY_PROMPT_REVISION`. Orbs follow NO SHOWN WORKING unless Kay rules synastry exempt; that is her call, so the patch flags it. Later, move synastry off `SHARED_RULES` onto its own short brief and examples, as the letter did.

**Not recommended:**
- Rewriting `LETTER_STYLE_BRIEF` or any persona. They are good, and the brief's next change should come from the marks.
- Trimming `SHARED_RULES` for cost. It is cached at 0.1× and serves only synastry and the fallback; the 29 Nov review reached the same conclusion.
- Changing effort. That is not a prompt question, and `low` was measured against `medium` (v10.51).

## Optimized version

### A. The writer's user turn

What the model sees for the Sidereal part with the time known, after the Tropical part. The system prompt is unchanged except for two referent edits (F).

```
── user block 1 (cache breakpoint) ──
<earlier_part frame="tropical">
{the Tropical part, exactly as the reader read it}
</earlier_part>

── user block 2 ──
<reader>
Age: 36.
</reader>

<plan frame="sidereal">
{planForWriter(plan), compact JSON}
</plan>

<chart_facts frame="sidereal">
{formatWriterFactsBlock(chart.sidereal, 'sidereal', { timeKnown: true })}
</chart_facts>

── user block 3 ──
<task>
{partShape('sidereal', { timeKnown: true })}
Your reader has read <earlier_part frame="tropical">: refer back to it by a short handle and spend your words on what is new.

Length, a hard requirement: write about 2,800 words, and keep the part between 2,500 and 3,100. Give the space to the strongest themes and finish the part inside that band.
</task>
```

Unknown time, block 2:

```
<reader>
Age: 36.
Birth time: unknown. The Ascendant, the houses, the lordships and the dasha depend on it, so <chart_facts> leaves them out.
</reader>

<plan frame="sidereal">…</plan>

<chart_facts frame="sidereal">
{formatWriterFactsBlock(chart.sidereal, 'sidereal', { timeKnown: false })}
</chart_facts>

<sign_uncertain>
{formatSignUncertainBlock(chartData, ['sidereal'])}
</sign_uncertain>
```

For The Divergence, block 1 is followed by a second cached block, `<earlier_part frame="sidereal">…</earlier_part>`. Block 2 holds `<reader>` and `<divergence_evidence>{divergenceFactsForWriter(chartData)}</divergence_evidence>`, and the evidence rules (C) open the `<task>`.

The cache layout replaces the single "THE LETTER SO FAR" block:

```ts
for (const p of prior) {
  blocks.push({
    type: 'text',
    text: `<earlier_part frame="${p.part}">\n${p.text.trim()}\n</earlier_part>`,
    cache_control: { type: 'ephemeral' },
  })
}
```

Today the two earlier parts are joined into one block. So no prefix of the Divergence request matches what the Sidereal call wrote beyond the system prompt, and the Tropical part is written to the cache twice and never read. With one block per part, the Divergence call reads the system + Tropical prefix the Sidereal call wrote. That makes at most 3 breakpoints (system + 2), under the limit of 4.

### B. Part shapes

Tropical, time known: unchanged.

Tropical, time unknown: unchanged, followed by:

> Your reader's birth time is unknown, so this part reads signs, dignities and the aspects between planets; say so once, in the opening. Name a planet listed in `<sign_uncertain>` with both of its possible signs, or by its dignity alone.

Sidereal, time known: unchanged.

Sidereal, time unknown:

> Write the Sidereal part. Your reader's birth time is unknown, so this part reads each graha by its sign, its sign status, its nakshatra and the drishti and same-sign conjunctions between signs; say so once, in the opening. Open on the plan's central sentence, under a plain-language heading of your own. Then write one theme per entry in the plan, in the plan's order, each under "## " and its title word for word, using the plan's indications where they belong. Name a graha listed in `<sign_uncertain>` with both of its possible signs, or by its sign status alone. Close on the theme the plan puts last.

The Divergence:

> Write The Divergence: one continuous part, under "## " headings of your own in plain language. Read each held sign in `<divergence_evidence>` once in each frame's own terms, or, when every body changes sign, say so in one plain sentence. Then read the ranked divergences in their order, with the fullest room going to the first. Then read the one tension its allocation gives, where it gives one. Close on how your reader lives with the two accounts side by side.

### C. Evidence rules for The Divergence

These replace `divergenceEvidenceRules()` in the letter only. `SYNTHESIS_SYSTEM_PROMPT` stays as it is for the section pipeline.

> EVIDENCE FOR THE DIVERGENCE
> - Everything you say about either frame comes from `<divergence_evidence>`, exactly as it is given there: the ranked divergences, the held signs, the placements and their conditions, the relationships and the reliability limits.
> - Each relationship belongs to the frame it is listed under: a Tropical aspect sits in the Tropical account, and a drishti or same-sign conjunction sits in the Sidereal account.
> - A changed placement shows where the two accounts part. Give each divergence the size the evidence gives it: a narrow one takes a sentence or two and stays open, and struggle or inner division enter only where the evidence names them.
> - The evidence decides how many divergences carry weight. A quiet chart gets a short Divergence, and that length is right for it.
> - The current dasha chapter closed the Sidereal part; here it stays in the background, unnamed.
> - Your reader has read both earlier parts: refer to what they carry by a short handle, and spend your words on where the accounts part.

### D. `ENTRY_BRIEF`

> You write one entry for the Chart tab of AXIS, a dual-system astrology instrument. Your reader has tapped one body on their chart. Write two accounts of that body: a Tropical account and a Sidereal account, each about 180 words (160 to 200), each in one or two paragraphs of plain prose.
>
> Address your reader as "you", in the present tense and the indicative. Spell the British way: colour, behaviour, realise. Use "they" for anyone else.
>
> This tab is where the technique is shown. Name the facts each account stands on, and say what each one does in your reader's life, using only the facts in that frame's block.
> - The Tropical account stands on this body's sign, house, dignity and dispositor, and the aspects it receives, with their orbs.
> - The Sidereal account stands on this body's sign status, its nakshatra with the nakshatra's lord and deity, the houses it rules and the house it occupies, the drishti it receives and casts, and the current dasha period when this body is its lord. Its relationships are drishti and same-sign conjunction.
> - Call a house by its number: "your fifth house".
> - When the facts say the birth time is unknown, each account reads the sign, its condition and the relationships between planets, and says once that the birth time is unknown.
>
> THE LAW: the two accounts are two readings of one body, side by side, at the same level and at equal weight, each complete in its own technique and its own terms. Where they differ, each account states its own reading, and the entry ends there.
>
> Describe how your reader is made and what they do, and leave every choice to them.

Request: `output_config: { effort: EFFORT, format: { type: 'json_schema', schema: { type: 'object', properties: { tropical: { type: 'string' }, sidereal: { type: 'string' } }, required: ['tropical', 'sidereal'], additionalProperties: false } } }`. `parseEntry` then reads JSON, and the "Reply in exactly this form" block goes away. The unknown-time bullet works because `buildBodyEntryFacts` already omits houses and lordships; the data does the enforcing, and the brief says what to read in their place.

### E. Synastry patch

Each item replaces text in `SYNASTRY_SYSTEM_PROMPT`.

- "Orb weight matters. … tighter aspects carry more structural force." becomes:
  > Weight follows orb: give a tight contact the most room and a wide one a clause inside a sentence about something else. The orb sets the weight silently.
- The Rahu and Ketu line becomes:
  > Rahu and Ketu contacts count when they are within orb. A Rahu contact to the other person's Sun or Moon reads as pull and direction; a Ketu contact reads as a familiarity that arrives before any explanation. Name these when present; they belong to the outer, structural layer of the relationship.
- In SYNASTRY DEPTH REQUIREMENTS, the first sentence becomes:
  > The luminaries and composite chart sections require complete treatment: every present inter-aspect named, with the houses both planets occupy, and its relational field described specifically.
- In UNKNOWN BIRTH TIME, "name the signs and the orb instead" becomes "name the signs instead".
- ANTI-CLICHÉ — SYNASTRY-SPECIFIC becomes SPECIFICITY — SYNASTRY:
  > Describe each contact in its own terms: which planets meet, in which signs and houses, and what each of you feels when it is active. Give each contact the valence its aspects establish. Read a nodal contact structurally, as direction and familiarity.
- In SIDEREAL DIVERGENCE OVERLAY, the text from "Never recompute or re-aspect" to the end of the paragraph becomes:
  > The aspects and the composite are the tropical ones as given: the overlay names a sidereal sign shift and what it does to the contact. The tropical reading stands as written, and the sidereal note sits beside it as a second framing, each in its own sentence.

The orb edits follow NO SHOWN WORKING as written. If Kay rules synastry exempt from it, keep the orb wording and add the exemption to `SHARED_RULES` instead, so the two blocks agree.

### F. Brief and examples: referents only

- In `brief.ts`, "Every placement, sign, house, dignity and period comes from the chart block and the plan, exactly as given." becomes "Every placement, sign, house, dignity and period comes from `<chart_facts>`, `<plan>` or `<divergence_evidence>`, exactly as given." (595 words becomes 593.)
- In `LETTER_EXAMPLES`, "Every placement in your letter comes from your own chart block and plan." becomes "Every placement in your letter comes from your own `<chart_facts>` and `<plan>`."

Nothing else in the brief changes until the marks and the measurement run say what to change.
