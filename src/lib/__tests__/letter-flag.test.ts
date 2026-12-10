import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { letterEnabled, letterFixtureEnabled } from '@/lib/letter-flag'

describe('letter client flags', () => {
  it('is off unless NEXT_PUBLIC_AXIS_LETTER is exactly "true"', () => {
    expect(letterEnabled({})).toBe(false)
    expect(letterEnabled({ letter: '' })).toBe(false)
    expect(letterEnabled({ letter: '1' })).toBe(false)
    expect(letterEnabled({ letter: 'TRUE' })).toBe(false)
    expect(letterEnabled({ letter: 'true' })).toBe(true)
  })

  it('honours the fixture switch only with the letter on', () => {
    expect(letterFixtureEnabled({ fixture: 'true' })).toBe(false)
    expect(letterFixtureEnabled({ letter: 'true', fixture: 'true', vercelEnv: 'preview' })).toBe(true)
    expect(letterFixtureEnabled({ letter: 'true', fixture: 'true', vercelEnv: 'development' })).toBe(true)
    expect(letterFixtureEnabled({ letter: 'true', fixture: 'true' })).toBe(true)
    expect(letterFixtureEnabled({ letter: 'true', fixture: 'false', vercelEnv: 'preview' })).toBe(false)
  })

  it('ignores the fixture switch in production', () => {
    expect(letterFixtureEnabled({ letter: 'true', fixture: 'true', vercelEnv: 'production' })).toBe(false)
  })

  it('reads the flag from one place', () => {
    const root = path.resolve(__dirname, '../..')
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name)
        if (statSync(full).isDirectory()) { if (name !== '__tests__') walk(full); continue }
        if (!/\.(ts|tsx)$/.test(name)) continue
        if (/process\.env\.NEXT_PUBLIC_AXIS_LETTER(_FIXTURE)?\b/.test(readFileSync(full, 'utf8'))) hits.push(path.relative(root, full))
      }
    }
    walk(root)
    expect(hits).toEqual(['lib/letter-flag.ts'])
  })
})
