import { useState } from 'react'
import type { ChangeEvent, DragEvent, RefObject } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import {
  HEIC_NOTE,
  MAX_PHOTOS,
  normalizePhotoFile,
  validatePhotoFiles,
} from '../../../lib/file-validation'
import type { ComposePhoto } from '../validation'

interface StepPhotosProps {
  photos: ComposePhoto[]
  fileInputRef: RefObject<HTMLInputElement | null>
  onUpload: (files: File[]) => void
  onRemove: (index: number) => void
  /** Moves the photo at `from` to `to`, shifting the photos in between. */
  onMove: (from: number, to: number) => void
  onDragStart: (e: DragEvent<HTMLElement>, index: number) => void
  onDragOver: (e: DragEvent<HTMLElement>) => void
  onDrop: (e: DragEvent<HTMLElement>, targetIndex: number) => void
}

const ACTION_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full text-atelier-ink-soft transition-colors hover:bg-atelier-ink/[0.05] hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson aria-disabled:cursor-not-allowed aria-disabled:opacity-30 aria-disabled:hover:bg-transparent aria-disabled:hover:text-atelier-ink-soft'

// Step 5: upload one to six photos and put them in order, by drag or keyboard.
export default function StepPhotos({
  photos,
  fileInputRef,
  onUpload,
  onRemove,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
}: StepPhotosProps) {
  const [uploadMessages, setUploadMessages] = useState<string[]>([])
  // Reordering is silent to a screen reader otherwise: the moved card is a
  // list item, not a focused control.
  const [announcement, setAnnouncement] = useState('')

  // Validate the batch before it reaches the parent: blocking problems keep
  // the files out of the wizard, while the HEIC note only informs.
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    // Empty-MIME HEIC files are labelled first, so Storage accepts them.
    const files = Array.from(e.target.files ?? []).map(normalizePhotoFile)
    const messages = validatePhotoFiles(photos.length, files)
    setUploadMessages(messages)

    if (!messages.some((message) => message !== HEIC_NOTE)) {
      onUpload(files)
    }

    // Reset so choosing the same file again still fires a change event.
    e.target.value = ''
  }

  const handleMove = (from: number, to: number) => {
    // The buttons stay focusable at either end (aria-disabled, not disabled,
    // so a reorder that lands a photo at the end never drops focus to
    // <body>), but pressing them there must not announce a phantom move.
    if (to < 0 || to >= photos.length) return
    onMove(from, to)
    setAnnouncement(`Memory ${from + 1} moved to position ${to + 1}.`)
  }

  const uploadErrors = uploadMessages.filter((message) => message !== HEIC_NOTE)
  const uploadNotes = [...new Set(uploadMessages.filter((message) => message === HEIC_NOTE))]

  return (
    <div className="flex flex-col gap-6">
      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-atelier border border-crimson/30 bg-crimson/[0.04] px-4 py-3 font-sans text-sm text-crimson"
        >
          {uploadErrors.map((message, idx) => (
            <p key={idx}>{message}</p>
          ))}
        </div>
      )}

      {uploadNotes.length > 0 && (
        <p role="status" className="font-sans text-caption italic text-atelier-ink-soft">
          {uploadNotes.join(' ')}
        </p>
      )}

      {photos.length < MAX_PHOTOS && (
        <div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group flex min-h-11 w-full flex-col items-center justify-center gap-3 rounded-atelier border border-dashed border-atelier-hairline-strong bg-atelier-paper/60 px-6 py-10 text-center transition-colors hover:border-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
          >
            <span
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-atelier-hairline-strong text-crimson transition-colors group-hover:border-crimson"
            >
              <Plus className="h-5 w-5" />
            </span>
            <span className="font-script text-2xl text-crimson">Add a memory...</span>
            <span className="font-sans text-caption text-atelier-ink-soft">
              JPEG, PNG, WebP or HEIC. Up to {MAX_PHOTOS} photos, 8MB each.
            </span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            multiple
            aria-label="Choose photos to upload"
            className="hidden"
          />
        </div>
      )}

      {photos.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-sans text-caption text-atelier-ink-soft">
              Drag a photo to reorder it, or use the arrow buttons.
            </p>
            <p className="shrink-0 font-sans text-[0.6875rem] tracking-[0.18em] uppercase text-atelier-ink-faint">
              {photos.length} of {MAX_PHOTOS}
            </p>
          </div>
          <p role="status" className="sr-only">
            {announcement}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {photos.map((photo, idx) => {
              const isFirst = idx === 0
              const isLast = idx === photos.length - 1
              return (
                <li
                  key={photo.previewUrl}
                  draggable
                  onDragStart={(e) => onDragStart(e, idx)}
                  onDragOver={onDragOver}
                  onDrop={(e) => onDrop(e, idx)}
                  className="flex cursor-grab flex-col rounded-atelier border border-atelier-hairline bg-atelier-paper p-2.5 transition-colors hover:border-atelier-hairline-strong active:cursor-grabbing"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-sm border border-atelier-hairline bg-cream-dark">
                    <img
                      src={photo.previewUrl}
                      alt={`Memory ${idx + 1} preview`}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <p className="mt-2 text-center font-sans text-[0.625rem] font-medium tracking-[0.18em] text-atelier-ink-soft uppercase">
                    Memory {String(idx + 1).padStart(2, '0')}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, idx - 1)}
                      aria-disabled={isFirst || undefined}
                      aria-label={`Move memory ${idx + 1} up`}
                      className={ACTION_BUTTON}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, idx + 1)}
                      aria-disabled={isLast || undefined}
                      aria-label={`Move memory ${idx + 1} down`}
                      className={ACTION_BUTTON}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(idx)}
                      aria-label={`Remove memory ${idx + 1}`}
                      className={`${ACTION_BUTTON} hover:bg-crimson/[0.06]`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
