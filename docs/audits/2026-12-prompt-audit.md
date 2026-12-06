# AXIS prompt audit — 2026-12 (Phase 1)

**Date:** 2026-12-03 · **Prompt version audited:** `v10.64` (`READING_PROMPT_VERSION`, `src/lib/reading-cache.ts:152`) · **Branch:** `ccr-16549ebf-qhyepu` · **Status:** Phase 1, findings only. No source file changed. No billable call made.

**Reference reading:** `fixtures/reference-readings/2026-12-02-kay.pdf`. Chart: 23 Jul 1999, 23:45, Epping (Melbourne). All 12 bodies and both angles change sign between frames, so every house number is identical in both frames. Quotes marked *PDF* are from that reading.

**Evidence labels.** *Measured* means I ran it in this session; the numbers are reproducible with the scratch harnesses described in §1. *Read* means I took it from the source at the cited line. *Inferred* means it is reasoning, and is marked as such.

**Severity.** **P0** ships a false or self-contradicting claim to a reader. **P1** is a doctrine breach (THE LAW, or the locked decisions in the brief). **P2** is a quality problem. **NEW** marks a weakness outside classes A–J.

---

## 0. Headline

1. **The live safety net misses every A–J failure in the reference reading.** I ran the shipped `cacheScan` components over all 21 sections: `detectBannedPhrasings`, `detectRescuePhrasings`, `detectBannedOpeners`, `scanSectionRules` and `antithesisVerdict`. They returned **0 doctrine, 0 rescue, 0 opener and 0 hard rule findings** (§1.3). Apart from antithesis density, every section would have been cached for 30 days as clean.
2. **Most failures are not model drift. The prompt or the computed context tells the model to make them.**
   - Western dignities reach the Sidereal frame and the Divergence from the engine.
   - The engine says "House is unchanged … say so once".
   - SHARED_RULES says "already bringing forward" about the dasha.
   - The agree instruction scripts its own empty-state sentence.
   - Aspect nature strings carry the "you don't notice your own gift" rescue.
3. **Three of these are systemic, not chart-specific.**
   - E (matching house interpreted) fires on **78.2%** of charts (§3).
   - B (the empty concordance) fires on **5.8%**.
   - The unknown-time notice tells readers planetary signs "remain accurate", but the Moon changes sign within the birth day on **43.9%** of dates.

Counts: **8 P0 · 10 P1 · 12 P2** (9 of the 30 are NEW).

---

## 1. Baseline (Phase 1 step 5)

### 1.1 `npm test`
Run with the API keys unset.

```
Tests  1020 passed | 3 skipped (1023)      exit 0
```

### 1.2 `npm run rescore -- --audit`
`RESCORE_AUDIT=1`, no evaluator calls, API keys unset. The frozen bench is `fixtures/rater-bench/`, 20 sections.

```
sections clamped: opener 0 · antithesis 5 (2 hard) · rescue 0 · fact 0 · rule 1 (of 20)
  antithesis HARD: sidereal/moon (5/3/3), sidereal/mars (6/3/2)
  antithesis deduct: tropical/sun, tropical/moon, sidereal/venus
  rule hard: tropical/mars — prediction
RESCORE_AUDIT=1 — no evaluator calls made.   exit 0
```

This is the number Phase 2 must not regress. The bench is older prose. It contains none of the reference reading's B–G failures, so it cannot measure them. That is a coverage gap in its own right; see fix step 9.

### 1.3 The shipped scans run over the reference reading (*measured*)

**Method.** A scratch vitest harness lives outside the repo, under the session scratchpad at `scan/scan.test.ts`. It imports the shipped functions unchanged and splits the PDF text into 21 sections by heading. It drops readout and sidebar lines, which are all-caps, glyph or nakshatra lines.

| Check (what `cacheScan` runs) | Sections with a finding |
|---|---|
| `detectBannedPhrasings` (doctrine) | **0 / 21** |
| `detectRescuePhrasings` | **0 / 21** |
| `detectBannedOpeners` | **0 / 21** |
| `scanSectionRules`, hard (prescription, prediction, spelling, …) | **0 / 21** |
| `antithesisVerdict` | 5 / 21: tropical sun (hard), tropical moon, mercury, rahu_ketu, sidereal sun (deduct) |

**Caveats on the antithesis row.**
- The PDF scrape keeps the static descriptor intro of each section, for example "Mercury describes cognitive style rather than intelligence…", so these counts are inflated.
- `long-paragraph` fired on every section only because the PDF's hard line-wraps defeat paragraph splitting. Ignore it.

**Conclusion.** Nothing on the live path detects classes A–J. The offline gate is only partially better (§4).

---

## 2. Findings, by severity

Each finding gives its class, sources (file:line and the exact text), the symptom in the reference reading, and what catches it today. Proposed checks are in §4. The fix order is in §6.

### P0 — ships a false or self-contradicting claim

#### P0-1 · C + D — Western dignity in the Sidereal frame and the Divergence contradicts the Jyotish status of the same body
The engine computes two dignity schemes and sends both into the Sidereal frame. The Sidereal section reads one; the Divergence plan reads the other.

**Sources (read):**
- `src/lib/interpretation-engine.ts:802` `computeDignity()` and `:833` `dignityLabel()` are the Western domicile/exaltation/detriment/fall/peregrine scheme. They are used in:
  - `:1317` `lines.push(\`DIGNITY: ${dignity.status} — …\`)`, inside `formatPlanetBlock` (`:1277`) on the Sidereal branch. It sits beside `JYOTISH SIGN STATUS:`.
  - `formatEliteChartBlock` (`:1109`): every body in the SIDEREAL CHART block, plus `:1137` `LAGNA LORD: … ${rulerDig}`.
  - `getDispositor(…, vedic)` (`:950`), which puts a Western `[status]` on the Sidereal dispositor.
  - `buildConflicts` (`:960`, e.g. `:971` "is in FALL in … the deepest dignity challenge") and `buildStrengths` (`:1017`).
  - `formatMoonEvidenceBlock` (`:1236`): "Moon … [FALL]", "~ Moon in fall (Scorpio)".
  - `buildDivergencePlan` (`:1531`):
    - `describe()` tags each Sidereal placement and dispositor `[peregrine]`/`[DETRIMENT]`/`[FALL]`.
    - The ranking scores `:1617` `dignity changes (${td} → ${sd})` (+3) and `dispositor condition differs` (+2).
