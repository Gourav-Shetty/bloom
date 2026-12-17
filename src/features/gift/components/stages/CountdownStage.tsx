import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

export interface TimeLeft {
  days: number
  hours: number
  minutes: number
  seconds: number
}

interface CountdownStageProps {
  scheduledFor: string | null
  onUnlock: () => void
}

const EMPTY_TIME_LEFT: TimeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0 }

// Stage 2: scheduled countdown lock screen.
export default function CountdownStage({ scheduledFor, onUnlock }: CountdownStageProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(EMPTY_TIME_LEFT)

  useEffect(() => {
    if (!scheduledFor) return

    const timer = setInterval(() => {
      const distance = new Date(scheduledFor).getTime() - new Date().getTime()

      if (distance <= 0) {
        clearInterval(timer)
        onUnlock()
        return
      }

      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000),
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [scheduledFor, onUnlock])

  return (
    <div className="stage-fade-target w-full max-w-md bg-parchment rounded-2xl p-8 shadow-xl border border-tan/30 text-center space-y-8">
      <div className="w-16 h-16 bg-crimson/10 rounded-full flex items-center justify-center mx-auto text-crimson animate-pulse">
        <Clock className="w-8 h-8" />
      </div>
      <div className="space-y-2">
        <h2 className="font-serif text-2xl text-crimson font-bold">A secret is waiting for you...</h2>
        <p className="text-stone-500 font-sans text-xs">This memory was locked until a specific date by the sender.</p>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center max-w-sm mx-auto">
        {Object.entries(timeLeft).map(([unit, val]) => (
          <div key={unit} className="bg-white/60 border border-tan/20 rounded-lg p-2.5">
            <span className="block font-sans font-bold text-xl md:text-2xl text-stone-800 tracking-tight">{val}</span>
            <span className="block text-[10px] uppercase tracking-wider text-stone-400 font-medium">{unit}</span>
          </div>
        ))}
      </div>

      <div className="text-xs text-stone-400 border-t border-tan/10 pt-4 font-mono font-semibold">
        Unlocks: {scheduledFor ? new Date(scheduledFor).toLocaleString() : 'soon'}
      </div>
    </div>
  )
}
