import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { BUCKET, generateUUID, supabase } from '../../lib/supabase'
import { DEFAULT_SPOTIFY_LINK } from './presets'
import { createGift, getTrackId, type CreatedGift } from './create-gift'
import { validateStepFields, type ComposeDraft, type ComposePhoto, type FieldErrors } from './validation'
import { Wizard } from './Wizard'
import { SplitText } from '../../ui/bits'
import StepNames from './steps/StepNames'
import StepBouquet from './steps/StepBouquet'
import StepLetter from './steps/StepLetter'
import StepSoundtrack from './steps/StepSoundtrack'
import StepPhotos from './steps/StepPhotos'
import StepTheme from './steps/StepTheme'
import StepDone from './steps/StepDone'

/** The compose wizard proper has six steps; step seven is the success screen. */
const TOTAL_STEPS = 6

/** The progress thread's short labels, one per step. */
const STEP_LABELS = ['Names', 'Bouquet', 'Letter', 'Song', 'Photos', 'Theme']

/** Each step's headline and quiet subtitle, one per step. */
const STEP_META: Array<{ title: string; subtitle: string }> = [
  { title: 'Her name.', subtitle: 'And the words only you two use.' },
  { title: 'Her bouquet.', subtitle: 'The flowers she opens first.' },
  { title: 'Your letter.', subtitle: "Take your time. She'll read it more than once." },
  { title: 'Your song.', subtitle: 'The one that says it for you.' },
  { title: 'Your moments.', subtitle: "The pictures she'll linger on." },
  { title: 'The mood.', subtitle: 'How her little world will feel.' },
]

/** What the success screen needs after the gift and its photos are stored. */
interface ComposeResult extends CreatedGift {
  shareLink: string
  manageLink: string
}

