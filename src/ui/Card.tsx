import type { HTMLAttributes } from 'react'

export type CardTone = 'paper' | 'plain'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone
}

const TONES: Record<CardTone, string> = {
  // Parchment texture already carries its own tan hairline.
  paper: 'bg-parchment',
  plain: 'bg-surface border border-line',
}

/** A scrapbook surface: one radius, one warm shadow, two tones. */
export function Card({ tone = 'paper', className, ...props }: CardProps) {
  return (
    <div
      className={`rounded-card shadow-card ${TONES[tone]}${className ? ` ${className}` : ''}`}
      {...props}
    />
  )
}