- `src/lib/readout.ts:25-43,127`: `sDignity: s ? dignityOf(name, s.sign) : ''` prints the Western table under the **SIDEREAL** column. That is reader-facing, in the instrument and in the PDF.

**Measured context for the reference chart.** The Sidereal Sun section receives all three of these:
- `DIGNITY: peregrine — no special dignity or debility`
- `JYOTISH SIGN STATUS: friend's sign — Cancer is ruled by Moon, a natural friend of Sun`
- `Sun in Cancer → ruled by Moon → Moon in Scorpio H9 [FALL]`

The plan sends `[D-SUN] … Sidereal Sun: Cancer … [peregrine] … sign ruler Moon in Scorpio H9 [FALL]`.

**Symptom (PDF):**
- The Sidereal Sun section calls the Sun in a friend's sign. The Divergence says "Sidereally it's a **peregrine** Sun ruled by a Moon **in fall**."
- Sidereal Venus is in an enemy's sign in its section. In the Divergence it is "Venus, **peregrine** in Leo".
- Sidereal Mars is in a neutral sign in its section. In the Divergence and the tension it is "Libra … **in detriment**".
- The Sidereal Mars section ranks the Western term over the Jyotish one: "In Western terms it's detriment, though, and that is what you feel." That is both D and THE LAW (ranking).
- The readout's Sidereal column shows Moon *fall*, Mars *detriment*, Saturn *fall*.

**Caught by:** nothing (§1.3).
- The offline evaluator's context carries the same Western labels, so it scores them as well anchored.
- The evaluator sees earlier sections as "evidence of repetition only", so it cannot score a contradiction across sections.

#### P0-2 · B — the empty Concordance states a false global claim
**Sources (read):**
- `src/lib/prompts.ts:1798`: "Where none is listed, say that no placement holds across both frameworks and stop: offer no theory of why."
- `src/lib/interpretation-engine.ts:1772`: `NOTHING ALLOCATED — say so plainly and briefly…`
- The surrounding framing, at `prompts.ts:1796`: "the narrow, fixed ground".

**Symptom (PDF, Concordance):** "No placement in this chart holds across both frameworks … For this person, **nothing in the chart is fixed by both frameworks at once.**"

This is false as a reader hears it. Every angular relationship between bodies is identical in both frames, and every house number matches. The house match is arithmetic (locked decision 2), but "nothing is fixed" denies it. The sentence also reads as a verdict on the person.

**Prevalence (measured):** 5.8% of 4,000 random charts have no body and no Ascendant holding its sign.

**Caught by:** nothing. `EMPTY_PLAN_BAND` (`prompts.ts:560`) scores the short section as in band.

#### P0-3 · NEW — the unknown-time notice tells readers that planetary signs "remain accurate"; for the Moon that is false on 44% of dates
**Sources (read):**
- `src/lib/unknown-time-notice.ts:14`: "…planetary signs, dignities, and the sign-based aspects between planets do not depend on birth time and remain accurate."
- The engine treats only the Moon's *degree* as timing-sensitive:
  - `interpretation-engine.ts:1642` scores `structural -= 3`, with the reason "Moon degree is timing-sensitive".
  - `:1710` adds the `L-BIRTH-TIME` limitation.
- Nothing withholds or qualifies the Moon's *sign*. The Sidereal sun context for an unknown-time chart says signs "are accurate".

**Measured** over 3,360 dates (1990–1999, Melbourne, 00:00 vs 23:59):

| Body | Sign changes within the civil day |
|---|---|
| Moon, Tropical | **43.9%** |
| Moon, either frame | **64.3%** |
| Moon concordance flips | **40.6%** |
| Sun | 3.6% |
| Mercury | 4.2% |

**Adversarial instance:** the reference date with unknown time (noon placeholder).
- The Tropical **Sun is Cancer 29°49′**; the real Sun is Leo 0°17′.
- The plan makes `C-SUN` and `C-MOON` **FULL CONCORDANCE**.
- The agree section would therefore present two placeholder artefacts as "the least negotiable" part of the person.

**Caught by:** nothing.

#### P0-4 · I — wrong count: "five of your placements are in fixed signs"
**Sources (read):**
- `interpretation-engine.ts:1951` `MODALITIES, of ${counted.length}` tallies `TRADITIONAL_SEVEN` plus the Ascendant ("of 8"). The block does not tell the prose what population was counted.
- The overview instruction at `prompts.ts:1612` says "Give a count of planets only when you name every one of them." The model broke this and nothing checks it.

**Symptom (PDF, overview):** "five of your placements are in fixed signs and none of the personal planets or the Ascendant is in an air sign".
- The 5 is correct for the 8 counted points.
- Seven planets plus both nodes, 9 of 12 bodies, are in fixed signs.
- "Placements" reads as all of them.

**Caught by:** nothing. `checkNumericFacts` checks degrees and orbs, not counts.

#### P0-5 · C + F — the Closing contradicts the Tension, and itself
**Sources (read):** `prompts.ts:1836-1842`:
- "how does this person live inside the divergence…"
- "this one shows **the standing arrangement the person has made** around it"
- "where the evidence shows **the arrangement working, say so plainly**"

The instruction presupposes that an arrangement exists, and invites a capacity as the last word.

**Symptom (PDF):**
- The Tension says: "They can't settle whether they acted or were acted upon."
- The Closing says: "What the arrangement gives them is that **they seldom mistake a mood for a decision**."
- The same Closing also says: "they rarely notice the moment one passes to the other".

**Caught by:** nothing. Rescue lists do not contain "what the arrangement gives them". The evaluator cannot score across sections.

#### P0-6 · C + D + E — the Divergence asserts facts that hold in one frame as holding in "both"
**Symptom (PDF, Divergence Moon):** "Pluto sits beside the Moon in both frames, so the grip on the belief is the same in each."
- Tropically this is a degree conjunction, Sagittarius 5° to 8°.
- Sidereally it is a same-sign graha placement, with Pluto, which is not a graha.
- The sentence states one cross-technique "fact" as frame-independent and concludes "the same in each" (flattening).

**Also (PDF):** "Mars, lord of the Tropical Ascendant, opposes Jupiter, lord of the Sidereal Lagna, at four degrees." That is a Western aspect between rulers taken from two different frames. No frame contains this relationship.

**Sources (read):**
- `prompts.ts:1540`: "an aspect that survives the ayanamsa is ONE relationship read through two frameworks".
- `interpretation-engine.ts:1688`: aspect evidence "Angular relationship is unchanged across frameworks; interpret it through each system's signs, houses…, dignity and rulers".

