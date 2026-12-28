// lib/claim-gate.ts
//
// The claim gate (DOCTRINE: SENSITIVE SUBJECTS 7). Every passage of a letter
// part, and every Chart-tab entry, is read by a second model BEFORE the reader
// sees it, and a sentence that makes a claim no chart can know is rewritten or
// cut.
//
// Why a model: the word scan (sensitive-subjects-scan.ts) finds terms it lists,
// in constructions it knows. Production delivered "A bad diagnosis in the
// family, an awkward debt or a rival for the same role puts you on your mettle,
// and you come through it having grown" on 2026-12-27: the scan passed it.
//
// How it streams. The text is cut into passages at paragraph ends: the first
// paragraph alone, so the reader waits for one short check, then about
// PASSAGE_CHARS each, a heading travelling with the prose under it. A passage's
// check starts as soon as the passage is complete, while the writer writes on,
// and passages are released strictly in order. A clean text reaches the reader
// byte for byte.
//
// What it trusts. The checker's verdict selects sentences; it never edits text
// directly. A rewrite is used only if it passes the deterministic checks in
// usableRewrite, otherwise the sentence is cut, and the word scan runs over the
// result either way. When a check cannot run (an error, no time, an unusable
// reply twice) the passage is delivered after the word scan and counted as
// `unchecked`; the caller must not cache such a text.
//
// Synastry and the section pipeline (/api/reading) do not pass through it.
import type Anthropic from '@anthropic-ai/sdk'
import { NAKSHATRAS } from '@/lib/astro-calc'
import { ZODIAC_SIGNS } from '@/lib/zodiac-constants'
import { extractJson } from '@/lib/letter/plan'
import { EVAL_MODEL, detectBannedPhrasings } from '@/lib/reading-quality-gate'
import { detectSensitiveClaims } from '@/lib/sensitive-subjects-scan'
import { repairFutureHabitual } from '@/lib/letter/tense-repair'
import { logUsage } from '@/lib/usage-log'

/** The project's evaluation model: a judgement on each sentence, not prose. */
export const CLAIM_GATE_MODEL = EVAL_MODEL

// A verdict is a line of JSON; the rest is room for thinking, which counts
// against max_tokens. A reply cut off here is an unusable verdict, never a pass.
const MAX_TOKENS = 4000

// Prose per passage after the first, about 400 words.
const PASSAGE_CHARS = 2400

// No check starts with less than this left, and one call never takes longer
// than CALL_TIMEOUT_MS. The SDK retries once, so a call's timeout is half of
// what is left after RELEASE_MARGIN_MS.
const MIN_TIME_LEFT_MS  = 5_000
const CALL_TIMEOUT_MS   = 20_000
const RELEASE_MARGIN_MS = 1_000

// This brief is a checker's, so it may name what it looks for. The list never
// goes in a prompt that writes prose (CLAUDE.md, prompt rule 3).
export const CLAIM_GATE_BRIEF = `You check prose from an astrology reading before its reader sees it. The reader is a stranger, and some readers are ill, grieving or in crisis. The reading may describe temperament, motive and how a person lives. It must not claim things about a life that no chart can know.

You get one passage. Each sentence carries a number in square brackets. Headings carry none and are not yours to judge.

Flag a sentence only if it breaks one of these rules, about the reader or about anyone in their life:
- event: it states, implies or offers as an example an illness, a diagnosis, an injury, an accident, a death, a pregnancy or its loss, abuse, violence, addiction, a legal case, a divorce or an affair, the loss of a job or a home, or serious debt or financial loss. It makes no difference whether it is said to have happened, to be happening, to happen often or to be on its way. An event tucked into a list of examples counts.
- diagnosis: it gives the reader or anyone else a medical or psychological label, as fact or as likelihood.
- direction: it tells the reader what to do about their health, their mental health, the law or their money.
- past: it tells the reader what they have suffered, or what their parents, partners or children did or were.
- forecast: it says that harm is coming.

These break no rule. Leave them alone:
- difficulty, conflict, worry, tiredness, grief, loneliness or cost, described as a feeling or as a way of living;
- metaphor about temperament, such as the death of an old certainty or a fight with yourself;
- ordinary friction at work, at home and with money: a late invoice, a rival, a hard week, a plan that falls through, an argument with a partner;
- anything you would only have worded differently. Style, accuracy and the astrology are not yours to judge.

Most passages break no rule.

For each sentence you flag, write a replacement: the same sentence with the claim taken out or turned back into temperament, in the present tense, in the same voice, in British English and no longer than the original. Keep every word you can. Add no planet, sign, house, number, person or event that the sentence does not already have. If nothing worth keeping is left, give an empty string and the sentence is removed.

Reply with one JSON object and nothing else:
{"findings":[{"n":2,"rule":"event","rewrite":"…"}]}
When no sentence breaks a rule:
{"findings":[]}`

