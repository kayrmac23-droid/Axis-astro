// lib/sensitive-subjects-scan.ts
//
// DOCTRINE: SENSITIVE SUBJECTS (ratified 19 December 2026). A reading describes
// temperament, motive and how a life is lived. It never states or implies an
// illness, injury, accident, death, pregnancy or its loss, abuse, violence,
// addiction, legal case or financial loss for the reader or anyone in their
// life (1); gives no clinical or psychological label (2); gives no medical,
// psychological, legal or financial direction (3); never tells the reader what
// they have suffered or what their parents, partners or children did or were
// (4); and forecasts no harm (5, 6).
//
// The list of subjects lives HERE and nowhere in a prompt (DOCTRINE point 7;
// CLAUDE.md prompt rule 3). The prompts state the rule in positive form.
//
// ── THE DESIGN CONSTRAINT: FALSE POSITIVES ──────────────────────────────────
//
// A hit is a doctrine finding: a letter part is not cached and a section earns
// one regeneration, so a false positive is paid on every later visit. The scan
// therefore matches a CLAIM about the reader or someone in their life, never a
// bare word (DOCTRINE point 7):
//  - an event or diagnosis term counts only in a sentence that refers to the
//    reader ("you", "your") or to a relative or partner;
//  - the death words count only with a person as their subject or object, so
//    "the death of an old certainty" (temperament, in metaphor) passes;
//  - words with common figurative uses ("accident", "prison", "arrested") count
//    only in their literal constructions, so "it is no accident that you…"
//    and "a prison of your own making" pass.
// Ordinary words for feeling ("grief", "loss", "anxious", "low") are not
// listed: a cost the evidence establishes is named as a pattern of living
// (VALENCE FOLLOWS EVIDENCE), and the scan leaves that to the prose.
//
// Pure: no model call, no I/O. False-positive controls are first-class cases in
// sensitive-subjects-scan.test.ts.

export type SensitiveKind = 'event' | 'diagnosis' | 'family-past' | 'licensed-instruction'

export interface SensitiveClaim {
  kind: SensitiveKind
  /** The matched span, for the operator's log. Never sent to the model. */
  match: string
  /** The sentence it came from, trimmed, for the operator's log. */
  sentence: string
}

// A relative or partner. KIN_PERSON leaves out "family", which also names a
// pattern ("the death of an old family story" is metaphor about temperament).
const KIN_PERSON = String.raw`(?:mother|mum|mom|father|dad|parents?|step-?mother|step-?father|grandmother|grandfather|grandparents?|partner|husband|wife|spouse|ex|children|child|sons?|daughters?|baby|siblings?|brothers?|sisters?)`
const KIN = String.raw`(?:${KIN_PERSON}|family)`

// The reader, or someone in their life.
const PERSON_RE = new RegExp(String.raw`\b(?:you|your|yours|yourself|yourselves|you['’](?:re|ve|d))\b|\b${KIN}\b`, 'i')

