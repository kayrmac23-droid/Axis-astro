# Phase 1 findings: instance log

This is an append-only log of every instance found in the Phase 1 prompt audit. Each row gives the file, the line, the exact quoted text, and the class.

- The analysis, severities, gate gaps and fix plan are in `docs/audits/2026-12-prompt-audit.md`.
- **ID** refers to that report's finding IDs (P0-1 … P2-12).
- **Class** is A–J from the brief, or **NEW** for a weakness outside A–J.
- New instances go in **§8 Append log**, with a date. Rows above it are not rewritten.

**Classes.**

| Class | Meaning |
|---|---|
| A | doctrine baked into fixed copy |
| B | empty states that misfire |
| C | contradictory claims across sections |
| D | Western technique in the Sidereal account |
| E | matching houses interpreted |
| F | rescue moves |
| G | dasha as forecast |
| H | repeated motifs |
| I | wrong counts |
| J | ayanamsa display mismatch |

**How quotes were taken.** Line numbers are from commit `e0774ea` on `ccr-16549ebf-qhyepu`, which is `main` plus the audit report only. Quotes are verbatim. `…` marks an elision; `${…}` is template interpolation as written in the source. The reference reading is a PDF, so its location is given as **page + section**. Quotes were checked against `pdftotext` output.

---

## 1. Prompt text — `src/lib/prompts.ts`

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P1-2 | D | src/lib/prompts.ts | 810–812 | "You bring all three to bear at once: they are overlapping lenses on one person, never separate toolkits." |
| P1-4 | G | src/lib/prompts.ts | 847–848 | "Describe a dasha period as what it's already bringing forward now, in the present tense." |
| P1-5 | F | src/lib/prompts.ts | 313 | "a capacity they discount as readily as a need they misname" (`CLOSER_MODES.tropical.moon`) |
| P1-4 | G | src/lib/prompts.ts | 319 | "timing — what the current dasha is already bringing forward for this Sun, in the present tense" (`CLOSER_MODES.sidereal.sun`) |
| P0-2 | B | src/lib/prompts.ts | 560 | `export const EMPTY_PLAN_BAND = { target: 70, fullMin: 35, fullMax: 140, hardMin: 15, hardMax: 220 } as const` (scores the empty agree section as in band) |
| P1-2 | D | src/lib/prompts.ts | 1036–1037 | "Fall or detriment is compromised — say how, specifically, never as a footnote." (not scoped to a frame) |
| P2-1 | H | src/lib/prompts.ts | 1032–1033 | "Where the aspecting planet sits and what it rules are the reasons an aspect does what it does in this life" (every section re-derives the same Neptune meaning) |
| P1-5 | F | src/lib/prompts.ts | 1110–1111 | "The observation a section ends on can be a strength this person undervalues as readily as a blind spot." |
| P1-6 | A | src/lib/prompts.ts | 1503 | "the psychological interior as it has been organised through experience, relationship, and self-construction" (TROPICAL_SYSTEM_PROMPT) |
| P1-3 | E | src/lib/prompts.ts | 1525 | "Where something is shared between the frames — a house that did not move, a pattern the Tropical reading already drew — acknowledge it in a clause" |
| P0-6 / P1-2 | D | src/lib/prompts.ts | 1540 | "an aspect that survives the ayanamsa is ONE relationship read through two frameworks, not two corroborating facts." |
| P1-6 | A | src/lib/prompts.ts | 1591 | `agree:   'Where the Chart Is Least Negotiable',` |
| P0-4 | I | src/lib/prompts.ts | 1612 | "Give a count of planets only when you name every one of them." (the rule exists; nothing checks it) |
| P1-5 | F | src/lib/prompts.ts | 1632 | "The consequence may be a real strength this person undervalues as readily as a cost." |
| P1-5 | F | src/lib/prompts.ts | 1640 | "name both the gift and the cost" (Moon instruction; a seed, not a rescue on its own) |
| P1-10 | NEW | src/lib/prompts.ts | 1700 | "Ketu names what the self has over-relied on and must learn to set down." |
| P1-6 | A | src/lib/prompts.ts | 1792 | "Start with: ## Where the Chart Is Least Negotiable" |
| P1-3 / P1-7 | E / NEW | src/lib/prompts.ts | 1794 | "A FULL CONCORDANCE holds sign, dignity and house across both frameworks." |
| P1-6 / P1-7 | A / NEW | src/lib/prompts.ts | 1794 | "A SAME-SIGN CONCORDANCE holds the sign and its dignity while the house moves: the character of that placement is fixed across both frameworks and only the life domain shifts" |
| P1-6 | A | src/lib/prompts.ts | 1796 | "These are the points where the chart is least negotiable: the facts that hold no matter which framework is used, because both frameworks insist on them at once. Frame them as the narrow, fixed ground" |
| P1-6 / P0-8 | A | src/lib/prompts.ts | 1798 | "Write with certainty and weight." |
| P0-2 | B | src/lib/prompts.ts | 1798 | "Where none is listed, say that no placement holds across both frameworks and stop: offer no theory of why." |
| P1-2 | D | src/lib/prompts.ts | 1808 | "Weigh the plan's dignity, dispositor-condition and aspect evidence while you think" |
| P1-2 | D | src/lib/prompts.ts | 1822 | "Work the evidence allocated to tension — the aspects and conditions that LINK the leading divergences to each other." |
| P1-9 | NEW | src/lib/prompts.ts | 1824 | "Name the single most defining unresolved tension across both charts" |
| P1-2 | D | src/lib/prompts.ts | 1824 | "Anchor it to the tightest link the plan gives." |
| P0-5 | F / C | src/lib/prompts.ts | 1836 | "how does this person live inside the divergence between their Tropical psychological architecture and the Sidereal conditions they live inside, a divergence that does not close?" |
| P0-5 | F / C | src/lib/prompts.ts | 1840 | "this one shows the standing arrangement the person has made around it" |
| P0-5 | F / C | src/lib/prompts.ts | 1842 | "Unsoftened does not mean ending on a cost: where the evidence shows the arrangement working, say so plainly." |
| P2-5 | NEW | src/lib/prompts.ts | 667 | "// UNCOMPENSATED CONSTRAINT and NOTHING MAY BE MADE MORE PALATABLE guard one" (the only place the name the engine points to exists, and it is a code comment) |

