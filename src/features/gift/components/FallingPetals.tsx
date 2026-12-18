import { useState, type CSSProperties, type ReactNode } from 'react'
import { useReducedMotion } from '../../../lib/use-reduced-motion'

interface Petal {
  id: number
  type: string
  size: number
  left: number
  delay: number
  duration: number
  windSpeed: number
}

interface FallingPetalsProps {
  theme?: string | null
}

function createPetals(theme?: string | null): Petal[] {
  return Array.from({ length: 25 }).map((_, i) => {
    let type: string
    if (theme === 'golden-birthday') {
      type = Math.random() > 0.5 ? 'star' : 'confetti'
    } else if (theme === 'graduation-star') {
      type = Math.random() > 0.5 ? 'star' : 'cap'
    } else if (theme === 'friendship-sunshine') {
      type = Math.random() > 0.5 ? 'sun' : 'sunflower'
    } else if (theme === 'long-distance') {
      type = Math.random() > 0.5 ? 'plane' : 'heart'
    } else {
      type = Math.random() > 0.5 ? 'tulip' : 'rose'
    }

    return {
      id: i,
      type,
      size: Math.random() * 12 + 10,
      left: Math.random() * 100,
      delay: Math.random() * 15,
      duration: Math.random() * 12 + 8,
      windSpeed: Math.random() * 80 - 40,
    }
  })
}

/**
 * The petal field itself. Random petals are generated once per mount in a lazy
 * state initializer - never during render - and a new theme remounts the field
 * through its key, so each theme gets its own petals.
 */
function PetalField({ theme }: FallingPetalsProps) {
  const [petals] = useState<Petal[]>(() => createPetals(theme))

  return (
    <>
      {petals.map(p => {
        let content: ReactNode
        if (p.type === 'star') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-yellow-400/80">
              <path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z" />
            </svg>
          )
        } else if (p.type === 'confetti') {
          const colors = ['#FF6B6B', '#4DABF7', '#51CF66', '#FCC419', '#FF922B', '#B197FC']
          content = (
            <div className="h-full w-full rounded-xs opacity-80" style={{ backgroundColor: colors[p.id % colors.length] }} />
          )
        } else if (p.type === 'cap') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-indigo-200/70">
              <path d="M12 2L2 7L12 12L22 7L12 2ZM22 10v6c0 2-4 3.5-10 3.5S2 18 2 16v-6" />
            </svg>
          )
        } else if (p.type === 'sun') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-amber-300/80">
              <circle cx="12" cy="12" r="5" />
              <path stroke="currentColor" strokeWidth="2" d="M12 2v2M12 20v2M4 12H2M22 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4l1.4-1.4M17 7l1.4-1.4" />
            </svg>
          )
        } else if (p.type === 'sunflower') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-yellow-500/80">
              <circle cx="12" cy="12" r="4" fill="#5C3D2E" />
              <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="3 1.5" />
            </svg>
          )
        } else if (p.type === 'plane') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-blue-300/60">
              <path d="M2 21L23 12L2 3v7l15 2-15 2v7z" />
            </svg>
          )
        } else if (p.type === 'heart') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-400/80">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          )
        } else if (p.type === 'tulip') {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-300/80">
              <path d="M12 2C9.5 7 7 11 7 15C7 18.5 9 21 12 21C15 21 17 18.5 17 15C17 11 14.5 7 12 2Z" />
            </svg>
          )
        } else {
          content = (
            <svg viewBox="0 0 24 24" fill="currentColor" className="text-rose-600/80">
              <path d="M12 3C7 3 4 8 4 13C4 18 8 21 12 21C16 21 20 18 20 13C20 8 17 3 12 3Z" />
            </svg>
          )
        }

        const style = {
          left: `${p.left}%`,
          width: `${p.size}px`,
          height: `${p.size}px`,
          animationDelay: `${p.delay}s`,
          animationDuration: `${p.duration}s`,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'linear',
          top: '-5%',
          opacity: 0.65,
          '--drift': `${p.windSpeed}px`,
        } as CSSProperties

        return (
          <span key={p.id} className="animate-fall-petal absolute" style={style}>
            {content}
          </span>
        )
      })}
    </>
  )
}

// Floating Tulips & Roses Petals Component
export default function FallingPetals({ theme }: FallingPetalsProps) {
  const reducedMotion = useReducedMotion()
  // Decorative motion: with reduced motion nothing falls at all.
  if (reducedMotion) return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[15] select-none overflow-hidden">
      <PetalField key={theme ?? 'default'} theme={theme} />
    </div>
  )
}
