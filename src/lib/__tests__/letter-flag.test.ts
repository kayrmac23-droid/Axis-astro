// One flag for the page and the routes, so they cannot disagree.
import { describe, it, expect, afterEach } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { letterEnabled } from '@/lib/letter-flag'

describe('AXIS_LETTER', () => {
  const prior = process.env.AXIS_LETTER
  afterEach(() => { if (prior === undefined) delete process.env.AXIS_LETTER; else process.env.AXIS_LETTER = prior })

  it('is off unless it is exactly "true"', () => {
    delete process.env.AXIS_LETTER
    expect(letterEnabled()).toBe(false)
    for (const v of ['', '1', 'TRUE', 'false']) { process.env.AXIS_LETTER = v; expect(letterEnabled()).toBe(false) }
    process.env.AXIS_LETTER = 'true'
    expect(letterEnabled()).toBe(true)
  })

  it('is read in one place, and never from the browser', () => {
    const root = path.resolve(__dirname, '../..')
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name)
        if (statSync(full).isDirectory()) { if (name !== '__tests__') walk(full); continue }
        if (/\.(ts|tsx)$/.test(name) && /process\.env\.(NEXT_PUBLIC_)?AXIS_LETTER\b/.test(readFileSync(full, 'utf8'))) hits.push(path.relative(root, full))
      }
    }
    walk(root)
    expect(hits).toEqual(['lib/letter-flag.ts'])
  })
})
