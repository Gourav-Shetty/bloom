import { useState } from 'react'
import type { ChangeEvent, DragEvent, RefObject } from 'react'
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Trash2 } from 'lucide-react'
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

const PHOTO_ROTATIONS = [
  'rotate-[-3deg]',
  'rotate-[2deg]',
  'rotate-[-1.5deg]',
  'rotate-[3deg]',
  'rotate-[-2deg]',
  'rotate-[1deg]',
]

const ACTION_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson aria-disabled:cursor-not-allowed aria-disabled:opacity-30 aria-disabled:hover:bg-transparent'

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
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <ImageIcon className="w-5 h-5 text-[#6B0F1A]" aria-hidden="true" /> Step 5: Upload Photos
        (1–{MAX_PHOTOS})
      </h2>

      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-[#6B0F1A]/30 bg-rose-50/60 px-4 py-3 text-sm text-[#6B0F1A] space-y-1"
        >
          {uploadErrors.map((message, idx) => (
            <p key={idx}>{message}</p>
          ))}
        </div>
      )}

      {uploadNotes.length > 0 && (
        <p role="status" className="text-xs italic text-stone-500">
          {uploadNotes.join(' ')}
        </p>
      )}

      {photos.length < MAX_PHOTOS && (
        <div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D4A0A0] bg-white/40 p-8 text-center shadow-inner transition-all hover:border-crimson hover:bg-rose-50/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
          >
            <Plus className="h-8 w-8 text-[#D4A0A0]" aria-hidden="true" />
            <span className="font-script text-2xl text-[#6B0F1A]">Add a memory...</span>
            <span className="text-xs text-stone-500">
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
        <div>
          <p className="text-xs text-stone-500">
            Drag a photo to reorder it, or use the arrow buttons.
          </p>
          <p role="status" className="sr-only">
            {announcement}
          </p>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-4">
            {photos.map((photo, idx) => {
              const rotationClass = PHOTO_ROTATIONS[idx % PHOTO_ROTATIONS.length]
              const isFirst = idx === 0
              const isLast = idx === photos.length - 1
              return (
                <li
                  key={photo.previewUrl}
                  draggable
                  onDragStart={(e) => onDragStart(e, idx)}
                  onDragOver={onDragOver}
                  onDrop={(e) => onDrop(e, idx)}
                  className={`bg-white border border-stone-200 p-3 relative shadow-md cursor-grab active:cursor-grabbing hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ${rotationClass}`}
                >
                  <div className="aspect-square w-full overflow-hidden border border-stone-100">
                    <img
                      src={photo.previewUrl}
                      alt={`Memory ${idx + 1} preview`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <p className="mt-2 text-center text-[#6B0F1A] font-script text-lg">
                    Memory #{idx + 1}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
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
                      className={`${ACTION_BUTTON} hover:bg-red-50 hover:text-red-600`}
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
