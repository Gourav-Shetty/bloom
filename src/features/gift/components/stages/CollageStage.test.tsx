import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import confetti from 'canvas-confetti'
import { gsap } from 'gsap'
import { axe } from 'jest-axe'
import type { ComponentProps, Ref } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GiftPhoto, GiftPrivate } from '../../../../lib/supabase'
import CollageStage from './CollageStage'

const { pauseMock } = vi.hoisted(() => ({ pauseMock: vi.fn() }))

vi.mock('canvas-confetti', () => ({ default: vi.fn() }))

// The scratch canvas needs a real 2d context (Task 16 owns its own tests);
// here we only care about the card wiring around it.
vi.mock('../ScratchPhoto', async () => {
  const { createElement } = await import('react')
  return {
    default: ({
      imageSrc,
      orderIndex,
      onReveal,
      onImageError,
    }: {
      imageSrc?: string
      orderIndex: number
      onReveal: () => void
      onImageError?: () => void
    }) =>
      createElement(
        'div',
        null,
        createElement('img', {
          src: imageSrc,
          alt: `Memory photo ${orderIndex + 1}`,
          onError: onImageError,
        }),
        createElement('button', { type: 'button', onClick: onReveal }, `Reveal photo ${orderIndex + 1}`),
      ),
  }
})

vi.mock('../VinylPlayer', async () => {
  const { createElement, useImperativeHandle } = await import('react')
  return {
    default: function MockVinylPlayer({ ref, trackId }: { ref?: Ref<{ pause: () => void }>; trackId: string }) {
      useImperativeHandle(ref, () => ({ pause: pauseMock }))
      return createElement('p', null, `Vinyl for ${trackId}`)
    },
  }
})

const GIFT: GiftPrivate = {
  id: 'gift-1',
  sender_name: 'Romeo',
  recipient_name: 'Juliet',
  scheduled_for: null,
  bouquet_style: 'blushing-roses',
  sticker_theme: 'red-valentine',
  monogram: 'RJ',
  message: 'My dearest Juliet',
  spotify_track_id: null,
  opened_at: null,
  replay_count: 0,
  music_played_at: null,
  reveal_completed_at: null,
  photos_scratched_count: 0,
}

function photo(index: number, overrides: Partial<GiftPhoto> = {}): GiftPhoto {
  return {
    id: `photo-${index}`,
    gift_id: 'gift-1',
    storage_path: `gift-1/${index}.jpg`,
    order_index: index,
    signedUrl: `https://signed.example/${index}.jpg`,
    ...overrides,
  }
}

const originalMatchMedia = window.matchMedia

function setReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(confetti).mockClear()
  window.matchMedia = originalMatchMedia
})

function renderCollage(props: Partial<ComponentProps<typeof CollageStage>> = {}) {
  const onPhotoScratch = vi.fn()
  const onReplay = vi.fn()
  const onAudioPlay = vi.fn()
  const utils = render(
    <CollageStage
      giftPrivate={GIFT}
      photos={[photo(0)]}
      onPhotoScratch={onPhotoScratch}
      onReplay={onReplay}
      onAudioPlay={onAudioPlay}
      {...props}
    />,
  )
  return { ...utils, onPhotoScratch, onReplay, onAudioPlay }
}

/** True when `b` comes after `a` in document order. */
function follows(a: Node, b: Node): boolean {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
}

