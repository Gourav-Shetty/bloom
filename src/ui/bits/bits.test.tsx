import { act, fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BlurText, CountUp, DotGrid, SplitText } from './index'

/** Pretend the OS reports (or not) a reduced-motion preference. */
function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

/** A canvas that does not exist in jsdom: a 2D context that records what it was asked to paint. */
function stubCanvas({ dpr = 1, width = 200, height = 100 } = {}) {
  const context = {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillStyle: '',
    globalAlpha: 1,
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context as unknown as ReturnType<HTMLCanvasElement['getContext']>,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect)
  vi.stubGlobal('devicePixelRatio', dpr)
  return context
}

/** Controllable animation frames: nothing runs until a test flushes it. */
function stubFrames() {
  const pending = new Map<number, FrameRequestCallback>()
  let nextHandle = 0
  const request = vi.fn((callback: FrameRequestCallback) => {
    nextHandle += 1
    pending.set(nextHandle, callback)
    return nextHandle
  })
  const cancel = vi.fn((handle: number) => {
    pending.delete(handle)
  })
  vi.stubGlobal('requestAnimationFrame', request)
  vi.stubGlobal('cancelAnimationFrame', cancel)

  return {
    request,
    cancel,
    handles: () => [...pending.keys()],
    /** Run every scheduled frame once, at the given timestamp. */
    flush(time: number) {
      const callbacks = [...pending.values()]
      pending.clear()
      act(() => callbacks.forEach((callback) => callback(time)))
    },
  }
}

/** Pretend the tab was hidden, then restore the real document in afterEach. */
let restoreHidden: (() => void) | undefined
function stubDocumentHidden() {
  let hidden = false
  const original = Object.getOwnPropertyDescriptor(document, 'hidden')
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  restoreHidden = () => {
    if (original) Object.defineProperty(document, 'hidden', original)
    else delete (document as { hidden?: boolean }).hidden
  }
  return {
    set(value: boolean) {
      hidden = value
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  restoreHidden?.()
  restoreHidden = undefined
})

describe('BlurText', () => {
  it('renders the full text immediately under reduced motion', () => {
    stubReducedMotion(true)
    render(<BlurText text="Her name." />)
    expect(screen.getByText('Her name.')).toBeVisible()
  })

  it('splits the text into one resolving piece per word when motion is allowed', () => {
    stubReducedMotion(false)
    const { container } = render(<BlurText text="Her name." delay={120} />)

    // The full sentence stays available to assistive tech while the pieces animate.
    expect(screen.getByText('Her name.')).toBeInTheDocument()
    const pieces = container.querySelector('[aria-hidden="true"]')
    expect(pieces?.children).toHaveLength(2)
  })

  it('merges a caller className', () => {
    stubReducedMotion(true)
    const { container } = render(<BlurText text="Her name." className="text-atelier-ink" />)

    expect(container.firstElementChild).toHaveClass('text-atelier-ink')
  })
})

describe('SplitText', () => {
  it('renders the full text immediately under reduced motion', () => {
    stubReducedMotion(true)
    render(<SplitText text="BLOOM" />)
    expect(screen.getByText('BLOOM')).toBeVisible()
  })

  it('splits the text into one piece per character when motion is allowed', () => {
    stubReducedMotion(false)
    const { container } = render(<SplitText text="BLOOM" />)

    expect(screen.getByText('BLOOM')).toBeInTheDocument()
    const pieces = container.querySelector('[aria-hidden="true"]')
    expect(pieces?.children).toHaveLength(5)
  })
})

describe('CountUp', () => {
  it('renders the final number immediately under reduced motion, without a frame', () => {
    stubReducedMotion(true)
    const frames = stubFrames()
    render(<CountUp to={12} />)

    expect(screen.getByText('12')).toBeInTheDocument()
    expect(frames.request).not.toHaveBeenCalled()
  })

  it('counts up to the target across animation frames', () => {
    stubReducedMotion(false)
    const frames = stubFrames()
    render(<CountUp to={12} />)

    expect(screen.getByText('0')).toBeInTheDocument()
    frames.flush(0)
    frames.flush(450)
    expect(screen.getByText('11')).toBeInTheDocument()
    frames.flush(900)
    expect(screen.getByText('12')).toBeInTheDocument()
  })

  it('cancels its frame on unmount', () => {
    stubReducedMotion(false)
    const frames = stubFrames()
    const { unmount } = render(<CountUp to={7} />)
    const [handle] = frames.handles()

    unmount()

    expect(frames.cancel).toHaveBeenCalledWith(handle)
  })
})

describe('DotGrid', () => {
  it('renders a single canvas', () => {
    stubReducedMotion(true)
    stubCanvas()
    stubFrames()
    const { container } = render(<DotGrid />)

    expect(container.querySelectorAll('canvas')).toHaveLength(1)
  })

  it('caps the device pixel ratio at 2', () => {
    stubReducedMotion(true)
    stubCanvas({ dpr: 3, width: 200, height: 100 })
    stubFrames()
    const { container } = render(<DotGrid />)

    const canvas = container.querySelector('canvas')
    expect(canvas).toHaveAttribute('width', '400')
    expect(canvas).toHaveAttribute('height', '200')
  })

  it('paints the dots once and stays still under reduced motion', () => {
    stubReducedMotion(true)
    const context = stubCanvas()
    const frames = stubFrames()
    render(<DotGrid />)

    expect(context.fill).toHaveBeenCalled()
    expect(frames.request).not.toHaveBeenCalled()

    fireEvent(window, new MouseEvent('pointermove', { clientX: 10, clientY: 10 }))
    expect(frames.request).not.toHaveBeenCalled()
  })

  it('pauses on document.hidden and wakes again when visible', () => {
    stubReducedMotion(false)
    stubCanvas()
    const frames = stubFrames()
    const hidden = stubDocumentHidden()
    render(<DotGrid />)

    fireEvent(window, new MouseEvent('pointermove', { clientX: 10, clientY: 10 }))
    const [handle] = frames.handles()
    expect(handle).toBeDefined()

    hidden.set(true)
    fireEvent(document, new Event('visibilitychange'))
    expect(frames.cancel).toHaveBeenCalledWith(handle)
    expect(frames.handles()).toHaveLength(0)

    hidden.set(false)
    fireEvent(document, new Event('visibilitychange'))
    expect(frames.handles().length).toBeGreaterThan(0)
  })

  it('cleans up the dot grid canvas on unmount', () => {
    stubReducedMotion(false)
    stubCanvas()
    const frames = stubFrames()
    const { unmount } = render(<DotGrid />)

    fireEvent(window, new MouseEvent('pointermove', { clientX: 10, clientY: 10 }))
    const [handle] = frames.handles()

    unmount()
    expect(frames.cancel).toHaveBeenCalledWith(handle)
  })
})

describe('bits accessibility', () => {
  it('has no axe violations', async () => {
    stubReducedMotion(true)
    stubCanvas()
    stubFrames()
    const { container } = render(
      <>
        <BlurText text="Her name." />
        <SplitText text="BLOOM" />
        <CountUp to={3} />
        <DotGrid className="absolute inset-0" />
      </>,
    )

    expect((await axe(container)).violations).toEqual([])
  })
})
