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
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <Settings className="w-5 h-5 text-[#6B0F1A]" /> Step 6: Collage Sticker Theme
      </h2>
      <div className="grid grid-cols-1 gap-4">
        {COLLAGE_THEMES.map((theme) => {
          const isSelected = stickerTheme === theme.id
          return (
            <div
              key={theme.id}
              onClick={() => onStickerThemeChange(theme.id)}
              className={`cursor-pointer border-2 border-dashed p-4 transition-all duration-300 rounded-xl flex items-center gap-4 relative ${
                isSelected
                  ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]'
                  : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
              }`}
            >
              <div className={`w-12 h-12 rounded-lg border border-tan/30 shadow-inner flex-shrink-0 ${theme.bg}`} />
              <div>
                <h3 className="font-semibold text-stone-800 text-sm">{theme.name}</h3>
                <p className="text-xs text-stone-500 mt-0.5">{theme.desc}</p>
              </div>
              {isSelected && (
                <div className="ml-auto bg-[#6B0F1A] text-white p-1 rounded-full shadow">
                  <Check className="w-4 h-4" />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