export default function ComposePage() {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ComposeResult | null>(null)

  // Inline validation: one message per field, keyed by the field's input id.
  const [errors, setErrors] = useState<FieldErrors>({})
  // Submission failures have no field to sit under; they show above the rail.
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Form States
  const [senderName, setSenderName] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [monogram, setMonogram] = useState('')
  const [pin, setPin] = useState('')
  const [scheduledFor, setScheduledFor] = useState('')
  const [bouquetStyle, setBouquetStyle] = useState('spring-tulips')
  const [message, setMessage] = useState('')

  // Spotify URL input. Prepopulate with the requested hardcoded test track.
  const [spotifyLink, setSpotifyLink] = useState(DEFAULT_SPOTIFY_LINK)

  const [photos, setPhotos] = useState<ComposePhoto[]>([]) // Array of { file, previewUrl, orderIndex }
  const [stickerTheme, setStickerTheme] = useState('red-valentine')

  const fileInputRef = useRef<HTMLInputElement>(null)

  const currentTrackId = getTrackId(spotifyLink)

  const draft: ComposeDraft = {
    senderName,
    recipientName,
    monogram,
    pin,
    message,
    bouquetStyle,
    stickerTheme,
    spotifyLink,
    scheduledFor,
    photos,
  }

  // Navigation handlers. The wizard only asks to move; this page decides
  // whether the current step is valid enough to leave it.
  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleStepChange = (next: number) => {
    if (next < 1) return
    setSubmitError(null)

    if (next > step) {
      const stepErrors = validateStepFields(step, draft)
      setErrors(stepErrors)
      if (Object.keys(stepErrors).length > 0) {
        // Focus the first offending input in reading order so its alert is
        // announced in context. Field ids double as the error keys.
        const firstInvalid = Array.from(
          document.querySelectorAll<HTMLElement>('input[id], textarea[id], select[id]'),
        ).find((element) => stepErrors[element.id])
        firstInvalid?.focus()
        return
      }
    } else {
      setErrors({})
    }
    setSubmitError(null)

    // Past the last step means "submit": generate the gift instead of moving.
    if (next > TOTAL_STEPS) {
      void handleGenerateGift()
      return
    }
    setStep(next)
  }

  const restart = () => {
    setStep(1)
    setErrors({})
    setSubmitError(null)
    setPhotos([])
    setResult(null)
    setMessage('')
    setPin('')
    setSenderName('')
    setRecipientName('')
    setMonogram('')
    setSpotifyLink(DEFAULT_SPOTIFY_LINK)
  }

  // Photo Uploader Logic (StepPhotos validates size/type/count before this runs)
  const handlePhotoUpload = (files: File[]) => {
    const newPhotos = files.map((file, idx) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      orderIndex: photos.length + idx,
    }))

    setPhotos(prev => [...prev, ...newPhotos])
  }

  const removePhoto = (idx: number) => {
    const updated = [...photos]
    URL.revokeObjectURL(updated[idx].previewUrl)
    updated.splice(idx, 1)
    const reordered = updated.map((p, i) => ({ ...p, orderIndex: i }))
    setPhotos(reordered)
  }

  // One reorder path for drag-and-drop and the keyboard move buttons.
  const movePhoto = (from: number, to: number) => {
    if (from === to || to < 0 || to >= photos.length) return
    const reordered = [...photos]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    setPhotos(reordered.map((p, i) => ({ ...p, orderIndex: i })))
  }

  // Drag-and-Drop photo order
  const handleDragStart = (e: DragEvent<HTMLElement>, index: number) => {
    e.dataTransfer.setData('text/plain', String(index))
  }

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
  }

  const handleDrop = (e: DragEvent<HTMLElement>, targetIndex: number) => {
    const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10)
    if (Number.isNaN(sourceIndex)) return
    movePhoto(sourceIndex, targetIndex)
  }

  // Create Gift Handler: the RPC owns the salt, PIN hash and manage token.
  const handleGenerateGift = async () => {
    if (loading) return
    setLoading(true)
    setSubmitError(null)
    try {
      const { giftId, manageToken } = await createGift(supabase, draft)

      // Upload photos to Storage, then register each one through its RPC.
      for (const p of photos) {
        const fileExt = p.file.name.split('.').pop()
        const path = `${giftId}/${generateUUID()}.${fileExt}`

        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, p.file)
        if (uploadError) throw uploadError

        const { error: photoDbError } = await supabase.rpc('add_gift_photo', {
          p_gift_id: giftId,
          p_manage_token: manageToken,
          p_path: path,
          p_order: p.orderIndex,
        })
        if (photoDbError) throw photoDbError
      }

      // Success: the manage token stays in state for the success screen.
      setResult({
        giftId,
        manageToken,
        shareLink: `${window.location.origin}/g/${giftId}`,
        manageLink: `${window.location.origin}/manage/${giftId}/${manageToken}`,
      })
      setStep(TOTAL_STEPS + 1) // Completed Step
    } catch (err) {
      console.error(err)
      setSubmitError(
        'Could not generate your gift: ' + (err instanceof Error ? err.message : String(err)),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full bg-atelier-paper bg-atelier-dots font-sans text-atelier-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-[600px] flex-col px-5 py-10 sm:px-8 sm:py-14">
        {step <= TOTAL_STEPS && (
          <header className="mb-12 text-center">
            <h1 className="font-serif text-4xl tracking-[0.16em] text-crimson">
              <SplitText text="BLOOM" />
            </h1>
            <p className="mt-2 font-serif text-sm italic text-crimson">
              for the one who makes everything bloom
            </p>
          </header>
        )}

        <main>
          {step <= TOTAL_STEPS && (
            <Wizard
              step={step}
              totalSteps={TOTAL_STEPS}
              onStepChange={handleStepChange}
              busy={loading}
              labels={STEP_LABELS}
              title={STEP_META[step - 1].title}
              subtitle={STEP_META[step - 1].subtitle}
            >
              {step === 1 && (
                <StepNames
                  senderName={senderName}
                  recipientName={recipientName}
                  monogram={monogram}
                  pin={pin}
                  scheduledFor={scheduledFor}
                  errors={errors}
                  onSenderNameChange={(value) => { setSenderName(value); clearError('senderName') }}
                  onRecipientNameChange={(value) => { setRecipientName(value); clearError('recipientName') }}
                  onMonogramChange={(value) => { setMonogram(value); clearError('monogram') }}
                  onPinChange={(value) => { setPin(value); clearError('pin') }}
                  onScheduledForChange={setScheduledFor}
                />
              )}

              {step === 2 && (
                <StepBouquet bouquetStyle={bouquetStyle} onBouquetStyleChange={setBouquetStyle} />
              )}

              {step === 3 && (
                <StepLetter
                  monogram={monogram}
                  message={message}
                  errors={errors}
                  onMessageChange={(value) => { setMessage(value); clearError('message') }}
                />
              )}

              {step === 4 && (
                <StepSoundtrack
                  spotifyLink={spotifyLink}
                  trackId={currentTrackId}
                  errors={errors}
                  onSpotifyLinkChange={(value) => {
                    setSpotifyLink(value)
                    clearError('spotifyLink')
                  }}
                />
              )}

              {step === 5 && (
                <StepPhotos
                  photos={photos}
                  fileInputRef={fileInputRef}
                  onUpload={handlePhotoUpload}
                  onRemove={removePhoto}
                  onMove={movePhoto}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                />
              )}

              {step === 6 && (
                <StepTheme stickerTheme={stickerTheme} onStickerThemeChange={setStickerTheme} />
              )}

              {submitError && (
                <p
                  role="alert"
                  className="rounded-atelier border border-red-300 bg-red-50/70 px-4 py-3 font-sans text-sm text-red-800"
                >
                  {submitError}
                </p>
              )}
            </Wizard>
          )}

          {step === TOTAL_STEPS + 1 && (
            <StepDone
              shareLink={result?.shareLink ?? ''}
              manageLink={result?.manageLink ?? ''}
              recipientName={recipientName}
              onRestart={restart}
            />
          )}
        </main>
      </div>
    </div>
  )
}