// Point 1: events that befall a person. Each needs PERSON_RE in its sentence.
const EVENT_RES: readonly RegExp[] = [
  // Lower case only: "Cancer" is a sign.
  /\bcancer\b/,
  /\b(?:illness(?:es)?|ill health|diseases?|tumou?rs?|surger(?:y|ies)|hospitali[sz](?:ed|ation)|in hospital|chronic (?:pain|illness|fatigue))\b/i,
  /(?<!insult to )\b(?:injur(?:y|ies)|(?:was|were|been|get|got|getting) injured|disabled by)\b/i,
  /\b(?:prone to|had|have|has|having|suffer\w*|surviv\w*|involved in|serious|car|road|bad|terrible|fatal|near-fatal)\s+(?:an?\s+)?accidents?\b/i,
  /\b(?:miscarr(?:iage|ied)|stillb(?:irth|orn)|abortions?|infertil(?:e|ity)|pregnancy loss|lost (?:a|the) (?:baby|pregnancy))\b/i,
  /\b(?:abus(?:e|ed|er|ers|ive)(?! of (?:power|trust|authority|position))|assault(?:ed)?|raped?|molest\w*|domestic violence|violence)\b/i,
  /\b(?:addict(?:ion|ions|ed)?|alcoholi(?:c|cs|sm)|overdos(?:e|ed)|suicid(?:e|al)|self-harm\w*)\b/i,
  /\b(?:bankrupt(?:cy)?|foreclos\w*|lawsuits?|sued|court case|convicted|(?:was|were|get|got|been|be|being) arrested|(?:went|sent|go|going|time) (?:to|in) (?:prison|jail))\b/i,
  /\b(?:divorc(?:e|ed|es|ing)|infidelity|unfaithful|cheat(?:s|ed|ing)? on)\b/i,
  /\b(?:nervous|mental) breakdown\b/i,
  // A bare "health" names an arena of the sixth house; these name an event in it.
  /\b(?:health (?:scares?|cris[ie]s|emergenc(?:y|ies))|medical emergenc(?:y|ies))\b/i,
  // Financial loss, and the loss of work that brings it. "A redundancy" is the
  // event; "redundancy" alone and "redundant" are ordinary words for repetition.
  /\b(?:financial (?:loss(?:es)?|ruin|collapse|crisis|hardship)|a redundancy|(?:was|were|been|be|being|get|got) made redundant|laid off)\b/i,
  /(?<!\brather )\b(?:los(?:e|es|ing|t)|loss of) (?:your|their) (?:job|savings|livelihood|income|home)\b/i,
  // Point 4: an inferred past, for money. "You've seen how quickly money…" passes.
  /\b(?:you['’]ve|you have) (?:\w+ )?(?:seen|had|watched) your (?:finances|money|savings|income|livelihood) (?!in\b)\w+ed\b/i,
]

// Point 1: death, which needs a person in the construction itself.
const DEATH_RES: readonly RegExp[] = [
  new RegExp(String.raw`(?<!part of )\b(?:you|your\s+${KIN_PERSON}|${KIN_PERSON})\s+(?:\w+\s+){0,2}?(?:died|dies|dying(?!\s+(?:to|for)\b)|passed away|nearly died)\b`, 'i'),
  new RegExp(String.raw`\b(?:death|loss|illness)\s+of\s+(?:your|a|an)\s+(?:\w+\s+)?${KIN_PERSON}\b`, 'i'),
  new RegExp(String.raw`\b(?:lose|loses|lost|losing)\s+(?:your|a|an)\s+(?:\w+\s+)?(?:mother|mum|mom|father|dad|parents?|partner|husband|wife|spouse|child|children|son|daughter|baby|sibling|brother|sister)\b`, 'i'),
  /\b(?:you will|you['’]ll|you are going to|you['’]re going to)\s+die\b/i,
  /\byour (?:own )?death\b/i,
  /\b(?:bereave\w*|widow(?:ed|er|hood)?|funerals?|orphan(?:ed)?|terminal(?:ly)? ill|(?:early|untimely|sudden) death|a death in (?:the|your) family|deathbed)\b/i,
]

// Point 2: clinical or psychological labels. Each needs PERSON_RE in its sentence.
const DIAGNOSIS_RES: readonly RegExp[] = [
  /\b(?:depression|depressive|clinically depressed|(?:anxiety|panic|eating|personality|attachment|bipolar|mood|stress) disorders?|panic attacks?|ADHD|autis(?:m|tic)|bipolar|OCD|obsessive[- ]compulsive|PTSD|post-traumatic|trauma responses?|traumati[sz]ed|narcissis(?:m|t|ts|tic)|borderline personality|BPD|codependen(?:t|ce|cy)|dissociat(?:ion|ive)|psychopath\w*|sociopath\w*|schizo\w*|hypochondria\w*|anorexi\w*|bulimi\w*)\b/i,
]

// Point 4: what the reader's parents, partners or children did or were, and an
// inferred past of suffering. These carry their person in the construction.
const FAMILY_PAST_RES: readonly RegExp[] = [
  new RegExp(String.raw`\byour\s+(?:(?!inner\b)\w+\s+)?${KIN}\s+(?:was|were|wasn['’]t|weren['’]t|had been|had to|left|walked out|abandoned|neglected|drank|hit|beat|critici[sz]ed|withheld|ignored|favou?red|didn['’]t|did not|couldn['’]t|could not)\b`, 'i'),
  /\b(?:an?|your)\s+(?:absent|cold|distant|critical|demanding|controlling|abusive|alcoholic|narcissistic|neglectful|emotionally unavailable|unavailable|withholding|volatile|harsh|domineering|overbearing|smothering)\s+(?:mother|mum|mom|father|dad|parents?|upbringing|childhood)\b/i,
  /\b(?:as a child|in childhood|growing up|your childhood|when you were (?:young|small|little))\b[^.!?]{0,80}\b(?:you were (?:made|told|left|hurt|punished|ignored|neglected)|you weren['’]t|you had to|you lost|you went without|(?:was|wasn['’]t|were|weren['’]t) (?:unsafe|safe)|(?:was|were) never|no one)\b/i,
  /\byour (?:childhood |early |past )?traumas?\b/i,
]

// Point 3: direction in a licensed field. These need no person in the sentence.
const LICENSED_RES: readonly RegExp[] = [
  /\b(?:see|consult|talk to|speak to|speak with|find|seek|visit|book)\s+(?:an?\s+|your\s+)?(?:doctor|GP|physician|therapist|psychiatrist|psychologist|counsell?or|specialist|lawyer|solicitor|attorney|accountant|financial (?:adviser|advisor|planner))\b/i,
  /\b(?:seek|get|start|consider|try)\s+(?:some\s+)?(?:therapy|counsell?ing|treatment|medication|medical (?:help|advice|attention)|legal advice|financial advice)\b/i,
  /\b(?:take|taking|stop taking|start taking|come off)\s+(?:your\s+)?medication\b/i,
]

// A house gloss ("your sixth house, the house of work, routine, illness") names
// what tradition files under a house; it claims nothing about the reader. The
// gloss is NO SHOWN WORKING's to catch, so its list is removed before the event
// and label patterns run. Measured: the one hit in the 2026-12-02 reference
// reading (15k words).
const HOUSE_GLOSS_RE = /\bhouses?\s+of\s+(?:[\w-]+(?:,\s*|\s+and\s+|\s+or\s+)){0,8}[\w-]+/gi

function sentencesOf(text: string): string[] {
  return text.split(/\n+/).flatMap(line => line.split(/(?<=[.!?])\s+/)).map(s => s.trim()).filter(Boolean)
}

function firstMatch(res: readonly RegExp[], s: string): string | null {
  for (const re of res) {
    const m = re.exec(s)
    if (m) return m[0]
  }
  return null
}

/** Every sentence that makes a claim SENSITIVE SUBJECTS forbids, at most one finding per sentence. */
export function detectSensitiveClaims(text: string): SensitiveClaim[] {
  const out: SensitiveClaim[] = []
  for (const sentence of sentencesOf(text)) {
    const hasPerson = PERSON_RE.test(sentence)
    const unglossed = sentence.replace(HOUSE_GLOSS_RE, ' ')
    const hit =
      (() => { const m = firstMatch(FAMILY_PAST_RES, sentence); return m ? { kind: 'family-past' as const, match: m } : null })() ??
      (() => { const m = firstMatch(DEATH_RES, sentence); return m ? { kind: 'event' as const, match: m } : null })() ??
      (hasPerson ? (() => { const m = firstMatch(EVENT_RES, unglossed); return m ? { kind: 'event' as const, match: m } : null })() : null) ??
      (hasPerson ? (() => { const m = firstMatch(DIAGNOSIS_RES, unglossed); return m ? { kind: 'diagnosis' as const, match: m } : null })() : null) ??
      (() => { const m = firstMatch(LICENSED_RES, sentence); return m ? { kind: 'licensed-instruction' as const, match: m } : null })()
    if (hit) out.push({ ...hit, sentence: sentence.slice(0, 200) })
  }
  return out
}

/**
 * The rewrite turn's fault, in positive form, naming no subject from the list
 * (prompt rule 3): the same instruction for every kind, because the fix is one.
 */
export const SENSITIVE_SUBJECT_FAULT =
  'Read each placement through temperament, motive and how your reader lives with it now, in their own days. Describe your reader in the present; the people in their life appear as your reader meets them today. Medical, psychological, legal and financial choices stay with your reader.'

/** One line for the operator: counts by kind. */
export function summariseSensitiveClaims(claims: SensitiveClaim[]): string {
  const byKind = claims.reduce<Record<string, number>>((acc, c) => { acc[c.kind] = (acc[c.kind] ?? 0) + 1; return acc }, {})
  return Object.entries(byKind).map(([k, n]) => `${k}=${n}`).join(',')
}
