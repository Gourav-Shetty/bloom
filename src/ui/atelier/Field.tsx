import type { ReactNode } from 'react'

export interface FieldProps {
  /** The control's id; the label points at it and messages are suffixed from it. */
  id: string
  label: string
  error?: string
  hint?: string
  children: ReactNode
}

/**
 * One labelled field in the Atelier manner: a quiet uppercase label, the
 * caller's control, and a single message line beneath it - the error when
 * there is one, the hint otherwise. The control keeps its own styling and
 * wires `aria-describedby` to `${id}-error` / `${id}-hint`.
 */
export function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="font-sans text-[0.6875rem] font-medium tracking-[0.18em] text-atelier-ink-soft uppercase"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" id={`${id}-error`} className="font-sans text-caption text-crimson">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="font-sans text-caption text-atelier-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
