export interface CountdownParts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

/**
 * Splits a duration in milliseconds into whole days, hours, minutes and
 * seconds. Sub-second time is dropped and negative durations clamp to zero,
 * so a passed deadline reads as 0d 0h 0m 0s instead of a negative countdown.
 */
export function formatCountdown(ms: number): CountdownParts {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  }
}
