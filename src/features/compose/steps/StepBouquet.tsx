import { Check } from 'lucide-react'
import { PaperCard } from '../../../ui/atelier'
import { BOUQUET_PRESETS } from '../presets'

interface StepBouquetProps {
  bouquetStyle: string
  onBouquetStyleChange: (id: string) => void
}

/**
 * Step 2: the bouquet presets as flat paper cards. The card is the surface;
 * the real button is stretched over it, so the whole card is one target and
 * `aria-pressed` carries the choice.
 */
export default function StepBouquet({ bouquetStyle, onBouquetStyleChange }: StepBouquetProps) {
  return (
    <div role="group" aria-label="Bouquet style" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {BOUQUET_PRESETS.map((preset) => {
        const isSelected = bouquetStyle === preset.id
        return (
          <div key={preset.id} className="relative">
            <PaperCard
              className={`flex h-full items-center gap-4 transition-shadow ${
                isSelected ? 'ring-1 ring-crimson' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-10 w-10 shrink-0 rounded-full bg-linear-to-tr ring-1 ring-atelier-hairline ${preset.color}`}
              />
              <span className="min-w-0 flex-1">
                <span
                  id={`bouquet-${preset.id}-name`}
                  className="block font-serif text-lg leading-snug text-atelier-ink"
                >
                  {preset.name}
                </span>
                <span
                  id={`bouquet-${preset.id}-desc`}
                  className="mt-1 block font-sans text-caption text-atelier-ink-soft"
                >
                  {preset.desc}
                </span>
              </span>
              {isSelected && (
                <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-crimson" />
              )}
            </PaperCard>
            <button
              type="button"
              aria-pressed={isSelected}
              aria-labelledby={`bouquet-${preset.id}-name`}
              aria-describedby={`bouquet-${preset.id}-desc`}
              onClick={() => onBouquetStyleChange(preset.id)}
              className="absolute inset-0 rounded-atelier transition-colors hover:bg-atelier-ink/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
            />
          </div>
        )
      })}
    </div>
  )
}
