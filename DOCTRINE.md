# AXIS DOCTRINE

> **Canonical for:** product law, meaning what the product, its copy and its prompts may say or do. Every section above the *SUPERSEDED / NON-BINDING DRAFTS* appendix at the bottom is binding. Nothing in that appendix is. Only Kay ratifies law; agents may draft, but a draft stays in the appendix until she ratifies it. **Lives elsewhere:** how the code implements this → `CLAUDE.md`; overview and methodology → `README.md`.

The product thesis (Kay, 2 January 2027: "sidereal and tropical do merge now"): Tropical and
Sidereal **come together in one reading about one person, and that reading is the deliverable**.
It describes how the two interact in the person. Neither cancels the other: where they disagree,
both stay true, and the reading shows what it is like to live with both. It never averages them
or picks a winner. Every line of copy serves that thesis.

*This replaces "the divergence is the deliverable … never resolved, merged, averaged, or closed".*

## THE LAW (claim-level)

No sentence in user-facing copy or model-facing prompt text may state or imply that the
two systems resolve into one answer, one truth, or one picture.

This is the test every line is judged by. It is a claim-level test, not a word test:
copy containing none of the banned words can still fail it — "the complete picture",
"one truth", "the full story of who you are", "discover your truth" all fail THE LAW
while passing any grep.

**One life, two charts (ratified 29 December 2026, amended 2 January 2027).** The main reading
merges both charts into one account of how one person experiences life. That does not breach THE
LAW: the person is one, and each chart keeps its own positions and technique. Where the charts disagree, the disagreement stays in the reading as a
contradiction the person lives with. The reading never picks a side, never averages the two,
and never says the charts agree in the end or add up to who the reader really is.

## THE SMOKE DETECTOR (word-level)

Grep-able tripwires, when used as achieved states. Banned for the inter-system
relationship (the relationship between the Tropical and Sidereal charts):

> synthesis · synthesize · integrate · integration · merge · reconcile · resolve ·
> unify · blend · harmonize · bridge · "both truths meet"

Amended 2 January 2027: saying that the two charts merge, combine or come together **in the
reading, or in the person**, passes. It fails if it says one cancels the other, or that both come
down to one answer.

A hit means: audit the sentence against THE LAW. It does not automatically fail — "the
tension resolves nothing" passes; "the two charts reconcile" fails. A clean grep does
NOT mean the copy passes; the grep finds candidates, THE LAW decides. **The claim-level
test:** any claim implying the two systems resolve into one answer fails, regardless of
wording.

## NAMING

**"The Divergence"** is the name for how the two charts differ in one life (ratified July
2026 — supersedes both the old "Synthesis" and the interim "The Gap"). Since 29 December 2026
it is what the main reading is about, and no longer a third part read after the other two.
Never "Synthesis". Never "Integration". Never "The Gap". The two separate readings are
**the Tropical account** and **the Sidereal account**.

**Vocabulary hierarchy (strict):**
- **Offset** = the geometric quantity only — the `Lahiri offset 24°13′` wheel callout,
  the Δ column. Never the meaning.
- **Divergence** = the meaning — the reading layer and the brand term.
- **"Gap" and "distance" are NOT product terms.** Remove them from copy where they name
  the concept. (Ordinary uses of the words in unrelated prose are fine.)

Internal identifiers (the `synthesis` reading-type key, cache keys, exported constant
names) are exempt — renaming them breaks caches and APIs for zero user-visible benefit.
The exemption covers identifiers only, never rendered or prompt-visible text, and never
CSS class names (which are renamed to the Divergence family).

## CO-VISIBILITY

No UI may hide one system while showing the other. Tropical and Sidereal are always
presented together — wheels, fact tables, readings.

The main reading names both charts in every heading, at the same size (THE MAIN READING, PLANET BY
PLANET 3). The Tropical account and the Sidereal account are
unlocked together, never one without the other.

## READING SURFACE (rewritten 29 December 2026)

The chrome rules hold everywhere: radius 0, hairline rules, void background, no cards, no shadows. The long-form reading column is sized for sustained reading:

- measure ~65 characters
- 23px at a line height of about 1.5, in Newsreader
- set straight on void, with no raised panel behind it

## COLOR SYSTEM (copper ratified — July 2026; values replaced 29 December 2026)

**Copper is the primary accent, ratified July 2026.** There is no gold token. Copper must look
like copper, never brass or pale yellow.

| Token | Value | Role |
|---|---|---|
| `--copper` | `#CB6A43` | Things you press or follow: the button fill, links, small copper labels, degrees. The X of AXIS, flat |
| `--ring` | `#CB6A43` | The metal of the wheel |
| `--live` | `#2CC8C0` | On now: the chosen zodiac, the open tab, the selected placement, keyboard focus. Never decoration |
| `--changed` | `#B79CFF` | A sign that differs between the two charts |
| `--other-person` | `#C8B3FF` | The second person when two people are read together |

Surfaces: void `#02030A`; fields and panels `#131114`, neutral and never a lighter navy. Text:
headings `#F1EFF6`, body `#CFCBD8`, long reading `#D3CFDA`, hints `#A6A2B2`. Hairlines are neutral
(`--line`), not copper.

`--copper` and `--ring` share a value and stay two tokens, so the metal can be tuned without
moving the buttons. Each screen has one filled copper button. The two-tier copper linework rule,
`--copper-bright`, `--copper-light` and `--violet` are deleted.

No gradient may blend two accent colors (e.g. copper→cyan). Use a single-accent treatment.

Status: implemented (`src/app/globals.css`).

## PRINT SURFACE — SAVED EDITION (December 2026, Kay's ruling; replaces the November paper edition)

"Save as PDF" makes a copy to keep, not to print, so it stays dark like the site. The saved PDF keeps the screen theme as it is: the void and the screen palette, with no remap for paper. Backgrounds are forced, so the dark ground and the light text always print together, page margins included. Interactive controls do not print, nor do the starfield and the noise grain. The whole reading prints in reading order, whatever was open on screen.

## MOOD (a copper instrument in a night sky; replaces "live telemetry", 29 December 2026)

One thing on every page is made of metal: the zodiac wheel. Everything else is dark ground, one
serif and thin lines, so the wheel stays the only object. When a page needs more interest, move the
camera on the wheel before adding anything new.

