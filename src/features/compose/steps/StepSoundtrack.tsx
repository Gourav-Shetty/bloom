import { Field } from '../../../ui/atelier'
import { isSpotifyTrackUrl, type FieldErrors } from '../validation'

interface StepSoundtrackProps {
  spotifyLink: string
  /** Track ID parsed from the link, used for the embed preview. */
  trackId: string
  /** Inline messages keyed by field name; the link input's id is the key. */
  errors?: FieldErrors
  onSpotifyLinkChange: (value: string) => void
}

/** The Atelier control: a hairline under the text, crimson on focus or error. */
const INPUT_BASE =
  'w-full border-b bg-transparent px-0.5 py-2.5 font-sans text-body text-atelier-ink transition-colors placeholder:text-atelier-ink-faint focus:outline-hidden'

function inputClass(hasError: boolean): string {
  const state = hasError ? 'border-crimson' : 'border-atelier-hairline-strong focus:border-crimson'
  return `${INPUT_BASE} ${state}`
}

/**
 * Step 4: pick the Spotify song embedded in the finished gift. The embed
 * appears only for a real track link - the fallback track must not
 * masquerade as a preview of an invalid one.
 */
export default function StepSoundtrack({
  spotifyLink,
  trackId,
  errors = {},
  onSpotifyLinkChange,
}: StepSoundtrackProps) {
  const hasError = Boolean(errors.spotifyLink)
  const showPreview = Boolean(trackId) && isSpotifyTrackUrl(spotifyLink)

  return (
    <div className="flex flex-col gap-8">
      <Field
        id="spotifyLink"
        label="Choose a song"
        error={errors.spotifyLink}
        hint="Open the song in Spotify, choose Share, and paste the track link here."
      >
        <input
          id="spotifyLink"
          type="url"
          inputMode="url"
          value={spotifyLink}
          onChange={(e) => onSpotifyLinkChange(e.target.value)}
          placeholder="https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv"
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? 'spotifyLink-error' : 'spotifyLink-hint'}
          className={inputClass(hasError)}
        />
      </Field>

      {showPreview && (
        <div className="flex flex-col gap-2">
          <span
            id="spotify-preview-label"
            className="font-sans text-[0.6875rem] font-medium tracking-[0.18em] text-atelier-ink-soft uppercase"
          >
            Soundtrack preview
          </span>
          <div className="overflow-hidden rounded-atelier border border-atelier-hairline bg-atelier-paper">
            <iframe
              title="Spotify track preview"
              aria-labelledby="spotify-preview-label"
              src={`https://open.spotify.com/embed/track/${trackId}`}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="block border-0"
            />
          </div>
        </div>
      )}
    </div>
  )
}
