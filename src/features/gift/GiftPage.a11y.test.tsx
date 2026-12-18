import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CollageStage from './components/stages/CollageStage'
import GiftPage from './GiftPage'

/**
 * Accessibility audit of the whole gift surface: every stage GiftPage can
 * render is driven through the real stage machine with fixture data, then
 * scanned with axe. Contrast is not part of this file (jsdom has no layout);
 * it is covered by the design tokens and the manual matrix.
 */

// GiftPage only reaches the backend through the Supabase client and the
// gift-data helpers, so both are mocked to drive its real stage machine.
const { fromMock, verifyPinMock, signMediaMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  verifyPinMock: vi.fn(),
  signMediaMock: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  BUCKET: 'photos',
  generateUUID: () => 'test-gift-id',
  supabase: { from: fromMock },
}))

vi.mock('./gift-data', () => ({
  verifyGiftPin: verifyPinMock,
  signGiftMedia: signMediaMock,
}))

// Canvas work (the sparkle trail, the scratch surface) needs a real 2d
// context; this file audits the accessibility tree around it.
vi.mock('./components/TouchSparkles', () => ({ default: () => null }))

vi.mock('./components/ScratchPhoto', async () => {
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

const PHOTO = {
  id: 'photo-1',
  gift_id: 'gift-1',
  storage_path: 'gift-1/1.jpg',
  order_index: 0,
  signedUrl: 'https://signed.example/1.jpg',
}

const originalMatchMedia = window.matchMedia

// Every stage transition is a GSAP fade; reduced motion makes it instant so
// each test lands on the stage it audits.
function setReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia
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

async function expectNoViolations(container: HTMLElement) {
  const results = await axe(container)
  // Print the full rule output when it fails: a bare [] vs [object] is useless.
  expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.html) }))).toEqual([])
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.restoreAllMocks()
})

describe('GiftPage accessibility', () => {
  it('loading stage has no axe violations', async () => {
    fromMock.mockReturnValueOnce({
      select: () => ({ eq: () => ({ single: () => new Promise(() => {}) }) }),
    })
    const { container } = renderGift()

    expect(screen.getByRole('status')).toHaveTextContent(/loading your gift/i)

    await expectNoViolations(container)
  })

  it('countdown stage has no axe violations', async () => {
    queueGiftQuery({
      data: { ...PUBLIC_GIFT, scheduled_for: new Date(Date.now() + 86_400_000).toISOString() },
      error: null,
    })
    const { container } = renderGift()

    expect(await screen.findByText(/a secret is waiting for you/i)).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('lock stage has no axe violations', async () => {
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    const { container } = renderGift()

    expect(await screen.findByText(/welcome, juliet/i)).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('bouquet stage has no axe violations', async () => {
    setReducedMotion(true)
    const user = userEvent.setup()
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    verifyPinMock.mockResolvedValue({ ok: true, gift: PRIVATE_GIFT, photos: [] })
    signMediaMock.mockResolvedValue({ ok: true, photos: [] })
    const { container } = renderGift()

    await screen.findByText(/welcome, juliet/i)
    for (const digit of '1234') {
      await user.click(screen.getByRole('button', { name: digit }))
    }

    expect(await screen.findByRole('button', { name: /read the sealed letter/i })).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('envelope stage has no axe violations', async () => {
    setReducedMotion(true)
    const user = userEvent.setup()
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    verifyPinMock.mockResolvedValue({ ok: true, gift: PRIVATE_GIFT, photos: [] })
    signMediaMock.mockResolvedValue({ ok: true, photos: [] })
    const { container } = renderGift()

    await screen.findByText(/welcome, juliet/i)
    for (const digit of '1234') {
      await user.click(screen.getByRole('button', { name: digit }))
    }
    await user.click(await screen.findByRole('button', { name: /read the sealed letter/i }))

    expect(await screen.findByRole('button', { name: /open the sealed letter/i })).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('collage stage has no axe violations', async () => {
    setReducedMotion(true)
    const user = userEvent.setup()
    queueGiftQuery({ data: PUBLIC_GIFT, error: null })
    verifyPinMock.mockResolvedValue({ ok: true, gift: PRIVATE_GIFT, photos: [] })
    signMediaMock.mockResolvedValue({ ok: true, photos: [PHOTO] })
    const { container } = renderGift()

    await screen.findByText(/welcome, juliet/i)
    for (const digit of '1234') {
      await user.click(screen.getByRole('button', { name: digit }))
    }
    await user.click(await screen.findByRole('button', { name: /read the sealed letter/i }))
    await user.click(await screen.findByRole('button', { name: /open the sealed letter/i }))

    expect(await screen.findByAltText('Memory photo 1')).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('collage with the soundtrack player has no axe violations', async () => {
    // The player fetches metadata from Spotify/iTunes; answer both so its
    // titled card renders - that is where a heading-level skip would hide.
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input)
        const data = url.startsWith('https://open.spotify.com/oembed')
          ? { title: 'Bloom', thumbnail_url: 'https://img.example/cover.jpg' }
          : {
              results: [
                { previewUrl: 'https://audio.example/song.m4a', artistName: 'The Roses' },
              ],
            }
        return Promise.resolve({ ok: true, json: async () => data } as Response)
      }),
    )
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { container } = render(
      <CollageStage
        giftPrivate={{ ...PRIVATE_GIFT, spotify_track_id: 'track-1' }}
        photos={[PHOTO]}
        onPhotoScratch={vi.fn()}
        onReplay={vi.fn()}
        onAudioPlay={vi.fn()}
      />,
    )

    expect(await screen.findByText('Bloom')).toBeInTheDocument()

    await expectNoViolations(container)
  })

  it('error stage has no axe violations', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    queueGiftQuery({ data: null, error: { message: 'Row not found' } })
    const { container } = renderGift()

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not find this secret gift code/i)

    await expectNoViolations(container)
  })
})