describe('CollageStage', () => {
  it('reads letter, then photos, then the player', () => {
    renderCollage({
      giftPrivate: { ...GIFT, spotify_track_id: 'track-1' },
      photos: [photo(0), photo(1)],
    })

    const letter = screen.getByRole('article', { name: /the letter/i })
    const firstPhoto = screen.getByAltText('Memory photo 1')
    const secondPhoto = screen.getByAltText('Memory photo 2')
    const player = screen.getByText('Vinyl for track-1')

    expect(follows(letter, firstPhoto)).toBe(true)
    expect(follows(firstPhoto, secondPhoto)).toBe(true)
    expect(follows(secondPhoto, player)).toBe(true)
  })

  it('plays the entrance timeline when motion is allowed', () => {
    const timeline = vi.spyOn(gsap, 'timeline')

    renderCollage()

    expect(timeline).toHaveBeenCalled()
  })

  it('skips the entrance timeline under reduced motion', () => {
    setReducedMotion(true)
    const timeline = vi.spyOn(gsap, 'timeline')

    renderCollage()

    expect(timeline).not.toHaveBeenCalled()
  })

  it('reports a scratch with the photo index', async () => {
    const user = userEvent.setup()
    const { onPhotoScratch } = renderCollage({ photos: [photo(0), photo(1)] })

    await user.click(screen.getByRole('button', { name: /reveal photo 2/i }))

    expect(onPhotoScratch).toHaveBeenCalledWith(1)
  })

  it('celebrates once, when the last photo is revealed', async () => {
    const user = userEvent.setup()
    const confettiMock = vi.mocked(confetti)
    renderCollage({ photos: [photo(0), photo(1)] })

    await user.click(screen.getByRole('button', { name: /reveal photo 1/i }))
    expect(confettiMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /reveal photo 2/i }))
    expect(confettiMock).toHaveBeenCalledTimes(1)

    // A repeated reveal of the same photo is not a new celebration.
    await user.click(screen.getByRole('button', { name: /reveal photo 2/i }))
    expect(confettiMock).toHaveBeenCalledTimes(1)
  })

  it('celebrates silently under reduced motion', async () => {
    setReducedMotion(true)
    const user = userEvent.setup()
    renderCollage({ photos: [photo(0)] })

    await user.click(screen.getByRole('button', { name: /reveal photo 1/i }))

    expect(vi.mocked(confetti)).not.toHaveBeenCalled()
  })

  it('offers a per-photo retry when a signed photo fails to load, and recovers', async () => {
    const user = userEvent.setup()
    const onRetryPhoto = vi.fn().mockResolvedValue(true)
    renderCollage({ onRetryPhoto })

    fireEvent.error(screen.getByAltText('Memory photo 1'))
    await user.click(screen.getByRole('button', { name: /try again loading photo 1/i }))

    expect(onRetryPhoto).toHaveBeenCalledWith('photo-0')
    await waitFor(() => expect(screen.getByAltText('Memory photo 1')).toBeInTheDocument())
  })

  it('shows the retry card immediately when a photo has no signed URL', () => {
    renderCollage({ photos: [photo(0, { signedUrl: undefined })], onRetryPhoto: vi.fn() })

    expect(screen.getByRole('button', { name: /try again loading photo 1/i })).toBeInTheDocument()
  })

  it('keeps the retry card and says so when the photo cannot be re-signed', async () => {
    const user = userEvent.setup()
    const onRetryPhoto = vi.fn().mockResolvedValue(false)
    renderCollage({ onRetryPhoto })

    fireEvent.error(screen.getByAltText('Memory photo 1'))
    await user.click(screen.getByRole('button', { name: /try again loading photo 1/i }))

    expect(await screen.findByText(/still couldn't load this photo/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /try again loading photo 1/i })).toBeInTheDocument()
  })

  it('treats a rejected retry as a failed one, and announces it', async () => {
    const user = userEvent.setup()
    const onRetryPhoto = vi.fn().mockRejectedValue(new Error('signing expired'))
    renderCollage({ onRetryPhoto })

    fireEvent.error(screen.getByAltText('Memory photo 1'))
    await user.click(screen.getByRole('button', { name: /try again loading photo 1/i }))

    const message = await screen.findByText(/still couldn't load this photo/i)
    expect(message).toHaveAttribute('role', 'status')
    expect(screen.getByRole('button', { name: /try again loading photo 1/i })).toBeInTheDocument()
  })

  it('offers no retry when the page cannot re-sign media (preview mode)', () => {
    renderCollage()

    fireEvent.error(screen.getByAltText('Memory photo 1'))

    expect(screen.queryByRole('button', { name: /try again loading photo/i })).not.toBeInTheDocument()
    expect(screen.getByText(/ask the sender for a fresh link/i)).toBeInTheDocument()
  })

  it('pauses the soundtrack before replaying the gift', async () => {
    const user = userEvent.setup()
    const { onReplay } = renderCollage({ giftPrivate: { ...GIFT, spotify_track_id: 'track-1' } })

    await user.click(screen.getByRole('button', { name: /replay the gift/i }))

    expect(pauseMock).toHaveBeenCalledTimes(1)
    expect(onReplay).toHaveBeenCalledTimes(1)
    expect(pauseMock.mock.invocationCallOrder[0]).toBeLessThan(onReplay.mock.invocationCallOrder[0])
  })

  it('has no axe violations', async () => {
    const { container } = renderCollage({ photos: [photo(0), photo(1)] })

    expect((await axe(container)).violations).toEqual([])
  })
})
