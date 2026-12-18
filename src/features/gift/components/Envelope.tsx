import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useReducedMotion } from '../../../lib/use-reduced-motion'

interface EnvelopeProps {
  monogram?: string
  onOpen: () => void
}

// Interactive Monogram Envelope with Split Wax Seal
export default function Envelope({ monogram, onOpen }: EnvelopeProps) {
  const [isOpened, setIsOpened] = useState(false)
  const [isOpening, setIsOpening] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()

  const letterL = monogram ? monogram.charAt(0).toUpperCase() : 'R'
  const letterR = monogram ? monogram.charAt(monogram.length - 1).toUpperCase() : 'J'

  const handleOpen = () => {
    if (isOpening || isOpened) return

    // The seal is decorative motion: with reduced motion, skip straight to
    // the letter.
    if (reducedMotion) {
      setIsOpened(true)
      onOpen()
      return
    }

    const root = rootRef.current
    if (!root) return
    setIsOpening(true)

    // Scope the class selectors to this envelope so the timeline cannot touch
    // elements from another stage. The root itself is not matched by
    // querySelectorAll, so it is targeted directly below.
    const q = gsap.utils.selector(root)
    const tl = gsap.timeline({
      onComplete: () => {
        setIsOpened(true)
        onOpen()
      },
    })

    // 1. Shake the seal
    tl.to(q('.wax-seal-wrapper'), {
      rotation: 'random(-6, 6)',
      x: 'random(-4, 4)',
      y: 'random(-4, 4)',
      duration: 0.08,
      repeat: 6,
      yoyo: true,
    })

    // 2. Crack and split the seal halves
    tl.to(q('.wax-seal-left'), {
      x: -45,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.inOut',
    }, '+=0.1')

    tl.to(q('.wax-seal-right'), {
      x: 45,
      opacity: 0,
      duration: 0.7,
      ease: 'power2.inOut',
    }, '<')

    // 3. Open the top envelope flap
    tl.to(q('.envelope-flap'), {
      transformOrigin: 'top center',
      rotateX: -180,
      duration: 0.8,
      ease: 'power1.inOut',
    }, '-=0.4')

    // 4. Slide envelope down and fade out
    tl.to(root, {
      y: 100,
      opacity: 0,
      duration: 0.6,
      ease: 'power2.in',
    }, '-=0.2')
  }

  return (
    <div
      ref={rootRef}
      className="envelope-container relative w-72 h-48 md:w-80 md:h-56 bg-cream border border-tan/30 rounded-lg shadow-2xl flex items-center justify-center overflow-visible z-20"
    >
      {/* Top Flap (folded down originally) */}
      <div
        className="envelope-flap absolute top-0 left-0 right-0 h-1/2 bg-cream-dark border-b border-tan/20 z-10 origin-top"
        style={{
          clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)',
          perspective: '1000px',
        }}
      />

      {/* Envelope interior letter (peek) */}
      <div className="absolute inset-4 bg-parchment rounded-sm shadow-inner flex items-center justify-center font-serif text-[10px] text-stone-400">
        PEEK IN...
      </div>

      {/* Bottom pocket of envelope */}
      <div
        className="absolute inset-0 bg-linear-to-t from-cream-dark to-cream border-t border-tan/10 z-20"
        style={{
          clipPath: 'polygon(0% 40%, 100% 40%, 100% 100%, 0% 100%)',
        }}
      />

      {/* Wax Seal split wrapper: a real button, so the seal opens by tap,
          click, Enter or Space. */}
      <button
        type="button"
        className="wax-seal-wrapper absolute z-30 flex h-24 w-24 cursor-pointer select-none items-center justify-center transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tan-light active:scale-95 disabled:cursor-default"
        onClick={handleOpen}
        disabled={isOpening || isOpened}
        aria-label="Open the sealed letter"
        style={{ top: '40%', left: '50%', transform: 'translate(-50%, -50%)' }}
      >
        {/* Left Seal Half */}
        <div
          className="wax-seal-left absolute inset-0 bg-linear-to-br from-red-700 via-crimson to-crimson-dark border border-red-800 shadow-md flex items-center justify-center overflow-hidden"
          style={{
            clipPath: 'polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%, 15% 90%, 5% 50%)',
            borderRadius: '50% 0 0 50%',
          }}
        >
          <div className="w-[60px] h-[60px] rounded-full border-[2.5px] border-red-800/40 shadow-inner flex flex-col items-center justify-center text-center relative translate-x-[15px]">
            <span className="font-serif text-lg font-bold tracking-widest text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] uppercase">
              {letterL}
            </span>
          </div>
        </div>

        {/* Right Seal Half */}
        <div
          className="wax-seal-right absolute inset-0 bg-linear-to-br from-red-700 via-crimson to-crimson-dark border border-red-800 shadow-md flex items-center justify-center overflow-hidden"
          style={{
            clipPath: 'polygon(50% 0%, 100% 0%, 95% 50%, 85% 90%, 50% 100%)',
            borderRadius: '0 50% 50% 0',
          }}
        >
          <div className="w-[60px] h-[60px] rounded-full border-[2.5px] border-red-800/40 shadow-inner flex flex-col items-center justify-center text-center relative -translate-x-[15px]">
            <span className="font-serif text-lg font-bold tracking-widest text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] uppercase">
              {letterR}
            </span>
          </div>
        </div>

        {/* Small gold sparkle stamp label */}
        <div className="absolute bottom-[-16px] bg-crimson-dark border border-tan/30 text-amber-200 text-[8px] font-sans font-bold tracking-widest px-2 py-0.5 rounded-sm shadow-sm pointer-events-none uppercase">
          press seal
        </div>
      </button>
    </div>
  )
}
