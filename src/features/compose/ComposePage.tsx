import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { ChevronLeft, ChevronRight, Flower2, Sparkles } from 'lucide-react'
import { BUCKET, generateSalt, generateUUID, sha256, supabase } from '../../lib/supabase'
import { DEFAULT_SPOTIFY_LINK, DEFAULT_SPOTIFY_TRACK_ID } from './presets'
import { validateStep, type ComposeDraft, type ComposePhoto } from './validation'
import StepNames from './steps/StepNames'
import StepBouquet from './steps/StepBouquet'
import StepLetter from './steps/StepLetter'
import StepSoundtrack from './steps/StepSoundtrack'
import StepPhotos from './steps/StepPhotos'
import StepTheme from './steps/StepTheme'
import StepDone from './steps/StepDone'

/** Kept verbatim from the pre-split page until the compose UI slice replaces alerts. */
const STEP_ONE_ALERT = 'Please fill out all fields in Step 1 (Monogram must be 2 characters, PIN must be 4 digits).'

/** Extract the Spotify track ID from a share link, falling back to the default track. */
function getTrackId(url: string): string {
  if (!url) return DEFAULT_SPOTIFY_TRACK_ID
  return url.split('/track/')[1]?.split('?')[0] || DEFAULT_SPOTIFY_TRACK_ID
}