**Caught by:** nothing.

#### P0-7 · NEW — above the polar circle the Ascendant can be the western horizon point; houses then shift by six with no flag
**Source (read):** `src/lib/astro-calc.ts:345-349`, the standard `atan2` Ascendant with no hemisphere check. Latitude is accepted to ±90 (`birth-data-validation.ts:68`). No test covers latitudes above 66°.

**Measured:** the share of sidereal times at which the computed ASC lies on the western horizon:

| Latitude | Western-horizon ASC |
|---|---|
| ≤66° | 0% |
| 67° | 6.5% |
| 68° | 11.8% |
| 70° | 18.2% |

**Tromsø, 1999-07-23** (hourly, clock labels at UTC+1):
- The ASC runs **backwards**: Sagittarius 0.3 → Scorpio 15.6 → Virgo 0.7 → Leo 1.5 → Cancer 29.2.
- The Sun's Whole Sign house jumps H9 → H10 → H12 → H1 as the birth time advances.

**Confidence:** the geometry is high-confidence. Which point a reference ephemeris reports inside the polar circle is a convention I have not verified; check it before fixing. Either way, a reader born at 68–70° N/S at those times gets houses stated as fact that the standard definition contradicts.

**Reader risk:** low (rare births). It sits at P0 because it is a false claim when it fires.

#### P0-8 · C — Concordance claims and frame-agreement claims rest on arc-minutes (adversarial condition 2)
**Measured (1985-01-28 06:00, Melbourne):** the Moon is Tropical Aries 23°40′ and Sidereal **Aries 0°01′**. The plan lists `C-MOON` as a concordance. The agree instruction (`prompts.ts:1796-1798`) frames concordances as "the facts that hold no matter which framework is used … narrow, fixed ground … Write with certainty and weight."

Two things move that Moon across the boundary:
- a 2-minute birth-time error;
- any non-Lahiri ayanamsa, which differ by up to about 1°.

Rule 9 rightly forbids a cusp rule. The fault is the certainty framing, not the missing cusp note. Grouped with A in the fix plan.

### P1 — doctrine breach

#### P1-1 · D — outer planets are treated as grahas in the Sidereal frame
**Sources (read):**
- `interpretation-engine.ts:608` `drishtiHouses()` returns `[]` only for Rahu and Ketu, so Uranus, Neptune and Pluto cast a 7th drishti.
- `:677` `const others = chart.planets.filter(…)` in `formatJyotishPlanetBlock` (`:675`) includes the outer planets as aspectors, conjunctions and tenants. `formatJyotishLagnaBlock` (`:725`) does the same.
- `:1521` `DIVERGENCE_BODIES` includes Uranus, Neptune and Pluto in the Sidereal side of the plan.

**Measured context:**
- `• Receives the 7th-house drishti of Uranus (from Capricorn, H11)`
- `• Receives the 7th-house drishti of Neptune …`
- `· 7th from itself → H11 (Capricorn): Uranus, Neptune, Ketu`

**Symptom (PDF, Sidereal sections):**
- "Uranus and Neptune … cast their full glance onto the Sun", and the same onto Mercury.
- "look straight at Rahu"
- "Pluto in the same sign deepens the grip"

**Caught by:** nothing.

#### P1-2 · D — Western aspects drive the Divergence, the Tension and one Sidereal section
**Sources (read):**
- `prompts.ts:1540` (quoted in P0-6).
- `:1808`: "Weigh the plan's dignity, dispositor-condition and aspect evidence while you think".
- `:1822`: "Work the evidence allocated to tension — the aspects and conditions that LINK the leading divergences".
- `:1824`: "Anchor it to the tightest link the plan gives."
- `interpretation-engine.ts:1688`: plan aspect evidence.
- `:2146` `computeAspects([jup, sat])` in the **Sidereal** jupiter_saturn context: a Western aspect plus its nature string.
- `prompts.ts:808-812` SHARED_RULES licenses it: "You bring all three to bear at once: they are overlapping lenses on one person, never separate toolkits."
- `:1036-1037` is unscoped to frame: "Fall or detriment is compromised — say how".

**Symptom (PDF):**
- "The tight square from Mercury sets both accounts off"
- "The trine to Mercury … works in opposite directions in the two charts"
- "The Sun–Moon trine … In the Sidereal chart … the same agreement becomes a dependency"
- "A wide square from Mars to the Sun adds a faint background friction"
- "the sextile between Venus and Mars ties desire to the sixth house in both frames"

**Caught by:** partial, offline only. The `chart_evidence` rubric penalises "Western aspects re-walked in a Sidereal section", which does not cover the Divergence. Nothing live.

#### P1-3 · E — matching houses are interpreted, at the engine's instruction
**Sources (read):**
- `interpretation-engine.ts:1405` (`formatSignShiftLine`, `:1398`): "House is unchanged (H5 in both frames) — say so once, plainly". `:1402` appends "(house unchanged)" for same-sign bodies.
- `prompts.ts:1525`: "Where something is shared between the frames — a house that did not move, … — acknowledge it in a clause".
- `:1794`: "A FULL CONCORDANCE holds sign, dignity and house across both frameworks."
- `interpretation-engine.ts:1592`: "FULL CONCORDANCE: sign, dignity and house all hold".
- `:2180` the Tropical `CROSS-CHART ACCURACY NOTE`: "same sign and house in both systems". This also gives Tropical sections Sidereal facts.
- `.claude/skills/tropical-sidereal-framework/SKILL.md:67,74`: "The Moon is in the 9th house in both frames", and "Both: the arena is the same".

**Symptom (PDF):**
- Every Sidereal section restates the house: "in both charts" ×5, "in both frames" ×2, "in both." ×2, "same houses" ×1.
- The Divergence Moon: "stays in the ninth house in both charts. So the arena … holds steady."
- The Divergence Sun: "in the fifth house in both".

**Prevalence (measured):** 78.2% of charts have at least one shifted body that keeps its house number. That is every chart whose Ascendant changes sign.

**Caught by:** nothing.

#### P1-4 · G — the dasha is described as a forecast
**Sources (read):**
- `prompts.ts:847-848` SHARED_RULES, sent to every section: "Describe a dasha period as what it's already bringing forward now, in the present tense."
- `prompts.ts:319` `CLOSER_MODES.sidereal.sun`: "timing — what the current dasha is already bringing forward for this Sun".
- `interpretation-engine.ts:1699`: "This sets which themes are currently active".
- The dasha block sits in every Sidereal planet context.

