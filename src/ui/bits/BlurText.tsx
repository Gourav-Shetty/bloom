import { motion } from 'motion/react'
import { useReducedMotion } from '../../lib/use-reduced-motion'

export interface BlurTextProps {
  text: string
  className?: string
  /** Milliseconds between each word's start. */
  delay?: number
}

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * The Atelier title resolving into focus, one word after another. Adapted
 * from ReactBits' BlurText (MIT + Commons Clause) to Motion and our own
 * utilities; the finished sentence is what assistive tech reads, and under
 * reduced motion it is simply rendered at once.
 */
export function BlurText({ text, className = '', delay = 200 }: BlurTextProps) {
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return <span className={className}>{text}</span>

  const words = text.split(' ')

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex flex-wrap">
        {words.map((word, index) => (
          <motion.span
            key={`${word}-${index}`}
            className="inline-block will-change-[transform,filter,opacity]"
            initial={{ opacity: 0, filter: 'blur(8px)', y: 6 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            transition={{ duration: 0.5, delay: (index * delay) / 1000, ease: EASE }}
          >
            {index < words.length - 1 ? `${word}\u00A0` : word}
          </motion.span>
        ))}
      </span>
    </span>
  )
}
