import { describe, expect, it } from 'vitest'
import { validateStep, type ComposeDraft } from './validation'

function draft(overrides: Partial<ComposeDraft> = {}): ComposeDraft {
  return {
    senderName: 'Romeo',
    recipientName: 'Juliet',
    monogram: 'RJ',
    pin: '1234',
    message: 'My dearest Juliet, you are my sun.',
    bouquetStyle: 'spring-tulips',
    stickerTheme: 'red-valentine',
    spotifyLink: 'https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv',
    scheduledFor: '',
    photos: [],
    ...overrides,
  }
}

describe('validateStep', () => {
  it('accepts a complete draft on every step', () => {
    for (let step = 1; step <= 6; step += 1) {
      expect(validateStep(step, draft())).toEqual([])
    }
  })

  it('reports one error for each missing name on step 1', () => {
    expect(validateStep(1, draft({ senderName: '', recipientName: '' }))).toEqual([
      'Please enter your name.',
      'Please enter her name.',
    ])
  })

  it('rejects a one-character monogram', () => {
    expect(validateStep(1, draft({ monogram: 'R' }))).toEqual(['Monogram must be 2 characters.'])
  })

  it('rejects a two-digit PIN', () => {
    expect(validateStep(1, draft({ pin: '12' }))).toEqual(['PIN must be 4 digits.'])
  })

  it('rejects a four-character PIN that is not all digits', () => {
    expect(validateStep(1, draft({ pin: '12ab' }))).toEqual(['PIN must be 4 digits.'])
  })

  it('requires a message on step 3', () => {
    expect(validateStep(3, draft({ message: '' }))).toEqual(['Please write your message scroll.'])
  })

  it('has no rules for the steps that never blocked before', () => {
    expect(validateStep(2, draft({ senderName: '' }))).toEqual([])
    expect(validateStep(4, draft({ pin: '' }))).toEqual([])
    expect(validateStep(5, draft({ message: '' }))).toEqual([])
    expect(validateStep(6, draft({ monogram: '' }))).toEqual([])
  })
})
