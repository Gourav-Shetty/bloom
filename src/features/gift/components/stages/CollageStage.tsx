import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Heart, RotateCcw } from 'lucide-react'
import ScratchPhoto from '../../../../components/ScratchPhoto'
import VinylPlayer from '../VinylPlayer'
import FallingPetals from '../FallingPetals'
import { getThemeBackgroundClass, getThemeDecorations } from '../../themes'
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
}

// Helper starry badge decoration
function LeopardStar({ className }: { className?: string }) {
  return (
    <svg
      className={`w-8 h-8 opacity-70 hover:opacity-100 transition-opacity ${className}`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9L12 2Z" fill="#C99E66" stroke="#966E3A" strokeWidth="1" />
      <circle cx="12" cy="12" r="2" fill="#6E1B24" />
    </svg>
  )
}

// Stage 6: the scrapbook collage with the letter, scratch photos and player.
export default function CollageStage({ giftPrivate, photos, onPhotoScratch, onReplay, onAudioPlay }: CollageStageProps) {
  const [entranceFinished, setEntranceFinished] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // Entrance timeline, scoped to this stage's root.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const q = gsap.utils.selector(root)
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

    // 4. Stickers pop up with high-intensity spring scrapbook pasting effect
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

    // 4b. New watercolor stickers pop in with spring bounce
    tl.from(q('.sticker-birds, .sticker-jellyfish, .sticker-brownie, .sticker-whitechoc, .sticker-tulips-1, .sticker-tulips-2'), {
      scale: 0,
      opacity: 0,
      rotation: 'random(-20, 20)',
      duration: 0.8,
      ease: 'back.out(1.7)',
      stagger: 0.12,
    }, '-=0.6')
  }, [])

  return (
    <div
      ref={rootRef}
      className={`gift-canvas stage-fade-target absolute inset-0 overflow-y-auto px-4 py-8 md:p-12 relative ${getThemeBackgroundClass(giftPrivate?.sticker_theme)}`}
    >
      {/* Falling cozy tulips/roses background petals breeze */}
      <FallingPetals theme={giftPrivate?.sticker_theme} />

      {/* Background side SVG flowers */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10">
        <svg className="side-flower-bl absolute bottom-0 left-0 w-32 h-32 md:w-52 md:h-52 origin-bottom-left" viewBox="0 0 120 120" fill="none">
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
        <svg className="side-flower-tr absolute top-0 right-0 w-32 h-32 md:w-52 md:h-52 origin-top-right" viewBox="0 0 120 120" fill="none">
          <path d="M120,0 C90,30 70,30 60,55 C75,65 85,60 95,40" stroke="#4B5E43" strokeWidth="2.5" />
          <path d="M95,40 C102,48 110,42 105,35 C100,28 92,32 95,40 Z" fill="#728C69" />
          <path d="M80,45 C88,52 95,48 90,42 C85,36 78,40 80,45 Z" fill="#728C69" />
          <circle cx="58" cy="55" r="9" fill="#FFA6C9" />
          <circle cx="54" cy="51" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="62" cy="59" r="7" fill="#FFA6C9" opacity="0.95" />
          <circle cx="58" cy="55" r="3" fill="#ffb703" />
        </svg>
        <svg className="side-flower-br absolute bottom-0 right-0 w-32 h-32 md:w-48 md:h-48 origin-bottom-right" viewBox="0 0 100 100" fill="none">
          <path d="M100,100 C80,80 65,80 55,60 C65,50 75,55 82,70" stroke="#4B5E43" strokeWidth="2" />
          <circle cx="52" cy="58" r="8" fill="#9E2A2B" />
          <circle cx="52" cy="58" r="2.5" fill="#ffb703" />
          <path d="M68,70 C72,64 78,66 75,72 C72,78 66,74 68,70 Z" fill="#728C69" />
        </svg>
      </div>

      {/* Scrapbook Stickers Layer — z-10, dynamic floating animations, stretches with scroll */}
      <div className="absolute inset-0 pointer-events-none select-none z-10 opacity-90">
        {/* Theme specific decorations */}
        {giftPrivate?.sticker_theme && getThemeDecorations(giftPrivate.sticker_theme).map((dec, i) => (
          <div
            key={i}
            style={{ ...dec.style, position: 'absolute', pointerEvents: 'none', userSelect: 'none', zIndex: 12 }}
            className={`select-none pointer-events-none drop-shadow-md transition-transform ${
              entranceFinished ? 'animate-float-disco' : ''
            }`}
          >
            {dec.text}
          </div>
        ))}

        <img
          src="/assets/disco_ball.webp"
          alt="Disco ball"
          data-rot="-12"
          className={`scrapbook-sticker absolute top-[12%] left-[16%] w-24 h-24 rotate-[-12deg] ${
            entranceFinished ? 'animate-float-disco' : ''
          }`}
        />
        <img
          src="/assets/teddy_bear.webp"
          alt="Teddy bear"
          data-rot="15"
          className={`scrapbook-sticker absolute top-[48%] right-[10%] w-28 h-28 rotate-[15deg] ${
            entranceFinished ? 'animate-float-teddy' : ''
          }`}
        />
        <img
          src="/assets/cat.webp"
          alt="Cat sticker"
          data-rot="5"
          className={`scrapbook-sticker absolute bottom-[28%] left-[18%] w-26 h-26 rotate-[5deg] ${
            entranceFinished ? 'animate-float-cat' : ''
          }`}
        />

        {/* Smaller copies of stickers to fill empty spaces */}
        <img
          src="/assets/disco_ball.webp"
          alt="Disco ball echo"
          data-rot="8"
          className={`scrapbook-sticker absolute bottom-[22%] right-[16%] rotate-[8deg] ${
            entranceFinished ? 'animate-float-disco' : ''
          }`}
          style={{ width: '80px' }}
        />
        <img
          src="/assets/teddy_bear.webp"
          alt="Teddy bear echo"
          data-rot="-10"
          className={`scrapbook-sticker absolute top-[25%] left-[12%] rotate-[-10deg] ${
            entranceFinished ? 'animate-float-teddy' : ''
          }`}
          style={{ width: '80px' }}
        />
        <img
          src="/assets/cat.webp"
          alt="Cat sticker echo"
          data-rot="12"
          className={`scrapbook-sticker absolute top-[15%] right-[18%] rotate-[12deg] ${
            entranceFinished ? 'animate-float-cat' : ''
          }`}
          style={{ width: '80px' }}
        />

        {/* New Watercolor Sticker Assets */}
        <img
          src={birdsWebp}
          alt="Watercolour Birds"
          className={`sticker-birds absolute ${
            entranceFinished ? 'animate-float-birds' : ''
          }`}
          style={{ position: 'absolute', top: '8%', left: '4%', width: '180px', transform: 'rotate(-8deg)', opacity: 0.92 }}
        />
        <img
          src={jellyfishWebp}
          alt="Watercolour Jellyfish"
          className={`sticker-jellyfish absolute ${
            entranceFinished ? 'animate-float-jellyfish' : ''
          }`}
          style={{ position: 'absolute', top: '38%', right: '3%', width: '140px', transform: 'rotate(6deg)', opacity: 0.88 }}
        />
        <img
          src={brownieWebp}
          alt="Watercolour Brownie"
          className={`sticker-brownie absolute ${
            entranceFinished ? 'animate-float-brownie' : ''
          }`}
          style={{ position: 'absolute', bottom: '18%', left: '6%', width: '130px', transform: 'rotate(-5deg)' }}
        />
        <img
          src={whiteChocolateWebp}
          alt="Watercolour White Chocolate"
          className={`sticker-whitechoc absolute ${
            entranceFinished ? 'animate-float-whitechoc' : ''
          }`}
          style={{ position: 'absolute', bottom: '8%', right: '5%', width: '120px', transform: 'rotate(10deg)' }}
        />
        <img
          src={tulipsWebp}
          alt="Watercolour Tulips"
          className={`sticker-tulips-1 absolute ${
            entranceFinished ? 'animate-float-tulips-1' : ''
          }`}
          style={{ position: 'absolute', top: '22%', left: '3%', width: '140px', transform: 'rotate(12deg)', opacity: 0.95 }}
        />
        <img
          src={tulipsWebp}
          alt="Watercolour Tulips Echo"
          className={`sticker-tulips-2 absolute ${
            entranceFinished ? 'animate-float-tulips-2' : ''
          }`}
          style={{ position: 'absolute', bottom: '32%', right: '6%', width: '155px', transform: 'rotate(-15deg)', opacity: 0.95 }}
        />

        {/* Starry badges */}
        <LeopardStar className="absolute top-[22%] right-[15%] rotate-[10deg]" />
        <LeopardStar className="absolute bottom-[42%] left-[18%] rotate-[-20deg]" />
        <LeopardStar className="absolute bottom-[28%] right-[12%] rotate-[45deg]" />

        {/* Scattered Red Stars (★) (opacity 0.4, absolute) */}
        <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '18px', height: '18px', top: '18%', left: '30%', transform: 'rotate(12deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '24px', height: '24px', top: '45%', right: '24%', transform: 'rotate(-8deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '28px', height: '28px', bottom: '35%', left: '12%', transform: 'rotate(45deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '16px', height: '16px', bottom: '15%', right: '32%', transform: 'rotate(-15deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>
        <svg className="absolute opacity-40 select-none pointer-events-none" style={{ width: '22px', height: '22px', top: '55%', left: '8%', transform: 'rotate(20deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" fill="#B01B2E" />
        </svg>

        {/* Scattered Blush Hearts (♥) (opacity 0.3, absolute) */}
        <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '24px', height: '24px', top: '32%', left: '22%', transform: 'rotate(-10deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>
        <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '18px', height: '18px', top: '12%', right: '35%', transform: 'rotate(15deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>
        <svg className="absolute opacity-30 select-none pointer-events-none" style={{ width: '28px', height: '28px', bottom: '25%', right: '8%', transform: 'rotate(5deg)' }} viewBox="0 0 24 24" fill="none">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F4E1D2" />
        </svg>

        {/* Leopard print XOXO top-right watermark */}
        <svg
          width="180"
          height="70"
          viewBox="0 0 150 60"
          className="absolute top-[3%] right-[8%] opacity-35 pointer-events-none select-none rotate-[6deg]"
        >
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

      {/* Collage content layout — Spread across full width max-w-[1400px] */}
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pb-20 relative z-20 space-y-8">

        {/* Subtle small floral divider at the very top instead of monogram badge (looks clean, non-debug) */}
        <div className="flex justify-center pt-2 pb-6 text-tan/40 text-lg tracking-widest select-none">
          ✿ &nbsp; ❀ &nbsp; ✿
        </div>

        {/* Pinboard Responsive Layout — Three Columns to scatter contents left & right organic */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12 items-start w-full">

          {/* Column 1 (Left on desktop) */}
          <div className="flex flex-col items-center gap-10 w-full">
            {/* Message Letter Scroll */}
            <div className="scroll-letter-container w-full relative rounded-xl p-8 bg-scroll-dark shadow-2xl border border-stone-900">
              {/* Pressed Tulip on Scroll corner */}
              <img
                src="/assets/tulips.webp"
                alt="Pressed Tulip"
                className="absolute -top-6 -right-6 w-16 h-16 object-contain rotate-[25deg] pointer-events-none drop-shadow-md z-30"
              />
              <div className="absolute top-[-20px] left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-crimson border-2 border-tan flex items-center justify-center font-serif text-white text-[10px] font-bold shadow-md animate-heartbeat">
                {giftPrivate?.monogram?.charAt(0) || 'W'}
              </div>
              <div className="font-serif text-white text-[10px] tracking-widest uppercase text-center mt-3 opacity-40">
                From: {giftPrivate?.sender_name} | For: {giftPrivate?.recipient_name}
              </div>
              <div className="mt-8 font-script text-white text-3xl leading-relaxed text-center tracking-wider whitespace-pre-line">
                {giftPrivate?.message}
              </div>
              <div className="flex justify-center mt-8 text-crimson-light">
                <Heart className="w-5 h-5 fill-current animate-pulse" />
              </div>
            </div>

            {/* Photo 3 (renders on left side under scroll) */}
            {photos[2] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[3deg] hover:rotate-0 hover:scale-105 mt-4">
                <ScratchPhoto
                  imageSrc={photos[2].signedUrl}
                  orderIndex={photos[2].order_index}
                  onReveal={() => onPhotoScratch(2)}
                />
              </div>
            )}

            {/* Photo 5 (renders on left side further down) */}
            {photos[4] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[-4deg] hover:rotate-0 hover:scale-105 mt-4">
                <ScratchPhoto
                  imageSrc={photos[4].signedUrl}
                  orderIndex={photos[4].order_index}
                  onReveal={() => onPhotoScratch(4)}
                />
              </div>
            )}
          </div>

          {/* Column 2 (Center on desktop) */}
          <div className="flex flex-col items-center gap-10 w-full lg:mt-12">
            {/* Photo 1 */}
            {photos[0] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[-5deg] hover:rotate-0 hover:scale-105">
                <ScratchPhoto
                  imageSrc={photos[0].signedUrl}
                  orderIndex={photos[0].order_index}
                  onReveal={() => onPhotoScratch(0)}
                />
              </div>
            )}

            {/* Soundtrack Card (Custom vinyl preview disc player vs default Spotify embed) */}
            {giftPrivate?.spotify_track_id && (
              <div className="transition-all duration-300 rotate-[-3deg] hover:rotate-0 hover:scale-102 w-full max-w-[280px]">
                <VinylPlayer trackId={giftPrivate.spotify_track_id} onPlay={onAudioPlay} />
              </div>
            )}

            {/* Photo 6 */}
            {photos[5] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[5deg] hover:rotate-0 hover:scale-105 mt-4">
                <ScratchPhoto
                  imageSrc={photos[5].signedUrl}
                  orderIndex={photos[5].order_index}
                  onReveal={() => onPhotoScratch(5)}
                />
              </div>
            )}
          </div>

          {/* Column 3 (Right on desktop) */}
          <div className="flex flex-col items-center gap-10 w-full lg:mt-6">
            {/* Photo 2 */}
            {photos[1] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[6deg] hover:rotate-0 hover:scale-105">
                <ScratchPhoto
                  imageSrc={photos[1].signedUrl}
                  orderIndex={photos[1].order_index}
                  onReveal={() => onPhotoScratch(1)}
                />
              </div>
            )}

            {/* Photo 4 */}
            {photos[3] && (
              <div className="scattered-photo-item transition-all duration-300 rotate-[-6deg] hover:rotate-0 hover:scale-105 mt-4">
                <ScratchPhoto
                  imageSrc={photos[3].signedUrl}
                  orderIndex={photos[3].order_index}
                  onReveal={() => onPhotoScratch(3)}
                />
              </div>
            )}
          </div>

        </div>

        {/* Empty state message if no photos at all */}
        {photos.length === 0 && (
          <div className="w-full aspect-square max-w-[280px] border-2 border-dashed border-white/20 rounded-xl flex flex-col items-center justify-center text-white/40 p-4 text-center text-sm mx-auto">
            No photos were added to this memory.
          </div>
        )}
      </div>

      {/* Replay experience bottom right floating button */}
      <button
        onClick={onReplay}
        className="fixed bottom-6 right-6 w-12 h-12 bg-white hover:bg-stone-50 rounded-full border border-tan shadow-xl flex items-center justify-center text-crimson group z-30 transition-transform active:scale-95"
        title="Replay Experience"
      >
        <RotateCcw className="w-5 h-5 group-hover:rotate-[-45deg] transition-transform duration-300" />
      </button>
    </div>
  )
}
