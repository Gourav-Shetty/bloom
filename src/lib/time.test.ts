import { describe, expect, it } from 'vitest'
import { formatCountdown } from './time'

describe('formatCountdown', () => {
  it('splits milliseconds into days, hours, minutes and seconds', () => {
    expect(formatCountdown(63_061_000)).toEqual({ days: 0, hours: 17, minutes: 31, seconds: 1 })
  })

  it('carries whole days', () => {
    const ms = (((2 * 24 + 3) * 60 + 4) * 60 + 5) * 1000
    expect(formatCountdown(ms)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 })
  })

  it('drops sub-second precision', () => {
    expect(formatCountdown(1_999)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 })
  })

  it('is all zeroes at zero', () => {
    expect(formatCountdown(0)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 })
  })

  it('clamps a passed deadline to zero instead of going negative', () => {
    expect(formatCountdown(-5_000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 })
  })
})
