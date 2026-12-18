import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { gsap } from 'gsap'
import { axe } from 'jest-axe'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BouquetStage from './BouquetStage'
import CountdownStage from './CountdownStage'
import EnvelopeStage from './EnvelopeStage'
import ErrorStage from './ErrorStage'
import LoadingStage from './LoadingStage'
import GiftPage from '../../GiftPage'

// GiftPage only reaches the backend through the Supabase client and the
// gift-data helpers, so both are mocked to drive its real stage machine.
const { fromMock, verifyPinMock, signMediaMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  verifyPinMock: vi.fn(),
  signMediaMock: vi.fn(),
}))

vi.mock('../../../../lib/supabase', () => ({
  BUCKET: 'photos',
  generateUUID: () => 'test-gift-id',
  supabase: { from: fromMock },
}))

vi.mock('../../gift-data', () => ({
  verifyGiftPin: verifyPinMock,
  signGiftMedia: signMediaMock,
}))

// The canvas particle trail is decorative and jsdom has no 2d context.
vi.mock('../TouchSparkles', () => ({ default: () => null }))

// The scratch canvas needs a real 2d context; its own tests live with Task 16.
vi.mock('../../../../components/ScratchPhoto', async () => {
  const { createElement } = await import('react')
  return {
    default: ({
      imageSrc,
      orderIndex,
      onImageError,
    }: {
      imageSrc?: string
      orderIndex: number
      onImageError?: () => void
    }) =>
      createElement('img', {
        src: imageSrc,
        alt: `Memory photo ${orderIndex + 1}`,
        onError: onImageError,
      }),
  }
})

const PUBLIC_GIFT = {
  id: 'gift-1',
  sender_name: 'Romeo',
  recipient_name: 'Juliet',
  scheduled_for: null,
  bouquet_style: 'blushing-roses',
  sticker_theme: 'red-valentine',
}

const PRIVATE_GIFT = {
  ...PUBLIC_GIFT,
  monogram: 'RJ',
  message: 'My dearest Juliet',
  spotify_track_id: null,
  opened_at: null,
  replay_count: 0,
  music_played_at: null,
  reveal_completed_at: null,
  photos_scratched_count: 0,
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

function useFakeClock() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  })
  vi.setSystemTime(new Date('2026-12-18T12:00:00Z'))
}

/** Queues one gift_public lookup: from(...).select(...).eq(...).single(). */
function queueGiftQuery(result: { data: unknown; error: { message: string } | null }) {
  const single = vi.fn().mockResolvedValue(result)
  const eq = vi.fn(() => ({ single }))
  const select = vi.fn(() => ({ eq }))
  fromMock.mockReturnValueOnce({ select })
}

