import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { gsap } from 'gsap'
import { Eye } from 'lucide-react'
import { BUCKET, generateUUID, supabase } from '../../lib/supabase'
import type { GiftPhoto, GiftPrivate, GiftPublic } from '../../lib/supabase'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import { giftReducer, initialGiftState, type GiftEvent } from './gift-machine'
import { verifyGiftPin, signGiftMedia } from './gift-data'
import { recordMetric } from './metrics'
import TouchSparkles from './components/TouchSparkles'
import PinPad from './components/PinPad'
import { PinSubmitError } from './components/use-pin'
import LoadingStage from './components/stages/LoadingStage'
import CountdownStage from './components/stages/CountdownStage'
import BouquetStage from './components/stages/BouquetStage'
import EnvelopeStage from './components/stages/EnvelopeStage'
import CollageStage from './components/stages/CollageStage'
import ErrorStage from './components/stages/ErrorStage'

interface GiftPageProps {
  preview?: boolean
}

export default function GiftPage({ preview = false }: GiftPageProps) {
  const { id } = useParams()

  const [giftState, dispatch] = useReducer(giftReducer, initialGiftState)
  const stage = giftState.stage
  const reducedMotion = useReducedMotion()

  // Bumped by the error stage's retry to re-run the loading effect.
  const [reloadKey, setReloadKey] = useState(0)

  const [giftPublic, setGiftPublic] = useState<GiftPublic | null>(null)
  const [giftPrivate, setGiftPrivate] = useState<GiftPrivate | null>(null)
  const [photos, setPhotos] = useState<GiftPhoto[]>([])

  // Preview panel overrides
  const [bypassPin, setBypassPin] = useState(false)

  // Analytics/metrics states & trackers
  const [scratchedPhotos, setScratchedPhotos] = useState<Set<number>>(new Set())

  // The accepted PIN, kept only in memory so expired photo URLs can be
  // re-signed without making her type it again. Never persisted.
  const pinRef = useRef<string | null>(null)

  // Fade the current stage out, then let the machine move to the next one.
  const transitionTo = (event: GiftEvent) => {
    if (reducedMotion) {
      dispatch(event)
      return
    }
    gsap.to('.stage-fade-target', {
      opacity: 0,
      scale: 0.96,
      duration: 0.35,
      ease: 'power2.in',
      onComplete: () => dispatch(event),
    })
  }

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
        dispatch({ type: 'ERROR', message: 'Invalid gift link. Ask the sender for a new one.' })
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
        dispatch({ type: 'ERROR', message: 'Could not find this secret gift code.' })
      }
    }
    loadPublicData()
  }, [id, preview, reloadKey])

  useEffect(() => {
    // Reduced motion: no entrance tween, and any half-faded stage is reset.
    // Only the faded properties are cleared - `all` would also wipe the
    // stage's own inline styles (the bouquet/envelope backdrop colors).
    if (reducedMotion) {
      gsap.set('.stage-fade-target', { clearProps: 'opacity,transform' })
      return
    }
    gsap.fromTo('.stage-fade-target',
      { opacity: 0, scale: 0.98 },
      // clearProps: a lingering transform would turn fixed descendants (the
      // collage's replay button) into scroll-bound ones.
      { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out', clearProps: 'transform' }
    )
  }, [stage, reducedMotion])

  const handleUnlock = useCallback(() => {
    dispatch({ type: 'UNLOCKED' })
  }, [])

  // Retry from the error stage: show loading again and re-run the load effect.
  const handleRetry = () => {
    dispatch({ type: 'JUMP', stage: 'loading' })
    setReloadKey((key) => key + 1)
  }

  /**
   * Verifies the PIN from the lock screen. PinPad owns the entry state; it
   * reads a thrown PinSubmitError to show a wrong PIN or a lockout.
   */
  const handlePinSubmit = async (pin: string) => {
    const giftId = giftPublic?.id || id
    if (!giftId) {
      throw new PinSubmitError({ code: 'WRONG_PIN', message: 'Could not find this secret gift.' })
    }

    // Hashing, attempt logging and lockout all happen in the RPC; the client
    // only sends the raw PIN and maps the result.
    const result = await verifyGiftPin(supabase, giftId, pin)
    if (!result.ok) {
      throw new PinSubmitError({ code: result.code, retryAfterSeconds: result.retryAfterSeconds })
    }

    setGiftPrivate(result.gift)
    pinRef.current = pin

    // The bucket grants anon no SELECT: the edge function re-checks the PIN
    // (same lockout rules) and returns 10-minute signed URLs server-side.
    const media = await signGiftMedia(supabase, giftId, pin)
    if (!media.ok) {
      if (media.code === 'LOCKED') {
        throw new PinSubmitError({ code: 'LOCKED', retryAfterSeconds: media.retryAfterSeconds })
      }
      // The PIN was accepted, so don't blame it when the photos fail to load.
      throw new PinSubmitError({ code: 'MEDIA' })
    }

    setPhotos(media.photos)
    transitionTo({ type: 'PIN_OK' })
  }

  const loadBypassContent = async () => {
    const giftId = giftPublic?.id || id
    if (!giftId) return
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

  // Preview-only shortcut: load the private collage content directly. The
  // click is the trigger on purpose - an effect reacting to bypassPin would
  // cascade renders and only fire after the gift data happened to arrive.
  const handleBypassPin = () => {
    setBypassPin(true)
    void loadBypassContent()
  }

  const handlePhotoScratch = async (photoIndex: number) => {
    if (scratchedPhotos.has(photoIndex)) return
    const nextSet = new Set(scratchedPhotos).add(photoIndex)
    setScratchedPhotos(nextSet)

    const giftId = giftPrivate?.id || id
    const scratchCount = nextSet.size
    const revealComplete = scratchCount === photos.length && photos.length > 0

    // Fire-and-forget metrics; failure never interrupts the reveal.
    if (giftId) {
      await recordMetric(supabase, giftId, 'scratch')
      if (revealComplete) await recordMetric(supabase, giftId, 'reveal')
    }

    // Optimistic local mirror so the UI reflects the reveal immediately.
    setGiftPrivate(prev => (prev
      ? {
          ...prev,
          photos_scratched_count: scratchCount,
          ...(revealComplete ? { reveal_completed_at: new Date().toISOString() } : {}),
        }
      : prev))
  }

  const handleRetryPhoto = useCallback(async (photoId: string): Promise<boolean> => {
    const giftId = giftPrivate?.id || id
    const pin = pinRef.current
    if (!giftId || !pin) return false

    // Re-signing is the same server path as the first load; signed URLs expire
    // after 600s, so a failed photo gets a fresh set instead of a blank card.
    const media = await signGiftMedia(supabase, giftId, pin)
    if (!media.ok) return false

    setPhotos(media.photos)
    return media.photos.some((photo) => photo.id === photoId)
  }, [giftPrivate?.id, id])

  const handleAudioPlay = async () => {
    if (giftPrivate && !giftPrivate.music_played_at) {
      const now = new Date().toISOString()
      await recordMetric(supabase, giftPrivate.id, 'music')
      setGiftPrivate(prev => (prev ? { ...prev, music_played_at: now } : prev))
    }
  }

  const handleReplay = async () => {
    dispatch({ type: 'JUMP', stage: 'loading' })
    setBypassPin(false)
    pinRef.current = null

    // Record the replay metric
    const giftId = giftPublic?.id || id
    if (giftId) await recordMetric(supabase, giftId, 'replay')
    if (giftPrivate) {
      setGiftPrivate(prev => (prev ? { ...prev, replay_count: (prev.replay_count || 0) + 1 } : prev))
    }

    setTimeout(() => {
      dispatch({ type: 'REPLAY' })
    }, 1500)
  }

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
              className={`inline-flex min-h-11 items-center px-3 rounded-sm transition-colors ${!bypassPin && stage !== 'collage' ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Lock Pad (Full Flow)
            </button>
            <button
              onClick={handleBypassPin}
              className={`inline-flex min-h-11 items-center px-3 rounded-sm transition-colors ${bypassPin || stage === 'collage' ? 'bg-crimson border border-tan-light text-white font-bold' : 'bg-transparent text-stone-300 hover:text-white'}`}
            >
              Bypass PIN (Jump to collage)
            </button>
          </div>
        </div>
      )}

      {/* Main stage screen */}
      <main className={`grow flex items-center justify-center relative min-h-[500px] ${stage === 'collage' ? '' : 'p-4'}`}>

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
            onSubmit={handlePinSubmit}
            recipientName={giftPublic?.recipient_name}
            senderName={giftPublic?.sender_name}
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
            onOpen={() => transitionTo({ type: 'NEXT' })}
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
            onRetryPhoto={preview ? undefined : handleRetryPhoto}
          />
        )}

        {/* Failure surface: replaces every alert() in the gift flow */}
        {stage === 'error' && <ErrorStage message={giftState.error} onRetry={handleRetry} />}
      </main>
    </div>
  )
}
