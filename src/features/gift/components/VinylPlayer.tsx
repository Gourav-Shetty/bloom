import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { RotateCcw } from 'lucide-react'
import { isInAppBrowser } from '../../../lib/webview'

/** Imperative controls the collage needs when it replays the whole gift. */
export interface VinylPlayerHandle {
  pause(): void
}

interface VinylPlayerProps {
  trackId: string
  /** Called once each time the audio starts (used for the music-played metric). */
  onPlay?: () => void
  ref?: Ref<VinylPlayerHandle>
}

/**
 * `loading` until the track metadata arrives, `unavailable` when there is no
 * preview to play (the Spotify embed takes over), `blocked` when the browser
 * refused to start the audio without a tap.
 */
type PlayerState = 'loading' | 'playing' | 'paused' | 'unavailable' | 'blocked'

interface TrackDetails {
  audioUrl: string
  title: string
  artist: string
  cover: string
}

interface SpotifyOEmbed {
  title?: string
  thumbnail_url?: string
}

interface ITunesResult {
  previewUrl?: string
  artistName?: string
  artworkUrl100?: string
}

// Vintage vinyl card: Spotify metadata + iTunes 30s preview, with the Spotify
// embed as a fallback when no preview is available.
export default function VinylPlayer({ trackId, onPlay, ref }: VinylPlayerProps) {
  const [details, setDetails] = useState<TrackDetails | null>(null)
  const [state, setState] = useState<PlayerState>('loading')
  const audioRef = useRef<HTMLAudioElement>(null)

  const inAppBrowser = typeof navigator !== 'undefined' && isInAppBrowser(navigator.userAgent)

  // Track details load only once the collage mounts the player. The embed is a
  // fallback, never the loading state, so the card never flickers from the
  // iframe to the vinyl.
  useEffect(() => {
    if (!trackId) return
    const controller = new AbortController()
    // A hanging network must not leave the card a forever spinner: after the
    // timeout the fetch aborts and the Spotify embed takes over.
    const timeout = setTimeout(() => controller.abort(), 8000)
    let cancelled = false

    async function loadTrackDetails() {
      try {
        const response = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${trackId}`, {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Spotify oEmbed failed')
        const data = (await response.json()) as SpotifyOEmbed
        if (cancelled) return
        const title = data.title || ''

        // Search iTunes for the 30s preview URL and artist.
        const itunesRes = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&limit=1`,
          { signal: controller.signal },
        )
        if (!itunesRes.ok) throw new Error('iTunes Search failed')
        const itunesData = (await itunesRes.json()) as { results?: ITunesResult[] }
        if (cancelled) return

        const match = itunesData.results?.[0]
        if (match?.previewUrl) {
          setDetails({
            audioUrl: match.previewUrl,
            title,
            artist: match.artistName || 'Unknown artist',
            cover: match.artworkUrl100 || data.thumbnail_url || '',
          })
          setState('paused')
        } else {
          setState('unavailable')
        }
      } catch (error) {
        // Unmount aborts the fetch too; that is not a failure to report.
        if (cancelled) return
        console.error('Failed to load track metadata for the vinyl player:', error)
        // Keep the gift musical even offline: the Spotify embed is the fallback.
        setState('unavailable')
      } finally {
        clearTimeout(timeout)
      }
    }

    void loadTrackDetails()
    return () => {
      cancelled = true
      clearTimeout(timeout)
      controller.abort()
    }
  }, [trackId])

  // A quieter soundtrack (15%) that sits under the moment instead of over it.
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = 0.15
  }, [details])

  /**
   * Starts the preview and turns a refused promise into the `blocked` state:
   * the browser needs a real tap and the card says so instead of pretending.
   */
  const startAudio = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    const attempt = audio.play()
    // Ancient webviews return undefined instead of a promise: treat as blocked.
    if (!attempt || typeof attempt.then !== 'function') {
      setState('blocked')
      return
    }
    attempt.then(() => setState('playing')).catch(() => setState('blocked'))
  }, [])

  // One polite automatic attempt once the preview is ready; blocked browsers
  // fall through to the hint and the play button (a real user gesture).
  useEffect(() => {
    if (!details) return
    startAudio()
  }, [details, startAudio])

  useImperativeHandle(
    ref,
    () => ({
      pause() {
        audioRef.current?.pause()
        setState((prev) => (prev === 'playing' || prev === 'blocked' ? 'paused' : prev))
      },
    }),
    [],
  )

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (state === 'playing') {
      audio.pause()
      setState('paused')
    } else {
      startAudio()
    }
  }

  const restart = () => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = 0
    startAudio()
  }

  return (
    <div className="relative select-none rounded-card border border-tan/30 bg-parchment p-4 text-stone-800 shadow-card">
      {/* Vintage metal paperclip */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-5 right-[12%] z-30 h-12 w-5 select-none text-stone-400 drop-shadow-[1px_2px_2px_rgba(0,0,0,0.25)]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 8V5a5 5 0 1 1 10 0v12a7 7 0 1 1-14 0V8a3 3 0 0 1 6 0v7a1 1 0 0 1-2 0V8" />
      </svg>

      <p className="mb-3 text-center font-sans text-caption font-bold uppercase tracking-wider text-crimson">
        Soundtrack
      </p>

      {state === 'loading' && (
        <div role="status" className="flex flex-col items-center space-y-4 pb-2 text-center">
          <div aria-hidden="true" className="h-36 w-36 motion-safe:animate-pulse rounded-full bg-stone-200/80" />
          <div aria-hidden="true" className="h-3 w-32 motion-safe:animate-pulse rounded-full bg-stone-200/80" />
          <p className="font-sans text-caption text-stone-500">Loading the soundtrack&hellip;</p>
        </div>
      )}

      {state === 'unavailable' && (
        <iframe
          title="Spotify player for the gift soundtrack"
          src={`https://open.spotify.com/embed/track/${trackId}?utm_source=generator`}
          width="100%"
          height="352"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          style={{ borderRadius: '12px', border: 0 }}
          loading="lazy"
        />
      )}

      {details && state !== 'unavailable' && (
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
            {/* Spin record disk */}
            <div
              aria-hidden="true"
              className={`relative flex h-36 w-36 items-center justify-center rounded-full border-4 border-stone-800 bg-stone-900 shadow-lg ${
                state === 'playing' ? 'vinyl-spin' : ''
              }`}
            >
              <div className="absolute inset-2 rounded-full border border-stone-800 opacity-40" />
              <div className="absolute inset-4 rounded-full border border-stone-800 opacity-40" />
              <div className="absolute inset-8 rounded-full border border-stone-800 opacity-45" />
              <div className="absolute inset-12 rounded-full border border-stone-800 opacity-50" />
              <img
                src={details.cover || '/assets/tulips.webp'}
                alt=""
                className="z-10 h-12 w-12 rounded-full border border-stone-950 object-cover"
              />
            </div>

            {/* Player pin needle arm */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute right-2 top-0 z-20 h-16 w-10 origin-top-right transition-transform duration-500 ${
                state === 'playing' ? 'rotate-[-5deg]' : 'rotate-[-35deg]'
              }`}
            >
              <svg width="40" height="60" viewBox="0 0 40 60" fill="none">
                <path d="M35 5 L20 35 L12 45 L5 50" stroke="#966E3A" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="35" cy="5" r="4" fill="#C99E66" />
                <rect x="2" y="45" width="8" height="6" rx="1" transform="rotate(25 2 45)" fill="#6E1B24" />
              </svg>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="max-w-[240px] truncate font-sans text-caption font-semibold">{details.title}</h2>
            <p className="max-w-[240px] truncate font-sans text-caption text-stone-500">{details.artist}</p>
          </div>

          <div className="flex w-full items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={state === 'playing' ? 'Pause the soundtrack' : 'Play the soundtrack'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-crimson text-white shadow-sm transition-all hover:bg-crimson-light active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
            >
              {state === 'playing' ? (
                <svg aria-hidden="true" className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <rect x="5" y="4" width="4" height="16" fill="white" />
                  <rect x="15" y="4" width="4" height="16" fill="white" />
                </svg>
              ) : (
                <svg aria-hidden="true" className="h-4 w-4 translate-x-0.5 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" fill="white" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={restart}
              aria-label="Restart the soundtrack"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-tan/30 text-stone-500 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {state === 'blocked' && (
            <p role="status" className="rounded-control bg-crimson/5 px-3 py-2 font-sans text-caption text-crimson">
              Your browser blocked the music.{' '}
              {inAppBrowser ? 'Open this gift in Safari or Chrome to hear it.' : 'Tap play to start it.'}
            </p>
          )}

          {/* The element is the source of truth: a play that succeeds by any
              route (autoplay, button, restart) reconciles the card's state. */}
          <audio
            ref={audioRef}
            src={details.audioUrl}
            loop
            onPlay={() => {
              setState('playing')
              onPlay?.()
            }}
            onPause={() => setState((prev) => (prev === 'playing' ? 'paused' : prev))}
          />
        </div>
      )}
    </div>
  )
}
