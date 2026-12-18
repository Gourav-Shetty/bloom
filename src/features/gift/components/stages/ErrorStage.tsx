import { HeartCrack } from 'lucide-react'
import { Button } from '../../../../ui/Button'
import { Card } from '../../../../ui/Card'

interface ErrorStageProps {
  message?: string
  onRetry: () => void
}

const DEFAULT_MESSAGE = 'Something went wrong while opening this gift.'

/**
 * The gift flow's only failure surface: every alert() becomes a readable
 * message here, with one retry that re-runs loading.
 */
export default function ErrorStage({ message, onRetry }: ErrorStageProps) {
  return (
    <Card className="stage-fade-target w-full max-w-md space-y-6 p-8 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-crimson/10 text-crimson">
        <HeartCrack className="h-8 w-8" aria-hidden="true" />
      </div>

      <div role="alert" className="space-y-2">
        <h2 className="font-serif text-h2 font-bold text-crimson">A small hiccup</h2>
        <p className="font-sans text-body text-ink-muted">{message || DEFAULT_MESSAGE}</p>
      </div>

      <Button onClick={onRetry}>Try again</Button>
    </Card>
  )
}
