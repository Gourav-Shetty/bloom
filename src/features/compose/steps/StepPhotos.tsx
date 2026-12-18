import { useState } from 'react'
import type { ChangeEvent, DragEvent, RefObject } from 'react'
import { Grid, Image as ImageIcon, Plus, Trash2 } from 'lucide-react'
import { HEIC_NOTE, normalizePhotoFile, validatePhotoFiles } from '../../../lib/file-validation'
import type { ComposePhoto } from '../validation'

interface StepPhotosProps {
  photos: ComposePhoto[]
  fileInputRef: RefObject<HTMLInputElement | null>
  onUpload: (files: File[]) => void
  onRemove: (index: number) => void
  onDragStart: (e: DragEvent<HTMLDivElement>, index: number) => void
  onDragOver: (e: DragEvent<HTMLDivElement>) => void
  onDrop: (e: DragEvent<HTMLDivElement>, targetIndex: number) => void
}

const PHOTO_ROTATIONS = [
  'rotate-[-3deg]',
  'rotate-[2deg]',
  'rotate-[-1.5deg]',
  'rotate-[3deg]',
  'rotate-[-2deg]',
  'rotate-[1deg]',
]

// Step 5: upload one to six photos and drag them into order.
export default function StepPhotos({
  photos,
  fileInputRef,
  onUpload,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
}: StepPhotosProps) {
  const [uploadMessages, setUploadMessages] = useState<string[]>([])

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

  const uploadErrors = uploadMessages.filter((message) => message !== HEIC_NOTE)
  const uploadNotes = [...new Set(uploadMessages.filter((message) => message === HEIC_NOTE))]

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <ImageIcon className="w-5 h-5 text-[#6B0F1A]" /> Step 5: Upload Photos (1–6)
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

      {photos.length < 6 && (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#D4A0A0] bg-white/40 rounded-xl p-8 text-center cursor-pointer hover:border-crimson hover:bg-rose-50/10 transition-all flex flex-col items-center justify-center gap-2 shadow-inner"
        >
          <Plus className="w-8 h-8 text-[#D4A0A0]" />
          <span className="font-script text-2xl text-[#6B0F1A]">Add a memory...</span>
          <span className="text-xs text-stone-400">Drag to reorder once uploaded. Max 6 files.</span>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            multiple
            className="hidden"
          />
        </div>
      )}

      {photos.length > 0 && (
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-4">
            {photos.map((photo, idx) => {
              const rotationClass = PHOTO_ROTATIONS[idx % PHOTO_ROTATIONS.length]
              return (
                <div
                  key={idx}
                  draggable
                  onDragStart={(e) => onDragStart(e, idx)}
                  onDragOver={onDragOver}
                  onDrop={(e) => onDrop(e, idx)}
                  className={`bg-white border border-stone-200 p-3 pb-9 relative shadow-md group cursor-grab active:cursor-grabbing hover:shadow-xl hover:scale-105 hover:-translate-y-1 transition-all duration-300 ${rotationClass}`}
                >
                  <div className="aspect-square w-full overflow-hidden border border-stone-100">
                    <img src={photo.previewUrl} alt={`Memory ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>

                  <div className="absolute top-4 left-4 bg-black/60 text-white p-1 rounded-sm backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity">
                    <Grid className="w-3.5 h-3.5" />
                  </div>

                  <button
                    onClick={(e) => { e.stopPropagation(); onRemove(idx) }}
                    className="absolute top-4 right-4 bg-red-500 text-white p-1.5 rounded-full shadow-sm hover:bg-red-650 transition-colors opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="absolute bottom-2 left-0 right-0 text-center text-[#6B0F1A] font-script text-lg">
                    Memory #{idx + 1}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
