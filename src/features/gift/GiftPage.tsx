import { useCallback, useEffect, useReducer, useState } from 'react'
import { useParams } from 'react-router-dom'
import { gsap } from 'gsap'
import { Eye } from 'lucide-react'
import { BUCKET, generateUUID, supabase } from '../../lib/supabase'
import type { GiftPhoto, GiftPrivate, GiftPublic } from '../../lib/supabase'
import { giftReducer, initialGiftState, type GiftEvent } from './gift-machine'
import { verifyGiftPin } from './gift-data'
import TouchSparkles from './components/TouchSparkles'
import PinPad from './components/PinPad'
import LoadingStage from './components/stages/LoadingStage'
import CountdownStage from './components/stages/CountdownStage'
import BouquetStage from './components/stages/BouquetStage'
import EnvelopeStage from './components/stages/EnvelopeStage'
import CollageStage from './components/stages/CollageStage'

/** Lockout length used when the RPC omits retry_after_seconds (matches the server rule). */
const DEFAULT_LOCKOUT_SECONDS = 15 * 60

function formatLockTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

interface GiftPageProps {
  preview?: boolean
}

export default function GiftPage({ preview = false }: GiftPageProps) {
  const { id } = useParams()

  const [giftState, dispatch] = useReducer(giftReducer, initialGiftState)
  const stage = giftState.stage

  const [giftPublic, setGiftPublic] = useState<GiftPublic | null>(null)
  const [giftPrivate, setGiftPrivate] = useState<GiftPrivate | null>(null)
  const [photos, setPhotos] = useState<GiftPhoto[]>([])

  // Pin entry states
  const [pin, setPin] = useState('')
  const [pinShake, setPinShake] = useState(false)
  const [pinErrorMsg, setPinErrorMsg] = useState('')
  const [verifying, setVerifying] = useState(false)
  // Seconds left before the lockout lifts; 0 means input is allowed.
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0)

  // Preview panel overrides
  const [bypassPin, setBypassPin] = useState(false)

  // Analytics/metrics states & trackers
  const [scratchedPhotos, setScratchedPhotos] = useState<Set<number>>(new Set())

  // Fade the current stage out, then let the machine move to the next one.
  const transitionTo = (event: GiftEvent) => {
    gsap.to('.stage-fade-target', {
      opacity: 0,
      scale: 0.96,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => dispatch(event),
    })
  }

  // Ticks the lockout message down to zero.
  useEffect(() => {
    if (lockSecondsLeft <= 0) return
    const timer = setTimeout(() => setLockSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearTimeout(timer)
  }, [lockSecondsLeft])

  // Fetch initial public data (names, schedule, theme)
  useEffect(() => {
    async function loadPublicData() {
      let giftId = id
      if (preview && !id) {
        const mockGifts = JSON.parse(localStorage.getItem('bloom_gifts') || '{}') as Record<string, Record<string, unknown>>
        giftId = Object.keys(mockGifts)[0]

        if (!giftId) {
          const demoId = generateUUID()
          const demoGift: Record<string, unknown> = {
            id: demoId,
            sender_name: 'Romeo',
            recipient_name: 'Juliet',
            monogram: 'R+J',
            salt: 'demosalt',
            pin_hash: 'demohash',
            message: 'My dearest Juliet,\n\nYou are my sun, my stars, and my horizon. Every moment spent with you is like a beautiful dream. Scratch the photos below to see our favorite memories.\n\nYours forever,\nRomeo',
            bouquet_style: 'blushing-roses',
            sticker_theme: 'red-valentine',
            spotify_track_id: '7n3BVENCi9odYvNeFwcmCv', // Hardcoded requested test track ID
            scheduled_for: null,
          }
          mockGifts[demoId] = demoGift
          localStorage.setItem('bloom_gifts', JSON.stringify(mockGifts))
          giftId = demoId
        }

        // Preview is a dev-only mock flow with no gift_public view; the mock's
        // source of truth is the same localStorage record read above.
        const previewGift = mockGifts[giftId] as unknown as GiftPublic
        setGiftPublic(previewGift)
        dispatch({ type: 'LOADED', scheduledFor: previewGift.scheduled_for ?? null })
        return
      }

      if (!giftId) {
        alert('Invalid gift ID. Create a memory first!')
        dispatch({ type: 'JUMP', stage: 'loading' })
        return
      }

      try {
        // The public view is the only anon-readable surface after the RLS
        // lockdown; it never exposes the salt, the hash or the message.
        const { data, error } = await supabase
          .from('gift_public')
          .select('id, sender_name, recipient_name, scheduled_for, bouquet_style, sticker_theme')
          .eq('id', giftId)
          .single()

        if (error) throw error

        const gift = data as GiftPublic
        setGiftPublic(gift)

        // Machine decides between the countdown lock and the PIN screen.
        dispatch({ type: 'LOADED', scheduledFor: gift.scheduled_for })
      } catch (err) {
        console.error(err)
        alert('Could not find this secret gift code.')
      }
    }
    loadPublicData()
  }, [id, preview])

  useEffect(() => {
    gsap.fromTo('.stage-fade-target',
      { opacity: 0, scale: 0.98 },
      { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }
    )
  }, [stage])

  const handleUnlock = useCallback(() => {
    dispatch({ type: 'UNLOCKED' })
  }, [])

  const locked = lockSecondsLeft > 0

  // Numeric passcode keypad functions
  const handleKeyClick = (num: number) => {
    if (locked || verifying) return
    if (pin.length < 4) {
      setPin(prev => prev + num)
    }
  }

  const handleDelete = () => {
    if (locked || verifying) return
    setPin(prev => prev.slice(0, -1))
  }

  const verifyPin = async () => {
    if (verifying) return
    const giftId = giftPublic?.id || id
    if (!giftId) return

    setVerifying(true)
    setPinErrorMsg('')
    try {
      // Hashing, attempt logging and lockout all happen in the RPC; the client
      // only sends the raw PIN and maps the result.
      const result = await verifyGiftPin(supabase, giftId, pin)

      if (result.ok) {
        setGiftPrivate(result.gift)

        const signedPhotos = await Promise.all(result.photos.map(async (photo) => {
          const { data: urlData } = await supabase.storage
            .from(BUCKET)
            .createSignedUrl(photo.storage_path, 600) // 10 min expiry
          return {
            ...photo,
            gift_id: result.gift.id,
            signedUrl: urlData?.signedUrl,
          }
        }))
        setPhotos(signedPhotos)

        transitionTo({ type: 'PIN_OK' })
        return
      }

      setPinShake(true)
      setPin('')
      if (result.code === 'LOCKED') {
        setLockSecondsLeft(result.retryAfterSeconds ?? DEFAULT_LOCKOUT_SECONDS)
      } else {
        setPinErrorMsg('Incorrect PIN. Please try again.')
      }
      setTimeout(() => setPinShake(false), 500)
    } finally {
      setVerifying(false)
    }
  }

  useEffect(() => {
    if (pin.length === 4) {
      verifyPin()
    }
  }, [pin])

  const loadBypassContent = async () => {
    const giftId = giftPublic?.id || id
    try {
      const { data } = await supabase
        .from('gifts')
        .select('*')
        .eq('id', giftId)
        .single()

      setGiftPrivate(data as GiftPrivate)

      // Load Photos
      const { data: photoData } = await supabase
        .from('photos')
        .select('*')
        .eq('gift_id', giftId)
        .order('order_index', { ascending: true })

      if (photoData) {
        const signedPhotos = await Promise.all((photoData as GiftPhoto[]).map(async (p) => {
          const { data: urlData } = await supabase.storage
            .from(BUCKET)
            .createSignedUrl(p.storage_path, 600)
          return {
            ...p,
            signedUrl: urlData?.signedUrl,
          }
        }))
        setPhotos(signedPhotos)
      }
      transitionTo({ type: 'JUMP', stage: 'collage' }) // Jump straight to collage
    } catch (e) {
      console.error(e)
    }
  }

  // Auto bypass PIN lock in preview mode if bypass is clicked
  useEffect(() => {
    if (bypassPin && giftPublic) {
      loadBypassContent()
    }
  }, [bypassPin, giftPublic])

  const handlePhotoScratch = async (photoIndex: number) => {
    if (scratchedPhotos.has(photoIndex)) return
    const nextSet = new Set(scratchedPhotos).add(photoIndex)
    setScratchedPhotos(nextSet)

    const giftId = giftPrivate?.id || id
    const scratchCount = nextSet.size

    try {
      const updates: { photos_scratched_count: number; reveal_completed_at?: string } = {
        photos_scratched_count: scratchCount,
      }
      if (scratchCount === photos.length && photos.length > 0) {
        updates.reveal_completed_at = new Date().toISOString()
      }

      await supabase
        .from('gifts')
        .update(updates)
        .eq('id', giftId)

      setGiftPrivate(prev => (prev ? { ...prev, ...updates } : prev))
    } catch (e) {
      console.warn('Failed to update scratch metrics:', e)
    }
  }

  const handleAudioPlay = async () => {
    if (giftPrivate && !giftPrivate.music_played_at) {
      const now = new Date().toISOString()
      const giftId = giftPrivate.id
      try {
        await supabase
          .from('gifts')
          .update({ music_played_at: now })
          .eq('id', giftId)
        setGiftPrivate(prev => (prev ? { ...prev, music_played_at: now } : prev))
      } catch (e) {
        console.warn('Failed to record music play metric:', e)
      }
    }
  }

  const handleReplay = async () => {
    setPin('')
    dispatch({ type: 'JUMP', stage: 'loading' })
    setBypassPin(false)

    // Increment replay count in DB
    const giftId = giftPublic?.id || id
    try {
      const nextReplayCount = (giftPrivate?.replay_count || 0) + 1
      await supabase
        .from('gifts')
        .update({ replay_count: nextReplayCount })
        .eq('id', giftId)
      if (giftPrivate) {
        setGiftPrivate(prev => (prev ? { ...prev, replay_count: nextReplayCount } : prev))
      }
    } catch (e) {
      console.warn('Failed to increment replay count:', e)
    }

    setTimeout(() => {
      dispatch({ type: 'REPLAY' })
    }, 1500)
  }

  const lockoutMessage = locked
    ? `Too many attempts. Try again in ${formatLockTime(lockSecondsLeft)}.`
    : ''

  return (
    <div className={`min-h-screen relative flex flex-col justify-between overflow-x-hidden select-none font-sans ${stage === 'collage' ? 'gift-canvas' : 'bg-cream-light'}`}>
      {/* Immersive touch particle sparkle trail */}
      <TouchSparkles />

      {/* Dev Preview Mode Watermark Header */}
      {preview && (
        <div className="w-full bg-crimson-dark text-white px-4 py-2 flex items-center justify-between z-50 shadow-lg font-sans text-xs md:text-sm">
          <div className="flex items-center gap-1.5 font-semibold">
            <Eye className="w-4 h-4 text-tan-light" />
            PREVIEW MODE
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setBypassPin(false); transitionTo({ type: 'JUMP', stage: 'lock' }) }}
              className={`px-3 py-1 rounded-sm transition-colors ${!bypassPin && stage !== 'collage' ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Lock Pad (Full Flow)
            </button>
            <button
              onClick={() => setBypassPin(true)}
              className={`px-3 py-1 rounded-sm transition-colors ${bypassPin || stage === 'collage' ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Bypass PIN (Jump to collage)
            </button>
          </div>
        </div>
      )}

      {/* Main stage screen */}
      <div className={`grow flex items-center justify-center relative min-h-[500px] ${stage === 'collage' ? '' : 'p-4'}`}>

        {/* Stage 1: Loading Wreath Spinner */}
        {stage === 'loading' && <LoadingStage />}

        {/* Stage 2: Scheduled Countdown Lock Screen */}
        {stage === 'countdown' && (
          <CountdownStage
            scheduledFor={giftPublic?.scheduled_for ?? null}
            onUnlock={handleUnlock}
          />
        )}

        {/* Stage 3: PIN Lock Screen passcode keypad */}
        {stage === 'lock' && (
          <PinPad
            pin={pin}
            shake={pinShake}
            errorMessage={lockoutMessage || pinErrorMsg}
            disabled={locked || verifying}
            recipientName={giftPublic?.recipient_name}
            senderName={giftPublic?.sender_name}
            onKey={handleKeyClick}
            onDelete={handleDelete}
          />
        )}

        {/* Stage 4: Bouquet Reveal */}
        {stage === 'bouquet' && (
          <BouquetStage
            bouquetStyle={giftPublic?.bouquet_style}
            onNext={() => transitionTo({ type: 'NEXT' })}
          />
        )}

        {/* Stage 5: Tap to Open Envelope (Wax Seal Stamp) */}
        {stage === 'envelope' && (
          <EnvelopeStage
            monogram={giftPrivate?.monogram || 'W'}
            onOpen={() => { setTimeout(() => transitionTo({ type: 'NEXT' }), 1800) }}
          />
        )}

        {/* Stage 6: Main Gift Collage Page */}
        {stage === 'collage' && (
          <CollageStage
            giftPrivate={giftPrivate}
            photos={photos}
            onPhotoScratch={handlePhotoScratch}
            onReplay={handleReplay}
            onAudioPlay={handleAudioPlay}
          />
        )}
      </div>
    </div>
  )
}
