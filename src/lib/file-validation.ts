/** Limits shared by the compose uploader and (later) the storage bucket. */
export const MAX_PHOTOS = 6
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const

/**
 * A note, not a rejection: HEIC photos are accepted as-is, but some browsers
 * cannot display them. Every other message `validatePhotoFiles` returns
 * blocks the upload - callers can compare against this constant to tell
 * them apart.
 */
export const HEIC_NOTE =
  'HEIC photos are accepted as-is. If one does not display, convert it to JPEG on your phone and upload it again.'

/**
 * iPhone HEIC files often arrive with an empty MIME type, which Storage would
 * store as application/octet-stream and the bucket's allowlist would reject.
 * Labels them with their real type instead of widening the allowlist.
 */
export function normalizePhotoFile(file: File): File {
  if (file.type === '' && /\.(heic|heif)$/i.test(file.name)) {
    return new File([file], file.name, { type: 'image/heic' })
  }
  return file
}

/**
 * Checks a batch of photo files about to be queued on the compose wizard.
 * Returns one human-readable message per problem, and an empty array when
 * everything is acceptable.
 */
export function validatePhotoFiles(existing: number, files: File[]): string[] {
  const messages: string[] = []

  if (existing + files.length > MAX_PHOTOS) {
    messages.push(`You can upload a maximum of ${MAX_PHOTOS} photos (${existing} already added).`)
  }

  for (const file of files) {
    if (file.size > MAX_PHOTO_BYTES) {
      messages.push(`"${file.name}" is too large: photos must be 8MB or smaller.`)
    }

    const type = file.type.toLowerCase()
    // iPhone HEIC uploads often arrive with no MIME type; trust the extension then.
    const extension = file.name.toLowerCase().split('.').pop() ?? ''
    const isHeic =
      type === 'image/heic' || (type === '' && (extension === 'heic' || extension === 'heif'))

    if (!isHeic && !(ALLOWED_PHOTO_TYPES as readonly string[]).includes(type)) {
      messages.push(`"${file.name}" is not a supported image: use JPEG, PNG, WebP or HEIC.`)
    } else if (isHeic) {
      messages.push(HEIC_NOTE)
    }
  }

  return messages
}
