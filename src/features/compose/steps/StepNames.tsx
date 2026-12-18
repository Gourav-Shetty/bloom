import { Calendar, Lock } from 'lucide-react'
import { FieldError } from '../Wizard'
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

const INPUT_BASE =
  'w-full rounded-xl bg-white/70 px-4 py-2 font-serif text-stone-850 transition-all placeholder:text-[#C48F97] focus:outline-hidden border-2'

/** Dashed tan normally; a solid red border marks the field that failed. */
function inputClass(hasError: boolean, extra = ''): string {
  const state = hasError
    ? 'border-red-400 focus:border-red-500'
    : 'border-dashed border-[#D4A0A0] focus:border-solid focus:border-crimson'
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
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <Lock className="w-5 h-5 text-[#6B0F1A]" /> Step 1: Names & Security PIN
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="recipientName" className="block font-script text-2xl text-[#6B0F1A] mb-1">Her Name (Recipient)</label>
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
          <FieldError field="recipientName" message={errors.recipientName} />
        </div>
        <div>
          <label htmlFor="senderName" className="block font-script text-2xl text-[#6B0F1A] mb-1">Your Name (Sender)</label>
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
          <FieldError field="senderName" message={errors.senderName} />
        </div>
        <div>
          <label htmlFor="monogram" className="block font-script text-2xl text-[#6B0F1A] mb-1">Monogram Initials (2 Letters)</label>
          <input
            id="monogram"
            type="text"
            maxLength={2}
            value={monogram}
            onChange={(e) => onMonogramChange(e.target.value.substring(0, 2))}
            placeholder="e.g. R+J"
            aria-invalid={errors.monogram ? true : undefined}
            aria-describedby={errors.monogram ? 'monogram-error' : undefined}
            className={inputClass(Boolean(errors.monogram), 'text-center font-bold uppercase tracking-wider')}
          />
          <FieldError field="monogram" message={errors.monogram} />
        </div>
        <div>
          <label htmlFor="pin" className="block font-script text-2xl text-[#6B0F1A] mb-1">Secret 4-digit PIN</label>
          <input
            id="pin"
            type="password"
            pattern="[0-9]*"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => onPinChange(e.target.value.replace(/\D/g, '').substring(0, 4))}
            placeholder="e.g. 1234"
            aria-invalid={errors.pin ? true : undefined}
            aria-describedby={errors.pin ? 'pin-error' : undefined}
            className={inputClass(Boolean(errors.pin), 'text-center font-bold tracking-[0.4em]')}
          />
          <FieldError field="pin" message={errors.pin} />
        </div>
      </div>
      <div>
        <label htmlFor="scheduledFor" className="block font-script text-2xl text-[#6B0F1A] mb-1 flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-[#6B0F1A]" aria-hidden="true" /> Scheduled Reveal Date (Optional)
        </label>
        <input
          id="scheduledFor"
          type="datetime-local"
          value={scheduledFor}
          onChange={(e) => onScheduledForChange(e.target.value)}
          className={inputClass(false)}
        />
        <p className="text-xs text-stone-400 mt-1">If set, recipient cannot enter PIN until this date. Otherwise unlocks instantly.</p>
      </div>
    </div>
  )
}
