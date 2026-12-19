import type { ReactNode } from 'react'

export interface PaperCardProps {
  children: ReactNode
  className?: string
}

/**
 * The Atelier surface: warm paper, one hairline, a soft radius - flat by
 * design, no shadow. The dot grid stays on the canvas behind it.
 */
export function PaperCard({ children, className }: PaperCardProps) {
  return (
    <div
      className={`rounded-atelier border border-atelier-hairline bg-atelier-paper p-6 sm:p-8${
        className ? ` ${className}` : ''
      }`}
    >
      {children}
    </div>
  )
}
