import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import confetti from 'canvas-confetti'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ScratchPhoto, { type ScratchPhotoProps } from './ScratchPhoto'

vi.mock('canvas-confetti', () => ({ default: vi.fn() }))

/**
 * jsdom has no 2d context. Stub every canvas call the card makes and control
 * what getImageData reports: every pixel carries `alpha` in all four channels,
 * so alpha 0 reads as fully scratched and 255 as untouched.
 */
function stubCanvasContext({ alpha = 255 }: { alpha?: number } = {}): CanvasRenderingContext2D {
  const ctx = {
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4).fill(alpha),
      width,
      height,
    })),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as never)
  return ctx as unknown as CanvasRenderingContext2D
}

function renderPhoto(props: Partial<ScratchPhotoProps> = {}) {
  const onReveal = vi.fn()
  const onImageError = vi.fn()
  const utils = render(
    <ScratchPhoto
      imageSrc="https://signed.example/1.jpg"
      alt="Memory photo 1 of 3"
      orderIndex={0}
      onReveal={onReveal}
      onImageError={onImageError}
      {...props}
    />,
  )
  return { ...utils, onReveal, onImageError }
}

function canvasOf(container: HTMLElement): HTMLCanvasElement {
  return container.querySelector('canvas') as HTMLCanvasElement
}

/** One complete scratch gesture: down, a move, up. */
function scratch(canvas: HTMLCanvasElement) {
  fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, pointerId: 1 })
  fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, pointerId: 1 })
  fireEvent.pointerUp(canvas, { clientX: 40, clientY: 40, pointerId: 1 })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(confetti).mockClear()
})

describe('ScratchPhoto', () => {
  it('describes the photo and offers a reveal control', () => {
    stubCanvasContext()
    renderPhoto()

    expect(screen.getByRole('img', { name: 'Memory photo 1 of 3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reveal photo/i })).toBeInTheDocument()
  })

  it('reveals once when a pointer scratch crosses the threshold', () => {
    stubCanvasContext({ alpha: 0 })
    const { container, onReveal } = renderPhoto()
    const canvas = canvasOf(container)

    scratch(canvas)

    expect(onReveal).toHaveBeenCalledTimes(1)

    // Scratching again after the reveal must not report it twice.
    scratch(canvas)

    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('keeps the photo covered until enough is scratched', () => {
    stubCanvasContext({ alpha: 255 })
    const { container, onReveal } = renderPhoto()

    scratch(canvasOf(container))

    expect(onReveal).not.toHaveBeenCalled()
  })

  it('ignores pointer moves that did not start on the canvas', () => {
    stubCanvasContext({ alpha: 0 })
    const { container, onReveal } = renderPhoto()
    const canvas = canvasOf(container)

    fireEvent.pointerMove(canvas, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 10, clientY: 10, pointerId: 1 })

    expect(onReveal).not.toHaveBeenCalled()
  })

  it('ignores a second pointer while the first scratch is active', () => {
    stubCanvasContext({ alpha: 0 })
    const { container, onReveal } = renderPhoto()
    const canvas = canvasOf(container)

    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerDown(canvas, { clientX: 20, clientY: 20, pointerId: 2 })
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, pointerId: 2 })
    fireEvent.pointerUp(canvas, { clientX: 40, clientY: 40, pointerId: 2 })

    expect(onReveal).not.toHaveBeenCalled()

    // The original pointer still owns the gesture.
    fireEvent.pointerMove(canvas, { clientX: 50, clientY: 50, pointerId: 1 })
    fireEvent.pointerUp(canvas, { clientX: 50, clientY: 50, pointerId: 1 })

    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('sizes the scratch bitmap from the square photo surface, not the card', () => {
    stubCanvasContext()
    const { container } = renderPhoto()
    const canvas = canvasOf(container)
    const surface = canvas.parentElement as HTMLElement
    const card = surface.parentElement as HTMLElement

    // jsdom has no layout; hand the two boxes the sizes a phone would give
    // them (card 240px with padding, photo surface 216px square).
    Object.defineProperty(card, 'clientWidth', { configurable: true, value: 240 })
    Object.defineProperty(card, 'clientHeight', { configurable: true, value: 280 })
    Object.defineProperty(surface, 'clientWidth', { configurable: true, value: 216 })
    Object.defineProperty(surface, 'clientHeight', { configurable: true, value: 216 })
    fireEvent(window, new Event('resize'))

    expect(canvas.width).toBe(216)
    expect(canvas.height).toBe(216)
  })

  it('clears the revealed pill once the fade finishes', () => {
    stubCanvasContext({ alpha: 0 })
    const { container } = renderPhoto()
    const canvas = canvasOf(container)

    scratch(canvas)
    expect(screen.getByText(/revealed/i)).toBeInTheDocument()

    fireEvent.transitionEnd(canvas)

    expect(screen.queryByText(/revealed/i)).not.toBeInTheDocument()
  })

  it('reveals from the keyboard fallback button', async () => {
    stubCanvasContext()
    const user = userEvent.setup()
    const { onReveal } = renderPhoto()

    await user.tab()
    expect(screen.getByRole('button', { name: /reveal photo/i })).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('reports an image error so the gift can retry', () => {
    stubCanvasContext()
    const { onImageError } = renderPhoto()

    fireEvent.error(screen.getByRole('img', { name: 'Memory photo 1 of 3' }))

    expect(onImageError).toHaveBeenCalledTimes(1)
  })

  it('leaves the confetti to the final reveal in the collage', () => {
    stubCanvasContext({ alpha: 0 })
    const { container } = renderPhoto()

    scratch(canvasOf(container))

    expect(vi.mocked(confetti)).not.toHaveBeenCalled()
  })

  it('has no axe violations', async () => {
    stubCanvasContext()
    const { container } = renderPhoto()

    expect((await axe(container)).violations).toEqual([])
  })
})
