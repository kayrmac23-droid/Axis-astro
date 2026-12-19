// Reading cache — deduplicates identical chart+section requests.
//
// Cache key includes: normalized birth data, reading section, planetSection,
// READING_PROMPT_VERSION, fixed methodology constants (ayanamsa, house system),
// and a digest of the earlier sections the section was written after.
// When prompts change, bump READING_PROMPT_VERSION to invalidate all prior entries.
//
// Storage: Upstash Redis (REST API). Requires UPSTASH_REDIS_REST_URL and
// UPSTASH_REDIS_REST_TOKEN environment variables. Reads return null and writes
// are silently skipped when those vars are absent (e.g. local dev without Redis).

import { createHash } from 'crypto'
import { Redis } from '@upstash/redis'
import type { BirthData } from '@/lib/astro-calc'

// ── Version constant ───────────────────────────────────────────────────────────
// Bump this whenever prompts are intentionally changed, or whenever what a cached
// entry MEANS changes. v10.19 was the latter: the prompt text was identical to
// v10.18, but every v10.18 entry was written by an ungated pipeline. Without the
// bump those entries would keep serving for the rest of their 30-day TTL and the
// gate would only ever apply to charts nobody had cast yet.
// v10.20: the per-section length instructions for the tropical/sidereal
// secondaries, the nodes, and all six synastry sections were ported from
// hand-synced literals ("300–400 words.") to the shared lengthClause() render,
// so the prompt text those sections send the model changed. Bumped to invalidate
// the prior cache.
// Format: v{major}.{minor}  (minor = small copy edits; major = structural changes)
// v10.22: evidence-led, shared Divergence plan and aligned section instructions.
// v10.23: Divergence restored to AXIS voice and THE LAW (ranked divergences worked
// in depth, the rest named as still unresolved) while keeping the deterministic
// evidence plan. The plan itself changed substantially — same-sign concordance,
// degrees, retrogradation, nakshatras, outer planets, nodes, dasha and yogas are
// all supplied now — so every prior cached Divergence was generated from a
// materially different evidence base and must be invalidated.
// v10.24: sections are no longer written in isolation. Each is generated after
// the reading so far (reading-thread.ts) under the ONE CONTINUOUS READING rule,
// which replaced SELF-COMPLETE SECTIONS; the Sidereal reading is written after
// the whole Tropical one and The Divergence after both. Every prior entry was
// written blind to the sections around it.
// v10.25: review of a live v10.24 reading. The Sidereal frame now reads through
// Jyotish technique (drishti, lordship, sign status, neecha bhanga) instead of
// re-walking the Tropical aspects; a ±3° sign-boundary reading instruction is
// defined and flagged per placement (removed again in v10.28); FACT DISCIPLINE, APPLY THE RULES SILENTLY and the stacking form of
// resolution-by-hierarchy were added to the shared rules. Every prior entry was
// generated from a different context block and different rules.
// v10.26: the Divergence prompts still framed the two systems as "the constructed
// self" versus "the incarnational pattern" — the built-vs-handed stacking metaphor
// v10.25 removed from the Sidereal prompt, and a pairing the doctrine scan treats as
// identity language. They now name the Sidereal frame as the conditions the person
// lives inside, matching the Sidereal system prompt. Cached Divergence prose was
// written to the old framing.
// v10.27: the Sun, Moon, Mercury, Venus and Mars sections each converged on the
// same "There is a particular kind of…" opener and the same struck-fragment close.
// Each now carries its own OPENING MODE and CLOSING MODE (per frame), the
// existential opener is banned as a first sentence and scanned by the gate, and
// the Moon and Venus sections are told not to share a concrete image. Cached
// sections were written without any of that.
// v10.28: the ±3° sign-boundary instruction added in v10.25 contradicted the
// ratified DOCTRINE.md ruling SIGN-BOUNDARY CUSPS — DEREGISTERED (a placement
// within 3° of a boundary is a normal placement in its sign). It is removed from
// SHARED_RULES, and the per-placement ⚠ flag and chart-block tag are removed from
// the context. The Divergence plan keeps only the cross-system note the ruling
// retains: a body boundary-ambiguous in one frame and settled in the other.
// Cached sections were written telling the model to name the neighbouring sign.
// v10.29: three changes to what a cached entry means. (1) The per-section length
// clause is no longer rendered at import from the base band — it is substituted
// per request from the chart-scaled band (prompts.ts LENGTH_CLAUSE_SLOT), so the
// numbers the model is given now match the numbers the gate scores, and the
// prompt text differs from every v10.28 entry. (2) The concordance/divergence
// evidence scaling is capped upward (evidenceUpCap), changing the target a
// concordance-rich chart is written to. (3) The key itself changed shape: it
// carries the canonical Pluto LONGITUDE, not just its source, and `prior` is now
// a digest of which earlier sections preceded this one rather than of their
// prose. Entries written under the old key shape are unreachable anyway; the
// bump keeps the version honest about the prompt change.
// v10.31: SHARED_RULES restructured into eight ordered PARTs with an explicit
// priority list (the scene requirement first) and no NON-NEGOTIABLE labels; the
// depth floor is scoped to the primary sections so it no longer sits above the
// secondaries' band ceiling; BIRTH TIME UNKNOWN is an operative rule for every
// section; the antithesis is capped at one per section. The evaluator rubric gains
// 5→1 anchors on every criterion and MIN_PASS_AVERAGE drops to an interim 3.40.
// Every cached section was generated under different rules and gated under a
// rubric that could not award a pass.
// v10.32: the BIRTH TIME UNKNOWN context notice told the model to "open any
// Ascendant or house section" with the caveat, while v10.31's SHARED_RULES says
// to say it ONCE and calls repetition a failure. Every Tropical section carries
// houses, so an unknown-time reading was instructed to repeat the caveat in up to
// nineteen sections and then penalised for it. The notice now defers to the rule.
// Bumped within hours of v10.31 shipping, while its cache was still near-empty.
// v10.33: full-repo audit fixes. The local Pluto fallback was off by up to 1.4°
// (a J2000/of-date frame mix) and the true node dropped a 0.08° term, so cached
// prose could describe positions the wheel no longer shows. Unknown-birth-time
// charts no longer receive dasha, Lagna-derived yogas or house lordships as
// fact. SHARED_RULES: the uncompensated-difficulty rule is no longer a quota,
// and houses are no longer described as changing only "occasionally" between
// frames. An empty Divergence allocation gets a short length band. The Western
// dignity table no longer assigns the nodes dignities.
// v10.47: PART 1's moment is conditional on a TRIGGER in the evidence (an aspect
// in Tropical, a drishti received in Sidereal), stated per section under SCENE
// and passed to the evaluator as scene_expected (scene-expectation.ts); The
// Divergence gets a third-person form of the moment; PART 4 limits sentence
// length. Every cached section was written under the unconditional rule.
// v10.48: v10.47's sentence-length rule is removed (about 18 words on average,
// none past 35, "split it"). The first human reading of v10.47 found the prose
// clipped: sentences cut short and words swapped to stay under the limit. PART 4
// now says to finish every thought. The conditional scene rule is unchanged.
// v10.49: fixes from Kay's reading of her own chart (2026-11-10). A planet
// section is told which of its aspects an earlier section already walked, so
// one aspect is no longer told as the same scene in two or three sections; the
// prompt no longer hands the model the phrasings it echoed to the reader ("gets
// a clause", "afterwards you notice", "the plan"); The Divergence never uses a
// gendered pronoun for the reader; the nodes and outer planets are no longer
// labelled peregrine; a wide aspect cannot anchor the central tension.
// Every natal word band is raised 1.2x on Kay's instruction, with the
// per-section token ceilings; the worked example gains a paragraph to sit
// inside its new band. This is the band change the version bump rule names.
// v10.50: no prompt change. Flushes rows cached under two different v10.49
// prompts (PRs #255 and #253 shipped eight minutes apart under one version) and
// Divergence rows cached while the gendered-pronoun check was weakened.
// v10.51: no prompt change. The generator moves from Sonnet 5 (no thinking) to
// Opus 5.5 with adaptive thinking at medium effort. The model is not in the
// cache key, so the bump is what keeps Sonnet-written rows from being served
// as if they were the new model's.
// v10.52: the length clause states its ceiling as a ceiling (Opus 5.5 was
// landing 10–13 of 21 sections over it); PART 4's prediction ban adds the
// habitual present; the central tension is told to write its two pulls as
// prose. Not yet measured on a paid run — see docs/PIPELINE-HISTORY.md.
// v10.53: prompt audit. The prompt stops demonstrating what its scans reject
// (the Tropical frame's "mask" line, "the plan allocates/lists/ranks", the Mars
// closers' "the next time"); the aspect length clause no longer contradicts the
// secondaries' orb weighting; unknown-birth-time charts get a clause overriding
// house-based headings and modes. Unmeasured — see docs/PIPELINE-HISTORY.md.
// v10.57: the voice rewrite for Opus 5.5 (scratch rounds 3-5, 17-18 Nov) and
// a new opening section, The Shape of Your Chart (tropical/overview), which
// shifts every later section's prior digest. See docs/PIPELINE-HISTORY.md.
// v10.60: VALENCE FOLLOWS EVIDENCE (DOCTRINE, Nov 2026). Closes land on one
// live pattern in the direction the evidence points; no rule or gate criterion
// requires a cost. Cached sections were written to a close the gate scored on
// its cost.
// v10.61: tropical Key Aspects deleted (DOCTRINE: LENGTH (1)). Every later section's prior digest changes, so Sidereal and Divergence sections regenerate; outer–outer aspects are no longer read anywhere.
// v10.62: PART 5 #4 names the single live pattern, matching PART 8 and the gate's
// synthesis ladder; the flattening ban holds where the pattern is a tension.
// v10.63: Sidereal closes land on one pattern from the reader's life with the
// technique as its reason; Lagna and Rahu/Ketu gain a close instruction.
// v10.64: the risks from docs/PROMPT-REVIEW-2026-11-29.md. Frame prompts stop
// naming the doctrine scan's tokens; the Moon instruction's worked example
// (the reference chart) is gone; the self-misreading clauses need a
// contradicting placement; the context block carries facts, not instructions
// or soul/karma copy; dispositor membership and loops are computed in code;
// PRIORITY 2, PART 3(a), the Sun close and PART 7 no longer contradict the
// rest. Context format changed, so every row regenerates.
// v10.65: prompt audit 2026-12 (docs/audits/2026-12-prompt-audit.md). One
// technique per frame (Jyotish status, no outer grahas or degree aspects in the
// Sidereal frame); a matching house number is arithmetic; the Concordance is
// "One Sign, Two Readings" (deterministic notice when no sign is held); no
// rescue sources or presupposed Closing arrangement; the dasha as context;
// unknown-time SIGN UNCERTAIN; counts name their population. Context and
// prompt text changed, so every row regenerates.
// v10.66: Kay's rulings on the audit (December 2026). The Tension names the
// friction the linking evidence supports (no "single most defining") and ends
// on how it is lived, never on which account is true; the Closing ends the same
// way. The CHART SHAPE count line asks for the Ascendant in its own clause. The
// polar Ascendant is the eastern horizon point, which changes polar charts.
// v10.67: DOCTRINE: NO SHOWN WORKING. No orb figure or class, no applying or
// separating, no house gloss, no bare lordship list, no nakshatra lord and
// deity as a pair; a reason sits inside the sentence that makes the claim.
// Also clears rows cached with the pre-2026-12-07 aspect-phase labels.
// v10.68: NO SHOWN WORKING, second pass. Lordship examples and modes put the
// life first and the lordship as the reason; no nakshatra lord or deity as an
// aside; house glosses in every form; the dasha named once, in the Lagna
// section. Evaluator chart_evidence no longer asks to see the orb class.
// v10.69: DOCTRINE: FRAME TECHNIQUE 5 (amended December 2026). The Divergence
// is written in the second person, like the rest of the reading. Its VOICE
// paragraph, section instructions and scene clauses address the reader as
// "you"; register-drift now checks it; the gendered-pronoun check stays.
export const READING_PROMPT_VERSION = 'v10.70'

