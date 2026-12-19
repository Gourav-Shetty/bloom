import { useReducedMotion } from '../../lib/use-reduced-motion'
import { BlurText } from '../bits/BlurText'

export interface StepTitleProps {
  /** 1-based step number, set as the small italic numeral above the title. */
  step: number
  title: string
  subtitle?: string
}

/**
 * The step's headline: a crimson numeral, the big serif title resolving in
 * word by word, and a quiet subtitle. Rises into place on each step change
 * unless the reader asked for reduced motion - and under reduced motion the
 * title text is rendered at once, never hidden.
 */
export function StepTitle({ step, title, subtitle }: StepTitleProps) {
  const reducedMotion = useReducedMotion()

  return (
    <header className={`flex flex-col gap-2${reducedMotion ? '' : ' atelier-rise'}`}>
      <p aria-hidden="true" className="font-serif text-2xl leading-none italic text-crimson">
        {String(step).padStart(2, '0')}
      </p>
      <h2 className="font-serif text-h1 text-atelier-ink focus:outline-hidden">
        <BlurText text={title} />
      </h2>
      {subtitle && <p className="font-sans text-body text-atelier-ink-soft">{subtitle}</p>}
    </header>
  )
}
