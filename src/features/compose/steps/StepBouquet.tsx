import { Flower2, Sparkles } from 'lucide-react'
import { BOUQUET_PRESETS } from '../presets'

interface StepBouquetProps {
  bouquetStyle: string
  onBouquetStyleChange: (id: string) => void
}

// Step 2: pick the bouquet preset revealed to the recipient first.
export default function StepBouquet({ bouquetStyle, onBouquetStyleChange }: StepBouquetProps) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-serif text-stone-800 flex items-center gap-2 border-b border-[#D4A0A0]/20 pb-2">
        <Sparkles className="w-5 h-5 text-[#6B0F1A]" /> Step 2: Choose Her Bouquet Preset
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {BOUQUET_PRESETS.map((preset) => {
          const isSelected = bouquetStyle === preset.id
          return (
            <div
              key={preset.id}
              onClick={() => onBouquetStyleChange(preset.id)}
              className={`cursor-pointer border-2 border-dashed p-4 transition-all duration-300 rounded-xl relative ${
                isSelected
                  ? 'border-[#6B0F1A] bg-rose-50/30 shadow-md scale-[1.01]'
                  : 'border-[#D4A0A0]/30 bg-white/50 hover:bg-white hover:border-[#D4A0A0]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${preset.color} shadow-inner flex items-center justify-center`}>
                  <Flower2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-stone-800 text-sm">{preset.name}</h3>
                  <p className="text-xs text-stone-500 mt-0.5">{preset.desc}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
