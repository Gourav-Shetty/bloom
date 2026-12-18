import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'ghost' | 'seal'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

// One button family: every variant shares the shape, focus ring and motion.
const BASE =
  'inline-flex items-center justify-center gap-2 rounded-control font-sans font-medium tracking-wide transition-[color,background-color,border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:pointer-events-none disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-crimson text-cream-light shadow-card hover:bg-crimson-dark active:bg-crimson-dark active:shadow-none',
  ghost:
    'bg-transparent text-crimson border border-tan/50 hover:border-crimson/40 hover:bg-crimson/5',
  seal: 'bg-crimson-dark text-cream-light ring-1 ring-inset ring-tan/60 shadow-lift hover:bg-crimson',
}

// Every size keeps a 44px minimum target; size changes padding and type, not reach.
const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-4 text-caption',
  md: 'min-h-12 px-6 text-body',
  lg: 'min-h-14 px-8 text-body',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]}${className ? ` ${className}` : ''}`}
      {...props}
    />
  )
}