function renderGift() {
  return render(
    <MemoryRouter initialEntries={['/g/gift-1']}>
      <Routes>
        <Route path="/g/:id" element={<GiftPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  window.matchMedia = originalMatchMedia
})

describe('LoadingStage', () => {
  it('announces that the gift is loading', () => {
    render(<LoadingStage />)

    expect(screen.getByRole('status')).toHaveTextContent(/loading your gift/i)
  })

  it('has no axe violations', async () => {
    const { container } = render(<LoadingStage />)

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('CountdownStage', () => {
  beforeEach(useFakeClock)

  function renderCountdown(offsetMs: number) {
    const onUnlock = vi.fn()
    render(
      <CountdownStage
        scheduledFor={new Date(Date.now() + offsetMs).toISOString()}
        onUnlock={onUnlock}
      />,
    )
    return { onUnlock }
  }

  it('renders the formatted time left', () => {
    renderCountdown(63_061_000)

    expect(screen.getByText('17')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
    expect(screen.getByText('01')).toBeInTheDocument()
  })

  it('ticks down and unlocks the lock screen at zero', () => {
    const { onUnlock } = renderCountdown(63_061_000)

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.queryByText('01')).not.toBeInTheDocument()
    expect(onUnlock).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(63_061_000 - 1000)
    })
    expect(onUnlock).toHaveBeenCalledTimes(1)
  })

  it('unlocks immediately when the moment has already passed', () => {
    const { onUnlock } = renderCountdown(-1000)

    expect(onUnlock).toHaveBeenCalledTimes(1)
  })

  it('clears its timer on unmount', () => {
    const { unmount } = render(
      <CountdownStage
        scheduledFor={new Date(Date.now() + 60_000).toISOString()}
        onUnlock={vi.fn()}
      />,
    )
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })

  it('has no axe violations', async () => {
    vi.useRealTimers()
    const { container } = render(
      <CountdownStage scheduledFor={new Date(Date.now() + 60_000).toISOString()} onUnlock={vi.fn()} />,
    )

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('BouquetStage', () => {
  it('plays the entrance when motion is allowed', () => {
    const timeline = vi.spyOn(gsap, 'timeline')

    render(<BouquetStage bouquetStyle="blushing-roses" onNext={vi.fn()} />)

    expect(timeline).toHaveBeenCalled()
  })

  it('skips the entrance when the user prefers reduced motion', () => {
    setReducedMotion(true)
    const timeline = vi.spyOn(gsap, 'timeline')

    render(<BouquetStage bouquetStyle="blushing-roses" onNext={vi.fn()} />)

    expect(timeline).not.toHaveBeenCalled()
  })

  it('moves on from the letter button', async () => {
    const user = userEvent.setup()
    const onNext = vi.fn()
    render(<BouquetStage onNext={onNext} />)

    await user.click(screen.getByRole('button', { name: /read the sealed letter/i }))

    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<BouquetStage bouquetStyle="blushing-roses" onNext={vi.fn()} />)

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('EnvelopeStage', () => {
  it('opens the letter from the seal with the keyboard when reduced motion is on', async () => {
    setReducedMotion(true)
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<EnvelopeStage monogram="RJ" onOpen={onOpen} />)

    const seal = screen.getByRole('button', { name: /open the sealed letter/i })
    seal.focus()
    await user.keyboard('{Enter}')

    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<EnvelopeStage monogram="RJ" onOpen={vi.fn()} />)

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('ErrorStage', () => {
  it('shows the message with a retry action', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(<ErrorStage message="Could not find this secret gift code." onRetry={onRetry} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Could not find this secret gift code.')

    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('falls back to a plain message when none is given', () => {
    render(<ErrorStage onRetry={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i)
  })

  it('has no axe violations', async () => {
    const { container } = render(<ErrorStage message="Could not find this secret gift code." onRetry={vi.fn()} />)

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('GiftPage error handling', () => {
  beforeEach(() => {
    fromMock.mockReset()
    verifyPinMock.mockReset()
    signMediaMock.mockReset()
  })

  it('renders the error stage instead of an alert when the gift cannot be loaded', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    queueGiftQuery({ data: null, error: { message: 'Row not found' } })

    renderGift()

    expect(await screen.findByText('Could not find this secret gift code.')).toBeInTheDocument()
    expect(alertSpy).not.toHaveBeenCalled()
  })

  it('re-runs loading when the error stage is retried', async () => {
    const user = userEvent.setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    queueGiftQuery({ data: null, error: { message: 'Row not found' } })
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })

    renderGift()
    await screen.findByText('Could not find this secret gift code.')

    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText(/welcome, juliet/i)).toBeInTheDocument()
    expect(fromMock).toHaveBeenCalledTimes(2)
  })

  it('reports a media-signing failure as itself, without shaking the PIN dots', async () => {
    const user = userEvent.setup()
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    verifyPinMock.mockResolvedValue({ ok: true, gift: PRIVATE_GIFT, photos: [] })
    signMediaMock.mockResolvedValue({ ok: false, code: 'WRONG_PIN' })

    const { container } = renderGift()
    await screen.findByText(/welcome, juliet/i)

    for (const digit of '1234') {
      await user.click(screen.getByRole('button', { name: digit }))
    }

    expect(await screen.findByText("Couldn't load your memories - try again.")).toBeInTheDocument()
    expect(container.querySelector('.shake-anim')).toBeNull()
  })

  it('re-signs media with the same PIN when a collage photo is retried', async () => {
    const user = userEvent.setup()
    setReducedMotion(true)
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    const signedPhoto = {
      id: 'photo-1',
      gift_id: 'gift-1',
      storage_path: 'gift-1/1.jpg',
      order_index: 0,
      signedUrl: 'https://signed.example/1.jpg',
    }
    verifyPinMock.mockResolvedValue({ ok: true, gift: PRIVATE_GIFT, photos: [] })
    signMediaMock.mockResolvedValue({ ok: true, photos: [signedPhoto] })

    renderGift()
    await screen.findByText(/welcome, juliet/i)
    for (const digit of '1234') {
      await user.click(screen.getByRole('button', { name: digit }))
    }
    // Walk the reveal stages to the collage (reduced motion makes each instant).
    await user.click(await screen.findByRole('button', { name: /read the sealed letter/i }))
    await user.click(await screen.findByRole('button', { name: /open the sealed letter/i }))

    fireEvent.error(await screen.findByAltText('Memory photo 1'))
    await user.click(screen.getByRole('button', { name: /try again loading photo 1/i }))

    expect(signMediaMock).toHaveBeenCalledTimes(2)
    expect(signMediaMock).toHaveBeenLastCalledWith(expect.anything(), 'gift-1', '1234')
    expect(await screen.findByAltText('Memory photo 1')).toBeInTheDocument()
  })
})
