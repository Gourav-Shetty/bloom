import { describe, expect, it } from 'vitest'
import { REVEAL_THRESHOLD, scratchPercentage } from './scratch'

const alpha = (values: number[]) => new Uint8ClampedArray(values)

describe('scratchPercentage', () => {
  it('exposes the 30% reveal threshold', () => {
    expect(REVEAL_THRESHOLD).toBe(0.3)
  })

  it('is 1 when every pixel is fully transparent', () => {
    expect(scratchPercentage(alpha(new Array(64).fill(0)))).toBe(1)
  })

  it('is 0 when every pixel is fully opaque', () => {
    expect(scratchPercentage(alpha(new Array(64).fill(255)))).toBe(0)
  })

  it('is about 0.5 when exactly half the pixels are erased', () => {
    const values = [...new Array(32).fill(0), ...new Array(32).fill(255)]
    expect(scratchPercentage(alpha(values))).toBeCloseTo(0.5)
  })

  it('samples every step-th pixel', () => {
    // Only even indices are sampled at step 2, and all of them are erased.
    const alternating = alpha([0, 255, 0, 255, 0, 255, 0, 255])
    expect(scratchPercentage(alternating, 2)).toBe(1)
    expect(scratchPercentage(alternating, 1)).toBeCloseTo(0.5)
  })

  it('counts only fully erased pixels, not partially transparent ones', () => {
    expect(scratchPercentage(alpha([128, 254, 1]))).toBe(0)
  })

  it('is clamped to [0, 1]', () => {
    for (const values of [[0], [255], [0, 255, 0, 255], []]) {
      const result = scratchPercentage(alpha(values))
      expect(result).toBeGreaterThanOrEqual(0)
      expect(result).toBeLessThanOrEqual(1)
    }
  })

  it('is 0 for an empty buffer', () => {
    expect(scratchPercentage(alpha([]))).toBe(0)
  })
})
