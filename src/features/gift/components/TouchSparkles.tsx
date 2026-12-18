import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../../../lib/use-reduced-motion'

type ParticleShape = 'star' | 'heart'

/** Above this the trail stops adding: a fast pointer must not grow unbounded. */
const MAX_PARTICLES = 160

// High-Performance Fullscreen Touch Sparkles Particle Trail
export default function TouchSparkles() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    // Reduced motion: no trail at all - no canvas work, no loop, no listeners.
    if (reducedMotion) return

    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    // Explicit type: narrowings don't reach the Particle class methods below.
    const ctx: CanvasRenderingContext2D = context

    const particles: Particle[] = []
    let animationFrameId: number | null = null
    let pixelRatio = 1

    // Draw at device resolution so the sparkles are sharp on retina phones;
    // past 2x the pixels cost memory without visible detail on these soft shapes.
    const resizeCanvas = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * pixelRatio)
      canvas.height = Math.floor(window.innerHeight * pixelRatio)
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }
    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    class Particle {
      x: number
      y: number
      size: number
      speedX: number
      speedY: number
      color: string
      opacity: number
      decay: number
      shape: ParticleShape
      rotation: number
      rotSpeed: number

      constructor(x: number, y: number) {
        this.x = x
        this.y = y
        this.size = Math.random() * 8 + 4 // between 4px and 12px
        this.speedX = Math.random() * 2 - 1 // drift left/right
        this.speedY = Math.random() * -1.5 - 0.5 // float up
        this.color = Math.random() > 0.4 ? '#F3C68F' : '#FFA6C9' // gold or soft pink
        this.opacity = 1
        this.decay = Math.random() * 0.02 + 0.015 // fade rate
        this.shape = Math.random() > 0.5 ? 'star' : 'heart'
        this.rotation = Math.random() * Math.PI * 2
        this.rotSpeed = Math.random() * 0.05 - 0.025
      }

      update() {
        this.x += this.speedX
        this.y += this.speedY
        this.opacity -= this.decay
        this.rotation += this.rotSpeed
      }

      draw() {
        ctx.save()
        ctx.translate(this.x, this.y)
        ctx.rotate(this.rotation)
        ctx.globalAlpha = this.opacity
        ctx.fillStyle = this.color

        if (this.shape === 'star') {
          // Draw a 4-pointed star
          ctx.beginPath()
          ctx.moveTo(0, -this.size)
          ctx.lineTo(this.size * 0.25, -this.size * 0.25)
          ctx.lineTo(this.size, 0)
          ctx.lineTo(this.size * 0.25, this.size * 0.25)
          ctx.lineTo(0, this.size)
          ctx.lineTo(-this.size * 0.25, this.size * 0.25)
          ctx.lineTo(-this.size, 0)
          ctx.lineTo(-this.size * 0.25, -this.size * 0.25)
          ctx.closePath()
          ctx.fill()
        } else {
          // Draw a heart shape
          ctx.beginPath()
          ctx.moveTo(0, this.size * 0.3)
          ctx.bezierCurveTo(-this.size * 0.5, -this.size * 0.3, -this.size, 0, -this.size, this.size * 0.4)
          ctx.bezierCurveTo(-this.size, this.size * 0.85, -this.size * 0.2, this.size * 1.1, 0, this.size * 1.4)
          ctx.bezierCurveTo(this.size * 0.2, this.size * 1.1, this.size, this.size * 0.85, this.size, this.size * 0.4)
          ctx.bezierCurveTo(this.size, 0, this.size * 0.5, -this.size * 0.3, 0, this.size * 0.3)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      }
    }

    const addParticles = (x: number, y: number, count = 2) => {
      for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y))
      }
      if (particles.length > MAX_PARTICLES) {
        particles.splice(0, particles.length - MAX_PARTICLES)
      }
    }

    // One pointer stream covers mouse, pen and touch without double-firing.
    const handlePointerMove = (e: PointerEvent) => {
      addParticles(e.clientX, e.clientY)
    }
    window.addEventListener('pointermove', handlePointerMove)

    const animate = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.update()
        if (p.opacity <= 0) {
          particles.splice(i, 1)
        } else {
          p.draw()
        }
      }

      animationFrameId = requestAnimationFrame(animate)
    }

    const startLoop = () => {
      if (animationFrameId !== null) return
      animationFrameId = requestAnimationFrame(animate)
    }

    const stopLoop = () => {
      if (animationFrameId === null) return
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }

    // A hidden tab gets no frames: stop the loop and resume on return.
    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    if (!document.hidden) startLoop()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      stopLoop()
    }
  }, [reducedMotion])

  if (reducedMotion) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[40] h-full w-full"
      style={{ mixBlendMode: 'screen' }}
    />
  )
}
