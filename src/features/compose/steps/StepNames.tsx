import { Field } from '../../../ui/atelier'
import type { FieldErrors } from '../validation'

interface StepNamesProps {
  senderName: string
  recipientName: string
  monogram: string
  pin: string
  scheduledFor: string
  /** Inline messages keyed by field name; the field's input id matches the key. */
  errors?: FieldErrors
  onSenderNameChange: (value: string) => void
  onRecipientNameChange: (value: string) => void
  onMonogramChange: (value: string) => void
  onPinChange: (value: string) => void
  onScheduledForChange: (value: string) => void
}

/**
 * The Atelier control: no box, just a line under the text that turns crimson
 * on focus - or stays crimson while the field is invalid.
 */
const INPUT_BASE =
  'w-full border-b bg-transparent px-0.5 py-2.5 font-sans text-body text-atelier-ink transition-colors placeholder:text-atelier-ink-faint focus:outline-hidden'

function inputClass(hasError: boolean, extra = ''): string {
  const state = hasError ? 'border-crimson' : 'border-atelier-hairline-strong focus:border-crimson'
  return `${INPUT_BASE} ${state}${extra ? ` ${extra}` : ''}`
}

// Step 1: names, monogram, security PIN and the optional reveal date.
export default function StepNames({
  senderName,
  recipientName,
  monogram,
  pin,
  scheduledFor,
  errors = {},
  onSenderNameChange,
  onRecipientNameChange,
  onMonogramChange,
  onPinChange,
  onScheduledForChange,
}: StepNamesProps) {
  return (
    <div className="flex flex-col gap-7">
      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
        <Field id="recipientName" label="Her name" error={errors.recipientName}>
          <input
            id="recipientName"
            type="text"
            value={recipientName}
            onChange={(e) => onRecipientNameChange(e.target.value)}
            placeholder="e.g. Juliet"
            aria-invalid={errors.recipientName ? true : undefined}
            aria-describedby={errors.recipientName ? 'recipientName-error' : undefined}
            className={inputClass(Boolean(errors.recipientName))}
          />
        </Field>
        <Field id="senderName" label="Your name" error={errors.senderName}>
          <input
            id="senderName"
            type="text"
            value={senderName}
            onChange={(e) => onSenderNameChange(e.target.value)}
            placeholder="e.g. Romeo"
            aria-invalid={errors.senderName ? true : undefined}
            aria-describedby={errors.senderName ? 'senderName-error' : undefined}
            className={inputClass(Boolean(errors.senderName))}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
        <Field id="monogram" label="Monogram" error={errors.monogram}>
          <input
            id="monogram"
            type="text"
            maxLength={2}
            value={monogram}
            onChange={(e) => onMonogramChange(e.target.value.substring(0, 2))}
            placeholder="R+J"
            aria-invalid={errors.monogram ? true : undefined}
            aria-describedby={errors.monogram ? 'monogram-error' : undefined}
            className={inputClass(Boolean(errors.monogram), 'text-center uppercase tracking-[0.3em]')}
          />
        </Field>
        <Field id="pin" label="Secret 4-digit PIN" error={errors.pin}>
          <input
            id="pin"
            type="password"
            pattern="[0-9]*"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => onPinChange(e.target.value.replace(/\D/g, '').substring(0, 4))}
            placeholder="••••"
            aria-invalid={errors.pin ? true : undefined}
            aria-describedby={errors.pin ? 'pin-error' : undefined}
            className={inputClass(Boolean(errors.pin), 'text-center tracking-[0.4em]')}
          />
        </Field>
      </div>

      <Field
        id="scheduledFor"
        label="Reveal on a date (optional)"
        hint="If set, she can't open it until this date. Otherwise it unlocks instantly."
      >
        <input
          id="scheduledFor"
          type="datetime-local"
          value={scheduledFor}
          onChange={(e) => onScheduledForChange(e.target.value)}
          aria-describedby="scheduledFor-hint"
          className={inputClass(false)}
        />
      </Field>
    </div>
  )
}