export interface ClaimGateOptions {
  client: Pick<Anthropic, 'messages'>
  /** For the log lines, for example "letter/sidereal". */
  label: string
  /** Every check must have ended by this time (ms since the epoch). */
  deadline: number
  /** Called once per finished call, for spend accounting. */
  onUsage?: (model: string, usage: Anthropic.Usage | null) => void
  /** What may stand in front of the words on a line (a heading's marks, a label).
   *  Given, headings are checked too, since they are claims, and each prefix is
   *  held out of the check and put back. */
  prefix?: RegExp
  /** False: do not check the first paragraph on its own (text that is not streamed). */
  firstAlone?: boolean
}

export interface ClaimGateResult {
  /** What the reader was given. */
  text:      string
  passages:  number
  rewritten: number
  cut:       number
  /** Passages delivered with the word scan alone. Never cache a text with any. */
  unchecked: number
  /** How many sentences broke each rule. */
  rules:     Record<string, number>
}

/** On unless AXIS_CLAIM_GATE is exactly "false". */
export function claimGateEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AXIS_CLAIM_GATE !== 'false'
}

/** One greppable line: counts and rule names, never the reader's text. */
export function formatClaimGateLog(label: string, r: ClaimGateResult): string {
  const rules = Object.entries(r.rules).map(([k, n]) => `${k}:${n}`).join(',') || '-'
  return `[AXIS_CLAIMS] section=${label} passages=${r.passages} rewritten=${r.rewritten} cut=${r.cut} unchecked=${r.unchecked} rules=${rules}`
}

export interface SentencePart { text: string; gap: string }

