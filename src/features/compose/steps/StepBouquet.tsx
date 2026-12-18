import { Check, Flower2, Sparkles } from 'lucide-react'
import { BOUQUET_PRESETS } from '../presets'

interface StepBouquetProps {
  bouquetStyle: string
  onBouquetStyleChange: (id: string) => void
}

// Step 2: pick the bouquet preset revealed to the recipient first.
export default function StepBouquet({ bouquetStyle, onBouquetStyleChange }: StepBouquetProps) {
  return (
    <div className="space-y-6">
      <h2
        id="bouquet-heading"
        className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2"
      >
        <Sparkles className="w-5 h-5 text-[#6B0F1A]" aria-hidden="true" /> Step 2: Choose Her Bouquet
        Preset
      </h2>
      <div
        role="group"
        aria-labelledby="bouquet-heading"
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
      >
        {BOUQUET_PRESETS.map((preset) => {
          const isSelected = bouquetStyle === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onBouquetStyleChange(preset.id)}
              className={`min-h-11 w-full rounded-xl border-2 border-dashed p-4 text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
                isSelected
                  ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]'
                  : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-tr ${preset.color} shadow-inner`}
                >
                  <Flower2 className="w-5 h-5 text-white" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-stone-800">{preset.name}</span>
                  <span className="mt-0.5 block text-xs text-stone-500">{preset.desc}</span>
                </span>
                {isSelected && (
                  <Check
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 shrink-0 text-[#6B0F1A]"
                  />
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
