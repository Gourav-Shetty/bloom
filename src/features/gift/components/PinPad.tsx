import { useEffect } from 'react'
import { Delete, Eraser, Lock } from 'lucide-react'
import { useReducedMotion } from '../../../lib/use-reduced-motion'
import { Button } from '../../../ui/Button'
import { Card } from '../../../ui/Card'
import { usePin } from './use-pin'

interface PinPadProps {
  /** Verifies the PIN; reject with PinSubmitError to report a failure. */
  onSubmit: (pin: string) => Promise<void>
  recipientName?: string
  senderName?: string
}

const PIN_LENGTH = 4
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const
const LOCKED_ANNOUNCEMENT = 'Too many attempts. Please wait before trying again.'

function formatLockTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

// Stage 3: PIN lock screen with the numeric keypad.
export default function PinPad({ onSubmit, recipientName, senderName }: PinPadProps) {
  const { pin, status, errorCode, errorMessage, retryAfterSeconds, press, backspace, clear } = usePin({
    length: PIN_LENGTH,
    onSubmit,
  })
  const reducedMotion = useReducedMotion()

  const busy = status === 'checking' || status === 'locked'
  // Only a wrong PIN shakes: a lockout or a media failure is not the entry,
  // and reduced motion turns the shake off.
  const shake = status === 'error' && errorCode === 'WRONG_PIN' && !reducedMotion

  // The keypad listens on the whole screen, so typing anywhere drives it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (/^\d$/.test(event.key)) {
        event.preventDefault()
        press(event.key)
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        backspace()
      }
      // Enter is left to the browser: it activates the focused key, and the
      // PIN submits itself the moment its fourth digit lands.
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [backspace, press])

  const progress = status === 'checking' ? 'Checking your PIN…' : pin ? `${pin.length} of ${PIN_LENGTH} digits entered` : ''

  return (
    <div
      className="stage-fade-target absolute inset-0 flex items-center justify-center bg-cover bg-center px-4"
      style={{ backgroundImage: 'linear-gradient(rgba(255, 253, 246, 0.6), rgba(255, 253, 246, 0.45)), url(/assets/wallpaper.webp)' }}
    >
      <Card className="w-full max-w-xs space-y-5 p-6 text-center">
        <header className="space-y-1">
          <div className="mb-1 flex justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-crimson/10 text-crimson">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </span>
          </div>
          <h2 className="font-script text-h1 text-crimson">Welcome, {recipientName || 'My Love'} 🌷</h2>
          <p className="font-sans text-caption italic tracking-wide text-ink-muted">a little secret...</p>
        </header>

        {/* Dots mirror the entry; the live regions below speak it. */}
        <div aria-hidden="true" className={`flex items-center justify-center gap-4 py-1 ${shake ? 'shake-anim' : ''}`}>
          {Array.from({ length: PIN_LENGTH }, (_, index) => (
            <span
              key={index}
              className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                pin.length > index ? 'scale-110 border-crimson bg-crimson' : 'border-crimson/50 bg-transparent'
              }`}
            />
          ))}
        </div>

        <p aria-live="polite" className="sr-only">
          {progress}
        </p>

        {/* Outcome announcement. The retry countdown below stays outside it. */}
        <p aria-live="polite" aria-atomic="true" className="min-h-5 font-sans text-caption font-semibold tracking-wide text-crimson">
          {status === 'error' ? errorMessage : status === 'locked' ? LOCKED_ANNOUNCEMENT : ''}
        </p>

        {status === 'locked' && retryAfterSeconds > 0 && (
          <p className="font-sans text-caption text-ink-muted">
            Try again in <span className="font-semibold tabular-nums text-crimson">{formatLockTime(retryAfterSeconds)}</span>
          </p>
        )}

        <div role="group" aria-label="PIN keypad" className="grid grid-cols-3 gap-3">
          {DIGITS.map((value) => (
            <Button key={value} variant="ghost" size="md" className="w-full" disabled={busy} onClick={() => press(value)}>
              {value}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="md"
            className="w-full"
            aria-label="Clear PIN"
            disabled={busy || pin.length === 0}
            onClick={clear}
          >
            <Eraser className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="md" className="w-full" disabled={busy} onClick={() => press('0')}>
            0
          </Button>
          <Button
            variant="ghost"
            size="md"
            className="w-full"
            aria-label="Delete last digit"
            disabled={busy}
            onClick={backspace}
          >
            <Delete className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <p className="font-sans text-caption text-ink-muted">From: {senderName || 'Secret'}</p>
      </Card>
    </div>
  )
}
