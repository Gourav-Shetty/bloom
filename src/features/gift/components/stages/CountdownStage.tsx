import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { formatCountdown, type CountdownParts } from '../../../../lib/time'
import { Card } from '../../../../ui/Card'

interface CountdownStageProps {
  scheduledFor: string | null
  onUnlock: () => void
}

const ZERO: CountdownParts = { days: 0, hours: 0, minutes: 0, seconds: 0 }

const UNITS: Array<{ key: keyof CountdownParts; label: string }> = [
  { key: 'days', label: 'days' },
  { key: 'hours', label: 'hours' },
  { key: 'minutes', label: 'minutes' },
  { key: 'seconds', label: 'seconds' },
]

// Stage 2: scheduled countdown lock screen.
export default function CountdownStage({ scheduledFor, onUnlock }: CountdownStageProps) {
  const targetMs = scheduledFor ? new Date(scheduledFor).getTime() : Number.NaN

  // Seeded from the deadline so the first frame is already accurate.
  const [timeLeft, setTimeLeft] = useState<CountdownParts>(() =>
    Number.isNaN(targetMs) ? ZERO : formatCountdown(targetMs - Date.now()),
  )

  useEffect(() => {
    if (Number.isNaN(targetMs)) return
    // Clock skew or a stale schedule: unlock instead of counting up from zero.
    if (targetMs <= Date.now()) {
      onUnlock()
      return
    }

    const timer = setInterval(() => {
      const distance = targetMs - Date.now()
      if (distance <= 0) {
        clearInterval(timer)
        onUnlock()
        return
      }
      setTimeLeft(formatCountdown(distance))
    }, 1000)

    return () => clearInterval(timer)
  }, [targetMs, onUnlock])

  const unlockDate = scheduledFor ? new Date(scheduledFor) : null
  const validUnlockDate = unlockDate && !Number.isNaN(unlockDate.getTime()) ? unlockDate : null

  return (
    <Card className="stage-fade-target w-full max-w-md space-y-8 p-8 text-center">
      <header className="space-y-2">
        <div className="mx-auto flex h-16 w-16 motion-safe:animate-pulse items-center justify-center rounded-full bg-crimson/10 text-crimson">
          <Clock className="h-8 w-8" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-h2 font-bold text-crimson">A secret is waiting for you…</h2>
        <p className="font-sans text-caption text-ink-muted">
          This memory was locked until a specific date by the sender.
        </p>
      </header>

      {/* The digits tick every second: noise for a screen reader, so the
          unlock date below carries the same information accessibly. */}
      <div aria-hidden="true" className="mx-auto grid max-w-sm grid-cols-4 gap-2 text-center">
        {UNITS.map(({ key, label }) => (
          <div key={key} className="rounded-control border border-tan/20 bg-white/60 p-2.5">
            <span className="block font-sans text-xl font-bold tracking-tight text-ink tabular-nums md:text-2xl">
              {String(timeLeft[key]).padStart(2, '0')}
            </span>
            <span className="block text-caption font-medium uppercase tracking-wider text-ink-muted">{label}</span>
          </div>
        ))}
      </div>

      <p className="border-t border-tan/10 pt-4 font-mono text-caption font-semibold text-ink-muted">
        {validUnlockDate
          ? `Unlocks ${validUnlockDate.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}`
          : 'Unlocks soon'}
      </p>
    </Card>
  )
}
