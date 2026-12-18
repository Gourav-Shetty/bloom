import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ArrowRight } from 'lucide-react'
import { useReducedMotion } from '../../../../lib/use-reduced-motion'
import { Button } from '../../../../ui/Button'

interface BouquetStageProps {
  bouquetStyle?: string
  onNext: () => void
}

const humanizeStyle = (style?: string) => style?.split('-').join(' ')

// Stage 4: bouquet reveal.
export default function BouquetStage({ bouquetStyle, onNext }: BouquetStageProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()

  // With reduced motion the timeline never runs, so the markup simply renders
  // in its final state instead of being animated into it.
  useEffect(() => {
    const root = rootRef.current
    if (!root || reducedMotion) return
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
    return () => {
      tl.kill()
    }
  }, [reducedMotion])

  return (
    <div
      ref={rootRef}
      className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#4a5c3f' }}
    >
      <div className="max-w-sm space-y-6 text-center">
        <div className="relative mx-auto flex h-[350px] w-64 items-center justify-center overflow-hidden">
          <img
            src={bouquetStyle === 'spring-tulips' ? '/assets/tulips.webp' : '/assets/bouquet.webp'}
            alt={bouquetStyle ? `Illustrated bouquet of ${humanizeStyle(bouquetStyle)}` : 'Illustrated bouquet'}
            className="single-bouquet-img pointer-events-none h-full w-full object-contain drop-shadow-2xl"
          />
        </div>

        <div className="reveal-caption space-y-6">
          <div>
            <h2 className="font-script text-4xl leading-relaxed text-white">
              picked just for you
            </h2>
            {bouquetStyle && (
              <p className="mt-1 font-sans text-caption font-semibold uppercase tracking-[0.2em] text-cream-light">
                {humanizeStyle(bouquetStyle)}
              </p>
            )}
          </div>

          <Button variant="seal" size="lg" onClick={onNext}>
            Read the sealed letter
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