**Symptom (PDF), in about 8 sections:**
- "already brings forward"
- "already brings that eleventh-house pull into the foreground … is strong in this stretch"
- "is already gathering pace"
- "sharper now"
- "inheritance is loosening now"
- "under review now"
- "From September 2026 until October 2027 … sharpens"

These are predictions in present tense. `PREDICTION_RES` matches only "will", "you'll", "is going to bring", "in the coming years" and similar, so the tense swap defeats it.

**Caught by:** nothing.

#### P1-5 · F — rescue moves: "the capacity you undervalue"
**Sources (read):**
- `prompts.ts:1110-1111` PART 3: "The observation a section ends on can be a strength this person undervalues as readily as a blind spot."
- `:1632` (tropical sun): "The consequence may be a real strength this person undervalues as readily as a cost."
- `:313` `CLOSER_MODES.tropical.moon`: "a capacity they discount as readily as a need they misname".
- `interpretation-engine.ts:313` (sextile): "because the ease creates no friction it tends to go unnoticed".
- `:315` (trine): "easy enough that it is rarely examined, and therefore rarely developed".
- `prompts.ts:1640`: "name both the gift and the cost".
- `:1836-1842` (Closing, P0-5).

**Symptom (PDF):**
- Sun: "The capacity you undervalue sits in the same place."
- Ascendant: "because it comes so easily you barely count it as a skill"
- Moon: "You also tend to discount what you give … you hardly count it as care"
- Closing: "What the arrangement gives them…"

**Caught by:** nothing. `BANNED_RESCUE_PHRASINGS` contains none of "undervalue", "barely count", "hardly count" or "discount what".

#### P1-6 · A — doctrine baked into fixed, reader-facing copy (stacking, ranking, confirming)
Each of these renders on every reading, regardless of the chart.

| File:line | Exact text | Move |
|---|---|---|
| `src/components/ReadingPanel.tsx:58-59` | 'Western · the self you know' / 'Vedic · the self you were handed' | stacking (built vs given) |
| `ReadingPanel.tsx:72-73` | 'THE PSYCHOLOGICAL INTERIOR' / 'INCARNATIONAL PATTERNING' | stacking |
| `src/lib/planet-descriptors.ts:74` | "not outward manner, as the Tropical Ascendant describes, but the essential orientation of the life itself" | ranking |
| `planet-descriptors.ts:78` | 'atma · soul-level identity · the consciousness you were handed' | stacking |
| `planet-descriptors.ts:94` | "the soul's orientation … at a level beneath strategy" | stacking |
| `planet-descriptors.ts:148-150` | 'Where the Systems Agree' · 'structural convergence · load-bearing truths' · "is the least negotiable part of a person's character … Both are fixed ground" | confirming |
| `planet-descriptors.ts:165` | "the Tropical psychological architecture and the Sidereal karmic trajectory" | stacking |
| `src/lib/prompts.ts:1503` (TROPICAL prompt) | "organised through experience, relationship, and self-construction" | stacking (built vs handed) |
| `prompts.ts:1591`, `:1792` | 'Where the Chart Is Least Negotiable' | confirming |
| `prompts.ts:1796-1798` | "both frameworks insist on them at once … narrow, fixed ground … Write with certainty and weight." | confirming |
| `src/app/method/page.tsx:70` | "The least negotiable part of the person — load-bearing." | confirming |
| `src/components/landing/PreviewLanding.tsx:116` | "Incarnational patterning: the body, circumstances and inherited tendencies a person arrived with." | stacking |

**Caught by:** nothing. `scripts/verify-thesis.sh` scans for resolution-by-hierarchy, not for stacking or confirming.

#### P1-7 · NEW · A + D — Concordance and ranking count entailed facts as independent agreement
**Source (read):** `interpretation-engine.ts:1591-1592, 1617, 1631`. "Sign, dignity and house all hold" presents three agreements. Only one is a fact:
- Same sign entails the same dignity, in either scheme.
- The ruler is entailed by the sign. The engine's own comment already concedes this: "`SIGN_RULERS_VEDIC` equals the traditional rulers, so a changed ruler is never independent evidence".
- The house match is arithmetic.

The ranking gives +3 for a dignity change and +2 for a dispositor-condition change, both Western, on top of the sign change that entails them.

**Effect:** confirming by tautology in agree. The diverge depth set is ordered by the Western scheme.

#### P1-8 · D — the readout's Sidereal dignity column
Covered under P0-1. It is listed separately because the fix is in a different file (`src/lib/readout.ts:127`) and the surface is the instrument, not the prose.

#### P1-9 · NEW — the Tension instruction sets a quota: "single most defining"
**Source (read):** `prompts.ts:1824`: "Name the single most defining unresolved tension across both charts". The A2 draft in DOCTRINE that would license this is unratified.

**Effect:** it forces a superlative ranking of frictions, and the evidence the tension is anchored to is a Western aspect (`:1824` "the tightest link"). Doctrine-adjacent. It needs your ruling, not a code fix.

#### P1-10 · NEW — prescriptions in prompt text and fixed copy
**Sources (read):**
- `prompts.ts:1700` (tropical rahu_ketu): "Ketu names what the self has over-relied on and must learn to set down."
- `planet-descriptors.ts:104` (Jupiter): "must be consciously cultivated".

**Why this matters:** rule 2 says the prompt must not demonstrate what it bans. `scanSectionRules` scans generated prose only. The self-consistency test does not catch `must learn to`.

### P2 — quality

#### P2-1 · H — one semantic motif across 9+ sections ("the group ideal blurs what's yours")
**Symptom (PDF):** the motif appears in all of these:
- overview: "An ideal you share with others … blur what you're actually owed"
- Sun: "your own name … blurred out of it"
- Moon: "the group's ideal can quietly stand in"
- Mercury: "hear the shared vision"
- Mars: "blurs your aim inside groups"
- J/S: "price your own contribution by the dream"
- Sidereal Sun, Mercury and Rahu: "a dream you borrowed from the group"

Secondary motif: "long after" ×4.

**Why `phrasesAlreadyUsed` / `overusedTics` missed it (read: `reading-thread.ts:207-299`):**
1. Both are lexical. `phrasesAlreadyUsed` needs the same 2–4-gram at least 3 times across at least 2 sections, and drops n-grams that start or end on a stopword or contain chart terms. The motif is re-worded every time. `overusedTics` is a fixed list.
2. **Source:** Neptune in H11, ruling H12, aspects the Sun, Moon, Mercury, Mars and Jupiter. Every section is told to use "the aspecting planet's house and rulership", so each section re-derives the same meaning.
3. Outer planets have no home section, so the `workedHomes` / ALREADY READ ledger never marks a Neptune aspect as read.
4. The Sidereal frame re-delivers it through Uranus and Neptune drishti (P1-1).
5. DOCTRINE LENGTH (2), "each aspect interpreted once", is still pending.

