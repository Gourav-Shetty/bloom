import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import confetti from 'canvas-confetti'
import { Heart, ImageOff, RotateCcw } from 'lucide-react'
import ScratchPhoto from '../ScratchPhoto'
import VinylPlayer, { type VinylPlayerHandle } from '../VinylPlayer'
import FallingPetals from '../FallingPetals'
import { getThemeBackgroundClass, getThemeDecorations } from '../../themes'
import { useReducedMotion } from '../../../../lib/use-reduced-motion'
import { Button } from '../../../../ui/Button'
import type { GiftPhoto, GiftPrivate } from '../../../../lib/supabase'
import birdsWebp from '../../../../assets/birds.webp'
import jellyfishWebp from '../../../../assets/jellyfish.webp'
import brownieWebp from '../../../../assets/brownie.webp'
import whiteChocolateWebp from '../../../../assets/whitechocolate.webp'
import tulipsWebp from '../../../../assets/tulips.webp'

interface CollageStageProps {
  giftPrivate: GiftPrivate | null
  photos: GiftPhoto[]
  onPhotoScratch: (photoIndex: number) => void
  onReplay: () => void
  onAudioPlay: () => void
  /**
   * Asks the page to re-sign media after a photo URL expired. Resolves true
   * when a fresh signed URL for that photo is in place.
   */
  onRetryPhoto?: (photoId: string) => Promise<boolean>
}

/** Scrapbook tilts, one per photo slot. */
const PHOTO_TILTS = [
  'rotate-[-5deg]',
  'rotate-[6deg]',
  'rotate-[3deg]',
  'rotate-[-6deg]',
  'rotate-[-4deg]',
  'rotate-[5deg]',
]

