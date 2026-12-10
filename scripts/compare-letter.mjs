#!/usr/bin/env node
// scripts/compare-letter.mjs — the checked letter against the current reading.
//
// For the reference chart (23 Jul 1999 23:45, Epping VIC) it critiques the three
// letter parts saved in tmp/letter/, writes the checked letter to
// tmp/comparison/letter.md and prints a table of measures for each version.
// It does NOT generate a section reading: the current reading is the text of
// the saved dossier PDF, extracted to tmp/comparison/current.md (when that file
// is absent, its column prints n/a).
//
//   node scripts/compare-letter.mjs                 critique the saved parts
//   node scripts/compare-letter.mjs --regenerate    first rewrite both plans and all three
//                                                   parts into tmp/letter/ (the saved ones are replaced)
//   node scripts/compare-letter.mjs --reuse-plans   with --regenerate: keep the saved plans, rewrite the parts
//   node scripts/compare-letter.mjs --revise        also run the revision for each part with a deterministic finding;
//                                                   saves tmp/letter/<part>.revised.md
//
// tmp/ is gitignored: the repo is public and these are a real chart's readings.
// Spend: every call is guarded. The running total is summed from the [AXIS_USAGE]
// lines (kept in tmp/comparison/spend.json across runs); a call that would take it
// past the ceiling ($3.80) is not made, and the run reports what it did and did not do.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0] + '\n')
  process.exit(0)
}

const env = { ...process.env }
const envFile = join(ROOT, '.env.local')
if (existsSync(envFile)) for (const [k, v] of Object.entries(parseEnv(readFileSync(envFile, 'utf8')))) env[k] ??= v
env.ANTHROPIC_API_KEY ||= env.API_KEY || ''
if (!env.ANTHROPIC_API_KEY) { console.error('compare-letter: no ANTHROPIC_API_KEY (or API_KEY).'); process.exit(1) }

env.AXIS_EVAL = '1'
env.CMP_REGENERATE = args.includes('--regenerate') ? '1' : '0'
env.CMP_REVISE = args.includes('--revise') ? '1' : '0'
// --reuse-plans: with --regenerate, rewrite the parts only and keep the saved plans (a missing plan is still built).
env.CMP_REUSE_PLANS = args.includes('--reuse-plans') ? '1' : '0'

const require = createRequire(import.meta.url)
const vitest = join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs')
spawn(process.execPath, [vitest, 'run', '--config', join(ROOT, 'scripts', 'compare-letter.vitest.config.ts')],
  { cwd: ROOT, env, stdio: 'inherit' }).on('exit', c => process.exit(c ?? 1))
