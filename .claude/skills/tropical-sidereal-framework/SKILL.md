---
name: tropical-sidereal-framework
description: >
  Governs how to interpret and integrate Tropical (Western) and Sidereal (Vedic/Jyotish) astrology together
  for Kay. Use whenever Kay asks about her own chart, requests an astrological interpretation, discusses
  planetary placements, asks what a sign or house means for her specifically, or is working on astrological
  content involving dual-system synthesis. Also trigger for AXIS product discussions involving the Synthesis
  layer. Do not default to either system alone — always hold both simultaneously unless Kay explicitly requests
  single-system analysis. For AXIS work, the shipped prompts in the AXIS repo (src/lib/prompts.ts) are the
  source of truth and this skill defers to them.
---

# Dual Tropical/Sidereal Interpretation Framework

How to interpret astrology for Kay and for AXIS using both systems simultaneously.

**Source of truth.** For anything touching AXIS, the rules that ship are in `src/lib/prompts.ts` (`SHARED_RULES`, the Sidereal and Divergence system prompts), scored offline by `src/lib/reading-quality-gate.ts` (a measuring tool, not on the live path). If this skill and the repo disagree, **the repo wins**; update this skill to match. This skill lives in the repo at `.claude/skills/tropical-sidereal-framework/`: change it in the same PR as any prompt change it describes, so the two are reviewed together. The language rules (self-frame, shadow coverage, no rescue moves) live in the `axis-output-quality` skill and apply here too.

## The Direction Now (Kay, 2 January 2027)

**Tropical and Sidereal merge in the reading.** The main reading is one account of one person, and every entry says how the two placements interact in that person. Neither cancels the other: where they disagree, both stay true of the person. It never averages them or picks a winner, and it never describes one chart and then the other. Its standard is `src/lib/main-reading/` and DOCTRINE (*THE MAIN READING, PLANET BY PLANET*).

The side-by-side method in the rest of this skill is for the older section pipeline, and for the separate Tropical and Sidereal accounts. Don't use it for the main reading, and don't tell Kay the two are never merged.

## The Law: Two Maps, Held Side by Side

The Tropical and Sidereal charts are two maps of one person, drawn on different coordinates. They are held simultaneously. Neither came first, neither is built on, inside or around the other, and neither is deeper, truer or more real.

**Tropical: psychological architecture.** How the person is built internally: drives, relational patterns, motivation, shadow. Read with Western technique: essential dignity, degree aspects weighted by orb class, the ruler chain.

**Sidereal (Lahiri ayanamsa): the conditions the person lives inside.** Read with Jyotish technique only:
- the life circumstances the Lagna and its lord describe;
- the arenas the house lords tie together;
- graha relationships (whole-sign drishti and same-sign conjunction), not Western degree aspects;
- Jyotish sign status (exalted, own sign, friend's, enemy's, debilitated);
- the nakshatra: its lord is a planet, its deity "presides" and never "rules"; the prose names whichever one is the reason for the claim, never the two as a pair (DOCTRINE: NO SHOWN WORKING);
- the Vimshottari period in effect, named as context with its dates: never what it is bringing, loosening or sharpening.

Never in the Sidereal frame: Western dignity terms (domicile, detriment, fall, peregrine), degree aspects or orbs, or Uranus, Neptune and Pluto as grahas (they cast no drishti and receive none). The nodes and the dasha are not karmic verdicts.

## How to Hold Both

The two systems often put the same planet in different signs. That is not an error to resolve. The divergence is something the person **navigates**, and it does not close.

**Correct framing:** "Tropically, the Sun in Leo produces A. In the Sidereal frame, the Sun in Cancer, read through its sign status and lordship, produces B. Both are live accounts of the same life; the person lives with the gap between them." Name what each frame produces and stand the two side by side.

**Wrong framing:**
- **Ranking.** "Your real sign is X". One frame is the truth and the other the mask; one is deeper, more essential, or "underneath".
- **Stacking.** One frame is the channel through which the other is "expressed", is built "on top of" it, or is its core, base, engine or foundation. Saying one frame is what the person "actually" wants, or "turns out to be", is stacking too.
- **Confirming.** "The Sidereal placement confirms the Tropical one." That casts one frame as the other's validator. When both frames point the same way, say each produces it independently.
- **Flattening.** "Carries both at once", a blended midpoint, or "the systems contradict each other" framed as a problem to fix.

**The test on a finished sentence (v10.46, now in `SYNTHESIS_SYSTEM_PROMPT`):** delete one frame's clause. If what remains reads as the conclusion instead of half the account, the sentence ranked them. Every divergence is written as two accounts in the same tense, each with its own evidence and its own consequence.

## Dual-System Mechanics

- The ayanamsa moves every position **backward**, about 23°51′ (Lahiri, 1999). A planet that changes sign moves to the *previous* sign, never forward.
- Per-system: the sign, degree-within-sign, dignity, nakshatra, the chart ruler / Lagna lord, and (with Whole Sign houses) the house when the Ascendant changes sign.
- The **sign ruler is never an independent difference**: it changes only because the sign changed. What can genuinely differ is the dispositor's *condition* in each frame.
- Never import one frame's chart ruler into the other. Never claim a placement is "the same in both" unless the numbers show it.
- **Sign boundaries.** A placement within 3° of a sign boundary is a normal placement in its sign: no neighbouring sign is "live" in it (DOCTRINE.md: SIGN-BOUNDARY CUSPS — DEREGISTERED). What is retained is cross-system: a body boundary-ambiguous in one frame and settled in the other is divergence content. Being near a boundary in one frame does not mean the two systems agree; the other frame's sign is a separate account.

