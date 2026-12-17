import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// RTL only auto-registers cleanup with `globals: true`, which this project doesn't use.
afterEach(cleanup)
