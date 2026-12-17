import Envelope from '../Envelope'

interface EnvelopeStageProps {
  monogram?: string
  onOpen: () => void
}

// Stage 5: tap the wax seal to open the letter.
export default function EnvelopeStage({ monogram, onOpen }: EnvelopeStageProps) {
  return (
    <div
      className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#2e3529' }}
    >
      <div className="text-center space-y-6">
        <div className="space-y-1 animate-fade-in">
          <h2 className="font-script text-white text-5xl leading-tight">Picked just for you</h2>
          <p className="text-sage-light font-sans text-[10px] tracking-[0.25em] uppercase font-bold">
            Tap the monogram seal to unseal
          </p>
        </div>

        <div className="flex justify-center pt-2">
          <Envelope monogram={monogram} onOpen={onOpen} />
        </div>
      </div>
    </div>
  )
}
