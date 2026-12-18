import { Music } from 'lucide-react'
import { FieldError } from '../Wizard'
import { isSpotifyTrackUrl, type FieldErrors } from '../validation'

interface StepSoundtrackProps {
  spotifyLink: string
  /** Track ID parsed from the link, used for the embed preview. */
  trackId: string
  /** Inline messages keyed by field name; the link input's id is the key. */
  errors?: FieldErrors
  onSpotifyLinkChange: (value: string) => void
}

const INPUT_CLASS =
  'min-h-11 w-full rounded-xl border-2 bg-white/70 px-4 py-2 font-serif text-sm text-stone-850 transition-all placeholder:text-[#C48F97] focus:outline-hidden'

// Step 4: pick the Spotify song embedded in the finished gift.
export default function StepSoundtrack({
  spotifyLink,
  trackId,
  errors = {},
  onSpotifyLinkChange,
}: StepSoundtrackProps) {
  const hasError = Boolean(errors.spotifyLink)
  // The fallback track must not masquerade as a preview of an invalid link.
  const showPreview = Boolean(trackId) && isSpotifyTrackUrl(spotifyLink)

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <Music className="w-5 h-5 text-[#6B0F1A]" aria-hidden="true" /> Step 4: Spotify Soundtrack
      </h2>

      <div className="space-y-4">
        <div>
          <label htmlFor="spotifyLink" className="block font-script text-2xl text-[#6B0F1A] mb-1">
            Choose a song for her
          </label>
          <input
            id="spotifyLink"
            type="url"
            inputMode="url"
            value={spotifyLink}
            onChange={(e) => onSpotifyLinkChange(e.target.value)}
            placeholder="https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv"
            aria-invalid={hasError || undefined}
            aria-describedby={hasError ? 'spotifyLink-hint spotifyLink-error' : 'spotifyLink-hint'}
            className={`${INPUT_CLASS} ${
              hasError
                ? 'border-red-400 focus:border-red-500'
                : 'border-dashed border-[#D4A0A0] focus:border-solid focus:border-crimson'
            }`}
          />
          <p id="spotifyLink-hint" className="mt-1 text-xs text-stone-400">
            Open the song in Spotify, choose Share, and paste the track link here.
          </p>
          <FieldError field="spotifyLink" message={errors.spotifyLink} />
        </div>

        {showPreview && (
          <div className="space-y-2">
            <span
              id="spotify-preview-label"
              className="text-[10px] font-bold text-[#6B0F1A] tracking-wider uppercase font-sans"
            >
              Soundtrack Preview
            </span>
            <div className="bg-white/60 p-2 border-2 border-dashed border-[#D4A0A0]/30 rounded-xl shadow-xs">
              <iframe
                title="Spotify track preview"
                aria-labelledby="spotify-preview-label"
                src={`https://open.spotify.com/embed/track/${trackId}`}
                width="100%"
                height="152"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                style={{ borderRadius: '12px' }}
                loading="lazy"
                className="border-0"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
