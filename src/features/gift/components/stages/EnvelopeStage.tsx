import Envelope from '../Envelope'

interface EnvelopeStageProps {
  monogram?: string
  onOpen: () => void
}

// Stage 5: press the wax seal to open the letter.
export default function EnvelopeStage({ monogram, onOpen }: EnvelopeStageProps) {
  return (
    <div
      className="stage-fade-target absolute inset-0 flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#2e3529' }}
    >
      <div className="space-y-6 text-center">
        <div className="space-y-1">
          <h2 className="font-script text-5xl leading-tight text-white">A letter for you</h2>
          <p className="font-sans text-caption font-bold uppercase tracking-[0.25em] text-sage-light">
            Press the wax seal to open it
          </p>
        </div>

        <div className="flex justify-center pt-2">
          <Envelope monogram={monogram} onOpen={onOpen} />
        </div>
      </div>
    </div>
  )
}