- **Type.** Newsreader sets everything you read, press or fill in. Cinzel appears in AXIS, TROPICAL
  and SIDEREAL, nowhere else. Courier Prime sets positions only: degrees, signs, houses.
- **Capitals.** Only AXIS, TROPICAL, SIDEREAL and the descriptor beside the wordmark. No small
  capital label above a heading. Every other label is in sentence case, "Lahiri offset" and
  "Save as PDF" included (Kay, December 2026).
- **Motion.** Movement answers the reader: the ring turns when they switch zodiac, and the camera
  moves to what they are reading about. Nothing fades or slides in on scroll. Under
  `prefers-reduced-motion` the wheel goes straight to its place.
- **Home page.** It leads with the headline, and AXIS signs it at a smaller size. The whole wheel
  shows, clear of the birth form, which is on the page. At most three thin copper rings stand
  close around it and none runs behind the words (Kay, 2 January 2027; replaces the December
  ruling that the rings in the ground stay). The header holds
  AXIS and Log in, at the top right. Method is linked lower down and in the footer, never in the
  header. Compatibility is not linked, and there is no Sample page.

Status: implemented (`src/app/globals.css`, `lib/sky/`, `lib/reading-focus.ts`).

## PROOF (no fabrication)

No invented testimonials, user counts, ratings, or quotes anywhere in the product,
including placeholders. Proof sections ship empty until real data exists.

## AMENDMENT — FRAME-SHIFT WHEEL (ratified July 2026)

This amendment records a ratified product decision and governs the results page. It
supersedes the two-wheels-side-by-side layout and the two-column reading layout.
Future runs must not "correct" the single-panel layout back to two columns.

1. **The frame-shift wheel is the reading wheel.** One wheel; a Tropical/Sidereal
   toggle rotates the zodiac band by the live Lahiri ayanamsa. The rotation IS the
   divergence, rendered kinetically. The earlier **dual-ring (two concentric rings)**
   commitment (Appendix A1) is **retired**, as is the **two-wheels-side-by-side** layout.

2. **One reading panel, driven by the toggle.** *(Superseded by READING AND CHART, December 2026.)* The two-column Tropical/Sidereal
   reading layout is superseded: a single reading panel shows the active frame's
   prose (Tropical frame → Tropical sections, Sidereal frame → Sidereal sections).

3. **Co-visibility is redefined.** It is satisfied by (a) the always-rendered readout
   table — every body with its Tropical column, Sidereal column, and Δ-sign column,
   shown in *every* toggle state — and (b) the persistent
   `Lahiri offset` line beside the wheel. Interpretive **prose** may follow the active frame;
   **positional data never hides.** This is the CO-VISIBILITY section applied to the
   frame-shift wheel: prose can be single-frame precisely because the positional
   readout is not.

4. **The main reading is frame-independent** (amended 29 December 2026). It draws on both
   charts, so turning the wheel never changes it and never hides it.

5. **The production wheel is the copper zodiac wheel** (amended 29 December 2026). Its crop is
   always a hard edge, never a fade. The Stellar, graticule and plate treatments are deleted when it
   ships. Status: implemented (`lib/sky/`).

6. **The turn is the signature movement** (MOOD). It runs long enough for the divergence to be
   legible in motion; under `prefers-reduced-motion` it is instant, with the offset still legible
   via the static Δ callout arc.

7. **The landing hero uses the reading wheel** (ratified December 2026; amended 29 and 31 December 2026). The landing page shows the same copper wheel, close on today's Sun and running off the screen, on the sky as it is right now, computed for the Royal Observatory, Greenwich and labelled as such, with the frame toggle. It is not shown whole there: Kay found the whole wheel small and odd on that page (31 December 2026). The dual-ring explanatory instrument is retired on the landing page too. Status: implemented.

## SIGN-BOUNDARY CUSPS — DEREGISTERED (ratified August 2026)

