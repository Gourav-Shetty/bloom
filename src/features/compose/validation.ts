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

/**
 * Rules enforced when leaving a wizard step, mirroring the alerts the page
 * showed before the split. Returns one message per broken rule, and an empty
 * array when the step is valid.
 */
export function validateStep(step: number, draft: ComposeDraft): string[] {
  switch (step) {
    case 1: {
      const errors: string[] = []
      if (!draft.senderName) errors.push('Please enter your name.')
      if (!draft.recipientName) errors.push('Please enter her name.')
      if (draft.monogram.length !== 2) errors.push('Monogram must be 2 characters.')
      if (!/^\d{4}$/.test(draft.pin)) errors.push('PIN must be 4 digits.')
      return errors
    }
    case 3:
      return draft.message ? [] : ['Please write your message scroll.']
    default:
      return []
  }
}