// Helper starry badge decoration
function LeopardStar({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`h-8 w-8 opacity-70 transition-opacity hover:opacity-100 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9L12 2Z" fill="#C99E66" stroke="#966E3A" strokeWidth="1" />
      <circle cx="12" cy="12" r="2" fill="#6E1B24" />
    </svg>
  )
}

// Stage 6: the scrapbook collage with the letter, scratch photos and player.
export default function CollageStage({
  giftPrivate,
  photos,
  onPhotoScratch,
  onReplay,
  onAudioPlay,
  onRetryPhoto,
}: CollageStageProps) {
  const reducedMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<VinylPlayerHandle>(null)
  const [entranceFinished, setEntranceFinished] = useState(false)
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(new Set())
  const [retryingPhotos, setRetryingPhotos] = useState<Set<string>>(new Set())
  const [retryFailedPhotos, setRetryFailedPhotos] = useState<Set<string>>(new Set())

  // One celebration for the whole collage, not one burst per photo.
  const revealedPhotoIds = useRef<Set<string>>(new Set())
  const celebratedRef = useRef(false)

  // Entrance timeline, scoped to this stage's root. Under reduced motion the
  // collage simply renders in its final state.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const q = gsap.utils.selector(root)

    if (reducedMotion) {
      gsap.set(
        q(
          '.side-flower-bl, .side-flower-tr, .side-flower-br, .scroll-letter-container, .scattered-photo-item, .scrapbook-sticker, .sticker-birds, .sticker-jellyfish, .sticker-brownie, .sticker-whitechoc, .sticker-tulips-1, .sticker-tulips-2',
        ),
        { clearProps: 'all' },
      )
      return
    }

    const tl = gsap.timeline({
      onComplete: () => setEntranceFinished(true),
    })

    // 1. Side border flower clusters bloom from edges
    tl.fromTo(q('.side-flower-bl'),
      { scale: 0, rotation: -45, x: -80, y: 80, opacity: 0 },
      { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' }
    )

    tl.fromTo(q('.side-flower-tr'),
      { scale: 0, rotation: 45, x: 80, y: -80, opacity: 0 },
      { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' },
      '-=1.1'
    )

    tl.fromTo(q('.side-flower-br'),
      { scale: 0, rotation: -30, x: 80, y: 80, opacity: 0 },
      { scale: 1, rotation: 0, x: 0, y: 0, opacity: 1, duration: 1.4, ease: 'back.out(1.5)' },
      '-=1.1'
    )

    // 2. Letter scroll rolls down
    tl.fromTo(q('.scroll-letter-container'),
      { y: -150, opacity: 0, scale: 0.92 },
      { y: 0, opacity: 1, scale: 1, duration: 1.2, ease: 'power3.out' },
      '-=0.9'
    )

    // 3. Scattered polaroid photos pop up staggered
    tl.fromTo(q('.scattered-photo-item'),
      { scale: 0, opacity: 0 },
      { scale: 1, opacity: 1, duration: 1.0, stagger: 0.18, ease: 'back.out(1.4)' },
      '-=0.8'
    )

    // 4. Stickers pop up with a springy scrapbook pasting effect
    tl.fromTo(q('.scrapbook-sticker'),
      { scale: 0, rotation: -35, opacity: 0 },
      {
        scale: 1,
        rotation: (idx: number, el: Element) => parseFloat(el.getAttribute('data-rot') || '0'),
        opacity: 1,
        duration: 1.1,
        stagger: 0.15,
        ease: 'elastic.out(1, 0.6)',
      },
      '-=1.0'
    )

    // 4b. Watercolor stickers pop in with spring bounce
    tl.from(q('.sticker-birds, .sticker-jellyfish, .sticker-brownie, .sticker-whitechoc, .sticker-tulips-1, .sticker-tulips-2'), {
      scale: 0,
      opacity: 0,
      rotation: 'random(-20, 20)',
      duration: 0.8,
      ease: 'back.out(1.7)',
      stagger: 0.12,
    }, '-=0.6')

    return () => {
      tl.kill()
    }
  }, [reducedMotion])

  const floatsOn = entranceFinished && !reducedMotion

  const handlePhotoError = (photoId: string) => {
    setFailedPhotos((prev) => new Set(prev).add(photoId))
  }

  const handleRetryPhoto = async (photoId: string) => {
    if (!onRetryPhoto) return
    setRetryingPhotos((prev) => new Set(prev).add(photoId))
    setRetryFailedPhotos((prev) => {
      const next = new Set(prev)
      next.delete(photoId)
      return next
    })
    let recovered: boolean
    try {
      recovered = await onRetryPhoto(photoId)
    } catch {
      // A rejected re-sign is just a failed retry: keep the card and say so.
      recovered = false
    }
    if (recovered) {
      setFailedPhotos((prev) => {
        const next = new Set(prev)
        next.delete(photoId)
        return next
      })
    } else {
      setRetryFailedPhotos((prev) => new Set(prev).add(photoId))
    }
    setRetryingPhotos((prev) => {
      const next = new Set(prev)
      next.delete(photoId)
      return next
    })
  }

  /**
   * A photo was revealed. Report it, and once the last one is in, celebrate
   * once - quiet under reduced motion.
   */
  const handlePhotoReveal = (photoId: string, index: number) => {
    onPhotoScratch(index)
    revealedPhotoIds.current.add(photoId)

    if (celebratedRef.current || photos.length === 0) return
    if (revealedPhotoIds.current.size < photos.length) return

    celebratedRef.current = true
    if (reducedMotion) return
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#6E1B24', '#C99E66', '#A4B494', '#FFFDD0'],
    })
  }

  const handleReplay = () => {
    // Stop the soundtrack before the stage unmounts: the audio element may
    // outlive the React tree for a moment inside in-app webviews.
    playerRef.current?.pause()
    onReplay()
  }

  const senderName = giftPrivate?.sender_name

  return (
    <div
      ref={rootRef}
      className={`stage-fade-target gift-canvas absolute inset-0 overflow-y-auto overflow-x-hidden px-4 py-8 md:p-12 ${getThemeBackgroundClass(giftPrivate?.sticker_theme)}`}
    >
      {/* Falling cozy tulips/roses background petals breeze */}
      <FallingPetals theme={giftPrivate?.sticker_theme} />

      {/* Background side SVG flowers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden">
        <svg className="side-flower-bl absolute bottom-0 left-0 h-32 w-32 origin-bottom-left md:h-52 md:w-52" viewBox="0 0 120 120" fill="none">
          <path d="M0,120 C30,90 50,90 60,65 C45,55 35,60 25,80" stroke="#4B5E43" strokeWidth="2.5" />
          <path d="M25,80 C18,72 10,78 15,85 C20,92 28,88 25,80 Z" fill="#728C69" />
          <path d="M40,75 C32,68 25,72 30,78 C35,84 42,80 40,75 Z" fill="#728C69" />
          <circle cx="58" cy="65" r="9" fill="#FFA6C9" />
          <circle cx="54" cy="61" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="62" cy="69" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="58" cy="65" r="3" fill="#ffb703" />
          <circle cx="20" cy="95" r="7" fill="#9E2A2B" />
          <circle cx="20" cy="95" r="2.5" fill="#ffb703" />
        </svg>
        <svg className="side-flower-tr absolute right-0 top-0 h-32 w-32 origin-top-right md:h-52 md:w-52" viewBox="0 0 120 120" fill="none">
          <path d="M120,0 C90,30 70,30 60,55 C75,65 85,60 95,40" stroke="#4B5E43" strokeWidth="2.5" />
          <path d="M95,40 C102,48 110,42 105,35 C100,28 92,32 95,40 Z" fill="#728C69" />
          <path d="M80,45 C88,52 95,48 90,42 C85,36 78,40 80,45 Z" fill="#728C69" />
          <circle cx="58" cy="55" r="9" fill="#FFA6C9" />
          <circle cx="54" cy="51" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="62" cy="59" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="58" cy="55" r="3" fill="#ffb703" />
        </svg>
        <svg className="side-flower-br absolute bottom-0 right-0 h-32 w-32 origin-bottom-right md:h-48 md:w-48" viewBox="0 0 100 100" fill="none">
          <path d="M100,100 C80,80 65,80 55,60 C65,50 75,55 82,70" stroke="#4B5E43" strokeWidth="2" />
          <circle cx="52" cy="58" r="8" fill="#9E2A2B" />
          <circle cx="52" cy="58" r="2.5" fill="#ffb703" />
          <path d="M68,70 C72,64 78,66 75,72 C72,78 66,74 68,70 Z" fill="#728C69" />
        </svg>
      </div>

      {/* Scrapbook stickers layer: decorative, stretched over the first screen. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden opacity-90">
        {giftPrivate?.sticker_theme && getThemeDecorations(giftPrivate.sticker_theme).map((dec, i) => (
          <div
            key={i}
            style={{ ...dec.style, position: 'absolute', pointerEvents: 'none', userSelect: 'none', zIndex: 12 }}
            className={`pointer-events-none select-none drop-shadow-md transition-transform ${floatsOn ? 'animate-float-disco' : ''}`}
          >
            {dec.text}
          </div>
        ))}

        <img
          src="/assets/disco_ball.webp"
          alt=""
          data-rot="-12"
          className={`scrapbook-sticker absolute left-[16%] top-[12%] h-24 w-24 rotate-[-12deg] ${floatsOn ? 'animate-float-disco' : ''}`}
        />
        <img
          src="/assets/teddy_bear.webp"
          alt=""
          data-rot="15"
          className={`scrapbook-sticker absolute right-[10%] top-[48%] h-28 w-28 rotate-[15deg] ${floatsOn ? 'animate-float-teddy' : ''}`}
        />
        <img
          src="/assets/cat.webp"
          alt=""
          data-rot="5"
          className={`scrapbook-sticker absolute bottom-[28%] left-[18%] h-26 w-26 rotate-[5deg] ${floatsOn ? 'animate-float-cat' : ''}`}
        />

        {/* Smaller copies of stickers to fill empty spaces */}
        <img
          src="/assets/disco_ball.webp"
          alt=""
          data-rot="8"
          className={`scrapbook-sticker absolute bottom-[22%] right-[16%] rotate-[8deg] ${floatsOn ? 'animate-float-disco' : ''}`}
          style={{ width: '80px' }}
        />
        <img
          src="/assets/teddy_bear.webp"
          alt=""
          data-rot="-10"
          className={`scrapbook-sticker absolute left-[12%] top-[25%] rotate-[-10deg] ${floatsOn ? 'animate-float-teddy' : ''}`}
          style={{ width: '80px' }}
        />
        <img
          src="/assets/cat.webp"
          alt=""
          data-rot="12"
          className={`scrapbook-sticker absolute right-[18%] top-[15%] rotate-[12deg] ${floatsOn ? 'animate-float-cat' : ''}`}
          style={{ width: '80px' }}
        />

        {/* Watercolor sticker assets */}
        <img
          src={birdsWebp}
          alt=""
          className={`sticker-birds absolute ${floatsOn ? 'animate-float-birds' : ''}`}
          style={{ top: '8%', left: '4%', width: '180px', transform: 'rotate(-8deg)', opacity: 0.92 }}
        />
        <img
          src={jellyfishWebp}
          alt=""
          className={`sticker-jellyfish absolute ${floatsOn ? 'animate-float-jellyfish' : ''}`}
          style={{ top: '38%', right: '3%', width: '140px', transform: 'rotate(6deg)', opacity: 0.88 }}
        />
        <img
          src={brownieWebp}
          alt=""
          className={`sticker-brownie absolute ${floatsOn ? 'animate-float-brownie' : ''}`}
          style={{ bottom: '18%', left: '6%', width: '130px', transform: 'rotate(-5deg)' }}
        />
        <img
          src={whiteChocolateWebp}
          alt=""
          className={`sticker-whitechoc absolute ${floatsOn ? 'animate-float-whitechoc' : ''}`}
          style={{ bottom: '8%', right: '5%', width: '120px', transform: 'rotate(10deg)' }}
        />
        <img
          src={tulipsWebp}
          alt=""
          className={`sticker-tulips-1 absolute ${floatsOn ? 'animate-float-tulips-1' : ''}`}
          style={{ top: '22%', left: '3%', width: '140px', transform: 'rotate(12deg)', opacity: 0.95 }}
        />
        <img
          src={tulipsWebp}
          alt=""
          className={`sticker-tulips-2 absolute ${floatsOn ? 'animate-float-tulips-2' : ''}`}
          style={{ bottom: '32%', right: '6%', width: '155px', transform: 'rotate(-15deg)', opacity: 0.95 }}
        />

        {/* Starry badges */}
        <LeopardStar className="absolute right-[15%] top-[22%] rotate-[10deg]" />
        <LeopardStar className="absolute bottom-[42%] left-[18%] rotate-[-20deg]" />
        <LeopardStar className="absolute bottom-[28%] right-[12%] rotate-[45deg]" />

        {/* Scattered red stars */}
        <svg className="absolute opacity-40" style={{ width: '18px', height: '18px', top: '18%', left: '30%', transform: 'rotate(12deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40" style={{ width: '24px', height: '24px', top: '45%', right: '24%', transform: 'rotate(-8deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40" style={{ width: '28px', height: '28px', bottom: '35%', left: '12%', transform: 'rotate(45deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40" style={{ width: '16px', height: '16px', bottom: '15%', right: '32%', transform: 'rotate(-15deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40" style={{ width: '22px', height: '22px', top: '55%', left: '8%', transform: 'rotate(20deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>

        {/* Scattered blush hearts */}
        <svg className="absolute opacity-30" style={{ width: '24px', height: '24px', top: '32%', left: '22%', transform: 'rotate(-10deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>
        <svg className="absolute opacity-30" style={{ width: '18px', height: '18px', top: '12%', right: '35%', transform: 'rotate(15deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>
        <svg className="absolute opacity-30" style={{ width: '28px', height: '28px', bottom: '25%', right: '8%', transform: 'rotate(5deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>

        {/* Leopard print XOXO watermark */}
        <svg width="180" height="70" viewBox="0 0 150 60" className="absolute right-[8%] top-[3%] rotate-[6deg] opacity-35">
          <defs>
            <pattern id="leopard-pattern" width="25" height="25" patternUnits="userSpaceOnUse">
              <rect width="25" height="25" fill="#fcf6ec" />
              <path d="M 6 5 C 4 3, 10 2, 11 6 C 12 9, 8 11, 5 9 C 4 8, 8 7, 6 5 Z" fill="#5c4033" />
              <circle cx="8" cy="6" r="2.5" fill="#c99e66" />
              <path d="M 18 14 C 16 12, 22 11, 23 15 C 24 18, 20 20, 17 18 C 16 17, 20 16, 18 14 Z" fill="#5c4033" />
              <circle cx="20" cy="15" r="2.5" fill="#c99e66" />
              <circle cx="18" cy="5" r="1.5" fill="#5c4033" />
              <circle cx="6" cy="18" r="2" fill="#5c4033" />
            </pattern>
          </defs>
          <text x="5" y="45" fontFamily="'Impact', 'Arial Black', sans-serif" fontSize="46" fontWeight="900" fill="url(#leopard-pattern)" letterSpacing="3">
            XOXO
          </text>
        </svg>
      </div>

      {/* Collage content: one column on phones, three on desktop, reading in order. */}
      <div className="relative z-20 mx-auto w-full max-w-[1400px] px-1 pb-24 md:px-8">
        <h1 className="sr-only">
          {senderName ? `A memory from ${senderName}` : 'A memory made for you'}
        </h1>

        {/* Small floral divider instead of a monogram badge */}
        <div aria-hidden="true" className="flex select-none justify-center pb-8 pt-2 text-lg tracking-widest text-tan/50">
          ✿ &nbsp; ❀ &nbsp; ✿
        </div>

        <div className="columns-1 gap-8 md:columns-2 lg:columns-3 lg:gap-10">
          {/* The letter */}
          <article
            aria-label="The letter"
            className="scroll-letter-container relative mb-8 w-full break-inside-avoid rounded-xl border border-stone-900 bg-scroll-dark p-6 shadow-2xl sm:p-8"
          >
            <img
              src="/assets/tulips.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -top-6 z-30 h-16 w-16 rotate-[25deg] object-contain drop-shadow-md"
            />
            <div
              aria-hidden="true"
              className="motion-safe:animate-heartbeat absolute left-1/2 top-[-20px] flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border-2 border-tan bg-crimson font-serif text-[10px] font-bold text-white shadow-md"
            >
              {giftPrivate?.monogram?.charAt(0) || 'W'}
            </div>
            <p className="mt-3 text-center font-serif text-[10px] uppercase tracking-widest text-white/50">
              From: {giftPrivate?.sender_name} &nbsp;|&nbsp; For: {giftPrivate?.recipient_name}
            </p>
            <p className="mt-8 whitespace-pre-line text-center font-script text-2xl leading-relaxed tracking-wider text-white sm:text-3xl">
              {giftPrivate?.message}
            </p>
            <div className="mt-8 flex justify-center text-crimson-light">
              <Heart aria-hidden="true" className="h-5 w-5 fill-current" />
            </div>
          </article>

          {/* Photos, in the order they were sent */}
          {photos.map((photo, index) => {
            const retrying = retryingPhotos.has(photo.id)
            const retryFailed = retryFailedPhotos.has(photo.id)
            const tilt = PHOTO_TILTS[index % PHOTO_TILTS.length]

            return (
              <div
                key={photo.id}
                className="scattered-photo-item mb-8 flex break-inside-avoid justify-center"
              >
                <div className={`${tilt} transition-transform duration-300 hover:rotate-0 hover:scale-105 focus-within:rotate-0`}>
                  {!photo.signedUrl || failedPhotos.has(photo.id) ? (
                    <div className="relative w-[240px] shrink-0 border border-stone-200/50 bg-white p-3 pb-8 shadow-2xl">
                      <div className="flex aspect-square flex-col items-center justify-center gap-3 bg-cream-dark/70 p-5 text-center">
                        <ImageOff aria-hidden="true" className="h-7 w-7 text-crimson/50" />
                        <p role="status" className="font-sans text-caption text-ink-muted">
                          {retryFailed ? "Still couldn't load this photo." : "This photo couldn't load."}
                        </p>
                        {onRetryPhoto ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleRetryPhoto(photo.id)}
                            disabled={retrying}
                            aria-label={`Try again loading photo ${photo.order_index + 1}`}
                          >
                            {retrying ? 'Trying again…' : 'Try again'}
                          </Button>
                        ) : (
                          <p className="font-sans text-caption text-ink-muted">Ask the sender for a fresh link.</p>
                        )}
                      </div>
                      <p aria-hidden="true" className="mt-3 text-center font-script text-lg text-crimson/70">
                        memory {photo.order_index + 1}
                      </p>
                    </div>
                  ) : (
                    <ScratchPhoto
                      imageSrc={photo.signedUrl}
                      alt={`Memory photo ${index + 1} of ${photos.length}`}
                      orderIndex={photo.order_index}
                      onReveal={() => handlePhotoReveal(photo.id, index)}
                      onImageError={() => handlePhotoError(photo.id)}
                    />
                  )}
                </div>
              </div>
            )
          })}

          {/* Soundtrack */}
          {giftPrivate?.spotify_track_id && (
            <div className="mb-8 flex break-inside-avoid justify-center">
              <div className="w-full max-w-[280px] rotate-[-2deg] transition-transform duration-300 hover:rotate-0">
                <VinylPlayer
                  ref={playerRef}
                  trackId={giftPrivate.spotify_track_id}
                  onPlay={onAudioPlay}
                />
              </div>
            </div>
          )}
        </div>

        {/* Empty state when the sender added no photos */}
        {photos.length === 0 && (
          <div className="mx-auto mt-2 w-full max-w-[280px] rounded-card border border-dashed border-tan/40 bg-parchment p-6 text-center shadow-card">
            <Heart aria-hidden="true" className="mx-auto h-6 w-6 text-crimson/40" />
            <p className="mt-2 font-sans text-caption text-ink-muted">No photos were added to this memory.</p>
          </div>
        )}
      </div>

      {/* Replay the whole experience */}
      <button
        type="button"
        onClick={handleReplay}
        aria-label="Replay the gift"
        className="fixed bottom-6 right-6 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-tan bg-white text-crimson shadow-lift transition-transform hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson active:scale-95"
      >
        <RotateCcw aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  )
}
