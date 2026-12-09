#!/usr/bin/env node
// scripts/letter-plan.mjs — print the letter's theme plans for one chart.
//
// Runs the letter's analysis pass (src/lib/letter/plan.ts) for both frames and
// prints the two validated plans. The reader never sees a plan; this is how a
// person reads one. The Divergence has no plan of its own (buildDivergencePlan).
//
//   npm run letter:plan -- --chart=reference
//   npm run letter:plan -- --chart=control-chicago-1987
//   npm run letter:plan -- --chart=reference --frame=sidereal --no-cache
//
//   --chart=ID     an id from scripts/eval-charts.json, or `reference` for the
//                  chart the tests pin (23 Jul 1999 23:45, Epping VIC)
//   --frame=F      tropical | sidereal | both (default both)
//   --no-cache     skip the Redis plan cache (it is a no-op without Redis anyway)
//   --out=DIR      where the plans are written (default eval-output/letter-plan_<id>/)
//
// Cost: one Opus 5.5 call per frame, two if the first reply fails validation.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (n, d = '') => { const h = args.find(a => a.startsWith(`--${n}=`)); return h ? h.slice(n.length + 3) : d }

if (args.includes('--help') || args.includes('-h') || !flag('chart')) {
  process.stdout.write(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0] + '\n')
  process.exit(flag('chart') ? 0 : 1)
}

const env = { ...process.env }
const envFile = join(ROOT, '.env.local')
if (existsSync(envFile)) for (const [k, v] of Object.entries(parseEnv(readFileSync(envFile, 'utf8')))) env[k] ??= v
env.ANTHROPIC_API_KEY ||= env.API_KEY || ''
if (!env.ANTHROPIC_API_KEY) { console.error('letter-plan: no ANTHROPIC_API_KEY (or API_KEY).'); process.exit(1) }

env.AXIS_EVAL = '1'
env.LETTER_CHART = flag('chart')
env.LETTER_FRAME = flag('frame', 'both')
env.LETTER_CACHE = args.includes('--no-cache') ? '0' : '1'
if (flag('out')) env.LETTER_OUT = resolve(ROOT, flag('out'))

const require = createRequire(import.meta.url)
const vitest = join(dirname(require.resolve('vitest/package.json')), 'vitest.mjs')
spawn(process.execPath, [vitest, 'run', '--config', join(ROOT, 'scripts', 'letter-plan.vitest.config.ts')],
  { cwd: ROOT, env, stdio: 'inherit' }).on('exit', c => process.exit(c ?? 1))
