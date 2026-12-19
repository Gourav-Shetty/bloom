export interface StepperProps {
  /** Short step labels, in order. */
  steps: string[]
  /** Zero-based index of the active step. */
  current: number
}

/**
 * Progress through the six compose steps. Below `md` one line of context and
 * a hairline bar; from `md` every label, the active one inked in crimson.
 * The labels stay in the DOM at every width, so the list is always complete
 * for assistive tech.
 */
export function Stepper({ steps, current }: StepperProps) {
  const total = steps.length
  if (total === 0) return null

  const active = Math.min(Math.max(current, 0), total - 1)
  const progress = ((active + 1) / total) * 100

  return (
    <nav aria-label="Progress">
      {/* Below md: where we are, and how far the thread has run. */}
      <div className="md:hidden">
        <p className="font-sans text-[0.6875rem] tracking-[0.18em] text-atelier-ink-soft uppercase">
          Step {active + 1} of {total}
        </p>
        <div
          role="progressbar"
          aria-label="Step progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={active + 1}
          aria-valuetext={`Step ${active + 1} of ${total}`}
          className="mt-3 h-px w-full bg-atelier-hairline"
        >
          <div className="h-px bg-crimson" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* md+: the whole thread, every label named. */}
      <ol className="hidden md:flex md:items-center">
        {steps.map((step, index) => {
          const isActive = index === active
          return (
            <li
              key={step}
              aria-current={isActive ? 'step' : undefined}
              className={`flex flex-1 items-center gap-2 font-sans text-[0.6875rem] tracking-[0.12em] uppercase last:flex-none ${
                isActive ? 'font-semibold text-crimson' : 'text-atelier-ink-faint'
              }`}
            >
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <span>{step}</span>
              {index < total - 1 && (
                <span
                  aria-hidden="true"
                  className={`mx-1 h-px flex-1 ${
                    index < active ? 'bg-crimson' : 'bg-atelier-hairline'
                  }`}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