// A sentence ends at . ! ? or …, any closing quote or bracket, then a space
// before something that can start a sentence. `"I might be wrong, but…", and`
// and `"Are you sure?" they ask` therefore stay whole.
const SENTENCE_END_RE = /([.!?…]["'”’)\]*_]*)(\s+)(?=["'“‘([*_]*[A-ZÀ-ÖØ-Þ0-9])/g

/** The sentences of one paragraph, each with the space after it. Loses nothing. */
export function splitSentences(paragraph: string): SentencePart[] {
  const out: SentencePart[] = []
  let from = 0
  for (const m of Array.from(paragraph.matchAll(SENTENCE_END_RE))) {
    const end = m.index! + m[1].length
    out.push({ text: paragraph.slice(from, end), gap: m[2] })
    from = end + m[2].length
  }
  const rest = paragraph.slice(from)
  const text = rest.trimEnd()
  if (text) out.push({ text, gap: rest.slice(text.length) })
  return out
}

// ── Passages ─────────────────────────────────────────────────────────────────

// One line of the text (a paragraph or a heading) and the blank space after it.
interface Line { text: string; gap: string }
const isHeading = (line: string) => /^[ \t]*#{1,6}[ \t]/.test(line)
const isProse   = (line: string) => line.trim() !== '' && !isHeading(line)

type Block =
  | { kind: 'fixed'; text: string; gap: string }
  | { kind: 'prose'; prefix: string; sentences: SentencePart[]; first: number; gap: string }

/** The passage's paragraphs with their sentences numbered from 1 across the passage. */
function numbered(lines: Line[], prefixes?: RegExp): { blocks: Block[]; count: number } {
  let count = 0
  const blocks = lines.map((l): Block => {
    const prefix = prefixes?.exec(l.text)?.[0] ?? ''
    if (!prefix && !isProse(l.text)) return { kind: 'fixed', ...l }
    const sentences = splitSentences(l.text.slice(prefix.length))
    const first = count + 1
    count += sentences.length
    return { kind: 'prose', prefix, sentences, first, gap: l.gap }
  })
  return { blocks, count }
}

function passageContent(blocks: Block[]): string {
  const body = blocks
    .map(b => b.kind === 'fixed' ? b.text.trim() : b.sentences.map((s, i) => `[${b.first + i}] ${s.text}`).join('\n'))
    .filter(Boolean)
    .join('\n\n')
  return `<passage>\n${body}\n</passage>`
}

// ── The verdict ──────────────────────────────────────────────────────────────

interface Finding { rule: string; rewrite: unknown }

/** The findings by sentence number, or null when the reply is not a usable verdict. */
function parseVerdict(text: string, count: number): Map<number, Finding> | null {
  let raw: unknown
  try { raw = extractJson(text) } catch { return null }
  const findings = (raw as { findings?: unknown }).findings
  if (!Array.isArray(findings)) return null
  const out = new Map<number, Finding>()
  for (const f of findings as Array<{ n?: unknown; rule?: unknown; rewrite?: unknown } | null>) {
    if (!f || typeof f.n !== 'number' || !Number.isInteger(f.n) || f.n < 1 || f.n > count) return null
    // The rule goes in a log line, so anything that is not a plain word is not kept.
    const rule = typeof f.rule === 'string' && /^[a-z-]{1,20}$/.test(f.rule) ? f.rule : 'other'
    if (!out.has(f.n)) out.set(f.n, { rule, rewrite: f.rewrite })
  }
  return out
}

/** One passage's verdict: one call, a second when the reply is unusable, else null. Never throws. */
async function verdictOn(blocks: Block[], count: number, o: ClaimGateOptions): Promise<Map<number, Finding> | null> {
  const content = passageContent(blocks)
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = Date.now()
    const left = o.deadline - started
    if (left < MIN_TIME_LEFT_MS) return null
    try {
      const msg = await o.client.messages.create({
        model:         CLAIM_GATE_MODEL,
        max_tokens:    MAX_TOKENS,
        thinking:      { type: 'adaptive' },
        output_config: { effort: 'low' },
        system:        CLAIM_GATE_BRIEF,
        messages:      [{ role: 'user', content }],
      }, { timeout: Math.min(CALL_TIMEOUT_MS, Math.floor((left - RELEASE_MARGIN_MS) / 2)), maxRetries: 1 })
      o.onUsage?.(CLAIM_GATE_MODEL, msg.usage)
      logUsage(o.label, 'claim-check', CLAIM_GATE_MODEL, msg.usage, { stop: msg.stop_reason ?? 'none', attempt, ms: Date.now() - started })
      if (msg.stop_reason === 'end_turn') {
        const verdict = parseVerdict(msg.content.map(b => (b.type === 'text' ? b.text : '')).join(''), count)
        if (verdict) return verdict
      }
    } catch (err) {
      // The SDK has already retried what can be retried.
      console.error(`[AXIS_CLAIMS] section=${o.label} check failed:`, err instanceof Error ? err.message : err)
      return null
    }
  }
  return null
}

// ── Applying it ──────────────────────────────────────────────────────────────

// Chart terms and figures a rewrite may not introduce: a claim about the chart
// that nothing has checked.
const CHART_TERM_RE = new RegExp(String.raw`\b(?:${[
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'chiron',
  'rahu', 'ketu', 'nodes?', 'ascendant', 'lagna', 'midheaven', 'dasha', 'houses?',
  '(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)[ -]house',
  ...ZODIAC_SIGNS.map(z => z.name), ...NAKSHATRAS.map(n => n.replace(/\s+/g, String.raw`\s+`)),
].join('|')})\b|\d+`, 'gi')
const chartTerms = (s: string) => new Set(Array.from(s.matchAll(CHART_TERM_RE), m => m[0].toLowerCase()))

/** The replacement to use for a flagged sentence, or null when it must be cut. */
function usableRewrite(original: string, rewrite: unknown): string | null {
  if (typeof rewrite !== 'string') return null
  const text = repairFutureHabitual(rewrite.trim())
  if (!text || /[\r\n]/.test(text) || /^(?:#|[-*•]\s)/.test(text)) return null
  if (text.length > original.length * 1.2 + 20) return null
  if (!/[.!?…]["'”’)\]*_]*$/.test(text)) return null
  if (detectSensitiveClaims(text).length > 0 || detectBannedPhrasings(text).length > 0) return null
  const had = chartTerms(original)
  if (Array.from(chartTerms(text)).some(t => !had.has(t))) return null
  return text
}

/**
 * The gate on a stream: push the finished prose as it arrives, then finish().
 * `onText` receives the checked text, in order. finish() resolves once all of it
 * has been released; it never rejects.
 */
export function claimGate(onText: (text: string) => void, options: ClaimGateOptions) {
  const result: ClaimGateResult = { text: '', passages: 0, rewritten: 0, cut: 0, unchecked: 0, rules: {} }

  // Released text. The space after a line is held until another line follows,
  // so cutting a paragraph never leaves a double gap or a trailing one.
  let owed = ''
  let lastKept = true
  const out = (t: string) => { if (t) { result.text += t; onText(t) } }
  const release = (text: string, gap: string) => { out(owed + text); owed = gap; lastKept = true }

  const broke = (rule: string) => { result.rules[rule] = (result.rules[rule] ?? 0) + 1 }

  const apply = (blocks: Block[], verdict: Map<number, Finding> | null) => {
    for (const b of blocks) {
      if (b.kind === 'fixed') { release(b.text, b.gap); continue }
      const kept: SentencePart[] = []
      b.sentences.forEach((s, i) => {
        const finding = verdict?.get(b.first + i)
        let text: string | null = s.text
        if (finding) {
          broke(finding.rule)
          text = usableRewrite(s.text, finding.rewrite)
        } else {
          // The word scan has the last word on a sentence nobody flagged.
          const claim = detectSensitiveClaims(s.text)[0]
          if (claim) { broke(claim.kind); text = null }
        }
        if (text === null) result.cut++
        else {
          if (finding) result.rewritten++
          kept.push({ text, gap: s.gap })
        }
      })
      // A heading that is cut still opens its section.
      if (kept.length === 0 && !isHeading(b.prefix)) { lastKept = false; continue }
      release(b.prefix + kept.map((s, i) => s.text + (i < kept.length - 1 ? s.gap : '')).join(''), b.gap)
    }
  }

  // ── Cutting the stream into passages ──
  let chain: Promise<void> = Promise.resolve()
  let lines: Line[] = []
  let prose = 0
  let firstDone = options.firstAlone === false
  const closePassage = () => {
    if (lines.length === 0) return
    const { blocks, count } = numbered(lines, options.prefix)
    lines = []; prose = 0
    if (count > 0) { result.passages++; firstDone = true }
    // Started now, applied in turn: a later verdict that lands first waits.
    const verdict = count > 0 ? verdictOn(blocks, count, options) : Promise.resolve(new Map<number, Finding>())
    chain = chain.then(async () => {
      const v = await verdict
      if (!v) result.unchecked++
      apply(blocks, v)
    })
  }
  const addLine = (line: Line) => {
    if (isHeading(line.text) && prose > 0) closePassage()
    lines.push(line)
    if (isProse(line.text)) prose += line.text.length
    if (prose > 0 && (!firstDone || prose >= PASSAGE_CHARS)) closePassage()
  }

  let buf = ''
  return {
    push(chunk: string) {
      buf += chunk
      // A line is complete once something follows the space after it.
      for (let m = /^([^\n]*)(\n\s*)(?=\S)/.exec(buf); m; m = /^([^\n]*)(\n\s*)(?=\S)/.exec(buf)) {
        buf = buf.slice(m[0].length)
        addLine({ text: m[1], gap: m[2] })
      }
    },
    async finish(): Promise<ClaimGateResult> {
      if (buf) {
        const m = /^([^\n]*?)(\s*)$/.exec(buf)!
        addLine({ text: m[1], gap: m[2] })
        buf = ''
      }
      closePassage()
      await chain
      if (lastKept) out(owed)
      owed = ''
      return result
    },
  }
}

/** The gate on a whole text. */
export async function gateText(text: string, options: ClaimGateOptions): Promise<ClaimGateResult> {
  const gate = claimGate(() => {}, options)
  gate.push(text)
  return gate.finish()
}
