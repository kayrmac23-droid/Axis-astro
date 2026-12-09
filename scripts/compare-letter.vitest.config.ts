// Vitest config for the compare-letter script only (scripts/compare-letter.mjs).
// Separate from the root vitest.config.ts so `npm test` never collects
// something that spends money.
import { defineConfig } from 'vitest/config'
import path from 'path'

const root = path.resolve(__dirname, '..')

export default defineConfig({
  root,
  test: {
    environment: 'node',
    include: ['scripts/compare-letter.harness.ts'],
    testTimeout: 0,
    hookTimeout: 0,
    fileParallelism: false,
    silent: false,
    disableConsoleIntercept: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
})
