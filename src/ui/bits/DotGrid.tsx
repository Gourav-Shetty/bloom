import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../../lib/use-reduced-motion'

export interface DotGridProps {
  className?: string
}

const SPACING = 18
const DOT_RADIUS = 1
const MAX_DPR = 2
const PROXIMITY = 90

/** The crimson ink, read from our tokens so the grid follows the Atelier palette. */
function inkColor(): string {
  if (typeof document === 'undefined') return '#6E1B24'
  const crimson = getComputedStyle(document.documentElement).getPropertyValue('--color-crimson').trim()
  return crimson || '#6E1B24'
}

/**
 * The Atelier's one ambient background: a faint crimson dot grid on a single
 * canvas that warms under the pointer. Adapted from ReactBits' DotGrid
 * (MIT + Commons Clause), which is WebGL; this keeps the look at a fraction
 * of the cost - DPR capped at 2, paused while the tab is hidden, and its
 * frame cancelled on unmount. Under reduced motion it is painted once and
 * left still.
 */
export function DotGrid({ className = '' }: DotGridProps) {
  const reducedMotion = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const color = inkColor()
    const view = { width: 1, height: 1 }
    const pointer = { x: -1, y: -1, inside: false, presence: 0 }
    let frame = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      view.width = Math.max(1, rect.width)
      view.height = Math.max(1, rect.height)
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      canvas.width = Math.round(view.width * dpr)
      canvas.height = Math.round(view.height * dpr)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = () => {
      context.clearRect(0, 0, view.width, view.height)
      context.fillStyle = color
      for (let y = SPACING / 2; y < view.height; y += SPACING) {
        for (let x = SPACING / 2; x < view.width; x += SPACING) {
          const distance = Math.hypot(x - pointer.x, y - pointer.y)
          const nearness =
            pointer.presence > 0 && distance < PROXIMITY
              ? (1 - distance / PROXIMITY) * pointer.presence
              : 0
          context.globalAlpha = 0.14 + nearness * 0.22
          context.beginPath()
          context.arc(x, y, DOT_RADIUS + nearness * 1.5, 0, Math.PI * 2)
          context.fill()
        }
      }
      context.globalAlpha = 1
    }

    const step = () => {
      frame = 0
      if (document.hidden) return
      const target = pointer.inside ? 1 : 0
      pointer.presence += (target - pointer.presence) * 0.18
      if (Math.abs(target - pointer.presence) < 0.01) pointer.presence = target
      draw()
      if (pointer.presence !== target) frame = requestAnimationFrame(step)
    }

    const wake = () => {
      if (frame || document.hidden) return
      frame = requestAnimationFrame(step)
    }

    const onResize = () => {
      resize()
      draw()
    }

    resize()
    draw()

    // Reduced motion: the grid is finished as painted - no loop, no pointer chase.
    if (reducedMotion) {
      window.addEventListener('resize', onResize)
      return () => {
        cancelAnimationFrame(frame)
        window.removeEventListener('resize', onResize)
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      pointer.x = x
      pointer.y = y
      pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height
      wake()
    }

    const onPointerOut = () => {
      pointer.inside = false
      wake()
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame)
        frame = 0
      } else {
        draw()
        wake()
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerout', onPointerOut)
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerout', onPointerOut)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [reducedMotion])

  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
