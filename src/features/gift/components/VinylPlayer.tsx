import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'

interface VinylPlayerProps {
  trackId: string
  /** Called once each time the audio starts (used for the music-played metric). */
  onPlay?: () => void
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
export default function VinylPlayer({ trackId, onPlay }: VinylPlayerProps) {
  const [audioUrl, setAudioUrl] = useState('')
  const [trackTitle, setTrackTitle] = useState('')
  const [artistName, setArtistName] = useState('')
  const [albumCover, setAlbumCover] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  // Fetch track details (Spotify oEmbed + iTunes Search preview fallback)
  useEffect(() => {
    if (!trackId) return
    let cancelled = false

    const fetchTrackDetails = async () => {
      try {
        // Fetch Spotify oEmbed details
        const response = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${trackId}`)
        if (!response.ok) throw new Error('Spotify oEmbed failed')
        const data = (await response.json()) as SpotifyOEmbed
        if (cancelled) return
        const title = data.title || ''
        setTrackTitle(title)
        setAlbumCover(data.thumbnail_url || '')

        // Search iTunes for 30s preview URL and artist
        const itunesRes = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&limit=1`)
        if (!itunesRes.ok) throw new Error('iTunes Search failed')
        const itunesData = (await itunesRes.json()) as { results?: ITunesResult[] }
        if (cancelled) return
        if (itunesData.results && itunesData.results.length > 0) {
          const result = itunesData.results[0]
          setAudioUrl(result.previewUrl || '')
          setArtistName(result.artistName || 'Unknown Artist')
          if (result.artworkUrl100) {
            setAlbumCover(result.artworkUrl100)
          }
          setIsPlaying(true)
        }
      } catch (error) {
        console.error('Failed to load track metadata for custom player:', error)
      }
    }

    fetchTrackDetails()
    return () => {
      cancelled = true
    }
  }, [trackId])

  // Set audio volume to 15% (user requested a quieter song playback)
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = 0.15 // 15% volume
    }
  }, [audioUrl])

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(e => console.error('Play blocked by browser:', e))
    }
  }

  const restart = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(e => console.error('Play blocked:', e))
    }
  }

  return (
    <div className="bg-parchment rounded-xl border border-tan/30 p-4 shadow-xl relative select-none text-stone-800">
      {/* Vintage Metal Paperclip SVG */}
      <svg
        className="absolute -top-5 right-[12%] w-5 h-12 text-stone-400 drop-shadow-[1px_2px_2px_rgba(0,0,0,0.25)] z-30 pointer-events-none select-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 8V5a5 5 0 1 1 10 0v12a7 7 0 1 1-14 0V8a3 3 0 0 1 6 0v7a1 1 0 0 1-2 0V8" />
      </svg>
      {audioUrl ? (
        <div className="flex flex-col items-center text-center space-y-4">
          <span className="text-[10px] font-bold text-crimson tracking-wider uppercase font-sans">Soundtrack</span>

          <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
            {/* Spin record disk */}
            <div className={`w-36 h-36 rounded-full bg-stone-900 border-4 border-stone-850 shadow-lg flex items-center justify-center relative ${
              isPlaying ? 'vinyl-spin' : ''
            }`}>
              <div className="absolute inset-2 rounded-full border border-stone-800 opacity-40" />
              <div className="absolute inset-4 rounded-full border border-stone-800 opacity-40" />
              <div className="absolute inset-8 rounded-full border border-stone-800 opacity-45" />
              <div className="absolute inset-12 rounded-full border border-stone-800 opacity-50" />
              <img
                src={albumCover || '/assets/tulips.webp'}
                alt="Album Cover"
                className="w-12 h-12 rounded-full object-cover border border-stone-950 z-10"
              />
            </div>

            {/* Player pin needle arm */}
            <div className={`absolute top-0 right-2 w-10 h-16 origin-top-right transition-transform duration-500 pointer-events-none z-20 ${
              isPlaying ? 'rotate-[-5deg]' : 'rotate-[-35deg]'
            }`}>
              <svg width="40" height="60" viewBox="0 0 40 60" fill="none">
                <path d="M35 5 L20 35 L12 45 L5 50" stroke="#966E3A" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="35" cy="5" r="4" fill="#C99E66" />
                <rect x="2" y="45" width="8" height="6" rx="1" transform="rotate(25 2 45)" fill="#6E1B24" />
              </svg>
            </div>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-xs truncate max-w-[240px]">{trackTitle}</h4>
            <p className="text-xs text-stone-500 truncate max-w-[240px]">{artistName}</p>
          </div>

          <div className="flex items-center justify-center gap-4 w-full pt-1">
            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-full bg-crimson hover:bg-crimson-light text-white flex items-center justify-center shadow-sm transition-all active:scale-95 animate-heartbeat"
            >
              {isPlaying ? (
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <rect x="5" y="4" width="4" height="16" fill="white" />
                  <rect x="15" y="4" width="4" height="16" fill="white" />
                </svg>
              ) : (
                <svg className="w-4 h-4 fill-current translate-x-0.5" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" fill="white" />
                </svg>
              )}
            </button>

            <button
              onClick={restart}
              className="p-2 rounded-full border border-tan/30 hover:bg-stone-50 text-stone-500 transition-colors"
              title="Restart"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <audio
            ref={audioRef}
            src={audioUrl}
            loop
            autoPlay
            onPlay={() => {
              setIsPlaying(true)
              onPlay?.()
            }}
            onPause={() => setIsPlaying(false)}
          />
        </div>
      ) : (
        <iframe
          src={`https://open.spotify.com/embed/track/${trackId}?utm_source=generator`}
          width="100%"
          height="352"
          frameBorder="0"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          style={{ borderRadius: '12px' }}
          loading="lazy"
        />
      )}
    </div>
  )
}
