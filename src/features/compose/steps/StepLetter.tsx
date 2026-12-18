import { FileText } from 'lucide-react'
import { FieldError } from '../Wizard'
import type { FieldErrors } from '../validation'

interface StepLetterProps {
  monogram: string
  message: string
  /** Inline messages keyed by field name; the message textarea's id is the key. */
  errors?: FieldErrors
  onMessageChange: (value: string) => void
}

// Step 3: write the love letter shown on the dark parchment scroll.
export default function StepLetter({
  monogram,
  message,
  errors = {},
  onMessageChange,
}: StepLetterProps) {
  const hasError = Boolean(errors.message)

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <FileText className="w-5 h-5 text-[#6B0F1A]" aria-hidden="true" /> Step 3: Write Your Message
        Scroll
      </h2>
      <label htmlFor="message" className="block font-script text-2xl text-[#6B0F1A] mb-1">
        Your Heartfelt Message
      </label>
      <div
        className={`relative rounded-xl p-6 bg-scroll-dark shadow-2xl ${
          hasError ? 'border-2 border-red-400' : 'border border-stone-800'
        }`}
      >
        <div className="flex justify-center mb-6" aria-hidden="true">
          <div className="w-12 h-12 rounded-full border border-stone-700 bg-stone-900 flex items-center justify-center font-serif text-white font-bold tracking-widest text-xs shadow-md">
            {monogram ? monogram.substring(0, 2).toUpperCase() : 'M'}
          </div>
        </div>
        <textarea
          id="message"
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
          placeholder="My dearest... write your letters, secrets, and declarations here."
          rows={8}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? 'message-error message-count' : 'message-count'}
          className="w-full bg-transparent border-0 outline-hidden text-white font-script text-2xl tracking-wider leading-relaxed placeholder-stone-600 resize-none text-center focus:ring-0"
        />
        <div className="mt-4 flex items-center justify-between gap-4 font-sans text-xs text-stone-400">
          <span>Shown on the dark parchment scroll</span>
          <span id="message-count" className="shrink-0 tabular-nums">
            {message.length} {message.length === 1 ? 'character' : 'characters'}
          </span>
        </div>
      </div>
      <FieldError field="message" message={errors.message} />
    </div>
  )
}