// Synastry-only revision, folded into the synastry key alone. A change that
// touches ONLY the synastry prompt or synastry context should invalidate
// synastry rows without throwing away every natal section in the cache (which
// is what bumping READING_PROMPT_VERSION does — ~42 model calls per chart to
// rebuild). Bump READING_PROMPT_VERSION as usual for anything shared.
// s1: synastry now carries the ⚠ BIRTH TIME UNKNOWN notice and withholds the
// angles and houses of an unknown-time chart (and the composite's); before,
// noon-derived Ascendants and houses were presented to the model as fact.
// s2: a body (or composite body) that changes sign during an unknown-time
// birth day is printed as both signs and marked SIGN UNCERTAIN; the caveat no
// longer calls every sign accurate without a birth time.
// s3: the frame and section instructions stop asking for orbs in the prose
// (SHARED_RULES' NO SHOWN WORKING), drop the quoted cliché list and "fated",
// and state their rules in positive form (prompts.ts, 2026-12-18).
export const SYNASTRY_PROMPT_REVISION = 's4'

// Readings only change when the prompt version changes, so a 30-day TTL is safe.
const TTL_SECONDS = 30 * 24 * 60 * 60  // 30 days

// ── Redis client ───────────────────────────────────────────────────────────────
// Lazily initialised so the module is importable in environments that lack the
// env vars (unit tests, local dev without Redis). Returns null when unconfigured.
let _redis: Redis | null = null
let _warnedNoRedis = false