export default function ComposePage() {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [shareLink, setShareLink] = useState('')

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

  // Navigation handlers
  const nextStep = () => {
    const errors = validateStep(step, draft)
    if (errors.length > 0) {
      // The wizard still reports through alert() until the compose UI slice.
      alert(step === 1 ? STEP_ONE_ALERT : errors[0])
      return
    }
    setStep(prev => Math.min(prev + 1, 6))
  }

  const prevStep = () => setStep(prev => Math.max(prev - 1, 1))

  const restart = () => {
    setStep(1)
    setPhotos([])
    setShareLink('')
    setMessage('')
    setPin('')
    setSenderName('')
    setRecipientName('')
    setMonogram('')
    setSpotifyLink(DEFAULT_SPOTIFY_LINK)
  }

  // Photo Uploader Logic
  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (photos.length + files.length > 6) {
      alert('You can upload a maximum of 6 photos.')
      return
    }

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

  // Drag-and-Drop photo order
  const handleDragStart = (e: DragEvent<HTMLDivElement>, index: number) => {
    e.dataTransfer.setData('text/plain', String(index))
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>, targetIndex: number) => {
    const sourceIndex = parseInt(e.dataTransfer.getData('text/plain'), 10)
    if (sourceIndex === targetIndex) return

    const reordered = [...photos]
    const [removed] = reordered.splice(sourceIndex, 1)
    reordered.splice(targetIndex, 0, removed)

    const updated = reordered.map((p, i) => ({ ...p, orderIndex: i }))
    setPhotos(updated)
  }

  // Create Gift Handler
  const handleGenerateGift = async () => {
    setLoading(true)
    try {
      const salt = generateSalt()
      const pinHash = await sha256(pin + salt)

      // Insert gift row
      const { data: giftData, error: giftError } = await supabase.from('gifts').insert({
        sender_name: senderName,
        recipient_name: recipientName,
        monogram: monogram.toUpperCase(),
        salt: salt,
        pin_hash: pinHash,
        message: message,
        bouquet_style: bouquetStyle,
        sticker_theme: stickerTheme,
        spotify_track_id: currentTrackId,
        scheduled_for: scheduledFor || null,
      }).select()

      if (giftError) throw giftError

      // Extract new gift ID
      const insertedGift = giftData as { id?: string } | { id?: string }[] | null
      const gift = Array.isArray(insertedGift) ? insertedGift[0] : insertedGift
      const storedGifts = supabase.isMock
        ? (JSON.parse(localStorage.getItem('bloom_gifts') || '{}') as Record<string, { id?: string }>)
        : {}
      const giftId = gift?.id || Object.values(storedGifts)[0]?.id

      if (!giftId) {
        throw new Error('Failed to retrieve generated Gift ID')
      }

      // Upload photos to Storage
      for (const p of photos) {
        const fileExt = p.file.name.split('.').pop()
        const path = `${giftId}/${generateUUID()}.${fileExt}`

        // Upload to bucket
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, p.file)
        if (uploadError) throw uploadError

        // Write row to photos table
        const { error: photoDbError } = await supabase.from('photos').insert({
          gift_id: giftId,
          storage_path: path,
          order_index: p.orderIndex,
        })
        if (photoDbError) throw photoDbError
      }

      // Success
      const origin = window.location.origin
      setShareLink(`${origin}/g/${giftId}`)
      setStep(7) // Completed Step
    } catch (err) {
      console.error(err)
      alert('Error generating your gift: ' + (err instanceof Error ? err.message : String(err)))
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

        {step <= 6 && (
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

            <div className="flex items-center justify-between mb-8 max-w-md mx-auto relative px-4">
              <div className="absolute h-0.5 bg-[#D4A0A0]/35 left-4 right-4 top-1/2 -translate-y-1/2 -z-10" />
              {[1, 2, 3, 4, 5, 6].map((idx) => {
                const isActive = step === idx
                const isCompleted = step > idx
                return (
                  <div
                    key={idx}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 bg-[#FDF8F4] border border-[#D4A0A0]/30 shadow-xs relative ${
                      isActive ? 'scale-115 ring-4 ring-rose-100/50' : ''
                    }`}
                  >
                    <Flower2
                      className={`w-6 h-6 transition-all duration-300 ${
                        isActive
                          ? 'text-pink-500 fill-pink-300 animate-pulse'
                          : isCompleted
                            ? 'text-[#6B0F1A] fill-[#6B0F1A]'
                            : 'text-[#D4A0A0]/40 fill-transparent'
                      }`}
                    />
                    <span className="absolute -bottom-5 text-[9px] font-sans font-bold text-stone-400 tracking-wider">
                      Step {idx}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <StepNames
            senderName={senderName}
            recipientName={recipientName}
            monogram={monogram}
            pin={pin}
            scheduledFor={scheduledFor}
            onSenderNameChange={setSenderName}
            onRecipientNameChange={setRecipientName}
            onMonogramChange={setMonogram}
            onPinChange={setPin}
            onScheduledForChange={setScheduledFor}
          />
        )}

        {step === 2 && (
          <StepBouquet bouquetStyle={bouquetStyle} onBouquetStyleChange={setBouquetStyle} />
        )}

        {step === 3 && (
          <StepLetter monogram={monogram} message={message} onMessageChange={setMessage} />
        )}

        {step === 4 && (
          <StepSoundtrack
            spotifyLink={spotifyLink}
            trackId={currentTrackId}
            onSpotifyLinkChange={setSpotifyLink}
          />
        )}

        {step === 5 && (
          <StepPhotos
            photos={photos}
            fileInputRef={fileInputRef}
            onUpload={handlePhotoUpload}
            onRemove={removePhoto}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          />
        )}

        {step === 6 && (
          <StepTheme stickerTheme={stickerTheme} onStickerThemeChange={setStickerTheme} />
        )}

        {step === 7 && (
          <StepDone shareLink={shareLink} recipientName={recipientName} onRestart={restart} />
        )}

        {step <= 6 && (
          <div className="flex items-center justify-between border-t-2 border-dashed border-[#D4A0A0]/20 pt-6 mt-8">
            <button
              onClick={prevStep}
              disabled={step === 1}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 ${
                step === 1
                  ? 'text-stone-300 cursor-not-allowed border border-stone-200/50 bg-stone-50/20'
                  : 'text-stone-700 hover:bg-stone-50 border-2 border-dashed border-[#D4A0A0] bg-white/70'
              }`}
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            {step < 6 ? (
              <button
                onClick={nextStep}
                className="bg-[#6B0F1A] hover:bg-[#8B1A27] text-white px-5 py-2.5 rounded-lg flex items-center gap-1.5 text-sm font-semibold shadow-md hover:shadow-lg hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleGenerateGift}
                disabled={loading}
                className="bg-[#728C69] hover:bg-[#4B5E43] text-white px-6 py-2.5 rounded-lg flex items-center gap-1.5 text-sm font-semibold shadow-md hover:shadow-lg disabled:opacity-50 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
              >
                {loading ? 'Locking in...' : 'Generate Collage'} <Sparkles className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
