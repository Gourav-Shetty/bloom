import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Flower2, Sparkles } from 'lucide-react'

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

/**
 * The frame around every compose step: the floral stepper, the step content,
 * and the Back/Next rail. Whenever the step changes, focus moves to the new
 * step's heading so keyboard and screen reader users land on its content.
 */
export function Wizard({ step, totalSteps, onStepChange, busy = false, children }: WizardProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const previousStep = useRef(step)

  useEffect(() => {
    // Skip the first render (and StrictMode's repeated mount effect): focus
    // should only move in response to the user changing step.
    if (previousStep.current === step) return
    previousStep.current = step

    // Steps own their headings, so the frame finds the first one instead of
    // threading a ref through every step component.
    const heading = contentRef.current?.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus()
  }, [step])

  const steps = Array.from({ length: totalSteps }, (_, index) => index + 1)
  const isFirst = step === 1
  const isLast = step === totalSteps

  return (
    <div>
      <nav aria-label="Compose steps" className="relative mx-auto mb-10 max-w-md px-4">
        {/* The thread connecting the flowers, drawn behind them. */}
        <div
          aria-hidden="true"
          className="absolute top-5 right-4 left-4 -z-10 h-0.5 -translate-y-1/2 bg-[#D4A0A0]/35"
        />
        <ol className="flex items-center justify-between">
          {steps.map((n) => {
            const isCurrent = n === step
            const isDone = n < step
            return (
              <li
                key={n}
                aria-current={isCurrent ? 'step' : undefined}
                className="flex flex-col items-center"
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border border-[#D4A0A0]/30 bg-[#FDF8F4] shadow-xs transition-all duration-300 ${
                    isCurrent ? 'scale-115 ring-4 ring-rose-100/50' : ''
                  }`}
                >
                  <Flower2
                    aria-hidden="true"
                    className={`h-6 w-6 transition-all duration-300 ${
                      isCurrent
                        ? 'animate-pulse fill-pink-300 text-pink-500'
                        : isDone
                          ? 'fill-[#6B0F1A] text-[#6B0F1A]'
                          : 'fill-transparent text-[#D4A0A0]/40'
                    }`}
                  />
                </span>
                <span className="mt-1 font-sans text-[9px] font-bold tracking-wider text-stone-400">
                  Step {n}
                </span>
              </li>
            )
          })}
        </ol>
      </nav>

      <div ref={contentRef}>{children}</div>

      <div className="mt-8 flex items-center justify-between border-t-2 border-dashed border-[#D4A0A0]/20 pt-6">
        <button
          type="button"
          onClick={() => onStepChange(step - 1)}
          disabled={isFirst || busy}
          className={`flex min-h-11 items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
            isFirst
              ? 'cursor-not-allowed border border-stone-200/50 bg-stone-50/20 text-stone-300'
              : 'border-2 border-dashed border-[#D4A0A0] bg-white/70 text-stone-700 hover:bg-stone-50 active:scale-[0.98]'
          }`}
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Back
        </button>

        <button
          type="button"
          onClick={() => onStepChange(step + 1)}
          disabled={busy}
          className={`flex min-h-11 items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:shadow-lg active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 ${
            isLast
              ? 'bg-[#728C69] hover:bg-[#4B5E43]'
              : 'bg-[#6B0F1A] hover:bg-[#8B1A27]'
          }`}
        >
          {busy ? 'Locking in...' : isLast ? 'Generate Collage' : 'Next'}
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
