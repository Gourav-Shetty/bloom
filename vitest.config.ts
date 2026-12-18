import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // The default (one worker per CPU) runs several jsdom suites at once and
    // exhausts memory on a typical machine. Two workers keep `npm test`
    // reproducible everywhere; the suite is still well under a minute.
    maxWorkers: 2,
  },
})