export function getRedis(): Redis | null {
  if (_redis) return _redis

  // Vercel's Upstash integration injects KV_REST_API_* (legacy Vercel KV
  // names). A manual setup uses UPSTASH_REDIS_REST_*. Accept either.
  const url   = process.env.UPSTASH_REDIS_REST_URL   ?? process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN

  if (!url || !token) {
    if (!_warnedNoRedis) {
      _warnedNoRedis = true
      console.error(
        '[AXIS] REDIS NOT CONFIGURED — reading cache disabled, rate limiting ' +
        'degraded to per-instance memory, global budget guard INACTIVE.'
      )
    }
    return null
  }

  _redis = new Redis({ url, token })
  return _redis
}

// ── Cache key construction ─────────────────────────────────────────────────────

interface CacheKeyParams {
  birth:         BirthData
  section:       string
  planetSection: string
  // Which Pluto the reading was generated against. JPL Horizons and the local
  // Meeus fallback differ by up to ~0.5°, which can put Pluto in a different sign
  // near a boundary. Without this in the key, whichever source won the FIRST
  // uncached request stayed frozen in the cached prose for 30 days while the wheel
  // and the READOUT rail re-derived Pluto live on every visit — the exact
  // surface-to-surface drift readout.ts exists to prevent.
  plutoSource?:  string
  // The canonical Pluto longitude the reading was generated against. plutoSource
  // alone is NOT enough: /api/reading accepts the longitude as a client hint (it
  // is the one position the hot path does not recompute, to avoid a JPL call) and
  // only range-checks it. Without the value in the key, any caller could send a
  // valid-looking source with an arbitrary 0–360 longitude and write prose about a
  // fabricated Pluto into the row every honest client then reads for 30 days.
  // Keyed on, a bad hint can only poison its own key.
  plutoLongitude?: number
  // The Vimshottari period current when the section was generated
  // ("Ketu/Rahu"). The dasha is computed from today's date and named in the
  // Sidereal and Divergence prose, so without it in the key a section cached
  // just before an antardasha boundary kept naming the ended period to every
  // reader for the rest of its 30-day TTL. Empty for sections that never
  // carry the dasha.
  dasha?:        string
  // Digest of WHICH earlier sections this one was written after, in order — not
  // their prose (see reading-thread.ts priorDigest for why). '' for the opening
  // section or no thread.
  priorDigest?:  string
}

