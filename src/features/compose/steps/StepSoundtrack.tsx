import { Music } from 'lucide-react'

interface StepSoundtrackProps {
  spotifyLink: string
  /** Track ID parsed from the link, used for the embed preview. */
  trackId: string
  onSpotifyLinkChange: (value: string) => void
}

// Step 4: pick the Spotify song embedded in the finished gift.
export default function StepSoundtrack({ spotifyLink, trackId, onSpotifyLinkChange }: StepSoundtrackProps) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <Music className="w-5 h-5 text-[#6B0F1A]" /> Step 4: Spotify Soundtrack
      </h2>

      <div className="space-y-4">
        <div>
          <label htmlFor="spotifyLink" className="block font-script text-2xl text-[#6B0F1A] mb-1">Choose a song for her</label>
          <input
            id="spotifyLink"
            type="text"
            value={spotifyLink}
            onChange={(e) => onSpotifyLinkChange(e.target.value)}
            placeholder="https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv"
            className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850 text-sm"
          />
        </div>

        {/* Live Preview Iframe (Compact - Height 152) */}
        {trackId && (
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-[#6B0F1A] tracking-wider uppercase font-sans">Soundtrack Preview</span>
            <div className="bg-white/60 p-2 border-2 border-dashed border-[#D4A0A0]/30 rounded-xl shadow-xs">
              <iframe
                src={`https://open.spotify.com/embed/track/${trackId}`}
                width="100%"
                height="152"
                frameBorder="0"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                style={{ borderRadius: '12px' }}
                loading="lazy"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
