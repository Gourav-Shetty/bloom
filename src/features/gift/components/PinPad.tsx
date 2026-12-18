import { Lock } from 'lucide-react'

interface PinPadProps {
  pin: string
  /** Shakes the dots after a wrong PIN. */
  shake: boolean
  errorMessage: string
  /** Ignore input while a check is running or the gift is locked out. */
  disabled?: boolean
  recipientName?: string
  senderName?: string
  onKey: (digit: number) => void
  onDelete: () => void
}

// Stage 3: PIN lock screen with the numeric keypad.
export default function PinPad({
  pin,
  shake,
  errorMessage,
  disabled = false,
  recipientName,
  senderName,
  onKey,
  onDelete,
}: PinPadProps) {
  return (
    <div
      className="stage-fade-target absolute inset-0 flex items-center justify-center bg-cover bg-center px-4"
      style={{ backgroundImage: 'linear-gradient(rgba(255, 253, 246, 0.6), rgba(255, 253, 246, 0.45)), url(/assets/wallpaper.webp)' }}
    >
      <div className="w-full max-w-xs bg-parchment rounded-2xl p-6 shadow-xl border border-tan/30 text-center space-y-6">
        <div className="space-y-1">
          <div className="flex justify-center mb-1">
            <Lock className="w-6 h-6 text-crimson" />
          </div>
          <h2 className="font-script text-4xl text-crimson">Welcome, {recipientName || 'My Love'} 🌷</h2>
          <p className="text-stone-500 text-xs font-sans italic tracking-wide">a little secret...</p>
        </div>

        {/* Dots representing entered code length */}
        <div className={`flex items-center justify-center gap-4 py-2 ${shake ? 'shake-anim' : ''}`}>
          {[1, 2, 3, 4].map(dot => (
            <div
              key={dot}
              className={`w-3.5 h-3.5 rounded-full border border-crimson/50 transition-all duration-150 ${
                pin.length >= dot ? 'bg-crimson scale-110 shadow-xs' : 'bg-transparent'
              }`}
            />
          ))}
        </div>

        {errorMessage && (
          <p aria-live="polite" className="text-xs font-semibold text-red-600 font-sans tracking-wide">
            {errorMessage}
          </p>
        )}

        {/* Pad buttons */}
        <div className="grid grid-cols-3 gap-y-3 gap-x-6 px-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
            <button
              key={num}
              onClick={() => onKey(num)}
              disabled={disabled}
              className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-bold text-lg flex items-center justify-center shadow-xs active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/70 disabled:active:scale-100"
            >
              {num}
            </button>
          ))}
          <div className="w-12 h-12" />
          <button
            onClick={() => onKey(0)}
            disabled={disabled}
            className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-bold text-lg flex items-center justify-center shadow-xs active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/70 disabled:active:scale-100"
          >
            0
          </button>
          <button
            onClick={onDelete}
            disabled={disabled}
            className="w-12 h-12 rounded-full border border-tan/30 bg-white/70 hover:bg-white text-stone-700 font-sans font-medium text-xs flex items-center justify-center shadow-xs active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white/70 disabled:active:scale-100"
          >
            Del
          </button>
        </div>

        <div className="text-[10px] text-stone-400 font-sans">
          From: {senderName || 'Secret'}
        </div>
      </div>
    </div>
  )
}
