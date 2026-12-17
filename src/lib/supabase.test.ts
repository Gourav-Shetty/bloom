import { describe, expect, it } from 'vitest'
import { resolveBackendMode } from './supabase'

describe('resolveBackendMode', () => {
  it('uses supabase whenever env vars exist', () => {
    expect(resolveBackendMode({ isDev: true, hasEnv: true })).toBe('supabase')
    expect(resolveBackendMode({ isDev: false, hasEnv: true })).toBe('supabase')
  })
  it('falls back to the mock only in dev', () => {
    expect(resolveBackendMode({ isDev: true, hasEnv: false })).toBe('mock')
  })
  it('refuses to run in production without env vars', () => {
    expect(resolveBackendMode({ isDev: false, hasEnv: false })).toBe('error')
  })
})
