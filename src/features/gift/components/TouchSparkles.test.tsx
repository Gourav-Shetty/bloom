import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TouchSparkles from './TouchSparkles'

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'
const originalMatchMedia = window.matchMedia
const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')

function stubReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === REDUCE_QUERY ? matches : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

/** jsdom has no 2d context; every method and property is a harmless stub. */
function fakeContext(): CanvasRenderingContext2D {
  const target: Record<string, unknown> = {}
  return new Proxy(target, {
    get(obj, prop) {
      if (!(prop in obj)) obj[prop as string] = vi.fn()
      return obj[prop as string]
    },
    set(obj, prop, value) {
      obj[prop as string] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

function stubCanvasContext(): CanvasRenderingContext2D {
  const ctx = fakeContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as never)
  return ctx
}

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
}

function setDevicePixelRatio(value: number) {
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value })
}

afterEach(() => {
  vi.restoreAllMocks()
  window.matchMedia = originalMatchMedia
  if (originalDpr) Object.defineProperty(window, 'devicePixelRatio', originalDpr)
  else delete (window as unknown as { devicePixelRatio?: number }).devicePixelRatio
  delete (document as unknown as { hidden?: boolean }).hidden
})

describe('TouchSparkles', () => {
  it('sizes the canvas for the device pixel ratio', () => {
    const ctx = stubCanvasContext()
    setDevicePixelRatio(2)
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1)

    const { container } = render(<TouchSparkles />)
    const canvas = container.querySelector('canvas') as HTMLCanvasElement

    expect(canvas.width).toBe(Math.floor(window.innerWidth * 2))
    expect(canvas.height).toBe(Math.floor(window.innerHeight * 2))
    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
  })

  it('stays completely off under reduced motion', () => {
    stubReducedMotion(true)
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    const raf = vi.spyOn(window, 'requestAnimationFrame')

    const { container } = render(<TouchSparkles />)

    expect(container.querySelector('canvas')).toBeNull()
    expect(getContext).not.toHaveBeenCalled()
    expect(raf).not.toHaveBeenCalled()
  })

  it('stops animating while the tab is hidden and resumes when it returns', () => {
    stubCanvasContext()
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1)
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    render(<TouchSparkles />)
    expect(raf).toHaveBeenCalledTimes(1)

    setDocumentHidden(true)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(cancel).toHaveBeenCalledWith(1)

    setDocumentHidden(false)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(raf).toHaveBeenCalledTimes(2)
  })

  it('cleans up its loop and listeners on unmount', () => {
    stubCanvasContext()
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7)
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const removeListener = vi.spyOn(window, 'removeEventListener')

    const { unmount } = render(<TouchSparkles />)
    unmount()

    expect(cancel).toHaveBeenCalledWith(7)
    expect(removeListener).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(removeListener).toHaveBeenCalledWith('resize', expect.any(Function))
  })
})
