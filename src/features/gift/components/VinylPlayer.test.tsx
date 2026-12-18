import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type Ref } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VinylPlayer, { type VinylPlayerHandle } from './VinylPlayer'

const TRACK_ID = 'track-1'

const WHATSAPP_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.23.20.0'

function jsonResponse(data: unknown) {
  return Promise.resolve({ ok: true, json: async () => data } as Response)
}

/** Answers the Spotify oEmbed and iTunes search calls the player makes. */
function mockTrackFetch({ previewUrl = 'https://audio.example/song.m4a' } = {}) {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input)
    if (url.startsWith('https://open.spotify.com/oembed')) {
      return jsonResponse({ title: 'Bloom', thumbnail_url: 'https://img.example/cover.jpg' })
    }
    if (url.startsWith('https://itunes.apple.com/search')) {
      return jsonResponse({
        results: [{ previewUrl, artistName: 'The Roses', artworkUrl100: 'https://img.example/art.jpg' }],
      })
    }
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

let playMock: ReturnType<typeof vi.spyOn>
let pauseMock: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  playMock = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  pauseMock = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderPlayer(props: { onPlay?: () => void; ref?: Ref<VinylPlayerHandle> } = {}) {
  return render(<VinylPlayer trackId={TRACK_ID} {...props} />)
}

describe('VinylPlayer', () => {
  it('shows a loading state instead of the Spotify embed while metadata loads', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    const { container } = renderPlayer()

    expect(screen.getByRole('status')).toHaveTextContent(/loading the soundtrack/i)
    // The embed is a fallback, never the loading state: no iframe -> vinyl flicker.
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('falls back to the Spotify embed when no preview is available', async () => {
    mockTrackFetch({ previewUrl: '' })
    const { container } = renderPlayer()

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    const iframe = container.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toContain(`/embed/track/${TRACK_ID}`)
    // An iframe needs a title to be announced.
    expect(iframe).toHaveAttribute('title')
  })

  it('falls back to the embed when the metadata cannot be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = renderPlayer()

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
  })

  it('renders the vinyl player once a preview is found', async () => {
    mockTrackFetch()
    renderPlayer()

    expect(await screen.findByText('Bloom')).toBeInTheDocument()
    expect(screen.getByText('The Roses')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /pause the soundtrack/i })).toBeInTheDocument()
  })

  it('shows a blocked hint when the browser rejects play(), and recovers on tap', async () => {
    mockTrackFetch()
    playMock.mockRejectedValue(new Error('NotAllowedError'))
    const user = userEvent.setup()
    renderPlayer()

    expect(await screen.findByText(/your browser blocked the music/i)).toBeInTheDocument()
    expect(screen.getByText(/tap play to start it/i)).toBeInTheDocument()

    playMock.mockResolvedValue(undefined)
    await user.click(screen.getByRole('button', { name: /play the soundtrack/i }))

    await waitFor(() =>
      expect(screen.queryByText(/your browser blocked the music/i)).not.toBeInTheDocument(),
    )
  })

  it('asks the recipient to open a real browser when blocked inside an in-app browser', async () => {
    mockTrackFetch()
    playMock.mockRejectedValue(new Error('NotAllowedError'))
    const original = navigator.userAgent
    Object.defineProperty(navigator, 'userAgent', { value: WHATSAPP_UA, configurable: true })

    try {
      renderPlayer()

      expect(await screen.findByText(/open this gift in safari or chrome/i)).toBeInTheDocument()
    } finally {
      Object.defineProperty(navigator, 'userAgent', { value: original, configurable: true })
    }
  })

  it('reports each play start to onPlay for the music metric', async () => {
    mockTrackFetch()
    const onPlay = vi.fn()
    const { container } = renderPlayer({ onPlay })

    await screen.findByText('Bloom')
    fireEvent.play(container.querySelector('audio') as HTMLAudioElement)

    expect(onPlay).toHaveBeenCalledTimes(1)
    // The element is the source of truth: a play event reconciles the card.
    expect(screen.getByRole('button', { name: /pause the soundtrack/i })).toBeInTheDocument()
  })

  it('aborts the metadata fetch when it unmounts', () => {
    const signals: AbortSignal[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.signal) signals.push(init.signal)
        return new Promise(() => {})
      }),
    )
    const { unmount } = renderPlayer()

    unmount()

    expect(signals.length).toBeGreaterThan(0)
    expect(signals.every((signal) => signal.aborted)).toBe(true)
  })

  it('falls back to the embed when metadata never arrives', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
      ),
    )
    const { container } = renderPlayer()

    await act(async () => {
      vi.advanceTimersByTime(8000)
    })

    expect(container.querySelector('iframe')).not.toBeNull()
    vi.useRealTimers()
  })

  it('exposes a pause handle so the collage can stop the music on replay', async () => {
    mockTrackFetch()
    const ref = createRef<VinylPlayerHandle>()
    renderPlayer({ ref })

    expect(await screen.findByRole('button', { name: /pause the soundtrack/i })).toBeInTheDocument()

    act(() => ref.current?.pause())

    expect(pauseMock).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /play the soundtrack/i })).toBeInTheDocument()
  })
})