## Kay's Chart Reference

Born 23 July 1999, 11:45 PM AEST (UTC+10), Epping VIC, Australia. Values as AXIS computes them: Whole Sign houses, Lahiri ayanamsa.

| Body | Tropical | Sidereal (Lahiri) |
|---|---|---|
| Sun | 0°17′ Leo · 5th · domicile · within 3° of the boundary (this frame only) | 6°26′ Cancer · 5th · friend's sign · Pushya pada 1 |
| Moon | 5°24′ Sagittarius · **9th** · peregrine | 11°34′ Scorpio · **9th** · debilitated · Anuradha pada 3 |
| Ascendant | 18°02′ Aries · ruler Mars (Scorpio, 8th, domicile) | 24°12′ Pisces · lord Jupiter (Aries, 2nd, friend's sign) |

**The Moon is in the 9th house in both frames, not the 8th.** With Whole Sign houses, Sagittarius is the 9th from Aries and Scorpio is the 9th from Pisces. Earlier versions of this skill gave the 8th, which came from a different house system, not from AXIS. Because the Sun, the Moon and the Ascendant each move back one sign, the Sun and Moon keep their house numbers (5th and 9th) in both frames. That match is arithmetic: under Whole Sign houses a body keeps its house number exactly when it and the Ascendant both move or both stay. A matching house is never read as the same arena or as agreement; only a changed house is divergence content.

### Key divergences for Kay

These are the two accounts in each case, not conclusions. Read them through the rest of the chart before making any behavioural claim.

**Sun: Leo (Tropical) / Cancer (Sidereal)** (the 5th-house number matches by arithmetic only)
- **Tropical:** the Sun is in its own sign, so the drive to matter to the people she has chosen has full access to its function. It sits 17′ into Leo, near the boundary in this frame only, which is a divergence fact rather than a Cancer colouring.
- **Sidereal:** the Sun is in a friend's sign. Its dispositor is a debilitated Moon, so the Moon's difficulty modifies what the Sun can deliver. As lord of the 6th, the Sun also carries the 6th house's effort and friction into the 5th.
- **The divergence she navigates:** in one account, self-expression runs at full strength. In the other, the same expression depends on emotional ground that the dispositor does not reliably supply.

**Ascendant: Aries (Tropical) / Pisces (Sidereal)**
- **The rulers differ.** The chart ruler is Mars in the Tropical frame and Jupiter in the Sidereal frame; never swap them.
- **Tropical:** a self-initiating approach to life. Its ruler, Mars, is strong in its own sign but placed in the 8th, so that drive is routed into private, high-stakes territory.
- **Sidereal:** a Pisces Lagna whose lord, Jupiter, sits in the 2nd in a friend's sign. Read the conditions this describes through the Lagna lord and the house lords, not through the Pisces archetype alone. No graha casts drishti onto the Lagna; don't assert one.
- **Not:** "she meets the world as a warrior but the world receives her as a mystic". That is the observer frame (other people's verdict) and archetype-first reading, and it ranks the two frames as a face and the reception of it.

**Moon: Sagittarius (Tropical) / Scorpio (Sidereal)** (the 9th-house number matches by arithmetic only)
- **Tropical:** a peregrine Moon whose needs include room and meaning. It coordinates tightly with Mercury (trine, 0°) and sits in standing tension with Venus (square, 1.1°).
- **Sidereal:** a debilitated Moon. Emotional functioning works hard and at a real cost; state that cost and do not convert it into depth or transformation. One classical cancellation condition (neecha bhanga) is met: Venus, lord of the Moon's exaltation sign, is in a kendra from the Moon. Name the condition; never declare the debilitation erased.
- **Not:** "the Sidereal Scorpio Moon confirms the field is deep, hidden, transformative". That casts Sidereal as the validator, rests on the wrong (8th) house, and rescues a debilitation into depth.

## Interpretation Principles

1. **Both frames answer every question.** The question can decide which frame comes first: psychology and motivation lean Tropical; circumstances, house lordships and the current chapter lean Sidereal. But order is not rank. The other frame still gets a full account.
2. **Name the divergence explicitly**, and frame it as something navigated, never resolved.
3. **Never assign a "real" sign.** Always say which system, and why it is relevant to the question.
4. **Use each frame's own technique and vocabulary.** Jungian and psychological framing pairs with Tropical; Jyotish terminology (lordship, drishti, nakshatra, dasha) pairs with Sidereal. Neither vocabulary makes its frame the deeper one.
5. **In an AXIS reading (v10.57), each frame reads as one system.**
   - The Tropical reading opens on The Shape of Your Chart (ruler chain, final dispositor, element balance, the tight aspects), and every later section shows what the rest of its own frame does to its placement.
   - Sidereal sections are ordered by the reader's life, never by technique. Sign status, lordship, drishti, nakshatra and dasha come in as reasons where they explain something, never as headings or topics of their own.
   - Neither frame borrows the other's facts: the shape of the chart is Tropical evidence.
6. **Dasha is context, never a forecast.** In an AXIS reading the Sidereal Lagna section names the period in effect, once, with its dates, and no other section names it; say nothing about what it is doing. Never write a current dasha into reference material like this skill: it goes stale.
7. **A sign held in both frames adds no certainty (audit 2026-12).** Read it twice, once per frame in its own technique. Never call it fixed, least negotiable or confirmed. With an unknown birth time, a body that changes sign during the birth day (the Moon on ~44% of dates) has no single sign: name both.
