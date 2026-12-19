import { Check } from 'lucide-react'
import { COLLAGE_THEMES } from '../presets'

interface StepThemeProps {
  stickerTheme: string
  onStickerThemeChange: (id: string) => void
}

// Step 6: pick the collage sticker theme used for the finished gift. Each card
// is one button with aria-pressed carrying the choice, so the whole card is the
// target and the state is announced by the control itself.
export default function StepTheme({ stickerTheme, onStickerThemeChange }: StepThemeProps) {
  return (
    <div role="group" aria-label="Collage theme" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {COLLAGE_THEMES.map((theme) => {
        const isSelected = stickerTheme === theme.id
        return (
          <button
            key={theme.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onStickerThemeChange(theme.id)}
            className={`flex min-h-11 items-center gap-4 rounded-atelier border bg-atelier-paper p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
              isSelected
                ? 'border-crimson'
                : 'border-atelier-hairline hover:border-atelier-hairline-strong'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-10 w-10 shrink-0 rounded-full ring-1 ring-atelier-hairline ${theme.bg}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-lg leading-snug text-atelier-ink">
                {theme.name}
              </span>
              <span className="mt-1 block font-sans text-caption text-atelier-ink-soft">
                {theme.desc}
              </span>
            </span>
            {isSelected && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-crimson" />}
          </button>
        )
      })}
    </div>
  )
}