#### P2-2 · J — two ayanamsa epochs on one dossier
**Sources (read):**
- `src/components/SiteFooter.tsx:9` uses `lahiriAyanamsaForDate(now…)`, so the footer shows **Δ 24°14′** for Dec 2026.
- `src/components/DossierHeader.tsx:70` shows `LAHIRI {ayanamsa} · {year}` from the chart, so the header shows **23°51′ · 1999**.
- The FrameControl Δ pill uses the chart value.
- DOCTRINE L39 cites "24°13′ LAHIRI OFFSET" as its example.

**Symptom (PDF):** both values print on one saved dossier with no label distinguishing them. The footer value is not the offset applied to this chart.

#### P2-3 · A — remaining stacking and determinism vocabulary in secondary copy
- `planet-descriptors.ts:46`: Ascendant "earliest-formed layer of a genuine interior".
- `:79`: "psychological precision", in a Jyotish descriptor.
- `:83-84`: "Nakshatra precision", "most psychologically specific".
- `:99`: Mars "before it passes through reflection".
- `:108-109`: Saturn "karma", "eventual reward … is durable".
- `:154-155`: "layered contradictions", "Tropical layer … Sidereal layer".
- `:160`: "Neither system shows it fully alone."
- `README.md:5,18,19,147`: "incarnational conditions", "karmic emphases", "the insight is load-bearing". These are GitHub-facing, not reader-facing.

#### P2-4 · D — the Sidereal nakshatra block carries Western psychological framing
**Source (read):** `interpretation-engine.ts:1390`, `Psychological quality: ${nData.psychologicalQuality}`, in every Sidereal nakshatra line. Locked decision 4 allows the nakshatra lord and deity; this is neither.

#### P2-5 · NEW — computed context carries instructions, including one to a section that does not exist
**Source (read):** `interpretation-engine.ts:827` (FALL) and `:971` tell the model to "see UNCOMPENSATED CONSTRAINT". That name exists only in a code comment (`prompts.ts:667`), not in any prompt. Instructions belong in prompts, where rule 1 versions them.

#### P2-6 · NEW — unsupported superlatives
**Symptom (PDF):**
- Divergence Mars: "the planet that changes most between them". All 12 change sign; no measure of "most" is computed.
- Sidereal Rahu/Ketu: "the most crowded point of pressure in the chart".

**Caught by:** nothing. Soft check proposed in §4.

#### P2-7 · NEW · B (latent) — the empty divergence state is false whenever it fires
**Source (read):** `interpretation-engine.ts:1756`: "None. The two frameworks do not part on any body in this chart." The ayanamsa moves every longitude by about 24°, so the frameworks always part in degree.

Effectively unreachable with a known time. Listed so the B fix covers it.

#### P2-8 · NEW — the high-latitude Ascendant is very sensitive to birth time, and nothing tells the reader
At 60–66° the formula is correct, but signs of short ascension rise in minutes. A rounded birth time can change the Ascendant sign, every house, and whether the Ascendant "holds" between frames. There is no tolerance note. (*Inferred* from geometry. The sensitivity was not measured per sign.)

#### P2-9 · D — the Tropical frame borrows Sidereal facts
**Source (read):** `interpretation-engine.ts:2180` `CROSS-CHART ACCURACY NOTE` gives Tropical sections the Sidereal sign and house. It is also an E source (P1-3).

#### P2-10 · A — "register is continuous across the shift"
**Source (read):** `interpretation-engine.ts:1668`. A same-element shift is presented as continuity, which is a mild flattening cue.

#### P2-11 · F (offline) — the rubric invites the rescue it should penalise
**Source (read):** the evaluator's context contains the same `ASPECT_DEFS` nature strings ("rarely examined", "tends to go unnoticed"). The evaluator reads "you barely count it as a skill" as anchored. Inferred from the shared context; not run, because that would be a billable rescore.

#### P2-12 · skill drift
`.claude/skills/tropical-sidereal-framework/SKILL.md:67,74` teaches E, and the `axis-output-quality` skill does not mention D, E or G. Per rule 12, both must move with the prompts.

---

## 3. Adversarial pass (Phase 1 step 2) — *measured* with the engine, no API

**Method.** Scratch harness `scan/adv.test.ts` calls `calculateDualChart`, `buildInterpretationContext`, `buildReadoutRows` and `buildFlips`. Charts 2 and 3 were found by searching 1985–2005 Melbourne births for the condition.

**Prevalence.** I sampled 4,000 random charts: years 1950–2005, latitudes −45 to +55, any time.

| Condition | Share of charts |
|---|---|
| Ascendant shifts | 78.2% |
| ≥1 shifted body keeps its house number (E fires) | 78.2% |
| No body or angle holds its sign (B fires) | 5.8% |