## 2. Computed context — `src/lib/interpretation-engine.ts`

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P1-5 | F | src/lib/interpretation-engine.ts | 313 | "cooperation — the planets can work in concert, and because the ease creates no friction it tends to go unnoticed" (Sextile `nature`) |
| P1-5 | F | src/lib/interpretation-engine.ts | 315 | "natural flow — the planets work together easily; the coordination is easy enough that it is rarely examined, and therefore rarely developed past its default level" (Trine `nature`) |
| P1-1 | D | src/lib/interpretation-engine.ts | 609 | `if (planetName === 'Rahu' \|\| planetName === 'Ketu') return []` (so Uranus, Neptune and Pluto cast drishti) |
| P1-1 | D | src/lib/interpretation-engine.ts | 677 | `const others = chart.planets.filter(p => p.name !== planet.name)` (outer planets included as aspectors and tenants) |
| P1-1 | D | src/lib/interpretation-engine.ts | 700 | ``received.push(`• Conjunct (same sign) ${o.name} — …`)`` |
| P1-1 | D | src/lib/interpretation-engine.ts | 702 | ``received.push(`• Receives the ${ordinal(d.count)}-house drishti of ${o.name} (from ${o.sign}, H${o.house})`)`` |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 802 | `function computeDignity(planetName: string, signName: string)` (Western scheme, used for the Sidereal frame) |
| P2-5 | NEW | src/lib/interpretation-engine.ts | 827 | "must work hardest for results others achieve more naturally … (see UNCOMPENSATED CONSTRAINT)" |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 833 | `function dignityLabel(planetName: string, signName: string): string` (Western labels in the SIDEREAL CHART block) |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 950 | `function getDispositor(planet: PlanetPosition, allPlanets: PlanetPosition[], vedic = false)` (Western `[status]` on the Sidereal dispositor) |
| P0-1 / P2-5 | C / D / NEW | src/lib/interpretation-engine.ts | 971 | "is in FALL in ${planet.sign}: the deepest dignity challenge … do NOT convert it into depth or resilience in the sentence that raises it (see UNCOMPENSATED CONSTRAINT)" |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 1137 | ``lines.push(`${vedic ? 'LAGNA LORD' : 'CHART RULER'}: … ${rulerName} in House ${rulerP.house}, ${rulerP.sign}, ${rulerDig}`)`` |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 1317 | ``lines.push(`DIGNITY: ${dignity.status} — ${dignity.description}`)`` (emitted on the Sidereal branch, beside `JYOTISH SIGN STATUS`) |
| P2-1 | H | src/lib/interpretation-engine.ts | 1340–1345 | `const home = workedHomes.get(other)` … `ALREADY READ: the section named worked that aspect in full` (outer planets have no home section, so their aspects are never marked as read) |
| P2-4 | D | src/lib/interpretation-engine.ts | 1390 | ``"`Psychological quality: ${nData.psychologicalQuality}`"`` (Sidereal nakshatra line) |
| P1-3 | E | src/lib/interpretation-engine.ts | 1402 | "FRAME SHIFT: same sign in both frames (${planet.sign}); Tropical H${t.house} → Sidereal H${planet.house}${… ' (house unchanged)' …}" |
| P1-3 | E | src/lib/interpretation-engine.ts | 1405 | "House ${… `is unchanged (H${planet.house} in both frames) — say so once, plainly` …}" |
| P1-1 | D | src/lib/interpretation-engine.ts | 1521–1523 | `const DIVERGENCE_BODIES = [` … `'Uranus', 'Neptune', 'Pluto', 'Rahu', 'Ketu',` (outer planets on the Sidereal side of the plan) |
| P1-6 / P1-7 | A / NEW | src/lib/interpretation-engine.ts | 1591 | "SAME-SIGN CONCORDANCE: ${name} holds ${t.sign} [${td}] in both frameworks — the character of this ${name} is fixed across both, and only the life domain moves" |
| P1-3 / P1-7 | E / NEW | src/lib/interpretation-engine.ts | 1592 | "FULL CONCORDANCE: sign, dignity${unknown ? '' : ' and house'} all hold across both frameworks." |
| P0-1 / P1-7 | D / NEW | src/lib/interpretation-engine.ts | 1617 | ``if (td !== sd)    { structural += 3; reasons.push(`dignity changes (${td} → ${sd})`) }`` (Western scheme, entailed by the sign change) |
| P1-7 | NEW | src/lib/interpretation-engine.ts | 1631 | ``reasons.push(`sign ruler follows the sign (${tRuler} → ${sRuler})`)`` |
| P0-3 | NEW | src/lib/interpretation-engine.ts | 1642 | "Moon degree is timing-sensitive because birth time is unknown" (degree only; the Moon's sign is never qualified) |
| P2-10 | A | src/lib/interpretation-engine.ts | 1668 | "Both signs share the ${tData?.element} element — the register is continuous across the shift." |
| P0-6 / P1-2 | D | src/lib/interpretation-engine.ts | 1688 | "Angular relationship is unchanged across frameworks; interpret it through each system's signs, houses (when reliable), dignity and rulers rather than counting it twice." |
| P1-4 | G | src/lib/interpretation-engine.ts | 1699 | "This sets which themes are currently active — timing context, never a predictive verdict." |
| P0-3 | NEW | src/lib/interpretation-engine.ts | 1710 | "Treat the Moon degree and any very tight Moon aspect as timing-sensitive." |
| P2-7 | NEW / B | src/lib/interpretation-engine.ts | 1756 | "None. The two frameworks do not part on any body in this chart. Say so plainly; do not manufacture a divergence." |
| P0-2 | B | src/lib/interpretation-engine.ts | 1772 | "NOTHING ALLOCATED — say so plainly and briefly; do not invent material to fill the section, and do not pad. A short, accurate section is correct here." |
| P0-4 | I | src/lib/interpretation-engine.ts | 1951 | ``lines.push(`MODALITIES, of ${counted.length}: ${fmtTally(modalities)}.`)`` (the population, the seven traditional planets plus the Ascendant, is not named) |
| P1-2 | D | src/lib/interpretation-engine.ts | 2146 | `const jupSatAspects = computeAspects([jup, sat])` (Western aspect in the Sidereal jupiter_saturn context) |
| P1-3 / P2-9 | E / D | src/lib/interpretation-engine.ts | 2180, 2195 | "CROSS-CHART ACCURACY NOTE:" … "same sign and house in both systems (${tropP.sign} H${tropP.house}) — sign and house hold across both frameworks" |

## 3. Other code and fixed reader-facing copy

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P0-7 | NEW | src/lib/astro-calc.ts | 345–348 | `const ascRad = Math.atan2(Math.cos(ramcRad), -(Math.sin(ramcRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad)))` (no eastern-horizon check) |
| P0-7 | NEW | src/lib/birth-data-validation.ts | 68 | "if (latitude === null  \|\| latitude  < -90  \|\| latitude  > 90)" (polar births accepted, never flagged) |
| P0-3 | NEW | src/lib/unknown-time-notice.ts | 14 | "The rest of the reading stands on firmer ground: planetary signs, dignities, and the sign-based aspects between planets do not depend on birth time and remain accurate." |
| P0-1 / P1-8 | D | src/lib/readout.ts | 25–33 | `const DIGNITIES: Record<string, { domicile: string[]; exaltation: string; detriment: string[]; fall: string }> = {` (Western table) |
| P0-1 / P1-8 | D | src/lib/readout.ts | 127 | `tDignity: t ? dignityOf(name, t.sign) : '', sDignity: s ? dignityOf(name, s.sign) : '',` |
| P2-2 | J | src/components/SiteFooter.tsx | 9 | `const delta = dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate()))` |
| P2-2 | J | src/components/DossierHeader.tsx | 70 | `<div className={styles.cellCopper}>LAHIRI<br />{ayanamsa} · {year}</div>` |
| P2-2 | J | src/components/FrameControl.tsx | 53 | `Δ <span ref={deltaRef}>{delta}</span> · LAHIRI OFFSET` (prints 0°00′ when the dossier is saved in the Tropical frame) |
| P2-2 | J | DOCTRINE.md | 39 | "the `24°13′ LAHIRI OFFSET` wheel callout," |
| P1-6 | A | src/components/ReadingPanel.tsx | 58 | `tropical: { title: 'Tropical Reading', subtitle: 'Western · the self you know' },` |
| P1-6 | A | src/components/ReadingPanel.tsx | 59 | `sidereal: { title: 'Sidereal Reading', subtitle: 'Vedic · the self you were handed' },` |
| P1-6 | A | src/components/ReadingPanel.tsx | 72 | `tropical: 'THE PSYCHOLOGICAL INTERIOR',` |
| P1-6 | A | src/components/ReadingPanel.tsx | 73 | `sidereal: 'INCARNATIONAL PATTERNING',` |
| P1-6 | A | src/components/ReadingPanel.tsx | 130 | `if (h.includes('agree') \|\| h.includes('negotiable') \|\| …) return 'agree'` (coupled to the heading; a rename must update it) |
| P2-3 | A | src/lib/planet-descriptors.ts | 46 | "it is the earliest-formed layer of a genuine interior" |
| P1-6 | A | src/lib/planet-descriptors.ts | 74 | "the Lagna is the chart's primary axis — not outward manner, as the Tropical Ascendant describes, but the essential orientation of the life itself" |
| P1-6 | A | src/lib/planet-descriptors.ts | 78 | "atma · soul-level identity · the consciousness you were handed" |
| P2-3 | A | src/lib/planet-descriptors.ts | 79 | "The Sun's Nakshatra placement adds psychological precision the sign alone cannot provide" |
| P2-3 | A | src/lib/planet-descriptors.ts | 83 | "manas · instinctive mind · felt sense of existence · Nakshatra precision" |
| P2-3 | A | src/lib/planet-descriptors.ts | 84 | "The Moon's Nakshatra is among the most psychologically specific pieces of data in the chart" |
| P2-3 | D | src/lib/planet-descriptors.ts | 89 | "Dignity and Nakshatra placement together indicate whether this function operates with clarity and precision" |
| P1-6 | A | src/lib/planet-descriptors.ts | 93 | "pleasure · beauty · the soul\'s orientation toward satisfaction · relational depth" |
| P1-6 | A | src/lib/planet-descriptors.ts | 94 | "Venus governs pleasure, beauty, and the soul's orientation toward what it finds genuinely satisfying. It describes the relational nature at a level beneath strategy" |
| P2-3 | A | src/lib/planet-descriptors.ts | 99 | "Mars governs courage, vitality, and the instinctive will before it passes through reflection." |
| P1-10 | NEW | src/lib/planet-descriptors.ts | 104 | "a weakened or ill-placed Jupiter indicates where understanding must be consciously cultivated rather than assumed." |
| P2-3 | A | src/lib/planet-descriptors.ts | 108 | "karma · time · unavoidable effort · where durability is built" |
| P2-3 | A | src/lib/planet-descriptors.ts | 109 | "where the eventual reward, when it arrives, is durable rather than easily won" |
| P1-6 | A | src/lib/planet-descriptors.ts | 148 | `title: 'Where the Systems Agree',` |
| P1-6 | A | src/lib/planet-descriptors.ts | 149 | `keywords: 'structural convergence · load-bearing truths',` |
| P1-6 | A / E | src/lib/planet-descriptors.ts | 150 | "Concordance — where both charts point to the same psychological theme — is the least negotiable part of a person's character. It comes in two grades: a placement that holds its sign, dignity and house across both frameworks … Both are fixed ground" |
| P2-3 | A | src/lib/planet-descriptors.ts | 154 | `keywords: 'layered contradictions · what the divergence means',` |
| P2-3 | A | src/lib/planet-descriptors.ts | 155 | "Where the Tropical layer names one orientation and the Sidereal layer names another" |
| P2-3 | A | src/lib/planet-descriptors.ts | 160 | "visible only when both charts are held together. Neither system shows it fully alone." |
| P1-6 | A | src/lib/planet-descriptors.ts | 165 | "the divergence between the Tropical psychological architecture and the Sidereal karmic trajectory" |
| P1-6 | A | src/app/method/page.tsx | 70 | "Where both charts point at the same theme. The least negotiable part of the person — load-bearing." |
| P1-6 | A | src/components/landing/PreviewLanding.tsx | 116 | "Incarnational patterning: the body, circumstances and inherited tendencies a person arrived with. Not fate — the specific terrain." |
| P2-3 | A | README.md | 5 | "Tropical maps the psychological architecture of a self. Sidereal maps the incarnational conditions it navigates." |
| P2-3 | A | README.md | 18 | "incarnational patterning: the body, circumstances, and inherited tendencies a person arrived with; karmic emphases" |
| P2-3 | A | README.md | 19 | "Where both systems point at the same theme, the insight is load-bearing." |
| P2-3 | A | README.md | 147 | "**Sidereal** — incarnational patterning, karmic emphases, nakshatras." |
| P2-12 / P1-3 | E | .claude/skills/tropical-sidereal-framework/SKILL.md | 67 | "**The Moon is in the 9th house in both frames, not the 8th.**" |
| P2-12 / P1-3 | E | .claude/skills/tropical-sidereal-framework/SKILL.md | 74 | "- **Both:** the arena is the same, creativity, romance, play and self-expression." |

## 4. Where the checks that should catch these fall short

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P1-4 | G | src/lib/reading-rule-scan.ts | 188–195 | `const PREDICTION_RES` covers only "you will", "you'll", "this will bring", "(is\|are) going to (bring\|happen\|arrive\|come)", "in the (coming\|next) (years?\|months?\|decade)" and "by the time you (are\|reach\|turn)". Present-tense forecasts pass. |
| P1-5 | F | src/lib/prompts.ts | 198 | `export const BANNED_RESCUE_PHRASINGS = [` (no "undervalue", "barely count", "hardly count" or "discount what") |
| P1-2 | D | src/lib/reading-quality-gate.ts | 492 | "Western aspects re-walked in a Sidereal section" (offline only; Sidereal sections only, not the Divergence) |
| P0-1 / P0-5 | C | src/lib/reading-quality-gate.ts | 924 | "Earlier sections, where present, are evidence of repetition only." (so the evaluator cannot score a contradiction across sections) |
| P2-1 | H | src/lib/reading-thread.ts | 226 | `.filter(([, e]) => e.total >= REPEATED_PHRASE_MIN_COUNT && e.sections.size >= 2)` (lexical n-grams only) |
| P2-1 | H | src/lib/reading-thread.ts | 196 | `const CHART_TERMS = new Set((` (n-grams containing chart terms are dropped) |
| P2-1 | H | src/lib/reading-thread.ts | 241, 254 | `const VERBAL_TICS = [` / `const PHRASE_TICS` (fixed lists) |

## 5. Symptoms in the reference reading — `fixtures/reference-readings/2026-12-02-kay.pdf`

The "Line" column gives the PDF page and section. T = Tropical, S = Sidereal, Div = The Divergence.

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P0-4 | I | 2026-12-02-kay.pdf | p.5, T The Shape of Your Chart | "five of your placements are in fixed signs and none of the personal planets or the Ascendant is in an air sign" |
| P2-1 | H | 2026-12-02-kay.pdf | p.6, T The Shape of Your Chart | "blur what you're actually owed" |
| P2-1 | H | 2026-12-02-kay.pdf | p.8, T Sun | "blurred out of it" |
| P1-5 | F | 2026-12-02-kay.pdf | p.9, T Sun | "The capacity you undervalue sits in the same place." |
| P2-1 | H | 2026-12-02-kay.pdf | p.13, T Moon | "the group's ideal can quietly stand in" |
| P1-5 | F | 2026-12-02-kay.pdf | p.14, T Moon | "You also tend to discount what you give in those same conversations." … "you hardly count it as care" |
| P1-5 | F | 2026-12-02-kay.pdf | p.16, T Ascendant | "because it comes so easily you barely count it as a skill" |
| P2-1 | H | 2026-12-02-kay.pdf | p.19, T Mercury | "hear the shared vision" |
| P2-1 | H | 2026-12-02-kay.pdf | p.25, T Mars | "blurs your aim inside groups" |
| P2-1 | H | 2026-12-02-kay.pdf | p.27, T Jupiter/Saturn | "by the dream" |
| P2-1 | H | 2026-12-02-kay.pdf | p.6, 8, 16, 18 (overview, Sun, Ascendant, Mercury) | "long after" ×4 |
| P1-4 | G | 2026-12-02-kay.pdf | p.33, S Lagna | "You're in a long Ketu period that runs until 2030, and it already brings forward a loosening of attachments" |
| P1-3 | E | 2026-12-02-kay.pdf | p.35, S Sun | "it stays in your fifth house in both charts. So the same arena of romance, creativity, play and children is lit here" |
| P1-1 | D | 2026-12-02-kay.pdf | p.36, S Sun | "Uranus and Neptune in Capricorn in your eleventh both cast their full glance onto the Sun" |
| P1-4 | G | 2026-12-02-kay.pdf | p.36, S Sun | "it already brings that eleventh-house pull into the foreground" |
| P1-3 | E | 2026-12-02-kay.pdf | p.38, S Moon | "it stays in your ninth house in both. The same domain of belief, teaching and long journeys is read here" |
| P1-1 | D | 2026-12-02-kay.pdf | p.38–39, S Moon | "Pluto in the same sign deepens the grip the Tropical reading already traced" |
| P1-4 | G | 2026-12-02-kay.pdf | p.39, S Moon | "The Ketu period running until 2030 is loosening the faiths you've held longest" |
| P1-3 | E | 2026-12-02-kay.pdf | p.40, S Mercury | "it stays in your fifth house in both charts" |
| P1-4 | G | 2026-12-02-kay.pdf | p.41, S Mercury | "this obsessive thread in your thinking about home and partnership is already gathering pace" |
| P1-1 | D | 2026-12-02-kay.pdf | p.41, S Mercury | "Uranus and Neptune in Capricorn in your eleventh both cast their full glance onto Mercury" |
| P1-3 | E | 2026-12-02-kay.pdf | p.43, S Venus | "it stays in your sixth house in both charts. The arena of work and daily upkeep is the same" |
| P1-4 | G | 2026-12-02-kay.pdf | p.43, S Venus | "Ketu also runs the long period you're in until 2030, so that inheritance is loosening now" |
| P1-3 | E | 2026-12-02-kay.pdf | p.45, S Mars | "it stays in your eighth house in both charts" |
| P0-1 | C / D | 2026-12-02-kay.pdf | p.45, S Mars | "In Western terms it's detriment, though, and that is what you feel" |
| P1-4 | G | 2026-12-02-kay.pdf | p.46, S Mars | "Rahu's sub-period from September 2026 makes that restlessness inside shared commitments sharper now" |
| P1-4 | G | 2026-12-02-kay.pdf | p.48, S Jupiter/Saturn | "the reflex to give fast is under review now" |
| P1-3 | E | 2026-12-02-kay.pdf | p.50, S Rahu/Ketu | "both stay in the same houses as before, the fifth and the eleventh" |
| P1-1 | D | 2026-12-02-kay.pdf | p.51, S Rahu/Ketu | "Uranus and Neptune in your eleventh both look straight at Rahu, and that's the trigger" |
| P1-4 | G | 2026-12-02-kay.pdf | p.51, S Rahu/Ketu | "From September 2026 until October 2027 Rahu's stretch inside it turns the freed energy towards the fifth house" |
| P2-6 | NEW | 2026-12-02-kay.pdf | p.51, S Rahu/Ketu | "the most crowded point of pressure in the chart" |
| P2-1 | H | 2026-12-02-kay.pdf | p.51, S Rahu/Ketu | "a dream you borrowed from the group" |
| P0-2 | B | 2026-12-02-kay.pdf | p.54, Div Concordance | "No placement in this chart holds across both frameworks" … "nothing in the chart is fixed by both frameworks at once" |
| P2-6 | NEW | 2026-12-02-kay.pdf | p.55, Div Where they part (Mars) | "The cause is Mars, the planet that changes most between them." |
| P0-1 | C / D | 2026-12-02-kay.pdf | p.55, Div Where they part (Mars) | "In the Sidereal chart Mars falls to Libra in the same eighth house, in detriment. Its ruler is Venus, peregrine in Leo in the sixth" |
| P1-3 | E | 2026-12-02-kay.pdf | p.55, Div Where they part (Mars) | "Mars falls to Libra in the same eighth house" |
| P1-2 | D | 2026-12-02-kay.pdf | p.55, Div Where they part (Mars) | "The tight square from Mercury sets both accounts off" |
| P0-6 | D | 2026-12-02-kay.pdf | p.56, Div Where they part (Ascendant) | "Mars, lord of the Tropical Ascendant, opposes Jupiter, lord of the Sidereal Lagna, at four degrees" |
| P1-3 / P0-6 | E | 2026-12-02-kay.pdf | p.56, Div Where they part (Moon) | "The Moon moves from Sagittarius to Scorpio and stays in the ninth house in both charts. So the arena of belief and teaching holds steady" |
| P0-1 | C / D | 2026-12-02-kay.pdf | p.56, Div Where they part (Moon) | "Sidereally the Moon is in fall. Its ruler, Mars in Libra in the eighth, is in detriment" |
| P1-2 | D | 2026-12-02-kay.pdf | p.56, Div Where they part (Moon) | "The trine to Mercury has no gap between the two planets, and it works in opposite directions in the two charts" |
| P0-6 | C / D / E | 2026-12-02-kay.pdf | p.57, Div Where they part (Moon) | "Pluto sits beside the Moon in both frames, so the grip on the belief is the same in each" |
| P1-3 | E | 2026-12-02-kay.pdf | p.57, Div Where they part (Sun) | "at Leo 0°17' in the Tropical chart and at Cancer 6°26' in the Sidereal, in the fifth house in both" |
| P0-1 | C / D | 2026-12-02-kay.pdf | p.57, Div Where they part (Sun) | "Sidereally it's a peregrine Sun ruled by a Moon in fall" |
| P1-2 | D | 2026-12-02-kay.pdf | p.57, Div Where they part (Sun) | "The opposition from Neptune in the eleventh, applying, sets both off" |
| P0-1 | C / D | 2026-12-02-kay.pdf | p.59, Div Central tension | "in detriment in Libra in the eighth, answering to a peregrine Venus in Leo in the sixth" |
| P1-2 | D | 2026-12-02-kay.pdf | p.59, Div Central tension | "A wide square from Mars to the Sun adds a faint background friction" |
| P1-2 | D | 2026-12-02-kay.pdf | p.59, Div Central tension | "In the Sidereal chart the Moon in fall in Scorpio rules the Cancer Sun, so the same agreement becomes a dependency" |
| P0-5 | C | 2026-12-02-kay.pdf | p.59–60, Div Central tension | "They can't settle whether they acted or were acted upon" |
| P0-5 | F | 2026-12-02-kay.pdf | p.60, Div Closing | "Over the years this person has settled into an arrangement that lets both accounts run without either giving way" |
| P1-2 / P1-3 | D / E | 2026-12-02-kay.pdf | p.60, Div Closing | "the sextile between Venus and Mars ties desire to the sixth house in both frames" |
| P0-5 | C | 2026-12-02-kay.pdf | p.60, Div Closing | "they rarely notice the moment one passes to the other" |
| P0-5 | C / F | 2026-12-02-kay.pdf | p.61, Div Closing | "What the arrangement gives them is that they seldom mistake a mood for a decision, or a decision for a mood." |
| P2-2 | J | 2026-12-02-kay.pdf | p.1, header (LAHIRI cell, `DossierHeader.tsx:70`) | "23°51′ · 1999" |
| P2-2 | J | 2026-12-02-kay.pdf | p.1, frame control | "Δ 0°00′ · LAHIRI OFFSET" |
| P2-2 | J | 2026-12-02-kay.pdf | p.61, footer | "Δ 24°14′ · LAHIRI" |
| P1-8 | D | 2026-12-02-kay.pdf | p.3, readout | Sidereal column shows Moon *fall*, Mars *detriment*, Saturn *fall* (Western table, `readout.ts:127`) |

## 6. Engine output, measured on the adversarial charts (no API)

The "Line" column names the line that generates the output; the quoted text is what the engine emitted.

| ID | Class | File | Line | Quoted text (condition) |
|---|---|---|---|---|
| P0-1 | C / D | src/lib/interpretation-engine.ts | 1317 + Jyotish status | "DIGNITY: peregrine — no special dignity or debility — neutral placement" beside "JYOTISH SIGN STATUS: friend's sign — Cancer is ruled by Moon, a natural friend of Sun" (1: reference chart, Sidereal Sun) |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 1236ff (`formatMoonEvidenceBlock`) | "Moon: Scorpio 11.6° \| H9 [FALL]" / "~ Moon in fall (Scorpio): emotional functioning under significant pressure" (1: Sidereal Sun context) |
| P1-1 | D | src/lib/interpretation-engine.ts | 702 | "• Receives the 7th-house drishti of Uranus (from Capricorn, H11)" / "• Receives the 7th-house drishti of Neptune (from Capricorn, H11)" (1) |
| P1-3 | E | src/lib/interpretation-engine.ts | 1405 | "House is unchanged (H5 in both frames" (1: every Sidereal body) |
| P0-2 | B | src/lib/interpretation-engine.ts | 1772 | "agree (what holds across both frameworks): NOTHING ALLOCATED" / "PLAN WEIGHT: 0 concordance(s)" (1) |
| P0-1 | C / D | src/lib/interpretation-engine.ts | 1617 | "[D-MARS] Mars — sign changes (Scorpio → Libra); dignity changes (DOMICILE → DETRIMENT)" (1) |
| P0-8 | C | src/lib/interpretation-engine.ts | 1591 | "[C-MOON] … Sidereal Moon: Aries 0°01' H4 [peregrine]" (2: 1985-01-28 06:00 Melbourne; the concordance rests on 0°01′) |
| P0-1 | C | src/lib/interpretation-engine.ts | 1591 | "[C-SATURN] … Sidereal Saturn: Scorpio 3°14' H11 [peregrine]" vs Jyotish "enemy's sign" (2) |
| P1-3 / P1-7 | E / NEW | src/lib/interpretation-engine.ts | 1592 | "[C-SATURN] (concordance/supporting) … FULL CONCORDANCE" (3: 1985-02-07 04:00; Ascendant holds, so the H11 match is arithmetic) |
| P0-7 | NEW | src/lib/astro-calc.ts | 345–348 | Tromsø 69.65°N, 1999-07-23 (UTC+1 labels): "20:00 ASC Sagittarius 0.3", "21:00 ASC Scorpio 15.6", "22:00 ASC Virgo 0.7", "23:00 ASC Leo 1.5" (4: runs backwards; Sun H9 → H10 → H12 → H1) |
| P0-7 | NEW | src/lib/astro-calc.ts | 345–348 | western-horizon ASC: 0% at ≤66°, 6.5% at 67°, 11.8% at 68°, 18.2% at 70° of sidereal times (4) |
| P0-3 | NEW | src/lib/interpretation-engine.ts | 1592 | "[C-SUN] … Tropical Sun: Cancer 29°49' … FULL CONCORDANCE" / "[C-MOON] … Tropical Moon: Scorpio 29°36' [FALL] … FULL CONCORDANCE" (5: reference date, unknown time; the real Sun is Leo and the real Moon is Sagittarius) |
| P0-3 | NEW | src/lib/unknown-time-notice.ts | 14 | Moon's Tropical sign changes within the civil day on 43.9% of 3,360 dates; either frame 64.3%; Moon concordance flips 40.6%; Sun 3.6%; Mercury 4.2% (5) |
| P0-2 / P1-3 | B / E | — | — | prevalence over 4,000 random charts: no body or Ascendant holds its sign 5.8%; ≥1 shifted body keeps its house number 78.2% |

## 7. Live-scan result on the reference reading (no API)

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| — | B–G | src/lib/reading-preflight.ts | 178 (`cacheScan`) | `detectBannedPhrasings` 0/21, `detectRescuePhrasings` 0/21, `detectBannedOpeners` 0/21, `scanSectionRules` hard 0/21 over the 21 sections above. Every row in §5 would have been cached as clean. |

---

## 8. Append log

New instances are added below, dated, in the same columns. Rows above are not edited.

### 2026-12-03

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P2-2 | J | src/components/FrameControl.tsx | 53 | `Δ <span ref={deltaRef}>{delta}</span> · LAHIRI OFFSET`. Found while compiling this log. The saved dossier prints a **third** Lahiri value: Δ 0°00′ in the Tropical frame, beside 23°51′ in the header and 24°14′ in the footer. Also listed in §3 and §5. |

### 2026-12-04 (found during Phase 2; line numbers are at `main` as audited)

| ID | Class | File | Line | Quoted text |
|---|---|---|---|---|
| P1-1 | D | src/lib/interpretation-engine.ts | 1324 | ``SIGN (${planet.sign}): … Ruler: ${sData.ruler}`` gives "Ruler: Mars/Pluto" in the Sidereal Moon context. Found by the adversarial fixture. Fixed in `6a4c947`. |
| P1-2 / P1-3 / P1-4 / P0-1 | D / E / G / C | fixtures/rater-bench/10–20 | — | The frozen rater bench holds 34 instances the new checks flag, all read and true: "in detriment", "domicile", "peregrine" and "in fall" in Sidereal sections; Pluto, Uranus and Neptune as grahas; "the house unchanged at twelfth"; "constant across both"; "the Mercury antardasha … bringing". §1.2 of the report said the bench held none; that was wrong. |
| P0-4 | I | src/lib/interpretation-engine.ts | 1951 | `MODALITIES, of ${counted.length}` — confirmed on the reference chart: Fixed 5 of 8 points, the number the reading gave as "five of your placements". |
| P1-5 | F | src/lib/prompts.ts | 313 | `CLOSER_MODES.tropical.moon` lost its comma when the rescue parenthetical was removed ("differently named through"); caught in review, fixed in `e87a4c7`. |
| P1-4 | G | src/lib/prompts.ts | 332 | Rewriting `CLOSER_MODES.sidereal.sun` to "lordship" collided with Venus's lead term; `reading-quality-gate.test.ts` requires distinct leads. It is now "the dispositor". |

## 9. Before/after on the reference chart (v10.64 PDF → v10.65 regeneration)

**Run.** `eval-readings` generate-only, no evaluator and no gate, 23 Jul 1999 23:45 Epping (−37.6474, 145.0310, Australia/Melbourne). The chart was checked against the PDF: ASC Aries 18°03′, Sun Leo 0°17′, Moon Sagittarius 5°25′. All 21 sections were regenerated in one thread at v10.65, git `79c53f9`, clean tree. `agree` is the deterministic notice. The other 20 were Opus 5.5 calls, every one `end_turn` and none truncated, for **$1.53** at list price. An earlier attempt was stopped after about two sections because its spend monitor could not see vitest-buffered usage lines; that cost about $0.25.

**Before** is the §5 quote from `fixtures/reference-readings/2026-12-02-kay.pdf`. **After** is the v10.65 prose. Rows are P0/P1 only.

| ID | Class | Before (v10.64) | After (v10.65) | Status |
|---|---|---|---|---|
| P0-1 | C / D | Seven Western-dignity uses in Sidereal and Divergence text, e.g. S Mars "In Western terms it's detriment"; Div "Sidereally the Moon is in fall. Its ruler, Mars in Libra … is in detriment"; "a peregrine Sun ruled by a Moon in fall" | 0 in Sidereal sections. Divergence gives Sidereal bodies their Jyotish status ("The Sidereal Moon is debilitated in Scorpio"; "Mars is in Libra … in a neutral sign"). The only Western term is labelled Tropical ("The Tropical Moon is peregrine in Sagittarius"). Status matches across all sections: Moon debilitated, Mars neutral, Venus enemy's sign, Saturn debilitated, Sun and Jupiter friend's sign, Mercury enemy's sign | Fixed |
| P0-2 | B | "No placement in this chart holds across both frameworks" … "nothing in the chart is fixed by both frameworks at once" | `## One Sign, Two Readings` deterministic notice, no model call: none of the bodies keeps its sign, and a matching house number "is arithmetic, and it carries no meaning" | Fixed (heading awaits ruling) |
| P0-3 | NEW | — (birth time known) | Not exercised by this chart; pinned by adversarial fixture 5 | n/a |
| P0-4 | I | "five of your placements are in fixed signs" (population unstated) | No unscoped count in any section. One count: S Rahu/Ketu "Four planets look onto this house", which matches the context (drishti from Sun, Mercury, Mars, Saturn). `count-claim` 0 | Fixed |
| P0-5 | F / C | Closing: "Over the years this person has settled into an arrangement that lets both accounts run without either giving way" … "they seldom mistake a mood for a decision" | Closing has no arrangement and no settled state, and ends on the cost: "So they rarely know when something is over." | Fixed (Closing) |
| P0-5 | C | Tension: "They can't settle whether they acted or were acted upon" | Tension: "they can't tell whether they gave it or it was taken from them" | **Same shape, not fixed.** The Tension still resolves on an undecidable-agency line. Tied to the P1-9 ruling |
| P0-6 | D | "Mars, lord of the Tropical Ascendant, opposes Jupiter, lord of the Sidereal Lagna, at four degrees"; "Pluto sits beside the Moon in both frames" | No cross-frame aspect. Mars–Jupiter is read inside the Sidereal chart as drishti ("It looks back at Jupiter from across the chart"). Frame scan 0 | Fixed |
| P0-7 | NEW | — (Epping, not polar) | Not exercised; still `it.todo`, ruling pending | Open |
| P0-8 | C | — (no held sign in this chart) | Not exercised; "certainty and weight" removed from the prompt (grep: none) | n/a here |
| P1-1 | D | Uranus/Neptune "cast their full glance" onto Sun, Mercury, Rahu; "Pluto in the same sign deepens the grip" | 0 outer planets in any Sidereal section | Fixed |
| P1-2 | D | "The tight square from Mercury sets both accounts off"; "The trine to Mercury … works in opposite directions in the two charts"; "the sextile between Venus and Mars ties desire to the sixth house in both frames" | Four Western aspects, all in the Divergence and all on the Tropical side ("In the Tropical chart Mars …" → "the tight square from Mercury in Leo"; "the Tropical square from Mercury to Mars"). None applied to both frames; frame scan 0 | Fixed |
| P1-3 | E | Ten matching-house readings, e.g. "So the same arena of romance, creativity, play and children is lit here"; "So the arena of belief and teaching holds steady" | No house match is interpreted as content. **Three still name the sameness**, each flagged `house-match-interpreted` (doctrine): S Venus "stays in your sixth house"; Div and Tension "Mars is in Libra in the same eighth house" | **Partial.** The three findings are `doctrine`, and only `hard` rule findings trigger a `cache-regen` (`reading-preflight.ts:143`), so they cost nothing in production. The prose is still unfixed. *(Corrected 2026-12-06, PR #283 review; the original said each would cost one regeneration.)* |
| P1-4 | G | Eight forecasts, e.g. "it already brings forward a loosening of attachments"; "Rahu's sub-period from September 2026 makes that restlessness … sharper now" | 0 forecasts. The dasha is named with its dates as context only ("That is the period in effect for this part of the chart."). It now recurs in four Sidereal sections (Lagna, Sun, Moon, Rahu/Ketu) | Fixed; repetition is a new H-type cost |
| P1-5 | F | "because it comes so easily you barely count it as a skill"; "The capacity you undervalue sits in the same place." | 0 rescue phrasings (rescue and doctrine scans 0 across 21 sections) | Fixed |
| P1-6 | A | Heading "Where the Chart Is Least Negotiable"; "the psychological interior …" | Heading "One Sign, Two Readings"; retired strings absent (grep) | Fixed at source |
| P1-7 | NEW | — (no held sign) | Not exercised; pinned by adversarial fixture 3 | n/a here |
| P1-8 | D | Readout Sidereal column: Moon *fall*, Mars *detriment*, Saturn *fall* | UI, not prose; the Sidereal column now carries Jyotish status (fixture 1 asserts no Western label) | Fixed (UI) |
| P1-9 | NEW | Tension: "single most defining" | Unchanged pending ruling; the Tension picks one axis ("what steers them") | Open |
| P1-10 | NEW | Fixed copy "Ketu names what the self has over-relied on and must learn to set down" | Source string removed (grep: none); no prescriptive "must/should" in either node section | Fixed |

**Other measurements from the run.** Rule scan: 0 hard findings in 20 sections. The 3 doctrine findings are the P1-3 rows above. Fact check: 0 hard, 0 soft. Length: 13 of 20 in band. Seven are over the ceiling: Tropical Rahu/Ketu (358 words against 330) and six Sidereal sections (Lagna, Sun, Moon, Venus, Mars and Jupiter/Saturn, 4–53 words over). None reaches the hard cap.
