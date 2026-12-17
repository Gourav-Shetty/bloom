import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ArrowRight } from 'lucide-react'

interface BouquetStageProps {
  bouquetStyle?: string
  onNext: () => void
}

// Stage 4: bouquet reveal.
export default function BouquetStage({ bouquetStyle, onNext }: BouquetStageProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const q = gsap.utils.selector(root)
    const tl = gsap.timeline()
    tl.fromTo(q('.single-bouquet-img'),
      { clipPath: 'inset(100% 0% 0% 0%)', opacity: 0, scale: 0.95 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, scale: 1, duration: 1.8, ease: 'power2.inOut' }
    )
    tl.fromTo(q('.reveal-caption'),
      { opacity: 0, y: 15 },
      { opacity: 1, y: 0, duration: 0.6 },
      '-=0.3'
    )
  }, [])

  return (
    <div
      ref={rootRef}
      className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#4a5c3f' }}
    >
      <div className="text-center space-y-6 max-w-sm">
        <div className="relative w-64 h-[350px] mx-auto flex items-center justify-center overflow-hidden">
          <img
            src={bouquetStyle === 'spring-tulips' ? '/assets/tulips.webp' : '/assets/bouquet.webp'}
            alt="Illustrated Bouquet"
            className="single-bouquet-img w-full h-full object-contain pointer-events-none drop-shadow-2xl"
          />
        </div>

        <div className="reveal-caption space-y-6">
          <div>
            <h2 className="font-script text-white text-4xl leading-relaxed">
              picked just for you
            </h2>
            <p className="text-sage-light text-xs mt-1 uppercase tracking-[0.2em] font-semibold">
              Bouquet style: {bouquetStyle?.split('-').join(' ')}
            </p>
          </div>

          <button
            onClick={onNext}
            className="mx-auto bg-white text-sage-dark px-6 py-3 rounded-full hover:bg-stone-100 transition-all shadow-lg text-sm font-semibold flex items-center gap-2"
          >
            Read Sealed Letter <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