export function makeSynastryCacheKey({
  birthA, birthB, section, planetSection, plutoSourceA, plutoSourceB, plutoLongitudeA, plutoLongitudeB,
}: { birthA: BirthData; birthB: BirthData; section: string; planetSection: string; plutoSourceA?: string; plutoSourceB?: string; plutoLongitudeA?: number; plutoLongitudeB?: number }): string {
  const norm = (b: BirthData) => ({
    year: b.year, month: b.month, day: b.day,
    hour:   b.birthTimeUnknown ? 12 : b.hour,
    minute: b.birthTimeUnknown ? 0  : b.minute,
    lat: Math.round(b.latitude  * 100) / 100,
    lon: Math.round(b.longitude * 100) / 100,
    tz:  Math.round(b.timezone  * 100) / 100,
    btu: b.birthTimeUnknown === true,
  })
  const key = {
    a: norm(birthA), b: norm(birthB), section, planetSection,
    promptVersion: READING_PROMPT_VERSION,
    synastryRevision: SYNASTRY_PROMPT_REVISION,
    plutoSourceA:  plutoSourceA ?? 'local-meeus',
    plutoSourceB:  plutoSourceB ?? 'local-meeus',
    // See plutoLongitude on CacheKeyParams — the client hint is keyed on, per person.
    plutoLonA:     plutoLongitudeA == null ? '' : Math.round(plutoLongitudeA * 100) / 100,
    plutoLonB:     plutoLongitudeB == null ? '' : Math.round(plutoLongitudeB * 100) / 100,
  }
  return 'axis:synastry:' + createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 40)
}

