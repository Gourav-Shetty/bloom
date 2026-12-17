import { Calendar, Lock } from 'lucide-react'

interface StepNamesProps {
  senderName: string
  recipientName: string
  monogram: string
  pin: string
  scheduledFor: string
  onSenderNameChange: (value: string) => void
  onRecipientNameChange: (value: string) => void
  onMonogramChange: (value: string) => void
  onPinChange: (value: string) => void
  onScheduledForChange: (value: string) => void
}

// Step 1: names, monogram, security PIN and the optional reveal date.
export default function StepNames({
  senderName,
  recipientName,
  monogram,
  pin,
  scheduledFor,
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
          <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Her Name (Recipient)</label>
          <input
            type="text"
            value={recipientName}
            onChange={(e) => onRecipientNameChange(e.target.value)}
            placeholder="e.g. Juliet"
            className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850"
          />
        </div>
        <div>
          <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Your Name (Sender)</label>
          <input
            type="text"
            value={senderName}
            onChange={(e) => onSenderNameChange(e.target.value)}
            placeholder="e.g. Romeo"
            className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850"
          />
        </div>
        <div>
          <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Monogram Initials (2 Letters)</label>
          <input
            type="text"
            maxLength={2}
            value={monogram}
            onChange={(e) => onMonogramChange(e.target.value.substring(0, 2))}
            placeholder="e.g. R+J"
            className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 uppercase text-center font-bold tracking-wider focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850"
          />
        </div>
        <div>
          <label className="block font-script text-2xl text-[#6B0F1A] mb-1">Secret 4-digit PIN</label>
          <input
            type="password"
            pattern="[0-9]*"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => onPinChange(e.target.value.replace(/\D/g, '').substring(0, 4))}
            placeholder="e.g. 1234"
            className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 text-center font-bold tracking-[0.4em] focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850"
          />
        </div>
      </div>
      <div>
        <label className="block font-script text-2xl text-[#6B0F1A] mb-1 flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-[#6B0F1A]" /> Scheduled Reveal Date (Optional)
        </label>
        <input
          type="datetime-local"
          value={scheduledFor}
          onChange={(e) => onScheduledForChange(e.target.value)}
          className="w-full border-2 border-dashed border-[#D4A0A0] rounded-xl bg-white/70 font-serif placeholder:text-[#C48F97] px-4 py-2 focus:outline-hidden focus:border-solid focus:border-crimson transition-all text-stone-850"
        />
        <p className="text-xs text-stone-400 mt-1">If set, recipient cannot enter PIN until this date. Otherwise unlocks instantly.</p>
      </div>
    </div>
  )
}
