import { Check, Settings } from 'lucide-react'
import { COLLAGE_THEMES } from '../presets'

interface StepThemeProps {
  stickerTheme: string
  onStickerThemeChange: (id: string) => void
}

// Step 6: pick the collage sticker theme used for the finished gift.
export default function StepTheme({ stickerTheme, onStickerThemeChange }: StepThemeProps) {
  return (
    <div className="space-y-6">
      <h2
        id="theme-heading"
        className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2"
      >
        <Settings className="w-5 h-5 text-[#6B0F1A]" aria-hidden="true" /> Step 6: Collage Sticker
        Theme
      </h2>
      <div role="group" aria-labelledby="theme-heading" className="grid grid-cols-1 gap-4">
        {COLLAGE_THEMES.map((theme) => {
          const isSelected = stickerTheme === theme.id
          return (
            <button
              key={theme.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onStickerThemeChange(theme.id)}
              className={`min-h-11 w-full rounded-xl border-2 border-dashed p-4 text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
                isSelected
                  ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]'
                  : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
              }`}
            >
              <span className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className={`h-12 w-12 shrink-0 rounded-lg border border-tan/30 shadow-inner ${theme.bg}`}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-stone-800">{theme.name}</span>
                  <span className="mt-0.5 block text-xs text-stone-500">{theme.desc}</span>
                </span>
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="ml-auto shrink-0 rounded-full bg-[#6B0F1A] p-1 text-white shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
