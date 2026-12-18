import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { REVEAL_THRESHOLD, scratchPercentage } from '../../../lib/scratch'

export interface ScratchPhotoProps {
  imageSrc: string
  /** Describes the photo for screen readers, e.g. "Memory photo 1 of 3". */
  alt: string
  orderIndex: number
  onReveal: () => void
  onImageError?: () => void
}

/**
 * A polaroid whose photo is hidden under a scratchable canvas. Pointer,
 * touch and pen all arrive as one pointer sequence; keyboard and assistive
 * technology users get the "Reveal photo" button instead.
 */
export default function ScratchPhoto({
  imageSrc,
  alt,
  orderIndex,
  onReveal,
  onImageError,
}: ScratchPhotoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Refs, not state: a fast move can arrive before React re-renders.
  const scratchingRef = useRef(false)
  const activePointerRef = useRef<number | null>(null)
  const revealedRef = useRef(false)
  const [isRevealed, setIsRevealed] = useState(false) // hides the canvas completely
  const [isFading, setIsFading] = useState(false) // fades the canvas out

  // Random rotation for the collage sticker look, between -4 and +4 degrees.
  const [rotation] = useState(() => (Math.random() * 8 - 4).toFixed(1))

  useEffect(() => {
    if (isRevealed) return

    const canvas = canvasRef.current
    // Size from the square photo surface itself, never the padded card
    // wrapper: the pointer coordinates are relative to the canvas's box, so a
    // wider bitmap shifts the scratch trail away from the finger.
    const surface = canvas?.parentElement
    if (!canvas || !surface) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const paintCover = (width: number, height: number) => {
      // Gradient cover
      const grad = ctx.createLinearGradient(0, 0, width, height)
      grad.addColorStop(0, '#F6E4E6')
      grad.addColorStop(0.5, '#F4D3D6')
      grad.addColorStop(1, '#E1B8BC')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)

      // Texture noise
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'
      for (let i = 0; i < 5000; i++) {
        const x = Math.random() * width
        const y = Math.random() * height
        ctx.fillRect(x, y, 1, 1)
      }

      // Border highlight
      ctx.strokeStyle = 'rgba(201, 158, 102, 0.35)'
      ctx.lineWidth = 4
      ctx.strokeRect(0, 0, width, height)

      // Prompt label
      ctx.fillStyle = '#6E1B24'
      ctx.font = 'bold 16px Outfit, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.fillText('scratch me ✦', width / 2, height / 2)
    }

    // The bitmap must match the surface's CSS pixels or the trail drifts.
    const sizeCanvas = () => {
      const width = surface.clientWidth
      const height = surface.clientHeight
      if (!width || !height) return
      if (canvas.width === width && canvas.height === height) return
      canvas.width = width
      canvas.height = height
      // Resizing clears the bitmap; repaint the cover at the new size.
      paintCover(width, height)
    }

    sizeCanvas()

    // A rotation or a window resize changes the surface size: re-size and
    // repaint so scratching keeps working at the new geometry.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', sizeCanvas)
      return () => window.removeEventListener('resize', sizeCanvas)
    }
    const observer = new ResizeObserver(sizeCanvas)
    observer.observe(surface)
    return () => observer.disconnect()
  }, [isRevealed])

  const getCoordinates = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const draw = (x: number, y: number) => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = 40
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const revealCard = () => {
    if (revealedRef.current) return
    revealedRef.current = true
    setIsFading(true)
    onReveal()
  }

  const checkScratchPercentage = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    if (!width || !height) return

    const imageData = ctx.getImageData(0, 0, width, height)
    const pixels = imageData.data

    // scratchPercentage samples an alpha channel: one byte per pixel.
    const alpha = new Uint8ClampedArray(pixels.length / 4)
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = pixels[i * 4 + 3]
    }

    // Reveal once enough of the surface is erased.
    if (scratchPercentage(alpha) > REVEAL_THRESHOLD) {
      revealCard()
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isFading || isRevealed || revealedRef.current) return
    // One pointer scratches at a time: a second finger must not draw.
    if (activePointerRef.current !== null) return
    activePointerRef.current = event.pointerId
    scratchingRef.current = true
    // Keep receiving moves when the finger or cursor slips off the canvas.
    event.currentTarget.setPointerCapture?.(event.pointerId)

    const coords = getCoordinates(event)
    const ctx = canvasRef.current?.getContext('2d')
    if (!coords || !ctx) return
    ctx.beginPath()
    ctx.moveTo(coords.x, coords.y)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    // Moves from any other pointer are not part of this scratch gesture.
    if (activePointerRef.current !== event.pointerId) return
    if (!scratchingRef.current || revealedRef.current) return
    const coords = getCoordinates(event)
    if (!coords) return
    draw(coords.x, coords.y)
  }

  const handlePointerEnd = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerRef.current !== event.pointerId) return
    activePointerRef.current = null
    if (!scratchingRef.current) return
    scratchingRef.current = false
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    }
    checkScratchPercentage()
  }

  // Unique washi tape design based on index
  const washiColors = [
    'bg-rose-200/55 text-rose-800',
    'bg-sage-light/50 text-sage-dark',
    'bg-tan-light/50 text-tan-dark',
    'bg-rose-100/60 text-rose-900',
    'bg-indigo-100/50 text-indigo-900',
    'bg-amber-100/55 text-amber-900',
  ]
  const washiColor = washiColors[orderIndex % washiColors.length]
  const washiRotation = orderIndex % 2 === 0 ? 'rotate-[-5deg]' : 'rotate-[3deg]'

  return (
    <div
      style={{ transform: `rotate(${rotation}deg)` }}
      className={`relative w-[240px] shrink-0 select-none border border-stone-200/50 bg-white p-3 pb-10 shadow-2xl transition-all duration-700 ease-out ${
        isRevealed ? 'scale-[1.02] shadow-2xl' : 'hover:scale-[1.01]'
      }`}
    >
      {/* Decorative washi tape */}
      <div
        aria-hidden="true"
        className={`absolute -top-3 left-[28%] z-20 flex h-[22px] w-[75px] items-center justify-center ${washiColor} ${washiRotation} shadow-xs backdrop-blur-[0.5px] pointer-events-none select-none`}
        style={{
          clipPath:
            'polygon(0% 15%, 4% 0%, 96% 0%, 100% 15%, 98% 85%, 100% 100%, 0% 100%, 2% 85%)', // torn edge
          backgroundImage: 'radial-gradient(circle, rgba(255, 255, 255, 0.2) 20%, transparent 20%)',
          backgroundSize: '8px 8px',
        }}
      >
        <span className="text-[7px] font-bold uppercase tracking-widest opacity-30">✿ BLOOM ✿</span>
      </div>

      {/* Square photo container */}
      <div className="relative aspect-square w-full overflow-hidden bg-stone-100">
        <img
          src={imageSrc}
          alt={alt}
          onError={onImageError}
          className="pointer-events-none h-full w-full object-cover"
        />

        <canvas
          ref={canvasRef}
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onTransitionEnd={() => {
            if (isFading) setIsRevealed(true)
          }}
          className={`scratch-surface absolute inset-0 touch-none transition-opacity duration-[400ms] ease-out ${
            isFading ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          style={{ display: isRevealed ? 'none' : 'block' }}
        />
      </div>

      {/*
        Keyboard/AT path: hidden until focused, then it becomes a full-width
        button under the photo. Mouse and touch users keep scratching.
      */}
      <button
        type="button"
        onClick={revealCard}
        aria-label={`Reveal photo: ${alt}`}
        className="sr-only focus:not-sr-only focus:mt-3 focus:inline-flex focus:min-h-11 focus:w-full focus:items-center focus:justify-center focus:gap-2 focus:rounded-control focus:bg-crimson focus:px-4 focus:font-sans focus:text-caption focus:text-cream-light focus:shadow-card focus:outline-2 focus:outline-offset-2 focus:outline-crimson"
      >
        <Sparkles aria-hidden="true" className="h-4 w-4" />
        Reveal photo
      </button>

      {isFading && !isRevealed && (
        <div className="absolute right-5 top-5 flex motion-safe:animate-pulse items-center gap-1 rounded-full bg-sage-dark/95 px-2 py-1 font-sans text-[10px] text-white shadow-md">
          <Sparkles aria-hidden="true" className="h-3 w-3" /> Revealed
        </div>
      )}
    </div>
  )
}