Sign-boundary cusps — the named-cusp concept ("Cusp of Oscillation", "Cusp of
Power", etc.) — are DEREGISTERED. AXIS reads the divergence between Tropical and
Sidereal systems; within-system boundary mysticism is off-thesis.

PROHIBITED:
- No named sign-boundary cusps in any reading. A planet within 3° of a sign
  boundary is a normal placement in its sign, read through its house.
- No CUSP RULE, CUSP NOTE, or mandated cusp paragraph in prompts.ts or the
  interpretation engine.
- No src/lib/cusps.ts. The named-cusp data set is deleted and must not return.
- Agents must NOT re-introduce cusp naming as a "missing feature." Its absence
  is intentional and ratified.

NOT AFFECTED: House cusps (Whole Sign house boundaries) are unrelated astronomy
and remain fully in use.

RETAINED: The cross-system cusp observation — noting when a planet is
boundary-ambiguous in one system but settled in the other — is retained as
divergence content, since it reads the inter-system relationship rather than
within-system blending.

## COMPATIBILITY (SYNASTRY) — PARALLEL FRAMES (ratified December 2026)

Ratified by Kay on 18 December 2026.

This ruling DELETES COMPATIBILITY (SYNASTRY) — DUAL-SYSTEM BY SIGN-SHIFT OVERLAY
(August 2026) from the body of this file. That section moves to the appendix as
A4, retired, kept for history only. Deleted with it: the tropical spine, "the
PRIMARY reading", the sidereal overlay, "NOT a second parallel synastry", and
criterion b as a named future extension.

THE RULING:

1. **Both frames, in parallel, neither primary.** Compatibility is read in the
   Tropical frame and in the Sidereal frame. Each reads the pair with its own
   technique and neither is the template for the other (FRAME TECHNIQUE 3, 4;
   THE READING AS ONE DOCUMENT). A link found in both frames is read twice, once
   by each frame in its own terms, and adds no certainty.

2. **The Tropical frame** computes degree inter-aspects between the two charts
   (the five major aspects, orb-weighted, orb never shown in prose) and the
   midpoint composite. Its computation is unchanged.

3. **The Sidereal frame** uses Jyotish technique only, across the two charts:
   whole-sign graha drishti cast from one person's grahas onto the other's;
   same-sign conjunction between them; each graha read through its Jyotish sign
   status in its own chart; and each person's grahas placed in the other's houses,
   counted whole-sign from the other's Lagna, only where that Lagna is known. No
   Western degree aspects, no Uranus, Neptune or Pluto, no composite.
   Ashtakoota (guna milan) and Kuja dosha are EXCLUDED by ruling: each returns a
   verdict on the pair, not a description of it.

4. **The composite is the Tropical frame's own construct.** It is tropical only.
   It does not stand above both frames as "the relationship"; its claims are
   tropical claims. A sidereal midpoint composite remains undefined and excluded.
   The PRECEDENT is retained unchanged: a sidereal analogue of a tropical-native
   construct requires an explicit meaning ruling before it is computed, and the
   same holds in reverse for a tropical analogue of a sidereal-native one.

5. **No recomputed sidereal degree grid.** A degree aspect between two charts
   moves between frames only by the difference between the two people's
   ayanamsa (about 0.014° per year of age between them), so a sidereal degree
   grid is arithmetic, near-identical to the tropical one, and is barred from the
   Sidereal frame by FRAME TECHNIQUE 4. It is not computed. Presence/absence
   divergence is met by 6(a), across techniques.

6. **The Divergence between two charts** is read after both frames and
   presupposes both. Its evidence is:
   (a) a link between two bodies (A's X and B's Y) that one frame's technique
       makes and the other's does not: a tropical aspect with no drishti or
       conjunction between the same pair, or a drishti or conjunction with no
       tropical aspect in orb;
   (b) a linked body that changes sign between frames in its own chart (the
       August criterion a, kept as evidence, no longer as an overlay).
   A link present in both frames is not agreement and is not divergence content.
   The composite has no sidereal counterpart, so it is not divergence content in
   itself. The Divergence names where the two accounts of the pair part and
   leaves them standing. It never says which account of the relationship is true.

7. **One document, in order:** the Tropical part, the Sidereal part, then The
   Divergence. Second person plural throughout. The `central_dynamic` section is
   DELETED: it asks for "the one most defining feature" that "makes everything
   else cohere", the quota DECEMBER 2026 RULINGS 2 removed from the natal
   reading. `navigation` (What Each Chart Requires) closes the Tropical part.

8. **Unknown birth time.** Cross-chart drishti and conjunction are counted by
   sign and stand without a birth time, except for a body whose sign changes
   during the birth day, which is named in both signs or not linked (FRAME
   TECHNIQUE 6). House placements and the composite's angles need the known
   Lagna and are omitted without it.

9. **Co-visibility.** The synastry instrument shows both frames' links. No UI
   shows one frame's contacts while hiding the other's.

VOCABULARY: the line naming `central_dynamic` as the synastry closing identifier
is deleted with the section.

Status: ruled, not implemented. The live /synastry still runs the August overlay until it is rebuilt to this ruling.

## IDENTITY & STORAGE TIERS (ratified September 2026)

AXIS has three identity tiers. Storage obligations are scoped to tier; they do
not apply product-wide. AXIS makes no product-wide no-storage claim.

FREE (Orientation)
- Anonymous. No account, no email, no PII.
- Nothing is persisted beyond the anonymous 30-day birth-data cache. This is an
  architectural fact, not a user-facing guarantee. The UI makes no explicit
  no-storage promise.

ONE-OFF (Dossier)
- Buyer identity = the email Stripe already collects at checkout, read
  server-side from the Stripe session. No custom email field is built; no email
  input UI is added; Stripe's collection notice is the point-of-capture notice.
- One purchase unlocks the Tropical account and the Sidereal account together
  (THE READING AS ONE DOCUMENT 8).
- Purchase binds to a durably stored reading. Identity model is email ->
  [readings] (one email may own several readings with distinct birth data),
  never email -> single reading.
- Durable reading storage is a DISTINCT LAYER from the 30-day cache. The cache
  remains a performance/dedup optimization and is NEVER the archive. Cache must
  never substitute for user-controlled storage.
- Re-access window is bounded, not perpetual: RETENTION PERIOD TO BE SET.
  Beyond the window, a re-request regenerates. (Expiry mechanism is unbuilt
  infrastructure to be scoped at phase-2 build time.)

SUBSCRIPTION
- Full account: auth, persistence, entitlement. Email is the account key.
- A one-off buyer who later subscribes is the SAME IDENTITY LEVELLED UP, not a
  second store. One-off email and subscription account share one identity
  primitive.

CROSS-TIER OBLIGATIONS (one-off + subscription only)
- Any tier storing PII (email) or durable readings inherits: a lawful basis and
  notice at point of collection, user-triggered deletion, and export. One-off
  buyers fall under the SAME deletion/export regime as subscribers, not a
  separate lighter one.
- Capturing an email crosses the PII line even without a password. "No account"
  is not "no obligation."

RESOLVES (standing open item)
- Cache-as-paywall conflict (Redis keyed on birth data, not purchase token):
  resolved. Re-access checks the purchase->reading binding, not the anonymous
  cache.

STATUS: Ratified as product law. NOT YET IMPLEMENTED. Phase-2 (paywall)
decision; does not reorder phase-1 (foundations + gate) work. Supersedes the
prior unratified "accounts = v2 / nothing stored product-wide" framing, which
lived only in memory and was never canonical.

---

## VALENCE FOLLOWS EVIDENCE (ratified November 2026)

A section's closing paragraph lands on what living the section's central pattern is like in the direction the evidence points: a cost where the evidence establishes a cost, a capacity where it establishes a capacity, both where it establishes both. No close, and no section, is required to state a cost. The rescue bans (difficulty to gift, ease to hidden strength) and SHADOW COVERAGE (no manufactured shadow) are unchanged: a real cost is never converted into a capacity, and neither a cost nor a capacity may be added that the evidence did not establish.

---

## NO SHOWN WORKING (ratified December 2026)

The chart is the reason for a claim, never the content of a sentence on its own. Reading prose never contains: an orb figure or orb class (tight, close, moderate, wide, "exact in orb"); aspect motion (applying, separating); a gloss of what a house means; a bare list of the houses a planet rules; a nakshatra's lord and deity given as a pair. Orb and motion set an aspect's weight silently. A lordship, nakshatra lord or deity appears only where it is the reason for the claim, inside the sentence that makes it. A reason never gets its own sentence after the claim. A dasha's dates appear once in a reading. Technique may be shown in full in the Chart tab's entries.

Amended 29 December 2026: the main reading may name planets, signs, houses, both charts, and a relationship in plain words ("Uranus sits opposite your Moon in the Tropical chart"). It still names no orb, no motion, no house meaning, no nakshatra and no period (THE MAIN READING, PLANET BY PLANET 3). The rule above governs the Tropical account and the Sidereal account in full. The dasha's dates appear once, in the Sidereal account.
Status: the amendment is implemented with the main reading. The rule above: implemented in v10.67; completed in v10.68, including the dasha clause (the Lagna section names the period once, with its dates).

---

## THE READING AS ONE DOCUMENT (ratified December 2026; rewritten 29 December 2026)

The rewrite deletes the fixed order of the Tropical part, the Sidereal part, then The Divergence. That version is kept for history as appendix A9.

**1, 2 and 4–7. Replaced** by THE MAIN READING, PLANET BY PLANET, below. The earlier text is appendix A11.

**3. Contradictions stay in** (THE LAW: One life, two charts).

**8. The Tropical account and the Sidereal account** are two separate readings, available after payment. Neither is the template for the other. The Tropical account opens on the shape of the chart and is organised by three to five themes, never by planet. The Sidereal account is organised by its own technique: the Lagna lord as the spine, the house lords, and whether the strongest indications point the same way or tilt. It ends on the current chapter (FRAME TECHNIQUE 4). In each account an aspect belongs to one theme and is never re-derived. This meets LENGTH (2).

**9. Not ruled yet:** how much of the main reading is free, and how long it is. Compatibility keeps its own order (COMPATIBILITY 7) until Kay rules on it.

Amended December 2026: without a birth time by THE READING WITHOUT A BIRTH TIME; the length by LENGTH FOLLOWS EVIDENCE.

Status: the main reading is implemented (THE MAIN READING, PLANET BY PLANET). The two separate accounts are not. The three-part letter this rewrite deletes shows only when `NEXT_PUBLIC_AXIS_MAIN_READING=false`.

---

## THE MAIN READING, PLANET BY PLANET (29 December 2026)

Kay's ruling of 29 December 2026. It becomes law when Kay merges the pull request that adds it (#338), and replaces points 1, 2, 4, 5, 6 and 7 of THE READING AS ONE DOCUMENT. Points 3, 8 and 9 stand.

1. **One reading about one person, one entry per planet.** The rising sign, the Sun, Moon, Mercury, Venus, Mars, Jupiter and Saturn, and the North node.
2. **Two placements, one person.** Each entry works from the planet's whole placement in both charts (sign, house, condition, ruler and closest relationships) and describes what the two do together in the person. It never describes one chart and then the other. That belongs to the Tropical account and the Sidereal account.
3. **The evidence is in the open.** Every heading gives both placements at the same size. An entry names any other planet it relies on, and that planet's chart. A claim neither chart supports is deleted. "Where this comes from" is dropped.
4. **No scenes.** Everyday life appears as a habit, never as a staged scene with a cast, a place or a jump in time.
5. **Specific enough to be wrong.** Every entry carries at least one claim a different chart would contradict, and rests on more than the two signs.
6. **One plan from both charts**, made before any prose is written. It decides what each pair does together, and gives a pattern that several planets share to one of them. The writer receives the plan, a short brief and examples, never the rubric.

"What the two do together" describes the person. Each chart keeps its own positions and technique (THE LAW, *One life, two charts*).

Status: implemented; the default reading (Kay, 30 December 2026). Not measured against the model.

---

## READING AND CHART (ratified December 2026)

The results page has four tabs: Chart, Reading, Timeline and Compatibility (amended 2 January 2027; previously Chart and Reading). Timeline holds the dasha timeline. Compatibility reads this chart with one other person's, whose details are all it asks for. Chart holds the frame-shift wheel and readout, unchanged (FRAME-SHIFT WHEEL 1, 3, 5, 6). Selecting a body opens its entry in both frames side by side, where technique may be shown. Reading holds the main reading (THE READING AS ONE DOCUMENT). The Tropical account and the Sidereal account each have their own place, open after payment (amended 29 December 2026). The results page opens on Chart, where the wheel turns once, with a link to the Reading. This replaces FRAME-SHIFT WHEEL 2 and restates FRAME-SHIFT WHEEL 4 for this layout.
Status: the four tabs are implemented, and the main reading. The two separate accounts are not.

---

## LENGTH (ratified November 2026)

A natal reading targets about 8,000 words. Length is cut by removing requirements, never by lowering budgets alone (v10.30 lowered the bands and kept every requirement, and the model overran them). The ruled cuts:
(1) The tropical Key Aspects section is deleted. Aspects between outer planets that only it covered (for example Neptune–Pluto) are dropped, not moved. They are generational, and a claim built on one excludes almost no one (FALSIFIABILITY).
(2) Each aspect is interpreted once, in its owning section, and named in a clause elsewhere. Only aspects a section owns count toward its aspect allowance.
(3) Deleted 29 December 2026 with the three-part order (THE READING AS ONE DOCUMENT).
(4) Each cut lowers the affected band in SECTION_WORD_BANDS by what it removes, in the same change.
(5) The landing copy states the MEASURED length of real readings, never the target (PROOF).
Amended December 2026 by LENGTH FOLLOWS EVIDENCE: about 8,000 words is a ceiling, not a quota.
Status: (1) implemented in v10.61. (2) and (5) pending. (2) will be met by the letter's aspect ledger (THE READING AS ONE DOCUMENT); it is not built for the section pipeline.

---

## FRAME TECHNIQUE (ratified December 2026)

Ratified by Kay on 6 December 2026, as proposed in PR #283 (prompt audit 2026-12).

1. **Houses.** Whole Sign houses in both frames.
2. **A matching house is arithmetic.** A body keeps its house number exactly when it and the Ascendant both change sign or both keep it. A matching house number is never interpreted, never "the same arena" and never agreement. Only a changed house is divergence content. In the main reading a house number the two charts share may be used as evidence; the match itself is never offered as agreement or confirmation (amended 29 December 2026).
3. **THE LAW applies to agreement too.** No sentence may rank one frame over the other, stack one on the other, confirm one by the other, or flatten the two into one picture. A sign held in both frames is read twice, once by each frame in its own terms, and adds no certainty. In the main reading a sign the two charts share may be used as evidence, and the match itself is never offered as agreement or confirmation (amended 29 December 2026).
4. **The Sidereal frame uses Jyotish technique only**: whole-sign graha drishti and same-sign conjunction; Jyotish sign status (exalted, moolatrikona, own, friend's, neutral, enemy's, debilitated); nakshatra lord and deity; house lordship; the dasha read as a chapter: the mahadasha and antardasha lords read through their natal condition, the houses they rule and occupy, and what the period brings to the foreground, in the present tense, with no events and no forecasts. Its dates appear once. No Tropical analogue is computed or written without its own ruling (amended December 2026). It uses no Western degree aspects, no Uranus, Neptune or Pluto as grahas, and no domicile, detriment, fall or peregrine.
5. **The Divergence is written in the second person**, like the rest of the reading (amended December 2026; previously third person). No gendered pronoun is ever used of the reader. Status: implemented in v10.69.
6. **Unknown birth time.** A body whose sign changes during the birth day has no single sign; copy and prose name both signs or neither. Extended December 2026 by THE READING WITHOUT A BIRTH TIME, and to a known but imprecise time by BIRTH-TIME PRECISION.

---

## DECEMBER 2026 RULINGS (ratified December 2026)

Kay's rulings on the three questions the 2026-12 prompt audit left open (PR #283, implemented in PR #284).

1. **The Concordance is "One Sign, Two Readings".** It replaces "Where the Chart Is Least Negotiable". When no body holds its sign, the section is a fixed notice and no model call is made. The main reading has no such section (29 December 2026); this governs the section pipeline only.
2. **The central tension is one tension, the one the linking evidence supports.** No instruction asks for the "single most defining" friction. The section ends on how the divergence is lived, never on which account is true.
3. **The Ascendant is the eastern horizon point**, at every latitude. A birth inside a polar circle is flagged in the readout.

---

## DASHA TIMELINE (ratified December 2026)

Ratified by Kay on 18 December 2026. The results page carries a Vimshottari dasha timeline: the Sidereal frame's chapters laid out in time.

1. **Where.** Its own tab, Timeline (amended 2 January 2027; previously the Chart tab, below the body entries). The current period's dates appear once in prose, in the Sidereal account (NO SHOWN WORKING). The timeline adds nothing to the main reading.
2. **What it shows.** The nine mahadashas from birth, each with its lord and its start and end month, and the antardashas of the mahadasha in effect. The period in effect is marked as now. Past, current and future periods are all shown. Nothing finer than the antardasha is shown: the data cannot carry it. Above the tables the same periods are drawn on two copper rulers cut in years, with today on the live line (31 December 2026).
3. **Data, not prose.** No period carries interpretive text, past, present or future. A future period is a lord and two dates, never what it will bring (FRAME TECHNIQUE 4: no events, no forecasts). No model call is made for the timeline.
4. **Precision.** Months, never days. A boundary within 60 days of today is marked "in transition", as the reading's dasha context is. One line states that the boundaries move about nine days for each arcminute of the Moon.
5. **Unknown birth time.** No timeline is computed. Its place shows a fixed notice that the dasha periods need a birth time. It is never left blank, and never filled with dates cast from a noon birth.
6. **A Sidereal technique, labelled as one.** The timeline is headed "SIDEREAL Vimshottari periods" and shows in every frame-toggle state, as the readout does. It hides and replaces nothing Tropical: the wheel and the readout stay co-visible (CO-VISIBILITY, FRAME-SHIFT WHEEL 3). No Tropical timeline (progressions, profections, transits) is computed beside it. Under FRAME TECHNIQUE 4 that needs its own ruling, and its absence is deliberate, not a missing feature. The timeline is never presented as the chart's timeline, and never ranked against the Tropical frame.

Status: ratified and implemented (`computeVimshottariTimeline`, `components/DashaTimeline.tsx`).

---

## THE READING WITHOUT A BIRTH TIME (ratified December 2026)

Ratified by Kay on 19 December 2026, as drafted in appendix A5.

Amends THE READING AS ONE DOCUMENT for a chart with no birth time. That ruling makes the Lagna lord the Sidereal part's spine and ends the part on the current chapter; with no birth time there is no Lagna and no dasha (DASHA TIMELINE 5), so as written it cannot be met. No agent may "restore" a Lagna lord, a house or a dasha cast from the noon fallback.

1. **Nothing is read from a noon chart.** No Ascendant, Midheaven, house, chart ruler, Lagna, Lagna lord, house lordship, dasha or Lagna-derived yoga computed from the noon fallback reaches the writer or the reader, and the plan is built without them.
2. **The Tropical part** opens on the shape of the chart as the time-free facts give it (sign balance, dispositor endings, receptions, stelliums, aspects) and is organised by its themes as before.
3. **The Sidereal part** has no Lagna lord, no house lords and no houses. Its spine is the plan's central claim, built from what holds without a time: Jyotish sign status, whole-sign graha drishti and same-sign conjunction, nakshatras, and yogas that do not depend on the Lagna. It has no chapter, so it closes on its last theme.
4. **Each of the two parts says once, in its opening, that the birth time is unknown** and what that leaves out. A body whose sign changes during the birth day is named in both signs, or left out, in every part (FRAME TECHNIQUE 6).
5. **Length follows the removed requirements** (LENGTH 4; LENGTH FOLLOWS EVIDENCE 4).

Amended 29 December 2026: points 2 and 3 govern the Tropical account and the Sidereal account. The main reading is planned from the time-free facts of both charts, and says once, near its start, that the birth time is unknown and what that leaves out.

Status: points 1–4 implemented in the letter (PR #320, `letter-writer-v6`), not yet measured against the model. Point 5 implemented in `letter-writer-v9` (LENGTH FOLLOWS EVIDENCE 4).

---

## LENGTH FOLLOWS EVIDENCE (ratified December 2026)

Ratified by Kay on 19 December 2026, as drafted in appendix A6, with its starting values accepted and its rationale restated.

Amends LENGTH and THE READING AS ONE DOCUMENT. Both fix a natal reading at about 8,000 words whatever the chart holds, and the letter's code targets 7,500 (Tropical 3,000, Sidereal 2,800, The Divergence 1,700, each ±10%) on every chart. That breaks LENGTH 4 wherever a chart cannot meet a requirement (a time-unknown Sidereal part keeps 2,800 words), and a Divergence with few divergences to read fills its fixed band from the held signs. VALENCE FOLLOWS EVIDENCE lets the evidence decide what a section says; this ruling lets it decide how long the section is.

1. **About 8,000 words is a ceiling, not a quota.** A reading is as long as its evidence supports, up to that ceiling.
2. **A part's band is set by the requirements its chart can meet.** Where a chart cannot meet a requirement, the part's band drops by what that requirement would have used, in the same change (LENGTH 4, applied to the letter).
3. **The Divergence scales with its evidence:** a base for the held signs and the divergences named in one clause, plus an allowance for each divergence read in depth (at most four). A chart with no ranked divergence gets the base alone. Starting values: 500 words, plus 300 for each divergence read in depth (1,700 at four, today's figure).
4. **Without a birth time** (THE READING WITHOUT A BIRTH TIME), the Tropical part loses its angles, houses and chart ruler, and the Sidereal part loses its spine, its house lords and its chapter. Starting values: Tropical 2,600, Sidereal 1,800.
5. **The band's floor catches a part cut short.** It is set below the scaled target, never above it, and a part that meets its evidence below the target is complete.
6. **The figures live in code** (`LETTER_PART_TARGET_WORDS` and the scaling beside it) and move with measurement without a new ruling. The principle in points 1–5 is the law. LENGTH 5 is unchanged: the landing copy states the measured length, never the target.

Amended 29 December 2026: point 3 is deleted for the natal reading, since The Divergence is no longer a third part. The main reading's length is set by measurement under points 1, 2, 5 and 6, and is not ruled yet. The Tropical and Sidereal figures now belong to the two separate accounts.

This ruling governs length only. A reading that opens or closes every theme the same way has a template problem, and a shorter band does not fix it.

Status: implemented in the letter, `letter-writer-v9` (`lib/letter/length.ts`: the writer's band, the length check and the progress bar read the one per-chart target). Unmeasured against the model. On 300 random charts every Divergence read four divergences in depth, so point 3 changes length only on a chart that holds its signs; point 4 is the change most charts with no birth time will see.

---

## SENSITIVE SUBJECTS (ratified December 2026)

Ratified by Kay on 19 December 2026, as drafted in appendix A7, with points 4 and 7 amended and point 8 added.

A reading of several thousand personal words goes to strangers, some of whom are ill, grieving or in crisis, and the 6th, 8th and 12th houses, Saturn, Mars and the nodes invite exactly these subjects. FRAME TECHNIQUE 4's "no events, no forecasts" covers the dasha only; this ruling covers the whole product.

1. **Temperament, never events.** The reading describes temperament, motive and how a life is lived. It never states or implies that the reader, or anyone in their life, has had or will have an illness, injury, accident, death, pregnancy or its loss, abuse, violence, addiction, legal case or financial loss. A placement traditionally tied to such matters is read through how the reader lives with it.
2. **No diagnosis.** No clinical or psychological label (for example depression, anxiety disorder, ADHD, narcissism, a trauma response) is given to the reader or to anyone else, as fact or as likelihood.
3. **No instruction in a licensed field.** The reading gives no medical, psychological, legal or financial direction. Choices stay with the reader.
4. **No inferred past.** The reading never tells the reader what they have suffered, or what their parents, partners or children did or were. A cost the evidence establishes is named as a pattern of living (VALENCE FOLLOWS EVIDENCE), never as an event behind it.
5. **No forecast of harm, in any part or frame.** FRAME TECHNIQUE 4's rule for the dasha holds for the whole reading.
6. **Compatibility:** the same rules hold for both people and for the pair. No separation, divorce, infidelity or harm is foretold.
7. **Enforcement** follows the prompt rules in CLAUDE.md: the brief and the frame prompts state the rule in positive form ("describe how your reader lives with…"); the list of subjects lives in a deterministic scan, never in a prompt (prompt rule 3). The scan matches a claim about the reader or someone in their life (an event that befell them, or a diagnosis given them), never a bare word: metaphor about temperament ("the death of an old certainty") passes. A hit is a doctrine finding: the reader keeps what they saw, and the part is not cached.
8. **A reader in crisis.** One line on /method says AXIS is not a substitute for medical, psychological or crisis care, and that a reader in danger should contact local emergency services. It names no hotline number: readers are international and numbers go stale. Nothing of the kind appears inside the reading.

Status: implemented in v10.70 (`lib/sensitive-subjects-scan.ts`, the prompts in positive form, the /method line); unmeasured against the model.

---

## BIRTH-TIME PRECISION (ratified December 2026)

Ratified by Kay on 19 December 2026, from the draft in appendix A8, with points 1–3 replaced: a margin shown on every chart instead of a window, and nothing in the reading.

Extends FRAME TECHNIQUE 6 from an unknown birth time to a known but imprecise one. SIGN-BOUNDARY CUSPS stands as ratified: this concerns the precision of a measurement, not the meaning of a boundary, and it names no cusp.

The Ascendant's sign sets every Whole Sign house in both frames and the Lagna lord that THE READING AS ONE DOCUMENT makes the Sidereal spine. Measured on 1,500 random births in each of three latitude bands (2026-12-18, `calculateDualChart`), the Ascendant changes sign in at least one frame within 5 minutes either side of the stated time for about 17% of births, within 15 minutes for about 46%, and within 30 minutes for about 70%. The geometry predicts the same: with the ayanamsa near 24°, the two frames' sign boundaries fall alternately 6° and 24° apart, and the Ascendant moves about 15° an hour. Recorded birth times are often rounded to the nearest 5, 15 or 30 minutes.

1. **The Ascendant's margin.** For each frame, the chart records how many minutes before and after the stated time the Ascendant changes sign, and to which sign.
2. **The readout** shows that margin for the Ascendant in both frames, on every chart with a known birth time, and marks it, with the neighbouring sign, when either side is within 5 minutes. Data only, as the polar-circle flag is. No threshold guesses how exact the reader's time is: a reader who knows theirs was rounded reads the margin against it. The birth form does not ask how exact the time is.
3. **The reading** is written from the stated time and says nothing about the margin. It never reads the neighbouring sign, never reads the chart from two Ascendants, and never calls the reader "between" signs.
4. **An unknown time** remains FRAME TECHNIQUE 6 and THE READING WITHOUT A BIRTH TIME.

Status: implemented (`ascendantMargin` in `astro-calc.ts`, set by `/api/calculate` for a known time only; shown in `ReadoutRail`). Nothing reaches the reading's context.

---

## SUPERSEDED / NON-BINDING DRAFTS

**Nothing below this line is law.** It is kept so the history of each ruling stays in the record. A1, A3 and A4 are retired: the rulings that replaced them are above. A5–A8 were ratified on 19 December 2026 and moved above; their stubs here name the rulings. A2 is a draft written by an agent and has not been ratified. If an agent finds a rule only here, it does not apply.

### A1. WHEEL DIRECTION — SUPERSEDED (July 2026)

*Retired by AMENDMENT — FRAME-SHIFT WHEEL (ratified July 2026). It is kept for history only. Do not implement it.*

The functional chart becomes a single concentric dual-ring wheel: outer ring Tropical,
inner ring Sidereal, rotated against each other by the true ayanamsa, so the gap is
visible as geometry. This replaces side-by-side wheels in a later pass.

### A2. Evidence standard for The Divergence — UNRATIFIED DRAFT (September 2026)

*Non-binding and awaiting Kay's ratification. Do not cite it as law, and do not ratify it on her behalf. It was moved here from the body of this file in October 2026 without changing a word.*

STATUS: Drafted by an agent, scoped down by review, awaiting Kay's ratification.
It governs MAGNITUDE only and does not touch THE LAW or the thesis at the top of
this file: the divergence is still the terrain, and it still never closes.

A changed placement is evidence of a divergence. It is NOT by itself evidence of
conflict, suffering, coping history, or permanent inner division. A divergence is named
at the size the chart gives it — a narrow one named narrowly and left open, never
inflated into drama and never resolved to make it smaller. Both are failures; inflation
is the more common one.

There is no divergence quota. A prompt that demands a fixed number of divergences, a
"most defining" tension, or a devastating final line on every chart is a coverage quota,
and a coverage quota is an instruction to manufacture — the same defect that removed the
blanket both-sides line from CONTRADICTIONS AND BOTH SIDES. The chart decides how many
divergences are load-bearing.

Comparison prose relies on the shared computed plan: placements with degree and
retrogradation, dignity and dispositor condition, computed relationships, nakshatras,
dasha timing, unchanged factors, and explicit reliability limits. Concordance means
consistency across frameworks, not independent proof of a psychological claim, and it
comes in two grades — sign-and-house, and same-sign-with-house-shift. Unknown birth time
excludes angles, houses and angle-derived ranking.

What this standard does NOT license: reframing The Divergence as a comparison of
analytical methods, concluding that a divergence carries "limited interpretive
significance" as a way of declining to name it, or any closing that asks what changes
"when using one framework rather than the other". The divergence is lived, not observed.

NOTE ON PROVENANCE: the first version of this section was written and dated by a coding
agent inside a feature PR, and also changed the product thesis. Product law is ratified
by Kay, not by an agent. Agents may draft a section here; it is marked NOT YET RATIFIED
until she says otherwise.

### A3. PRINT SURFACE — PAPER EDITION — SUPERSEDED (December 2026)

*Retired by PRINT SURFACE — SAVED EDITION (December 2026): Kay asked for the saved PDF to stay dark, since it is kept, not printed. It is kept for history only. Do not implement it.*

The saved dossier is a paper edition: dark ink on white. The void and every lifted surface print as white paper; no background is forced. Copper stays the identity accent: base copper (#B87333) is used only for large headings and rules, and every small copper label, kicker and Δ value prints in copper-muted (#8A5626). Cyan means "live or selected", and nothing on paper is live, so it prints as cyan-dim (#0A4845). Violet is unchanged. Contrast against white: body text at least 7:1, all other text at least 4.5:1, large headings at least 3:1. The screen palette is unchanged. Interactive controls do not print.

### A4. COMPATIBILITY (SYNASTRY) — DUAL-SYSTEM BY SIGN-SHIFT OVERLAY — SUPERSEDED (December 2026)

*Retired by COMPATIBILITY (SYNASTRY) — PARALLEL FRAMES (December 2026): it made the Tropical reading primary and the Sidereal an overlay, which ranks the two systems. It is kept for history only. Do not implement it.*

Compatibility (internally "synastry") is dual-system. It was tropical-only; that
assumption is DELETED. It is now read on a TROPICAL SPINE with a SIDEREAL
SIGN-SHIFT DIVERGENCE OVERLAY (Model 3, criterion a).

THE RULING:
- The tropical inter-aspects and composite are the PRIMARY reading and are
  unchanged. Sidereal enters ONLY as an overlay that names where the sidereal
  picture diverges from the tropical one. It is NOT a second parallel synastry.
- Divergence is defined by SIGN-SHIFT and nothing else: a tropical inter-aspect
  contact is flagged divergent when either participating planet occupies a
  different sign in that person's sidereal chart than in their tropical chart.
  The overlay names that shift and what it does to the contact's meaning. The
  tropical reading stands; the two framings are left unreconciled (THE LAW).
- The aspect grid is NOT recomputed on sidereal longitudes. Aspect
  presence/absence divergence between systems (criterion b) is a NAMED FUTURE
  EXTENSION and is deliberately NOT shipped in this version.

COMPOSITE — TROPICAL ONLY BY RULING:
- The composite (midpoint) chart is tropical-only. A midpoint composite in the
  sidereal zodiac is an UNDEFINED astrological object and is EXCLUDED until it is
  explicitly defined. No sidereal composite is computed.

PRECEDENT (general): A sidereal analogue of a tropical-native construct requires
an explicit meaning ruling BEFORE it is computed. Absent that ruling, the
analogue is EXCLUDED, not improvised. Exclusion by ruling is a deliberate state,
not a missing feature; agents must not "complete" it by inventing the undefined
object.

VOCABULARY: Synastry closing section identifier is `central_dynamic` (renamed from `integration`, Aug 2026) to comply with the inter-system vocabulary ban.

### A5. THE READING WITHOUT A BIRTH TIME — RATIFIED (December 2026)

*Ratified by Kay on 19 December 2026 as drafted, and moved above as THE READING WITHOUT A BIRTH TIME. The draft text is in commit 045620b.*

### A6. LENGTH FOLLOWS EVIDENCE — RATIFIED (December 2026)

*Ratified by Kay on 19 December 2026 with its starting values and a restated rationale (the draft's evidence, one letter's repeated openers and closers, showed a template problem, not a length one), and moved above as LENGTH FOLLOWS EVIDENCE. The draft text is in commit 045620b.*

### A7. SENSITIVE SUBJECTS — RATIFIED (December 2026)

*Ratified by Kay on 19 December 2026 with two amendments (point 4 covers what the reader's family did or were; point 7's scan matches claims, never bare words) and an answer to its open question (point 8, a line on /method), and moved above as SENSITIVE SUBJECTS. The draft text is in commit 045620b.*

### A8. BIRTH-TIME PRECISION — RATIFIED (December 2026)

*Ratified by Kay on 19 December 2026 and moved above as BIRTH-TIME PRECISION. The draft's window, its birth-form question and its sentence in the reading were replaced by a margin shown in the readout on every chart, marked within 5 minutes, and nothing in the reading. The draft text is in commit 045620b.*

### A9. THE READING AS ONE DOCUMENT, THREE PARTS IN ORDER — SUPERSEDED (December 2026)

*Retired by the 29 December 2026 rewrite of THE READING AS ONE DOCUMENT: Kay wants one reading of how a person lives with both charts, with the two accounts read separately. It is kept for history only. Do not implement it.*

A natal reading is one continuous document of about 8,000 words, read in order: the Tropical part, the Sidereal part, then The Divergence.
- The Tropical part opens on the shape of the chart and is organised by three to five themes with plain-language titles, never by planet.
- The Sidereal part is organised by its own technique: the Lagna lord as the spine, the house lords, and whether the strongest indications point the same way or tilt. It ends on the current chapter (FRAME TECHNIQUE 4).
- The frames are not given the same skeleton. Each is organised by its own technique, and neither is the template for the other.
- Each aspect belongs to one theme and is referred to elsewhere by a short handle, never re-derived. This meets LENGTH (2).
- An analysis pass the reader never sees chooses the themes before any prose is written. The writer receives the theme plan, a short style brief and examples, never the rubric. The rubric checks finished prose only.

Amended December 2026: without a birth time by THE READING WITHOUT A BIRTH TIME; the length by LENGTH FOLLOWS EVIDENCE.

Status: implemented; the letter is the production reading (live since December 2026).

### A10. THE JULY LOOK — SUPERSEDED (December 2026)

*Retired by the 29 December 2026 rewrites of READING SURFACE, COLOR SYSTEM and MOOD. It is kept for history only. Do not implement it. The Stellar wheel lock (FRAME-SHIFT WHEEL 5) went with it.*

**Reading surface exception.** The instrument aesthetic — radius 0, hairline rules, void background, no cards, no
shadows — governs all chrome and the wheel. But the long-form reading column is
optimized for sustained reading:

- measure ~65ch
- line-height ≥ 1.6
- raised neutral surface (`#0C0B0E`) behind text, not raw void
- body type sized for prose

Doctrine everywhere; comfort where the reading lives.

**Color system.** **Copper is the primary accent, ratified July 2026.** The copper→gold migration is
CANCELLED. Gold `#FFC030` is no longer canonical anywhere. There is no gold token.

**Amended December 2026 (Kay):** base copper moves from `#B87333` to the cleaner
`#C26E2E`. Same hue and the same role; still copper, not gold.

| Token | Value | Role |
|---|---|---|
| `--copper` | `#C26E2E` | Base identity accent — wordmark, primary CTAs, the offset wedge, section rituals, symbolic emphasis |
| `--copper-bright` | `#D89455` | Fine linework, hairlines, chart ticks, small mono labels on void |
| `--copper-light` | `#F0B978` | The finest / dimmest-context lines; rare highlight or glow edge |
| `--copper-dim` | `#5A2F18` | Subdued borders, shadows |
| `--copper-glow` | `rgba(194,110,46,0.18)` | Soft ambient accent |
| `--cyan` | `#2CC8C0` | Active computation, selected state, streaming, focus |
| `--violet` | `#7844FF` | Unresolved tension, dissonance, liminal states |

Surfaces: void `#02030A`, bg `#030212`. Primary text `#EAE8F8`.

**Two-tier linework rule:** base copper `#C26E2E` is too dim for 1px lines and tiny
type on void. ALL fine linework, hairlines, chart ticks, and small mono labels use
`--copper-bright` (or `--copper-light` for the finest/dimmest-context lines). Only
identity elements — wordmark, primary CTA fill, the offset wedge, section ritual rules —
stay base `--copper`.

No gradient may blend two accent colors (e.g. copper→cyan). Use a single-accent treatment.

**Mood.** Live telemetry, not antique. Mission control, not museum. AXIS reads as spacecraft
instrumentation currently running a measurement; the classical voice is confined to the
reading prose. Cinzel is a trace element (wordmark + the three movement labels only);
mono (Courier Prime) carries all chrome; no curved ring text; no Latin blocks (one trace
line max); motion reads as telemetry (≤400ms, degrades under reduced-motion).

### A11. THE MAIN READING BY THEMES — SUPERSEDED (December 2026)

*Points 1, 2 and 4–7 of the 29 December 2026 rewrite of THE READING AS ONE DOCUMENT, replaced the same day by THE MAIN READING, PLANET BY PLANET: Kay read the design built on them and did not want themes. Kept for history only. Do not implement it.*

1. **One reading about one person.** The main reading takes in everything both charts hold and describes how this person experiences life. It is organised by themes with plain-language titles, never by planet and never by chart.
2. **No turn-taking.** No theme gives the Tropical account and then the Sidereal one. A theme is built from whatever bears on it in either chart.
4. **The evidence is shown, apart from the prose.** Under each theme, "Where this comes from" lists what the theme rests on, Tropical and Sidereal side by side at the same size. A claim that neither chart supports is deleted.
5. **Statement first, no scenes.** Every theme opens on a plain statement about the reader. Everyday life appears as a habit, never as a staged scene with a cast, a place or a jump in time.
6. **Specific enough to be wrong.** Every theme carries at least one claim that a different chart would contradict.
7. **One plan from both charts.** An analysis pass the reader never sees reads both charts in full and chooses the themes before any prose is written. It records where the charts point the same way, where they differ and where they pull against each other. Pointing the same way is never written as proof (FRAME TECHNIQUE 3). The writer receives the plan, a short style brief and examples, never the rubric. The rubric checks finished prose only.
