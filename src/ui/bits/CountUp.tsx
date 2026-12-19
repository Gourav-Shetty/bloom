import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../lib/use-reduced-motion'

export interface CountUpProps {
  to: number
  className?: string
}

const DURATION = 900

/** Settles the numeral quickly at first, then eases into its final value. */
function easeOut(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * A numeral that counts up to its value. Adapted from ReactBits' CountUp
 * (MIT + Commons Clause) without the odometer machinery - one frame loop,
 * cancelled on unmount or when the reader prefers reduced motion, in which
 * case the final number is simply shown.
 */
export function CountUp({ to, className = '' }: CountUpProps) {
  const reducedMotion = useReducedMotion()
  const [value, setValue] = useState(0)
  const frame = useRef(0)

  useEffect(() => {
    if (reducedMotion) return
    let start: number | null = null
    const tick = (now: number) => {
      start ??= now
      const progress = Math.min(1, (now - start) / DURATION)
      setValue(progress === 1 ? to : Math.round(to * easeOut(progress)))
      if (progress < 1) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [to, reducedMotion])

  return <span className={className}>{reducedMotion ? to : value}</span>
}