| Condition | Chart | What the engine emits | Findings that fire or worsen |
|---|---|---|---|
| **1. All bodies shift** | Reference chart. ASC Aries 18.1 → Pisces. Every body `=H`. | agree: `NOTHING ALLOCATED`, `PLAN WEIGHT: 0 concordance(s)`. Every Sidereal context: "House is unchanged … say so once". Sidereal Sun: `DIGNITY: peregrine` beside `JYOTISH: friend's sign`, plus Uranus and Neptune drishti. | **B** (P0-2), **E** on all 12 bodies (P1-3), **C/D** (P0-1), outer-planet drishti (P1-1), G (P1-4). The readout's Sidereal column shows fall, detriment, fall. |
| **2. Late-degree bodies hold sign, ASC shifts** | 1985-01-28 06:00. ASC Aquarius 13 → Capricorn. Moon, Venus, Mars, Jupiter, Saturn, Rahu and Ketu hold their sign; each **changes house** (e.g. Venus H2 → H3). | 7 × `SAME-SIGN CONCORDANCE … the character of this X is fixed across both, and only the life domain moves`. Sidereal Saturn `[peregrine]` in agree; its own section says "enemy's sign" (Jyotish). `C-MOON` rests on **Sidereal Aries 0°01′**. | **A**: "character is fixed" (P1-6, P1-7). **P0-8**: concordance decided by arc-minutes, framed as certain. **C**: agree and the Sidereal section disagree on Saturn's condition. The house changes are correctly D candidates (structural 2), so locked decision 2 is honoured here. |
| **3. ASC holds, planets shift** | 1985-02-07 04:00. ASC Capricorn 26.9 in both frames. Only Saturn holds its sign, so it keeps H11. | `C-SATURN` FULL CONCORDANCE (sign, dignity **and house**). `C-ASC` concordance. Every shifted body: `SIGN + HOUSE`. Plan: "Venus — DETRIMENT → EXALTATION" (Western). | **E** inverted: the house match for held Saturn is counted as agreement, although it is as arithmetic as in condition 1 (P1-3, P1-7). D ranking by the Western scheme (P0-1). Everything else behaves correctly. |
| **4. Latitude above 60°** | Tromsø 69.65°N, 1999-07-23, hourly. | ASC runs backwards from 20:00 to 00:00 (Sagittarius 0.3 → Scorpio 15.6 → Virgo 0.7 → Leo 1.5 → Cancer 29.2). The Sun's house jumps H9 → H10 → H12 → H1. 0% western ASC at ≤66°, 18.2% at 70°. | **P0-7** (NEW). At 60–66°: P2-8. |
| **5. Unknown birth time** | Reference date, noon placeholder. | Tropical Sun **Cancer 29°49′** (real: Leo). Moon Scorpio 29°36′ (real: Sagittarius 5°). `C-SUN` and `C-MOON` **FULL CONCORDANCE**, the label unchanged although houses are withheld. The context says signs "are accurate". Western `[FALL]` is still on the Sidereal Moon. | **P0-3** (NEW): concordance from placeholder artefacts. A: "least negotiable" applied to them. C/D persist. Houses, dasha and angles are correctly withheld. |

---

## 4. Gate gap analysis (Phase 1 step 3)

**Columns.**
- **Live**: `cacheScan` = pre-flight hard findings plus `detectBannedPhrasings`.
- **Rule**: `scanSectionRules`.
- **Fact**: `checkNumericFacts`.
- **Offline**: `gateForCache` evaluator plus clamps.

✗ means not caught; ◐ means partial.

