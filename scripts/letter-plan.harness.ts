// scripts/letter-plan.harness.ts — launched by scripts/letter-plan.mjs only.
// Builds the letter's theme plan for each requested frame and prints it.
import { describe, it, expect } from 'vitest'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { calculateDualChart, type DualChartData } from '@/lib/astro-calc'
import { parseBirthDataInput } from '@/lib/birth-data-validation'
import { currentDashaKey } from '@/lib/interpretation-engine'
import { buildLetterPlan, LETTER_PROMPT_VERSION, type LetterFrame } from '@/lib/letter/plan'
import { MODEL } from '@/lib/reading-model-config'
import { priceUsd } from '@/lib/model-pricing'

const ROOT  = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ID    = process.env.LETTER_CHART || 'reference'
const FRAME = process.env.LETTER_FRAME || 'both'
const OUT   = process.env.LETTER_OUT || join(ROOT, 'eval-output', `letter-plan_${ID}`)

// The chart the tests pin (chart-shape.test.ts, letter-plan.test.ts).
const REFERENCE = {
  year: 1999, month: 7, day: 23, hour: 23, minute: 45,
  latitude: -37.65, longitude: 145.03, timezone: 10, tzName: 'Australia/Melbourne',
}

function chartFor(id: string): DualChartData {
  if (id === 'reference') return calculateDualChart(REFERENCE)
  const set = JSON.parse(readFileSync(join(ROOT, 'scripts', 'eval-charts.json'), 'utf8')) as { charts: Array<{ id: string; birth: unknown }> }
  const spec = set.charts.find(c => c.id === id)
  if (!spec) throw new Error(`No chart "${id}" in scripts/eval-charts.json. Ids: reference, ${set.charts.map(c => c.id).join(', ')}`)
  const parsed = parseBirthDataInput(spec.birth, { label: id })
  if (!parsed.ok) throw new Error(parsed.error)
  return calculateDualChart(parsed.data)
}

const enabled = process.env.AXIS_EVAL === '1'

describe.skipIf(!enabled)('letter plan', () => {
  it(`builds the plans for ${ID}`, async () => {
    const dual = chartFor(ID)
    const frames: LetterFrame[] = FRAME === 'both' ? ['tropical', 'sidereal'] : [FRAME as LetterFrame]
    const now = Date.now()

    // Price every call from its [AXIS_USAGE] line.
    let usd = 0, calls = 0
    const log = console.log
    console.log = (...a: unknown[]) => {
      const line = a.map(String).join(' ')
      const m = line.match(/^\[AXIS_USAGE\].* in=(\d+) cache_read=(\d+) cache_write=(\d+) out=(\d+)/)
      if (m) { calls++; usd += priceUsd(MODEL, { input: +m[1], cache_read: +m[2], cache_write: +m[3], output: +m[4] }) ?? 0 }
      log(...a)
    }

    log(`\n=== letter plan · ${ID} · ${LETTER_PROMPT_VERSION} · ${new Date(now).toISOString().slice(0, 10)} · dasha ${currentDashaKey(dual, now) || 'n/a'} ===`)
    mkdirSync(OUT, { recursive: true })
    try {
      for (const frame of frames) {
        const t0 = Date.now()
        const plan = await buildLetterPlan(dual, frame, { now, useCache: process.env.LETTER_CACHE !== '0' })
        log(`\n──────── ${frame.toUpperCase()} PLAN (${((Date.now() - t0) / 1000).toFixed(1)}s) ────────`)
        log(JSON.stringify(plan, null, 2))
        writeFileSync(join(OUT, `${frame}.json`), JSON.stringify(plan, null, 2) + '\n')
        expect(plan.frame).toBe(frame)
      }
    } finally {
      console.log = log
    }
    log(`\n${calls} model call(s) · ~$${usd.toFixed(3)} at list price · written to ${OUT}`)
  })
})
