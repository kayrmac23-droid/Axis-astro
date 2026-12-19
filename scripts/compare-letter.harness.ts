// scripts/compare-letter.harness.ts — launched by scripts/compare-letter.mjs only.
//
// 1. With CMP_REGENERATE=1, regenerates both plans and the three letter parts
//    once, for the reference chart, into tmp/letter/ (otherwise reads them).
// 2. Runs the critique on each saved part (and the revision, only with CMP_REVISE=1).
// 3. Writes the checked letter to tmp/comparison/letter.md and prints the table.
//
// Every model call goes through a spend guard: the running total is summed from
// the [AXIS_USAGE] lines (kept across runs in tmp/comparison/spend.json), and a
// call that would take it past the ceiling is not made.
import { describe, it } from 'vitest'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'

import { calculateDualChart } from '@/lib/astro-calc'
import { currentDashaKey } from '@/lib/interpretation-engine'
import { buildLetterPlan, buildLetterContext, LETTER_PROMPT_VERSION, type LetterPlan } from '@/lib/letter/plan'
import { writeLetterPart, letterLengthInputFor, LETTER_PARTS, LETTER_WRITER_VERSION, type LetterPart, type PriorPart } from '@/lib/letter/write'
import { checkLetterPart, type CheckLetterPartResult } from '@/lib/letter/revise'
import { deterministicLetterFindings } from '@/lib/letter/critique'
import { detectWorkingLeaks } from '@/lib/letter/leak-scan'
import { aspectRefFromKey } from '@/lib/letter/critique'
import { listContextAspects } from '@/lib/letter/validate-plan'
import { versionMetrics, meanScores, firstWords, lastSection, extractDivergence } from '@/lib/letter/compare'
import { guardClient, usageLineUsd, BudgetStop, SPEND_CEILING_USD } from '@/lib/letter/spend-guard'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LETTER_DIR = join(ROOT, 'tmp', 'letter')
const CMP_DIR = join(ROOT, 'tmp', 'comparison')
const LEDGER = join(CMP_DIR, 'spend.json')
const REGENERATE = process.env.CMP_REGENERATE === '1'
const REVISE = process.env.CMP_REVISE === '1'
const REUSE_PLANS = process.env.CMP_REUSE_PLANS === '1'

// The chart the tests pin (letter-plan.test.ts): 23 Jul 1999 23:45, Epping VIC.
const REFERENCE = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}

const enabled = process.env.AXIS_EVAL === '1'

interface Ledger { usd: number; calls: Array<{ model: string; usd: number; line: string }> }