// Normalize birth data so equivalent inputs produce identical keys.
// - lat/lon: 2 decimal places (~1.1 km, sufficient for astrological precision)
// - tz: 2 decimal places (handles half/quarter-hour offsets like IST +5.5)
// - hour/minute: if birthTimeUnknown, always 12/0 (noon) regardless of what was sent
// Shared by makeCacheKey and the letter plan's key (lib/letter/plan.ts). The
// field ORDER is part of every existing key's hash: do not reorder it.
export function normalizeBirthForKey(birth: BirthData) {
  return {
    year:             birth.year,
    month:            birth.month,
    day:              birth.day,
    hour:             birth.birthTimeUnknown ? 12 : birth.hour,
    minute:           birth.birthTimeUnknown ? 0  : birth.minute,
    lat:              Math.round(birth.latitude  * 100) / 100,
    lon:              Math.round(birth.longitude * 100) / 100,
    tz:               Math.round(birth.timezone  * 100) / 100,
    birthTimeUnknown: birth.birthTimeUnknown === true,
  }
}

export function makeCacheKey({ birth, section, planetSection, plutoSource, plutoLongitude, priorDigest, dasha }: CacheKeyParams): string {
  const normalized = {
    ...normalizeBirthForKey(birth),
    section,
    planetSection,
    promptVersion:    READING_PROMPT_VERSION,
    ayanamsa:         'lahiri',
    houseSystem:      'whole-sign',
    plutoSource:      plutoSource ?? 'local-meeus',
    plutoLon:         plutoLongitude == null ? '' : Math.round(plutoLongitude * 100) / 100,
    prior:            priorDigest ?? '',
    dasha:            dasha ?? '',
  }
  return 'axis:reading:' + createHash('sha256')
    .update(JSON.stringify(normalized))
    .digest('hex')
    .slice(0, 40)
}

// ── Storage ────────────────────────────────────────────────────────────────────

export async function getCachedReading(key: string): Promise<string | null> {
  const redis = getRedis()
  if (!redis) return null
  try {
    // Upstash deserialises JSON, so a row that is not a string is not a reading.
    const row = await redis.get<unknown>(key)
    return typeof row === 'string' && row.trim() ? row : null
  } catch (err) {
    console.error('Redis GET error:', err instanceof Error ? err.message : err)
    return null
  }
}

export async function setCachedReading(key: string, text: string, ttlSeconds: number = TTL_SECONDS): Promise<void> {
  const redis = getRedis()
  if (!redis) return
  try {
    await redis.set(key, text, { ex: ttlSeconds })
  } catch (err) {
    console.error('Redis SET error:', err instanceof Error ? err.message : err)
  }
}
