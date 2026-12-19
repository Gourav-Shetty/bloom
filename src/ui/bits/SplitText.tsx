import { motion } from 'motion/react'
import { useReducedMotion } from '../../lib/use-reduced-motion'

export interface SplitTextProps {
  text: string
  className?: string
}

const EASE = [0.22, 1, 0.36, 1] as const
const STAGGER = 0.04

/**
 * A wordmark arriving letter by letter. Adapted from ReactBits' SplitText
 * (MIT + Commons Clause): the GSAP split is replaced with plain characters
 * animated by Motion, the full text stays readable to assistive tech, and
 * reduced motion renders it complete immediately.
 */
export function SplitText({ text, className = '' }: SplitTextProps) {
  const reducedMotion = useReducedMotion()
  if (reducedMotion) return <span className={className}>{text}</span>

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex flex-wrap">
        {Array.from(text).map((char, index) => (
          <motion.span
            key={`${char}-${index}`}
            className="inline-block will-change-[transform,opacity]"
            initial={{ opacity: 0, y: '0.35em' }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * STAGGER, ease: EASE }}
          >
            {char === ' ' ? '\u00A0' : char}
          </motion.span>
        ))}
      </span>
    </span>
  )
}
