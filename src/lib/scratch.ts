/** Fraction of the scratched surface that must be erased before a photo reveals. */
export const REVEAL_THRESHOLD = 0.3

/**
 * Fraction (0..1) of fully erased pixels in an alpha channel buffer.
 *
 * `alpha` holds one alpha byte per pixel; every `step`-th pixel is sampled
 * (the default of 4 matches the old canvas sampling density). A pixel counts
 * as erased only when it is fully transparent (`alpha === 0`), so the result
 * is the true fraction of sampled pixels erased.
 */
export function scratchPercentage(alpha: Uint8ClampedArray, step = 4): number {
  if (alpha.length === 0) return 0
  const sampleStep = Math.max(1, Math.floor(step))
  let erased = 0
  let sampled = 0
  for (let i = 0; i < alpha.length; i += sampleStep) {
    sampled++
    if (alpha[i] === 0) erased++
  }
  // erased/sampled is already within [0, 1]; the clamp is defensive.
  return Math.min(1, Math.max(0, erased / sampled))
}