describe.skipIf(!enabled)('compare letter', () => {
  it('regenerates (optionally), critiques and compares', async () => {
    mkdirSync(LETTER_DIR, { recursive: true })
    mkdirSync(CMP_DIR, { recursive: true })
    const ledger: Ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : { usd: 0, calls: [] }

    const log = console.log
    console.log = (...a: unknown[]) => {
      const line = a.map(String).join(' ')
      const u = usageLineUsd(line)
      if (u) { ledger.usd += u.usd; ledger.calls.push({ ...u, line }); writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n') }
      log(...a)
    }
    const money = () => `$${ledger.usd.toFixed(3)}`

    const dual = calculateDualChart(REFERENCE)
    const now = Date.now()
    const client = guardClient(new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), () => ledger.usd, SPEND_CEILING_USD)
    const notes: string[] = []
    log(`\n=== compare-letter · reference · ${LETTER_PROMPT_VERSION}/${LETTER_WRITER_VERSION} · dasha ${currentDashaKey(dual, now) || 'n/a'} · spent so far ${money()} ===`)

    const save = (name: string, text: string) => writeFileSync(join(LETTER_DIR, name), text)
    const read = (name: string) => { const p = join(LETTER_DIR, name); return existsSync(p) ? readFileSync(p, 'utf8') : null }
    const meta: Record<string, { stop: string | null; truncated: boolean }> = JSON.parse(read('meta.json') ?? '{}')

    // ── 1. Regenerate ────────────────────────────────────────────────────────
    const plans: Partial<Record<'tropical' | 'sidereal', LetterPlan>> = {}
    for (const f of ['tropical', 'sidereal'] as const) {
      const saved = read(`plan-${f}.json`)
      if (saved) plans[f] = JSON.parse(saved) as LetterPlan
    }
    if (REGENERATE) {
      try {
        for (const f of ['tropical', 'sidereal'] as const) {
          if (REUSE_PLANS && plans[f]) continue
          log(`\n… plan ${f} (spent ${money()})`)
          plans[f] = await buildLetterPlan(dual, f, { client, now, useCache: false })
          save(`plan-${f}.json`, JSON.stringify(plans[f], null, 2) + '\n')
        }
        const written: PriorPart[] = []
        for (const part of LETTER_PARTS) {
          log(`\n… write ${part} (spent ${money()})`)
          const r = await writeLetterPart(part, dual, written, { client, now, plan: part === 'divergence' ? undefined : plans[part] })
          save(`${part}.md`, r.text)
          meta[part] = { stop: r.stopReason, truncated: r.truncated }
          save('meta.json', JSON.stringify(meta, null, 2) + '\n')
          written.push({ part, text: r.text })
          log(`  ${part}: ${r.text.trim().split(/\s+/).length} words, stop=${r.stopReason}`)
        }
      } catch (err) {
        if (!(err instanceof BudgetStop)) { console.log = log; throw err }
        notes.push(`STOPPED during regeneration: ${err.message}`)
      }
    }

    const texts: Partial<Record<LetterPart, string>> = {}
    for (const part of LETTER_PARTS) { const t = read(`${part}.md`); if (t) texts[part] = t }
    const have = LETTER_PARTS.filter(p => texts[p])
    if (have.length === 0) { console.log = log; throw new Error('No saved parts in tmp/letter/ (run with --regenerate)') }

    // ── 2. Critique (and revise only with --revise) ──────────────────────────
    const results: Partial<Record<LetterPart, CheckLetterPartResult>> = {}
    for (const part of have) {
      try {
        log(`\n… critique ${part} (spent ${money()})`)
        const prior: PriorPart[] = LETTER_PARTS.slice(0, LETTER_PARTS.indexOf(part)).filter(p => texts[p]).map(p => ({ part: p, text: texts[p]! }))
        results[part] = await checkLetterPart({
          part, text: texts[part]!, truncated: meta[part]?.truncated ?? false, chartData: dual,
          plan: part === 'divergence' ? undefined : plans[part], priorParts: prior, now, client,
          // Revise only a part with a deterministic finding: a part clean there is not rewritten for a rubric score alone.
          revise: REVISE && deterministicLetterFindings(part, texts[part]!, part === 'divergence' ? undefined : plans[part], { timeKnown: dual.birthData.birthTimeUnknown !== true, length: letterLengthInputFor(dual) }).length > 0,
        })
        if (results[part]?.revised) save(`${part}.revised.md`, results[part]!.revised!)
      } catch (err) {
        if (!(err instanceof BudgetStop)) { console.log = log; throw err }
        notes.push(`STOPPED before critiquing ${part}: ${err.message}`)
        break
      }
    }

    // ── 3. The checked letter ────────────────────────────────────────────────
    const TITLES: Record<LetterPart, string> = { tropical: 'THE TROPICAL PART', sidereal: 'THE SIDEREAL PART', divergence: 'THE DIVERGENCE' }
    const checkedText = (p: LetterPart) => results[p]?.text ?? texts[p]!
    const letter = have.map(p => `# ${TITLES[p]}\n\n${checkedText(p).trim()}`).join('\n\n')
    writeFileSync(join(CMP_DIR, 'letter.md'), letter + '\n')
    writeFileSync(join(CMP_DIR, 'critique.json'), JSON.stringify(Object.fromEntries(have.map(p => [p, results[p] && {
      words: results[p]!.first.words, kept: results[p]!.kept, skipped: results[p]!.skipped ?? null, cacheable: results[p]!.cacheable,
      scores: results[p]!.first.rubric?.scores ?? null, rubricError: results[p]!.first.rubricError ?? null,
      findings: results[p]!.first.findings.map(f => ({ check: f.check, detail: f.detail })),
    }])), null, 2) + '\n')

    // ── 4. The table ─────────────────────────────────────────────────────────
    const aspects = listContextAspects(buildLetterContext(dual, 'tropical', { now })).map(a => aspectRefFromKey(a.key)).filter((x): x is NonNullable<typeof x> => !!x)
    const currentPath = join(CMP_DIR, 'current.md')
    const current = existsSync(currentPath) ? readFileSync(currentPath, 'utf8') : null
    const L = versionMetrics(letter, aspects)
    const C = current ? versionMetrics(current, aspects) : null
    const top = (m: typeof L | null) => !m ? 'n/a' : m.topAspect ? `${m.topAspect.count} (${m.topAspect.key.split('|').join(' ')})` : '0'
    const scores = meanScores(have.map(p => results[p]?.first.rubric?.scores ?? null))
    const rows: Array<[string, string | number, string | number]> = [
      ['Total words', L.words, C?.words ?? 'n/a'],
      ['detectWorkingLeaks findings', L.workingLeaks, C?.workingLeaks ?? 'n/a'],
      ['"this person"', L.thisPerson, C?.thisPerson ?? 'n/a'],
      ['mahadasha mentions', L.mahadasha, C?.mahadasha ?? 'n/a'],
      ['most-repeated aspect, sentences naming it', top(L), top(C)],
      ['mean rubric score (letter parts critiqued)', Object.keys(scores).length ? Object.entries(scores).map(([k, v]) => `${k} ${v}`).join(', ') : 'n/a', 'n/a (no evaluator run on the reading)'],
    ]
    log('\n| Measure | Letter (checked) | Current reading |\n|---|---|---|')
    for (const [k, a, b] of rows) log(`| ${k} | ${a} | ${b} |`)
    if (!current) log('\n(current reading: tmp/comparison/current.md not present; waiting on the saved dossier PDF)')

    log('\n── Per-part critique ──')
    for (const p of have) {
      const r = results[p]
      if (!r) { log(`${p}: not critiqued`); continue }
      const s = r.first.rubric?.scores
      const detail = (label: string, c?: typeof r.first) => { if (c) { log(`    ${label}: ${c.findings.length} finding(s)`); for (const f of c.findings) log(`      - [${f.check}] ${f.detail.slice(0, 200)}`) } }
      log(`${p}: ${r.first.words} words · rubric ${s ? Object.entries(s).map(([k, v]) => `${k} ${v}`).join(', ') : `none (${r.first.rubricError ?? 'skipped'})`} · ${r.first.findings.length} finding(s)${r.skipped ? ` · no revision: ${r.skipped}` : ''}`)
      detail('FIRST', r.first)
      detail('REVISED', r.second)
      if (r.second) log(`    kept: ${r.kept} (revision had ${r.why === 'fewer' ? 'fewer' : r.why === 'tie' ? 'as many (tie: first kept)' : r.why === 'more' ? 'more' : 'no text'} findings) · cacheable: ${r.cacheable ? 'yes' : 'no'}`)
      else log(`    kept: first · cacheable: ${r.cacheable ? 'yes' : 'no'}`)
    }

    log('\n── Measures per part (kept version) ──')
    log('| Part | Words | Working leaks | you-will | Cacheable | Rubric (first critique) |\n|---|---|---|---|---|---|')
    for (const p of have) {
      const t = checkedText(p), r = results[p]
      const sc = r?.first.rubric?.scores
      log(`| ${p} | ${t.trim().split(/\s+/).length} | ${detectWorkingLeaks(t).length} | ${(t.match(/\byou(?:'|’)ll\b/gi) ?? []).length} | ${r ? (r.cacheable ? 'yes' : 'no') : 'n/a'} | ${sc ? Object.entries(sc).map(([k, v]) => `${k} ${v}`).join(', ') : 'n/a'} |`)
    }
    if (texts.sidereal) {
      const modal = lastSection(checkedText('sidereal')).split(/(?<=[.!?])\s+/).filter(x => /\b(?:may|might|could)\b/i.test(x))
      log(`\nSidereal chapter sentences with may/might/could: ${modal.length}`)
      for (const x of modal) log(`  · ${x.replace(/\s+/g, ' ')}`)
    }

    if (texts.sidereal) log(`\n══════ THE LETTER'S SIDEREAL CHAPTER (in full) ══════\n\n${lastSection(checkedText('sidereal'))}`)
    if (texts.divergence) log(`\n══════ LETTER · THE DIVERGENCE, first 200 words ══════\n\n${firstWords(checkedText('divergence'), 200)}`)
    if (current) {
      const d = extractDivergence(current)
      log(`\n══════ CURRENT READING · THE DIVERGENCE, first 200 words ══════\n\n${d ? firstWords(d, 200) : '(no Divergence heading found in current.md)'}`)
    }

    const byModel = new Map<string, { n: number; usd: number }>()
    for (const c of ledger.calls) { const e = byModel.get(c.model) ?? { n: 0, usd: 0 }; e.n++; e.usd += c.usd; byModel.set(c.model, e) }
    log('\n── Spend (from [AXIS_USAGE] lines, all runs) ──')
    for (const [m, e] of Array.from(byModel)) log(`${m}: ${e.n} call(s), $${e.usd.toFixed(3)}`)
    log(`TOTAL: ${ledger.calls.length} call(s), $${ledger.usd.toFixed(3)} of the $${SPEND_CEILING_USD.toFixed(2)} ceiling`)
    for (const n of notes) log(`NOTE: ${n}`)
    log(`Revision: ${REVISE ? 'ran' : 'NOT run (built and unit-tested only)'} · files: tmp/letter/, tmp/comparison/`)
    console.log = log
  })
})
