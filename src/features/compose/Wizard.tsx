import { Children, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { StepTitle, Stepper } from '../../ui/atelier'
import { useReducedMotion } from '../../lib/use-reduced-motion'

export interface WizardProps {
  /** Current step, 1-based. */
  step: number
  /** How many steps exist; the last one submits instead of advancing. */
  totalSteps: number
  /**
   * Called with the step to move to: `step - 1` for Back, `step + 1` for Next,
   * and `totalSteps + 1` when the last step's primary action submits.
   */
  onStepChange(step: number): void
  /** True while the final submission is in flight; locks the navigation rail. */
  busy?: boolean
  /** Short labels for the progress thread, in order. Defaults to "Step N". */
  labels?: string[]
  /** The step's headline, resolved into focus word by word. */
  title: string
  /** One quiet line under the headline. */
  subtitle?: string
  children: ReactNode
}

const FIELD_ERROR_CLASS = 'mt-1 font-sans text-sm text-red-700'

/**
 * The inline error for one field. Rendered as an alert so a screen reader
 * announces it as soon as a failed Next shows it, and linked to its input
 * through `${field}-error` (the input's aria-describedby).
 */
export function FieldError({ field, message }: { field: string; message?: string }) {
  if (!message) return null
  return (
    <p id={`${field}-error`} role="alert" className={FIELD_ERROR_CLASS}>
      {message}
    </p>
  )
}

const EASE = [0.22, 1, 0.36, 1] as const

/** The step's content settles in one block after another. */
const STAGGER_PARENT: Variants = {
  hidden: {},
  show: { transition: { delayChildren: 0.08, staggerChildren: 0.06 } },
}

const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } },
}

/**
 * The frame around every compose step: the Atelier progress thread, the step
 * title, the step content settling in with a small stagger, and the Back/Next
 * rail. Whenever the step changes, focus moves to the new step's heading so
 * keyboard and screen reader users land on its content.
 */
export function Wizard({
  step,
  totalSteps,
  onStepChange,
  busy = false,
  labels,
  title,
  subtitle,
  children,
}: WizardProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const previousStep = useRef(step)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    // Skip the first render (and StrictMode's repeated mount effect): focus
    // should only move in response to the user changing step.
    if (previousStep.current === step) return
    previousStep.current = step

    // The step title is the first heading in the content region; finding it
    // here keeps every step component free of ref-threading.
    const heading = contentRef.current?.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus()
  }, [step])

  const stepLabels = labels ?? Array.from({ length: totalSteps }, (_, index) => `Step ${index + 1}`)
  const isFirst = step === 1
  const isLast = step === totalSteps

  return (
    <div className="flex flex-col">
      <Stepper steps={stepLabels} current={step - 1} />

      <div ref={contentRef} className="mt-10 flex flex-col gap-8">
        <StepTitle key={step} step={step} title={title} subtitle={subtitle} />

        <motion.div
          key={`content-${step}`}
          variants={STAGGER_PARENT}
          initial={reducedMotion ? false : 'hidden'}
          animate="show"
        >
          {Children.map(children, (child, index) => (
            <motion.div key={index} variants={STAGGER_ITEM}>
              {child}
            </motion.div>
          ))}
        </motion.div>
      </div>

      <div className="mt-10 flex items-center justify-between border-t border-atelier-hairline pt-6">
        <button
          type="button"
          onClick={() => onStepChange(step - 1)}
          disabled={isFirst || busy}
          className="flex min-h-11 items-center gap-1.5 font-sans text-[0.6875rem] font-medium tracking-[0.18em] text-atelier-ink-soft uppercase transition-colors hover:text-crimson disabled:cursor-not-allowed disabled:text-atelier-ink-faint disabled:hover:text-atelier-ink-faint"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Back
        </button>

        <button
          type="button"
          onClick={() => onStepChange(step + 1)}
          disabled={busy}
          className="flex min-h-11 items-center gap-2 rounded-full bg-crimson px-6 font-sans text-[0.6875rem] font-semibold tracking-[0.18em] text-atelier-paper uppercase transition-colors hover:bg-crimson-dark active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? 'Sealing...' : isLast ? 'Seal it' : 'Next'}
          {isLast ? (
            <Sparkles aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  )
}
