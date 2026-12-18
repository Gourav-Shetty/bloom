import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { BUCKET, generateUUID, supabase } from '../../lib/supabase'
import { DEFAULT_SPOTIFY_LINK } from './presets'
import { createGift, getTrackId, type CreatedGift } from './create-gift'
import { validateStepFields, type ComposeDraft, type ComposePhoto, type FieldErrors } from './validation'
import { Wizard } from './Wizard'
import StepNames from './steps/StepNames'
import StepBouquet from './steps/StepBouquet'
import StepLetter from './steps/StepLetter'
import StepSoundtrack from './steps/StepSoundtrack'
import StepPhotos from './steps/StepPhotos'
import StepTheme from './steps/StepTheme'
import StepDone from './steps/StepDone'

/** The compose wizard proper has six steps; step seven is the success screen. */
const TOTAL_STEPS = 6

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
    <div
      className="min-h-screen py-12 px-4 flex flex-col items-center justify-center relative overflow-hidden select-none bg-cover bg-center"
      style={{ backgroundImage: 'linear-gradient(rgba(242, 234, 217, 0.78), rgba(242, 234, 217, 0.68)), url(/assets/wallpaper.webp)' }}
    >

      {/* Corner decorative flowers (watercolor tulips - her favorite!) */}
      <img
        src="/assets/tulips.webp"
        alt="watercolor tulips bottom left"
        className="absolute bottom-[-8%] left-[-8%] w-72 h-72 object-contain opacity-45 pointer-events-none select-none rotate-[20deg] -z-10"
      />
      <img
        src="/assets/tulips.webp"
        alt="watercolor tulips top right"
        className="absolute top-[-8%] right-[-8%] w-72 h-72 object-contain opacity-45 pointer-events-none select-none rotate-[-160deg] -z-10"
      />

      {/* Taped-on stickers peeking from behind the form card */}
      <img
        src="/assets/cat.webp"
        alt="Cat sticker decoration"
        className="absolute bottom-[20px] left-[-35px] w-24 h-24 object-contain rotate-[-12deg] z-20 drop-shadow-md pointer-events-none select-none hidden md:block"
      />
      <img
        src="/assets/teddy_bear.webp"
        alt="Teddy bear decoration"
        className="absolute top-[-40px] right-[-30px] w-26 h-26 object-contain rotate-[15deg] z-0 drop-shadow-md pointer-events-none select-none hidden md:block"
      />

      {/* Main card styled as clipboard/parchment scrapbook page, slightly rotated */}
      <div className="w-full max-w-2xl bg-parchment rounded-xs shadow-2xl border border-tan/30 p-8 md:p-10 relative z-10 rotate-[-0.8deg] select-none">

        {/* Large corner washi tapes holding the page down */}
        <div
          className="absolute -top-4 -left-6 w-28 h-7 bg-rose-200/50 rotate-[-15deg] shadow-xs z-30 pointer-events-none select-none border-l border-r border-dashed border-white/40"
          style={{ clipPath: 'polygon(0% 12%, 4% 0%, 96% 0%, 100% 12%, 98% 88%, 100% 100%, 0% 100%, 2% 88%)' }}
        />
        <div
          className="absolute -top-4 -right-6 w-28 h-7 bg-sage-light/40 rotate-[22deg] shadow-xs z-30 pointer-events-none select-none border-l border-r border-dashed border-white/40"
          style={{ clipPath: 'polygon(0% 12%, 4% 0%, 96% 0%, 100% 12%, 98% 88%, 100% 100%, 0% 100%, 2% 88%)' }}
        />

        {/* Scattered romantic details */}
        <div className="absolute top-6 left-6 text-[#C48F97] opacity-25 text-lg select-none pointer-events-none">✦</div>
        <div className="absolute top-24 right-8 text-[#C48F97] opacity-20 text-xl select-none pointer-events-none">♥</div>
        <div className="absolute bottom-24 left-6 text-[#C48F97] opacity-25 text-lg select-none pointer-events-none">✿</div>
        <div className="absolute bottom-8 right-12 text-[#C48F97] opacity-15 text-lg select-none pointer-events-none">✦</div>

        {step <= TOTAL_STEPS && (
          <div>
            <div className="text-center mb-8 relative">
              <h1 className="font-serif text-4xl md:text-5xl text-[#6B0F1A] font-bold tracking-widest flex items-center justify-center gap-2">
                BLOOM
              </h1>
              <p className="text-[#C48F97] font-script text-lg mt-1 italic font-semibold tracking-wide">
                for the one who makes everything bloom
              </p>
              <p className="text-stone-500 font-script text-2xl mt-3 tracking-wide">
                Compose a secret digital memory collage
              </p>
            </div>

            <Wizard
              step={step}
              totalSteps={TOTAL_STEPS}
              onStepChange={handleStepChange}
              busy={loading}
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
                  className="mt-6 rounded-lg border border-red-300 bg-red-50/70 px-4 py-3 font-sans text-sm text-red-800"
                >
                  {submitError}
                </p>
              )}
            </Wizard>
          </div>
        )}

        {step === TOTAL_STEPS + 1 && (
          <StepDone
            shareLink={result?.shareLink ?? ''}
            manageLink={result?.manageLink ?? ''}
            recipientName={recipientName}
            onRestart={restart}
          />
        )}
      </div>
    </div>
  )
}
