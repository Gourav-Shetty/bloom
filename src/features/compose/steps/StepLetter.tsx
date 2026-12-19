import { Field, PaperCard } from '../../../ui/atelier'
import type { FieldErrors } from '../validation'

interface StepLetterProps {
  monogram: string
  message: string
  /** Inline messages keyed by field name; the message textarea's id is the key. */
  errors?: FieldErrors
  onMessageChange: (value: string) => void
}

/** The letter is capped as a guardrail, not a database constraint. */
const MESSAGE_LIMIT = 2000

/**
 * Step 3: the love letter, written in script on warm paper. The counter reads
 * against the cap and the textarea carries `maxLength`, so the letter can
 * never grow past what the field promises.
 */
export default function StepLetter({
  monogram,
  message,
  errors = {},
  onMessageChange,
}: StepLetterProps) {
  const hasError = Boolean(errors.message)

  return (
    <Field id="message" label="Your heartfelt message" error={errors.message}>
      <PaperCard
        className={
          hasError ? 'ring-1 ring-crimson' : 'focus-within:ring-1 focus-within:ring-crimson'
        }
      >
        <div className="mb-5 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-atelier-hairline-strong font-serif text-[0.65rem] tracking-[0.15em] text-crimson"
          >
            {monogram ? monogram.substring(0, 2).toUpperCase() : 'B'}
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-atelier-hairline" />
        </div>
        <textarea
          id="message"
          value={message}
          maxLength={MESSAGE_LIMIT}
          onChange={(e) => onMessageChange(e.target.value)}
          placeholder="My dearest... write your letters, secrets, and declarations here."
          rows={8}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? 'message-error message-count' : 'message-count'}
          className="min-h-52 w-full resize-none border-0 bg-transparent font-script text-2xl leading-relaxed tracking-wide text-atelier-ink placeholder:text-atelier-ink-faint focus:outline-hidden"
        />
      </PaperCard>
      <p id="message-count" className="text-right font-sans text-caption tabular-nums text-atelier-ink-soft">
        {message.length} / {MESSAGE_LIMIT}
      </p>
    </Field>
  )
}