| Finding | Live | Rule | Fact | Offline | Proposed deterministic check | False-positive risk and controls |
|---|---|---|---|---|---|---|
| P0-1 C/D dignity contradiction | ✗ | ✗ | ✗ | ✗ (evaluator sees the same Western labels) | **Fix at source first** (§6.1). Then `frame-dignity-term`: for each sentence that names a body and a dignity word, resolve the frame and compare the word to that frame's computed status. **Sidereal vocabulary:** exalted, debilitated, own sign, moolatrikona, friend's/neutral/enemy's sign. **Tropical vocabulary:** domicile, exaltation, detriment, fall, peregrine. Any Tropical-only word in a Sidereal section is **hard**. **Frame resolution in the Divergence:** an explicit marker (Sidereally, in Jyotish, Vedic; Tropically, Western), else the **sign name**, which identifies the frame because a shifted body has a different sign in each. | **Medium.** "fall" is an ordinary verb ("fall back", "falls in Pushya"). Match "in fall", "is in fall" or "[body] … fall" within one clause. "peregrine" and "detriment" have no ordinary use. Controls: "Mercury falls in Pushya" must pass; "the Moon's fall from favour" must pass. Severity `doctrine` until measured on the bench, then `hard`. |
| P0-2 B empty Concordance | ✗ | ✗ | ✗ | ✗ (in band) | **Fix at source:** when the plan has 0 concordances, serve a deterministic notice (as `unknown-time-notice.ts` does) and make no model call. Guard check `global-fixity-claim` in synthesis: `\b(nothing\|no part\|no placement)\b[^.]{0,60}\b(fixed\|holds?\|stable\|settled\|certain)\b`. | **Low.** It only runs in synthesis. Control: "nothing about that is settled for them" (a valid tension line) needs a person subject, so exclude when the clause subject is a pronoun for the person. |
| P0-3 unknown-time signs | ✗ | ✗ | ✗ | ✗ | **Fix at source:** compute the 00:00–23:59 sign range per body for unknown-time births. Mark the Moon (and the Sun or Mercury on an ingress day) `SIGN UNCERTAIN: X or Y`. Drop it from concordance. Correct the notice copy. Check `uncertain-sign-asserted`: a body marked uncertain whose sign is named without the alternative is **hard**. | **Low.** Deterministic from the context. |
| P0-4 I wrong count | ✗ | ✗ | ✗ (degrees only) | ✗ | **Fix at source:** the tally line names its population, e.g. "of the 7 traditional planets + Ascendant". Check `count-claim`: `\b(one\|…\|twelve\|\d+) of (your\|the\|their) (placements\|planets\|bodies\|personal planets)\b` and `(all\|none) of (your\|the) …`. Verify the number against the tally for the stated noun. A count with no matching population in the context is **hard**. | **Low–medium.** "two of your planets in Leo" refers to a subset. Verify against the per-sign or per-element tally when a sign or element word is in the clause; otherwise soft. |
| P0-5 C/F Closing contradiction | ✗ | ✗ | ✗ | ✗ (cross-section blind) | **Fix at source:** rewrite the Closing instruction (§6.4). Check `capacity-close`: rescue family (below) plus "what (the arrangement\|it) gives them", in synthesis/closing. A real cross-section contradiction check is not deterministic; see the H note. | **Low** for the literal family. |
| P0-6 cross-frame "both" claims | ✗ | ✗ | ✗ | ✗ | **Fix at source:** no Western aspects in the plan (§6.2). Check `cross-frame-aspect`: an aspect word in a sentence that names rulers of both angles ("lord of the Tropical Ascendant … lord of the Sidereal Lagna"), or "in both frames" bound to an aspect or conjunction word. **Hard.** | **Low**, given the specific markers. |
| P0-7 polar ASC | ✗ | ✗ | ✗ | ✗ | **Engine test:** for latitudes 67–75° across 0–360° RAMC, assert the ASC azimuth is in the eastern half (or whichever convention you ratify). Flag polar births in the context and the readout. | None (calculation test). |
| P0-8 arc-minute concordance | ✗ | ✗ | ✗ | ✗ | No cusp rule (rule 9). Fix the framing (§6.5). Optional: carry the existing `boundary-ambiguous` reason onto concordance entries as context, not as a rule for the prose. | n/a |
| P1-1 outer planets as grahas | ✗ | ✗ | ✗ | ✗ | **Fix at source:** filter to `GRAHAS` (+ Rahu/Ketu) in `formatJyotish*` and drishti. Check `outer-graha`: in sidereal sections, (Uranus\|Neptune\|Pluto) within one clause of (drishti\|glance\|aspects?\|looks?\|casts?\|same sign\|conjunct\|beside) is **hard**. | **Low.** A legitimate cross-frame mention ("Pluto, which Jyotish does not count") contains "not count", so exclude it. |
| P1-2 Western aspects | ✗ | ✗ | ✗ | ◐ (Sidereal sections only) | `western-aspect-in-sidereal`: in sidereal frame, `\b(square\|trine\|sextile\|opposition\|opposes\|orb\|applying\|separating)\b` within 40 chars of a planet name is **hard**. In synthesis, the same terms in a sentence resolved to the Sidereal frame (sign or marker, as P0-1) are **hard**. | **Medium.** "square" and "opposition" are ordinary English ("square with", "in opposition to her family"). Planet proximity controls it. Fixtures: "squares up to the task", "opposition from family". |
| P1-3 E matching house | ✗ | ✗ | ✗ | ✗ | **Fix at source:** delete the "say so once" line and the `:1525` clause. A matching house is emitted as nothing at all, or as `(house number arithmetic: no content)` for the plan only. Check `house-match-interpreted` (sidereal + synthesis): `(in\|stays in\|remains in\|keeps)\b[^.]{0,50}\b(house\|H\d+\|arena\|domain)\b[^.]{0,40}\bin both( charts\| frames\| frameworks\| systems)?\b`, plus `same house`, `house (is \|stays )?unchanged`, `doesn't (move\|change) house`, `(arena\|domain) holds`. | **Medium.** A *changed* house sentence names two different houses: exclude when two distinct ordinals or H-numbers appear in the sentence. Fixture: "moves from the fifth house in one chart to the sixth in the other" passes. |
| P1-4 G dasha forecast | ✗ | ✗ (tense defeats `PREDICTION_RES`) | ✗ | ✗ | **Fix at source** (SHARED_RULES `:847-848`, `CLOSER_MODES` `:319`, plan `:1699`). Check `dasha-forecast` (sidereal + synthesis): a sentence containing (dasha\|mahadasha\|antardasha\|bhukti\|sub-period\|this period\|this stretch\|this chapter) AND (already\|now\|currently\|at present\|gathering\|sharpen\|loosen\|intensif\|brings? forward\|until (Jan…Dec\|\d{4})\|from (Jan…Dec) \d{4}) is **hard**. | **Medium.** Locked decision 4 allows dasha *as context*: "You're in a Ketu period" must pass. The check fires only on change verbs and time adverbs. Fixtures: "The current period is Ketu's, the sign it sits in is …" passes; "this stretch sharpens it" fails. |
| P1-5 F rescue | ✗ | ✗ | ✗ | ✗ (the rubric shares the nature strings) | **Fix at source** (the five sources above). Extend `BANNED_RESCUE_PHRASINGS` (gate and scan only, rule 3) with a "discounted capacity" family: `undervalue[sd]?`, `underrate[sd]?`, `(barely\|hardly\|don't\|do not) (count\|credit)`, `discount(s\|ed)? (what\|it\|the)`, `what (the arrangement\|it) gives (them\|you)`. | **Medium.** "Others undervalue your work" describes a cost. Scope to the reader or person as subject: "you"/"they" in third-person sections. Fixture with another subject passes. |
| P1-6 A fixed copy | ✗ | n/a | n/a | n/a | Extend `scripts/verify-thesis.sh` (static copy) to fail on: `least negotiable`, `load-bearing`, `fixed ground`, `you were handed`, `the self you know`, `soul-level`, `beneath strategy`, `karmic trajectory`, `incarnational`, `psychological interior`. Add the same list to `BANNED_HIERARCHY_PHRASINGS` for generated prose. | **None** for static copy. For prose, "load-bearing" could appear about a building; accept. |
| P1-7 tautological concordance | ✗ | n/a | n/a | ✗ | Fix at source. Test: plan concordance and ranking text never lists dignity or ruler as separate from sign. | None. |
| P1-9 tension quota | ✗ | ✗ | ✗ | ✗ | Needs your ruling (A2). No check. | n/a |
| P1-10 prescriptions in prompts | ✗ | ✗ (prose only) | n/a | n/a | Extend `prompt-self-consistency` to run `PRESCRIPTION_RES` over section instructions, frame prompts, closer modes and `planet-descriptors`. | Low. |
| P2-1 H motif | ✗ | ✗ | ✗ | ◐ (repetition scored per section only) | **At source:** an outer-planet aspect gets one owning section, the first that reads it, in the ALREADY READ ledger, and later contexts mark it read (needs DOCTRINE LENGTH (2)). **Proxy check (soft):** lemma clusters across the thread. Count sections in which ≥2 lemmas of one cluster co-occur in a sentence (e.g. {group, ideal, dream, vision, collective} × {blur, dissolve, stand in, borrow, lose}). At ≥4 sections, feed it into `phrasesAlreadyUsed` as a theme to avoid. | **High** as a hard check, so keep it **soft** and use it to steer only. |
| P2-2 J ayanamsa | n/a | n/a | n/a | n/a | Test: footer and header render the same value, or the footer is labelled as today's. | None. |
| P2-6 superlatives | ✗ | ✗ | ✗ | ✗ | Soft `unsupported-superlative`: (the most\|the least\|the strongest\|the only\|more than any) + (planet\|placement\|point\|pressure\|change) with no ranking line in the context. | Medium. **Soft** only. |

---

## 5. New weaknesses outside A–J (Phase 1 step 4)

| ID | Severity | One line |
|---|---|---|
| P0-3 | P0 | The unknown-time notice says signs are accurate. The Moon's sign is undetermined on 44% of dates, and concordance is built on the placeholder. |
| P0-7 | P0 | The polar-circle Ascendant can be the western horizon point; houses then flip by six. No test, no flag. |
| P1-7 | P1 | Concordance and ranking count dignity and ruler, which are entailed by sign, as independent agreement. |
| P1-9 | P1 | The tension "single most defining" quota rests on an unratified draft. |
| P1-10 | P1 | Prescriptions ("must learn to", "must be consciously cultivated") in prompt text and fixed copy. |
| P2-5 | P2 | Computed context carries instructions, one pointing to a non-existent section. |
| P2-6 | P2 | Unsupported superlatives. |
| P2-7 | P2 | The empty-divergence copy is false when it fires. |
| P2-8 | P2 | Birth-time sensitivity of the Ascendant at 60–66°, unflagged. |
| — | process | The rater bench contains none of B–G, so `rescore` cannot measure their fixes. |

