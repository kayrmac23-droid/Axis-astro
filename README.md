# AXIS — Dual-System Astrology

> **Canonical for:** what AXIS is, methodology, calculation accuracy, design tokens, setup and deployment basics. **Lives elsewhere:** architecture, core libs, the reading pipeline (models, quality gate, cost) and tests → [`CLAUDE.md`](CLAUDE.md); product law → [`DOCTRINE.md`](DOCTRINE.md); design direction → [`DESIGN.md`](DESIGN.md). If this file and `CLAUDE.md` disagree about code, `CLAUDE.md` and the code win. Fix this file, don't follow it.

> *Two zodiacs, one person, one reading. AXIS reads how both charts live together in you, and neither cancels the other.*

Live: [axis-astro.vercel.app](https://axis-astro.vercel.app)

---

## What it is

Western astrology measures the zodiac from the seasons (Tropical). Vedic astrology measures it from the stars (Sidereal). The two are about 24° apart, so most of a person's planets sit in a different sign in each, and each system gives its own account of that person.

AXIS casts both charts in full from one birth, each in its own technique, and brings them together in one reading of how they live and interact in one person. Where they disagree, both stay true. It never averages them or picks a winner. Most astrology apps pick one system. AXIS uses both, because how they work together in one person is the point. That one reading is built but switched off: today the site still shows an earlier version in three parts (see *Where AXIS is going*).

- **Tropical** — read with Western technique and an eye for psychology: what drives a person, how they relate, how they think, what they protect. It uses dignities, aspects by degree and Whole Sign houses.
- **Sidereal** — read with Vedic (Jyotish) technique only: sign status, house lordship, graha drishti and same-sign conjunction, nakshatras, and the dasha period in effect. It uses no Western aspects, and does not read Uranus, Neptune or Pluto.
- **The Divergence** — the two accounts together, and the reason AXIS exists. Where a planet keeps its sign in both, each account reads that sign in its own terms, and the agreement adds no certainty. Where they part, the reading says exactly how, and what it is like to live with both. The difference is not an error to be fixed.

Readings are long, and written in plain words for the person they are about, who does not need to know either system. The technique is there for anyone who wants to check it: the Chart tab shows every placement in both zodiacs. There is no daily horoscope.

Today a natal reading is **one continuous document in three parts** (Tropical, Sidereal, then The Divergence), each written knowing the parts before it. The Tropical part opens on the shape of the whole chart and is organised by three to five themes with plain-language titles, never planet by planet. The Sidereal part is organised by its own technique: the Lagna lord, the house lords, and the current dasha chapter. The results page has two tabs: **Chart** (the frame-shift wheel, the both-frames readout, and a Tropical and a Sidereal entry for any body you tap, where the technique is shown) and **Reading** (the document, which keeps that working out of the prose).

Readings are continuous prose: no bullet points, no generic affirmations and no predictions.

---

## Where AXIS is going

> **Ratified, not live.** Kay ruled on the new reading and the new look on 29 December 2026. The law is in [`DOCTRINE.md`](DOCTRINE.md) (*THE MAIN READING, PLANET BY PLANET*, *THE READING AS ONE DOCUMENT*, *READING AND CHART*, *COLOR SYSTEM*, *MOOD*), and [`DESIGN.md`](DESIGN.md) says how to apply the look. The main reading is built behind `NEXT_PUBLIC_AXIS_MAIN_READING`, which is off; the rest is not built. The rest of this file describes the site as it runs today.

**The idea.** The part only AXIS can write currently comes last: The Divergence starts after about 5,800 words of Tropical and Sidereal. The new main reading is about that from its first line: one reading about one person, drawn from both charts, on what it is like to live with the two. Where the charts disagree, the disagreement stays in as a contradiction the person lives with.

**Ruled on 29 December**

- The main reading goes planet by planet, from the rising sign to the North node. Every heading gives both placements, and the entry describes what the two do together in the person. It never describes one chart and then the other.
- Everyday life appears as habit, with no staged scenes. The evidence is named in the text, in plain words.
- The full Tropical account and the full Sidereal account are separate readings, each in its own technique. They are paid, and one purchase unlocks both.
- The Divergence is the name for how the two charts differ in one life, and what the main reading is about. It is no longer a third part.
- The copper zodiac wheel is the one metal object on every page. The birth form is on the home page. Type and colours change with it.

**Ruled on 2 January 2027**

- Tropical and Sidereal merge in the reading: one account of one person, on how the two interact. Neither cancels the other.

**Decided on 28 December, not written into DOCTRINE**

- There are no love, money or work sections, for one person or for two.
- Each full account has its own tab.
- The reading is not short.
- There will be a monthly reading, and email.
- The sample has its own page and is not a full reading.

| | Live today | Ruled |
|---|---|---|
| Read first | The Tropical part | The main reading, from both charts |
| The Divergence | The third part, read last | What the main reading is about |
| Organised by | Themes within each chart, then the divergences | Planet by planet, both placements in one entry |
| Technique | In the Chart tab | In each entry's heading and as the reason inside its sentences, and in the Chart tab |
| Paid | Nothing | The two full accounts, at least |
| The look | Stellar wheel, Cormorant Garamond, mono labels | Copper wheel, Newsreader, sentence case |

**What does not change.** Neither chart cancels the other. The main reading brings both together and never averages or ranks them, and never says what the two charts add up to. That meeting is AXIS's own interpretation: each account comes from its tradition's technique, but neither tradition has a technique for reading one zodiac against the other, and the product should say so.

**The build.** The main reading is in the code (`src/lib/main-reading/`) behind `NEXT_PUBLIC_AXIS_MAIN_READING`, which is off. Draft pull request [#333](https://github.com/kayrmac23-droid/Axis-astro/pull/333) was an earlier version, written as scenes with a character for each account; this one replaces it.

**Tests before it ships**

1. **It can be wrong.** Now law: every entry carries a claim that a different chart would contradict. "Sometimes one, sometimes the other" fits everyone and fails.
2. **The roles move** (proposed). Across several charts, the evidence does not always give Tropical the wanting and Sidereal the checking.
3. **A changed sign is not a finding** (proposed). The offset moves about four planets in five into the previous sign, whoever the reader is (79% of Sun to Saturn over 400 random births, 1950–2005; never fewer than two of the seven). An entry has to rest on what the placements are, not on the fact that they differ.
4. **The full accounts add something** (proposed). A reader who has finished the main reading does not meet the same claims again in the Tropical or Sidereal account.
5. **It is measured** (proposed). Quality, wait and cost are read off real charts. None has been measured yet.

**Still open**

- **Length.** The main reading's length is not ruled. Today's reading asks for about 7,500 words on a full chart.
- **What is free and what is paid.** How much of the main reading is free, the prices, and how long a buyer keeps access.
- **Compatibility.** It keeps its own order (Tropical, Sidereal, then The Divergence) until Kay rules on it.
- **The monthly reading.** What it is computed from in each zodiac. DOCTRINE (*DASHA TIMELINE*) requires a ruling before any Tropical timing technique is used, and no reading may forecast events.
- **Accounts.** How people sign in, what is stored and for how long, and the privacy page that has to say so.
- **The look.** The points `DESIGN.md` lists under *Open for Kay*.

---

## Methodology

| Parameter | Choice | Rationale |
|---|---|---|
| House system | Whole Sign | Consistent for both Tropical and Sidereal; used throughout code, wheel, and interpretation engine |
| Ayanamsa | Lahiri | IAU standard for Jyotish; ~23.85° at J2000, precessing at 50.2564"/yr |
| Lunar nodes | True node | Meeus Ch. 47 mean node + the five periodic correction terms (`astronomia` `moonposition.trueNode`). Oscillates ±1.5° around the mean with a ~173-day period. |
| Dasha system | Vimshottari | Used for current-chapter contextualisation, not event prediction |
| Midheaven | Shown as separate angle | MC is NOT the Whole Sign 10th-house cusp — displayed independently on the wheel |

**Birth time sensitivity:** Ascendant, house placements, MC, Moon degree, and dasha timing all depend on an accurate birth time. AXIS flags readings with an unknown birth time and discloses which elements are unreliable.

---

## Calculation accuracy

AXIS uses two complementary ephemeris sources:

**1. Local VSOP87 / ELP2000 engine** (`astronomia` package) — Sun, Moon, Mercury through Neptune, Rahu/Ketu. Full VSOP87 planetary theory and ELP2000 lunar theory. These are the same algorithms used in professional desktop astrology software. Positions are evaluated in Terrestrial Time: the birth instant (UT) is converted with ΔT (NASA Espenak–Meeus model with observed IERS values, via `astronomia/deltat`), while the Ascendant and MC stay on UT because they follow Earth's rotation. Before November 2026 the planets were evaluated at UT directly, which put the Moon up to ~36″ behind its true place for modern births.

**2. Pluto: local Meeus Ch. 37, with JPL Horizons outside its span.** Meeus's Pluto series is valid for 1885–2099, and inside that span the local calculation agrees with JPL Horizons DE440 to under 0.03′ (~2″), so AXIS computes Pluto locally with no outside call. Outside it the series degrades quickly (measured against Horizons: 20′ off in 1850, 5′ off in 2110), so for a birth outside 1885–2099 AXIS fetches Pluto from JPL Horizons (DE440/DE441, operated by NASA/JPL), falling back to Meeus, marked APPROXIMATE in the chart header, if the API is unavailable. Before November 2026 every chart cast called Horizons, which put an outside dependency with a 5s timeout in front of every chart for a ~2″ improvement.

| Body | Method | Accuracy (1800–2050) |
|---|---|---|
| Sun | VSOP87 via `solar.apparentVSOP87` (nutation + aberration included), in TT | < 1 arcsecond (measured ≤ 0.1″ vs JPL Horizons, 1925/1987/2024) |
| Moon | ELP2000 + nutation correction, in TT | < 10 arcseconds (measured ≤ 4.1″ vs JPL Horizons, 1925/1987/2024) |
| Mercury–Neptune | VSOP87 heliocentric + geocentric conversion + light-time + nutation | < 1 arcminute |
| Pluto | Meeus Ch. 37 for 1885–2099 (< 0.03 arcmin vs DE440); JPL Horizons DE440/DE441 outside that span | ~2″ inside the span; < 1″ (JPL) outside |
| Rahu/Ketu | True node: Meeus Ch. 47 mean node + five periodic terms | Not independently benchmarked; the formula's terms are complete |
| Lahiri ayanamsa | Linear precession formula | Within ~0.01° of the IAU reference value |

Every generated chart displays the Pluto source in the dossier header: "MEEUS CH.37 ≈ DE440" inside 1885–2099, "JPL HORIZONS DE440/DE441" outside it, or "LOCAL MEEUS APPROXIMATE" when an out-of-span JPL lookup failed.

### Pluto: what Horizons returns

AXIS requests **apparent geocentric ecliptic longitude of date** (Horizons OBSERVER quantity 31, CENTER=geocenter, APPARENT=AIRLESS). This is the same coordinate frame VSOP87 + nutation produces for all other planets — mean ecliptic and equinox of the tabulation date, light-time corrected, aberration included, no atmospheric refraction. The values are directly comparable and substitutable.

Horizons currently uses **DE440** for dates in the 1550–2650 range. DE440 is the successor to DE431, published by Park et al. (2021). It is not Swiss Ephemeris (which wraps DE431/DE441 in a C library), but it uses the same underlying JPL integration and is at the same accuracy level.

### Why not Swiss Ephemeris?

`swisseph` (the npm wrapper for Swiss Ephemeris) requires a native C binary compiled for the target platform. Vercel Lambda runs in a read-only environment where pre-compiled C binaries cannot be shipped as part of a Next.js bundle. Additionally, JPL ephemeris data files are 30–180MB, exceeding Vercel's 50MB compressed bundle limit. These are hard architectural constraints, not tradeoffs.

The JPL Horizons API is the practical equivalent — same JPL data, same accuracy — accessed via HTTP instead of a native binary. For the 10 planets calculated via VSOP87/ELP2000, the current engine is already at Swiss Ephemeris accuracy. Horizons brings Pluto up to the same standard.

**Ephemeris benchmark:** `node scripts/benchmark-pluto.mjs` compares Meeus Ch.37 vs Horizons DE440 across representative dates (1930–2025) and reports the difference in arcminutes per date. See [BENCHMARK.md](BENCHMARK.md) for the full methodology and pre-computed Meeus values.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.x (App Router) |
| Language | TypeScript |
| AI backend | Anthropic Claude Opus 5.5 (adaptive thinking) for plans, writing, entries and repair; Sonnet 5.5 for offline evaluation (the quality gate and `npm run letter:compare`); streaming API with prompt caching |
| Planetary calculations | VSOP87 (astronomia) + ELP2000 Moon + Meeus Ch. 37 Pluto (JPL Horizons outside 1885–2099) |
| Geocoding | Photon (type-ahead suggestions) and OpenStreetMap Nominatim (explicit search) |
| Timezone | tz-lookup (offline IANA lookup) |
| Deployment | Vercel |
| Fonts | Cormorant Garamond · Cinzel · Courier Prime |

---

## Design system

> **These are the live tokens, and they are being replaced.** On 29 December 2026 Kay ratified new colours, type and a copper wheel. The new values are in [`DOCTRINE.md`](DOCTRINE.md) (*COLOR SYSTEM*) and how to use them is in [`DESIGN.md`](DESIGN.md). Neither is built yet. Build new design work to those, not to this table.

The live site uses a restrained dark-void palette. **Copper is the primary accent, ratified July 2026** (there is no gold token). Cyan signals active computation, selected states, streaming, and focus. Violet marks unresolved tension, dissonance, and liminal states.

| Token | Value | Role |
|---|---|---|
| `--void` | `#02030A` | True background black-blue |
| `--bg` | `#030212` | Page base |
| `--surface` | `#0C0B0E` | Panels and form surfaces (neutral lifted base) |
| `--surface-2` | `#131114` | Raised cards |
| `--reading-surface` | `#0C0B0E` | Raised neutral surface behind long-form reading prose only |
| `--text` | `#EAE8F8` | Primary star-white text |
| `--text-2` | `#CBC7E8` | Body support text |
| `--text-3` | `#A59FD6` | Labels and metadata |
| `--copper` | `#C26E2E` | Base identity accent — wordmark, primary CTAs, offset wedge, section rituals, symbolic emphasis |
| `--copper-bright` | `#D89455` | Fine linework, hairlines, chart ticks, small mono labels on void |
| `--copper-light` | `#F0B978` | Finest / dimmest-context lines; rare highlight or glow edge |
| `--copper-dim` | `#5A2F18` | Borders, shadows, subdued rules |
| `--copper-glow` | `rgba(194, 110, 46, 0.18)` | Soft ambient accent |
| `--cyan` | `#2CC8C0` | Active computation and focus state |
| `--violet` | `#7844FF` | Dissonance, contradiction, liminal insight |

**Two-tier linework rule:** base copper `#C26E2E` is too dim for 1px lines and tiny type on the void. ALL fine linework, hairlines, chart ticks, and small mono labels use `--copper-bright` (or `--copper-light` for the finest/dimmest contexts). Only identity elements — wordmark, primary CTA fill, the offset wedge, section ritual rules — stay base `--copper`. No gradient blends two accent colours. All tokens are defined in `src/app/globals.css`.

---

## Architecture

Per-file architecture, every core lib and component, the reading pipeline and the test suite are documented in **[`CLAUDE.md`](CLAUDE.md)**. They are not repeated here, because a second copy drifts. The top-level layout:

```
src/
├── app/            — pages: / (main app), /method, /guides, /sample, /synastry, /privacy; globals.css holds the design tokens
│   └── api/        — calculate · synastry · geocode · timezone · letter (the natal reading) · entry (Chart-tab entries) · reading (the section pipeline: synastry, and the natal fallback)
├── components/     — the dossier (DossierView with its Chart and Reading tabs: DossierHeader, FrameControl, FrameShiftWheel, ReadoutRail, BodyEntryPanel, LetterPanel; ReadingPanel for the section pipeline), BirthForm, synastry panels, site chrome, landing/
└── lib/            — calculation engine, interpretation engine, prompts, letter/ (plan, write, critique, revise, cache), entries/, quality gate, cache, reading thread
scripts/            — benchmark, eval harness, state checks
```

### Chart Calculation

Both Tropical and Sidereal charts use **Whole Sign houses** throughout — for planet assignments, the chart wheel, and the interpretation engine. The MC (Midheaven) is computed separately as the ecliptic projection of the meridian and is displayed as an independent angle, not as the 10th-house cusp.

### Interpretation Engine

`lib/interpretation-engine.ts` sits between raw chart data and the Claude prompt. For each section it derives first-principles facts — essential dignity, sign modification, house environment, dispositor chain, aspects with applying/separating status, and a weighted evidence block for psychological axes (attachment/detachment, emotional suppression, etc.) — and formats them as a structured context block injected into every reading request.

The evidence-weighted approach (rather than categorical rules) means Claude receives the chart evidence, not pre-formed verdicts. For example, the Moon cross-reference for Sun and Mars sections lists specific attachment and detachment indicators with their weights, then states the evidence balance — so the interpretation can name the genuine tension rather than defaulting to a sign-element cliché.

### Reading Generation

**The natal reading is the letter** (`/api/letter`, `src/lib/letter/`). It follows the three-part order DOCTRINE retired on 29 December 2026 (appendix A9); the reading that replaces it is not built. `LetterPanel` requests its three parts in order, one streamed request each, and each part is written with the earlier parts in front of it:

1. **Analysis pass** (never shown): one model call per frame reads that frame's whole context and returns a plan: the themes, the evidence behind each, and an aspect ledger that gives every aspect to exactly one theme. Plans are validated against the context and cached for 30 days.
2. **Writing:** the writer receives the plan, a short style brief, two worked examples and the frame's chart facts, never the rubric. Tropical opens on the shape of the chart, then one `## ` theme per plan entry. Sidereal opens on the Lagna lord, then its themes, and ends on the dasha chapter with its dates given once. The Divergence works from `buildDivergencePlan`: the signs held in both frames, the ranked divergences, one tension, and how the reader lives with both accounts. A full chart is asked for about 7,500 words in all (`LETTER_PART_TARGET_WORDS`), a chart with no birth time and a Divergence with fewer divergences to read less (`lib/letter/length.ts`, DOCTRINE: LENGTH FOLLOWS EVIDENCE); the one measured run, on the reference chart, came to about 7,900.
3. **Checking, after delivery** (`after()`): deterministic scans only, no model call (shown working, doctrine phrasings, gendered pronouns for the reader, length, an aspect re-derived outside its theme). The reader keeps the first pass. It is cached for 30 days unless it is truncated, carries a banned phrasing or uses a gendered pronoun for the reader. A habitual "you'll" is put into the simple present as the text streams, so the reader, the thread and the cache hold the same words. An evaluator call (`AXIS_LETTER_RUBRIC`) and a rewrite turn (`AXIS_LETTER_REVISE`) exist and are both off by default; the rubric still runs offline in `npm run letter:compare`.

**Chart-tab entries** (`/api/entry`, `src/lib/entries/`): tapping a body (Ascendant, Sun through Saturn, the nodes) writes a Tropical and a Sidereal account of it side by side, about 180 words each, in one call, cached 30 days. This is the one place the technique (orbs, dignities, nakshatra lord and deity, lordships) is named; the reading itself keeps it out of the prose (DOCTRINE *NO SHOWN WORKING*).

The letter and the tabs are switched on by `AXIS_LETTER=true` (server) and `NEXT_PUBLIC_AXIS_LETTER=true` (client). With them off, the results page falls back to the **section pipeline** below: `/api/reading` and `ReadingPanel`, which also serve synastry.

**The section pipeline** composes a reading from sequential per-section streaming requests. Per-section retry (2 attempts) prevents a single failed request from blocking the rest. Failed sections produce a visible placeholder so the readable portions remain intact.

The first pass is what the reader sees. Once it has streamed, the deterministic scans decide what the cache keeps for 30 days: clean text is cached as served; a hard or doctrine finding earns one regeneration written for the cache only; truncated, refused or still-unclean text is never cached. The LLM **quality gate** (`lib/reading-quality-gate.ts`) is an **offline measuring tool** — `npm run eval -- --gate` and `npm run rescore` — and makes no calls on the live path. Details are in [`CLAUDE.md`](CLAUDE.md) under *The reading pipeline*.

The section pipeline's reading types:

1. **Tropical** — psychological astrology, sign positions and psychological meaning. Sections: The Shape of Your Chart (the whole chart read as one system, before any single placement), Sun, Moon, Ascendant, Mercury, Venus, Mars, Jupiter/Saturn, Rahu/Ketu.
2. **Sidereal** — Jyotish technique only: sign status, lordship, drishti, nakshatras. Sections: Lagna, Sun, Moon, Mercury, Venus, Mars, Jupiter/Saturn, Rahu/Ketu.
3. **The Divergence** (legacy internal reading-type identifier: `synthesis`, kept for cache-key stability) — One Sign, Two Readings (a deterministic notice, no model call, when no sign is held), Where They Part, The Central Tension, Living the Divergence. Its context block is a single deterministic SHARED DIVERGENCE PLAN (`buildDivergencePlan`) used unchanged by all four sections: every body in both frames with degree, dignity, retrogradation, sidereal nakshatra and sign-ruler condition; each held sign (SIGN HELD), read once per frame; divergences ranked by interpretive weight of the body and structural size of the shift; the aspects that link them; dasha timing and sidereal yogas; and explicit reliability limits when birth time is unknown. The reading names where the systems agree and where they pull apart, names the divergences it did not walk as still unresolved, and never averages the two charts into one answer.
4. **Synastry** — inter-chart compatibility reading for two people. `synastry-calc.ts` computes inter-aspects (orb-limited, 5 major aspects) and a midpoint composite chart from both natal charts. For the composite-focused sections (`composite_chart`, `central_dynamic`), an elite chart block for the composite — dignity labels, chart ruler, and direction — is appended to the prompt context alongside the position table. The tropical inter-aspects and composite are the spine; a sidereal sign-shift overlay names each contact where a participating planet changes sign in that person's sidereal chart, and what the shift does to the contact, leaving the two framings unreconciled. This is the August overlay; DOCTRINE *COMPATIBILITY* now rules two parallel frames with neither primary, which is not built. The composite is tropical only: a sidereal midpoint composite is undefined and not computed. The `/api/synastry` route handles calculation; `SynastryReadingPanel` streams the interpretation in six sections, written to both people in the second person plural.

---

## Environment variables

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Required. Set in Vercel dashboard → Environment Variables. |
| `UPSTASH_REDIS_REST_URL` | Recommended. Upstash Redis REST endpoint for the reading cache. Create a free database at [console.upstash.com](https://console.upstash.com). Falls back to no-op (no caching) when absent. |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended. Upstash Redis REST token (paired with the URL above). |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Alternative to the two above — the names Vercel injects when an Upstash store is connected through the Vercel marketplace. Either pair works. |
| `AXIS_LETTER` / `NEXT_PUBLIC_AXIS_LETTER` | `true` in production. The first gates `/api/letter` and `/api/entry` (404 otherwise); the second gives the results page its Chart and Reading tabs. Set both, or neither: with them off the page falls back to the section pipeline. `NEXT_PUBLIC_*` is inlined at build time, so a change needs a redeploy. |
| `NEXT_PUBLIC_AXIS_MAIN_READING` | Optional, off by default, and only with both letter flags on. `true` puts the main reading (both charts, planet by planet, two calls) in the Reading tab in place of the letter's three parts. Inlined at build time, so a change needs a redeploy. |
| `AXIS_LETTER_RUBRIC` / `AXIS_LETTER_REVISE` | Optional, both off by default. `AXIS_LETTER_RUBRIC=true` adds one evaluator call per part to the after-delivery check; `AXIS_LETTER_REVISE=true` lets that check rewrite a part once on a finding. |

Operational switches for the reading pipeline are described in [`CLAUDE.md`](CLAUDE.md) under *Environment*: `AXIS_READINGS_ENABLED` (kill switch), `AXIS_PAYWALL_ENABLED`, `AXIS_PREFLIGHT_ENABLED`, the rate limits (`AXIS_READING_RATE_LIMIT_MAX`, `AXIS_READING_DAILY_PER_IP`, `AXIS_READING_DAILY_PER_CHART`) and the global spend caps (`AXIS_DAILY_READING_CALL_CAP`, `AXIS_DAILY_SPEND_CEILING_USD`). Analytics (`NEXT_PUBLIC_POSTHOG_KEY` / `_HOST`) is optional and a no-op when absent.

---

## Local development

```bash
git clone https://github.com/kayrmac23-droid/Axis-astro.git
cd Axis-astro
npm install
```

Create a `.env.local` file:
```
ANTHROPIC_API_KEY=your_key_here
```

```bash
npm run dev        # development server at http://localhost:5000
npm test           # run test suite (vitest, no API calls)
npm run lint       # ESLint
npm run build      # production build
```

App runs at `http://localhost:5000`.

---

## Deployment

Deployed via Vercel connected to this GitHub repo. Every push to `main` triggers an automatic production deployment.

Each API route sets its `maxDuration` via `export const` in the route file itself (the canonical Next.js App Router pattern; `vercel.json` only declares the framework). The route files hold the current values, and [`CLAUDE.md`](CLAUDE.md) lists them.

---

## Production hardening notes

This section describes what is hardened now and what requires distributed infrastructure for true production scale.

**Hardened (current state):**
- **HTTP security headers** applied to every route via `next.config.js` `headers()`: a scoped Content-Security-Policy (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, allow-listed to the app's real external surface — PostHog and Vercel Insights; `'unsafe-eval'` is added to `script-src` in development only, for React's dev build and Turbopack HMR, so the production policy stays strict), plus `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/microphone/geolocation denied), and `Strict-Transport-Security` (2-year HSTS with `includeSubDomains; preload`)
- `/api/reading` validates section and planetSection against explicit allow-lists before processing
- `/api/reading` recomputes chart positions server-side from validated birth data rather than trusting client-supplied positions, preventing cache poisoning via forged planet data
- `/api/reading` enforces a 16 KB payload size limit
- `/api/reading` applies a Redis-backed per-IP rate limiter (20 req / 60s fixed window via Upstash, with an atomic Lua INCR+EXPIRE; in-memory fallback when Redis env vars are absent), then per-chart and per-IP **daily** quotas for uncached requests (40 / 120 by default) and a global daily budget (a model-call cap, plus an optional dollar ceiling). A cache hit costs nothing and bypasses every limit. IPv6 clients are bucketed by /64. `AXIS_READINGS_ENABLED=false` switches all reading generation off
- The paywall cut (`AXIS_PAYWALL_ENABLED`, off by default) is enforced server-side before the cache is consulted, so a cached paid section cannot be served to an unpaid reader
- `/api/calculate` and `/api/synastry` enforce a 16 KB payload size limit with explicit JSON parse guard (reject oversized or malformed bodies before any processing)
- `/api/calculate` applies a Redis-backed per-IP rate limiter (30 req / 60s); `/api/synastry` applies 20 req / 60s
- `/api/geocode` enforces a 200-character query length limit, a Redis-backed per-IP rate limiter (30 req / 60s) and a single app-wide 1 request/second gate to Nominatim; results are cached in Redis for 30 days and field-whitelisted rather than forwarding raw Nominatim output. The birth form reaches Nominatim only on Enter or its SEARCH button — never per keystroke, which Nominatim's policy forbids. Suggestions while typing come from Photon (`mode=suggest`, 90 req / 60s per IP, debounced, cached and field-whitelisted the same way)
- `/api/timezone` applies a Redis-backed per-IP rate limiter (60 req / 60s) so the offline lookup cannot be used as an unbounded compute or scraping surface
- All internal error messages are scrubbed from client-facing responses (server-side logging only)
- Per-section streaming retry (2 attempts) with visible failure fallback
- Truncated responses (`stop_reason: max_tokens`) are not cached and surface an inline notice to the user
- **Reading cache:** Upstash Redis via REST API (`@upstash/redis`). Persists across cold starts and is shared between concurrent serverless instances. 30-day TTL. Requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` env vars; falls back to no-op when absent.

**Distributed — no warm-instance bypass:**
- **Rate limiter:** Redis-backed fixed window via Upstash (same connection as the reading cache). All serverless instances share a single counter per IP, so the 20 req / 60s limit is enforced globally. Falls back to the previous in-memory behaviour when Redis env vars are absent.

**External service dependencies:**
- Anthropic API — a fully uncached natal letter is **5 calls**: two plans (Tropical and Sidereal) and three writes. The after-delivery check is deterministic; `AXIS_LETTER_RUBRIC` adds one evaluator call per part and `AXIS_LETTER_REVISE` up to two more. Each Chart-tab entry is one call the first time a body is opened (two if the first fails its scan). Cached plans, parts and entries cost nothing. On the section pipeline a natal reading is **21 sections** (19 with unknown birth time), one call each plus one more when the scans find something; the accounting is in [`CLAUDE.md`](CLAUDE.md) (`/api/reading`). A synastry reading is six sections. Measured cost per reading comes from the `[AXIS_USAGE]` log lines or `npm run eval`. API key must be set in Vercel environment variables.
- JPL Horizons (`ssd.jpl.nasa.gov`) — one HTTP call per chart calculation, only for a birth outside 1885–2099, for the Pluto position. Falls back to the local Meeus Ch. 37 calculation if unreachable.
- OpenStreetMap Nominatim — geocoding for birth location. Subject to Nominatim usage policy (1 req/s for the whole app, no autocomplete, results cached), all three enforced by `/api/geocode` and `BirthForm`.
- Photon (photon.komoot.io) — type-ahead place suggestions. Fair-use public API with no availability guarantee; when it fails the form falls back silently to the explicit Nominatim search.

---

## Known limitations and accuracy notes

- **Pluto** is computed locally with Meeus Ch. 37 (full 43-term table via `astronomia/pluto`, computed in the J2000 frame and precessed to date; < 0.03 arcmin vs DE440 across 1930–2025) for births in 1885–2099. Outside that span the series degrades, so AXIS asks JPL Horizons (DE440/DE441, < 1 arcsecond) and falls back to Meeus, marked APPROXIMATE, if the API is unreachable. The chart header names the source. Until November 2026 the local calculation mixed a J2000 Pluto with an of-date Earth and drifted ~50″/yr from 2000 (up to ~1° for early-1900s births). See [BENCHMARK.md](BENCHMARK.md).
- **Rahu/Ketu** use the **true lunar node** — the Meeus mean node plus all five periodic correction terms (an earlier version omitted the 0.08° fifth term). The node oscillates ±1.5° around the mean with a ~173-day period; the position given is the instantaneous osculating node.
- **Lahiri ayanamsa** is computed via a linear precession formula. Difference from the full polynomial calculation is < 0.01° for dates 1900–2100.
- **Birth time** accuracy directly affects Ascendant, MC, house placements, Moon degree, and dasha timing. AXIS flags this explicitly in the UI when time is unknown.
- **JPL Horizons availability:** only a birth outside 1885–2099 makes an outbound call to `ssd.jpl.nasa.gov`. If the endpoint is unreachable, Pluto falls back to Meeus and the chart header marks it APPROXIMATE.

---

## Roadmap

- [x] Guides page — how to read each system, what The Divergence means
- [x] Synastry reading — inter-aspects + midpoint composite chart for two people
- [ ] Swiss Ephemeris for Pluto (requires dedicated compute layer outside Vercel)
- [ ] Monetisation gate — the cut and its server-side enforcement exist behind `AXIS_PAYWALL_ENABLED` (off; `src/lib/paywall.ts`). Checkout, durable storage, re-access, deletion and export are not built
- [x] Dasha timeline view — the Sidereal Vimshottari periods in the Chart tab, lords and months only (DOCTRINE.md: DASHA TIMELINE)
- [x] One-document reading — the letter, with Chart and Reading tabs and per-body entries
- [ ] Save / share reading — persistent URL for generated readings. Today the last chart is kept in the browser for 30 days and SAVE DOSSIER · PDF prints the dossier; there is no server-side saved reading or share link
- [ ] The main reading drawn from both charts, and the two separate accounts (ratified 29 December 2026; see *Where AXIS is going*)
- [ ] The copper wheel, Newsreader and the new colours (ratified 29 December 2026; see [`DESIGN.md`](DESIGN.md))
- [ ] Compatibility as two parallel frames (ratified 18 December 2026; DOCTRINE *COMPATIBILITY*)
- [ ] Sign-in, payment, email and the monthly reading (not designed; see *Still open* above)
