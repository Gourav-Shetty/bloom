/** One photo queued on the compose wizard, in the recipient's display order. */
export interface ComposePhoto {
  file: File
  previewUrl: string
  orderIndex: number
}

/** Everything the compose wizard collects before the gift is generated. */
export interface ComposeDraft {
  senderName: string
  recipientName: string
  monogram: string
  pin: string
  message: string
  bouquetStyle: string
  stickerTheme: string
  spotifyLink: string
  scheduledFor: string
  photos: ComposePhoto[]
}

/** One validation message per invalid field, keyed by the field's draft name. */
export interface FieldErrors {
  [field: string]: string
}

/**
 * True when the link is a Spotify track page (the only kind the gift can
 * embed). Accepts the share URL with a locale segment, query or fragment.
 */
export function isSpotifyTrackUrl(url: string): boolean {
  return /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/[^/?#\s]+(?:[?#]\S*)?$/.test(
    url.trim(),
  )
}

/**
 * Rules enforced when leaving a wizard step, keyed by the field that broke
 * them so each message can render under its own input. Empty when valid.
 */
export function validateStepFields(step: number, draft: ComposeDraft): FieldErrors {
  switch (step) {
    case 1: {
      const errors: FieldErrors = {}
      if (!draft.senderName) errors.senderName = 'Please enter your name.'
      if (!draft.recipientName) errors.recipientName = 'Please enter her name.'
      if (draft.monogram.length !== 2) errors.monogram = 'Monogram must be 2 characters.'
      if (!/^\d{4}$/.test(draft.pin)) errors.pin = 'PIN must be 4 digits.'
      return errors
    }
    case 3:
      return draft.message ? {} : { message: 'Please write your message scroll.' }
    case 4:
      return isSpotifyTrackUrl(draft.spotifyLink)
        ? {}
        : { spotifyLink: 'Paste a Spotify track link (open.spotify.com/track/...).' }
    default:
      return {}
  }
}

/**
 * The same rules as a flat list of messages, in field order. Kept for callers
 * that only need to know whether a step can advance.
 */
export function validateStep(step: number, draft: ComposeDraft): string[] {
  return Object.values(validateStepFields(step, draft))
}
