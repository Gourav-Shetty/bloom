/** A bouquet style offered on step 2 of the compose wizard. */
export interface BouquetPreset {
  id: string
  name: string
  /** Tailwind gradient classes for the bouquet swatch. */
  color: string
  desc: string
}

/** A collage sticker theme offered on step 6 of the compose wizard. */
export interface CollageTheme {
  id: string
  name: string
  /** Tailwind background classes for the theme swatch. */
  bg: string
  desc: string
}

/** The track the soundtrack step starts with (and falls back to). */
export const DEFAULT_SPOTIFY_TRACK_ID = '7n3BVENCi9odYvNeFwcmCv'
export const DEFAULT_SPOTIFY_LINK = `https://open.spotify.com/track/${DEFAULT_SPOTIFY_TRACK_ID}`

export const BOUQUET_PRESETS: BouquetPreset[] = [
  { id: 'spring-tulips', name: 'Spring Tulips (Her Favorite!)', color: 'from-amber-200 to-rose-300', desc: 'Soft pastel tulips with fresh meadow greens' },
  { id: 'blushing-roses', name: 'Blushing Pink Roses', color: 'from-pink-300 to-rose-400', desc: 'Soft pink roses and eucalyptus leaves' },
  { id: 'midnight-lilies', name: 'Midnight Stargazers', color: 'from-purple-300 to-indigo-500', desc: "Deep violet lilies and midnight baby's breath" },
  { id: 'golden-sunflowers', name: 'Sunlit Meadow', color: 'from-yellow-300 to-amber-500', desc: 'Bright sunflowers with forest foliage' },
  { id: 'lavender-mist', name: 'Lavender Mist', color: 'from-indigo-200 to-purple-400', desc: 'Delicate lavender stems and silver dollar leaves' },
]

export const COLLAGE_THEMES: CollageTheme[] = [
  { id: 'red-valentine', name: 'Red Valentine', bg: 'bg-crimson-crumpled', desc: 'Dark crimson textured paper, retro starry stickers, golden accents' },
  { id: 'soft-floral', name: 'Soft Floral', bg: 'bg-stone-100 border-sage-DEFAULT', desc: 'Warm sage green framing, elegant botanicals, paper notes' },
  { id: 'pastel-dream', name: 'Pastel Dream', bg: 'bg-indigo-50/50', desc: 'Lilac and powder pink backdrops, floating clouds and cosmic sparkles' },
  { id: 'golden-birthday', name: 'Golden Birthday', bg: 'bg-golden-birthday', desc: 'Warm golden paper, birthday sprinkles, floating stars and confetti' },
  { id: 'rose-anniversary', name: 'Rose Anniversary', bg: 'bg-rose-anniversary', desc: 'Elegant rose gold backdrop, romantic string lights, double hearts' },
  { id: 'graduation-star', name: 'Graduation Star', bg: 'bg-graduation-star', desc: 'Midnight navy blue sky, floating graduation caps and golden sparkles' },
  { id: 'friendship-sunshine', name: 'Friendship Sunshine', bg: 'bg-friendship-sunshine', desc: 'Bright mint and sunshine yellow tones, smiling rays and sunflowers' },
  { id: 'long-distance', name: 'Long-Distance airmail', bg: 'bg-long-distance', desc: 'Retro airmail stripes envelope frame, traveling planes, global map markers' },
]
