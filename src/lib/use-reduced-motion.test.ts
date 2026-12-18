import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReducedMotion } from './use-reduced-motion'

const QUERY = '(prefers-reduced-motion: reduce)'

/** Replaces window.matchMedia with a controllable stub and lets tests flip the preference. */
function mockMatchMedia(initialMatches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mediaQueryList = {
    matches: initialMatches,
    media: QUERY,
    onchange: null,
    addEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (type === 'change') listeners.add(listener)
    }),
    removeEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
      if (type === 'change') listeners.delete(listener)
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }
  window.matchMedia = vi.fn((query: string) =>
    query === QUERY ? mediaQueryList : { ...mediaQueryList, matches: false },
  ) as unknown as typeof window.matchMedia

  return {
    mediaQueryList,
    setMatches(next: boolean) {
      mediaQueryList.matches = next
      act(() => {
        listeners.forEach((listener) => listener({ matches: next, media: QUERY } as MediaQueryListEvent))
      })
    },
  }
}

describe('useReducedMotion', () => {
  const originalMatchMedia = window.matchMedia

  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('returns true when the user prefers reduced motion', () => {
    mockMatchMedia(true)
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(true)
  })

  it('returns false when the user has no reduced-motion preference', () => {
    mockMatchMedia(false)
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })

  it('subscribes to the reduce query and updates when the preference changes', () => {
    const { mediaQueryList, setMatches } = mockMatchMedia(false)
    const { result } = renderHook(() => useReducedMotion())

    expect(window.matchMedia).toHaveBeenCalledWith(QUERY)
    expect(result.current).toBe(false)

    setMatches(true)
    expect(result.current).toBe(true)

    setMatches(false)
    expect(result.current).toBe(false)
    expect(mediaQueryList.addEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })

  it('unsubscribes from the media query on unmount', () => {
    const { mediaQueryList } = mockMatchMedia(false)
    const { unmount } = renderHook(() => useReducedMotion())

    unmount()

    expect(mediaQueryList.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })

  it('defaults to false when matchMedia is unavailable', () => {
    // @ts-expect-error - simulating an environment (e.g. SSR) without matchMedia
    delete window.matchMedia

    const { result } = renderHook(() => useReducedMotion())

    expect(result.current).toBe(false)
  })
})