---

## 6. Fix plan — ordered by risk to readers

**Phase 2 conventions.**
- One commit per failure class, as asked. The order below is by reader risk.
- Every prompt-text commit follows CLAUDE.md rules 1–12 (rule 2: no demonstration of the banned move; rule 3: lists stay out of the prompt; rule 12: skills in the same PR).
- `READING_PROMPT_VERSION` is bumped once, at the end, with a dated PIPELINE-HISTORY entry.
- Proposed DOCTRINE text goes in the PR description only.

1. **C + D — one dignity scheme per frame, from one code path.**
   - Add `frameDignity(frame, planet, sign)`: Western for Tropical, `jyotishSignStatus` for Sidereal.
   - Route `formatPlanetBlock`, `formatEliteChartBlock`, `getDispositor`, `buildConflicts`/`buildStrengths`, `formatMoonEvidenceBlock`, the plan's `describe()` and ranking, and `readout.ts` `sDignity` through it.
   - Delete the Sidereal `DIGNITY:` line.
   - Scope `:1036` to the Tropical frame.
   - **Closes:** P0-1, P1-8, part of P0-6.
   - **Checks:** `frame-dignity-term`.
   - **Fixtures:** the 5 conditions.
2. **D — Jyotish only in the Sidereal frame.**
   - Filter outer planets out of drishti, conjunction, tenants and Sidereal plan bodies.
   - Remove Western aspects from the Sidereal J/S context (`:2146`).
   - Remove the plan's aspect evidence and the "aspect that survives the ayanamsa" sentence. The Divergence compares each frame's own evidence: Tropical aspects for the Tropical side, drishti and conjunction for the Sidereal side.
   - Scope SHARED_RULES `:808-812` so the lenses are separate toolkits.
   - Replace `Psychological quality` with the nakshatra lord and deity.
   - The tension is anchored on each frame's own link.
   - **Closes:** P1-1, P1-2, P0-6, P2-4, P2-9.
   - **Checks:** `outer-graha`, `western-aspect-in-sidereal`, `cross-frame-aspect`.
3. **B + E + A (Concordance) — replace the section.**
   - **My recommendation:**
     - Retire "Where the Chart Is Least Negotiable".
     - When a sign holds, the section becomes **"One sign, two readings"**: each frame reads the held sign with its own technique, side by side, with no claim that agreement confirms anything.
     - When nothing holds, the section is a **deterministic notice with no model call**, true by construction. For example: "Every body changes sign between the frames. The house numbers match because the Ascendant moved with them; that is arithmetic and carries no meaning."
   - Delete the "say so once" line, the `:1525` clause, the FULL-CONCORDANCE house component and the Tropical cross-chart note.
   - Rewrite the agree, diverge and closing descriptors and the method page.
   - **Closes:** P0-2, P0-8 (framing), P1-3, P1-7, P2-7, the confirming half of P1-6.
   - **Checks:** `house-match-interpreted`, `global-fixity-claim`.
4. **F + C (Closing) — remove the rescue sources.**
   - PART 3 `:1110-1111`, tropical sun `:1632`, the Moon closer `:313` and the aspect nature strings `:313/:315` state what the aspect does, not whether the person notices it.
   - The Closing instruction asks how the person lives inside the divergence *without presupposing an arrangement or a payoff*, and must not contradict the Tension (it is given the Tension as prior text already).
   - **Closes:** P1-5, P0-5, P2-11.
   - **Checks:** extended rescue family, `capacity-close`.
5. **G — the dasha as context.**
   - SHARED_RULES `:847-848`: the dasha is named as the period in effect, with no verbs of change.
   - Rewrite `CLOSER_MODES.sidereal.sun` `:319`. Plan `:1699`: "the period in effect is …".
   - **Closes:** P1-4.
   - **Check:** `dasha-forecast`.
6. **Unknown birth time (NEW P0-3).**
   - Sign-range computation, `SIGN UNCERTAIN` in the context, exclusion from concordance, corrected notice copy.
   - Needs no DOCTRINE ruling. It is a calculation truth.
   - **Check:** `uncertain-sign-asserted`.
7. **I — counts.** Population named in the tally lines, plus `count-claim`. **Closes:** P0-4.
8. **A — fixed copy.** ReadingPanel subtitles and kickers, `planet-descriptors`, PreviewLanding, method page, README. `verify-thesis.sh` list extended; prescriptions removed (P1-10). **Closes:** P1-6, P2-3, P1-10.
9. **Tests and fixtures.**
   - One fixture per adversarial condition (§3), pinned at the context level: no Western dignity term in a Sidereal context, no outer planet in drishti, no "house unchanged", and empty agree produces the deterministic notice.
   - Positive and negative prose fixtures for every new check. Each must contain a second-person sentence (CLAUDE.md, Tests).
   - Add B–G sections from the reference reading to a scan-only fixture, so the regression is measurable without spend.
10. **H, J, polar (lowest reader risk, or needs a ruling first).**
    - J: label the footer as today's offset, or use the chart's.
    - Polar: compare against a reference ephemeris, then fix and test; flag polar births in the readout.
    - H: the ALREADY READ ledger for outer-planet aspects, after DOCTRINE LENGTH (2).

**Rulings I need from you before or during Phase 2** (they go in the PR description as proposed text):
- The five locked decisions, as DOCTRINE wording.
- The Concordance replacement in step 3: the "One sign, two readings" section plus the deterministic empty state.
- The polar Ascendant convention.
- Whether the tension keeps "single most defining" (A2).

**Verification after Phase 2.**
- `npm test`, `npm run lint` and `npm run rescore -- --audit` must hold or beat §1.2.
- The scratch scan over the reference text must now flag B–G (§1.3 re-run).
- Then, with your cost confirmation, regenerate and show a before/after table for every P0 and P1.

**Spend estimate for that regeneration** (Opus at $4 in / $20 out per MTok, `src/lib/model-pricing.ts`):
- **agree, diverge, tension and closing only:** about $1, up to about $2 if each needs a cache-regen. These must be threaded on the *old* Sidereal text, which still carries the D, E and G faults. The Divergence would echo them, so this under-measures the fix.
- **All 21 sections (recommended):** about $3–4, up to about $6.

I will ask before either.
