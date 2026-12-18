import { describe, expect, it } from 'vitest'
import { validateStep, validateStepFields, type ComposeDraft } from './validation'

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

  it('rejects a soundtrack link that is not a Spotify track URL', () => {
    expect(validateStep(4, draft({ spotifyLink: 'https://example.com/song' }))).toEqual([
      'Paste a Spotify track link (open.spotify.com/track/...).',
    ])
    expect(validateStep(4, draft({ spotifyLink: 'https://open.spotify.com/track/abc?si=x' }))).toEqual(
      [],
    )
  })

  it('has no rules for the steps that never block', () => {
    expect(validateStep(2, draft({ senderName: '' }))).toEqual([])
    expect(validateStep(5, draft({ message: '' }))).toEqual([])
    expect(validateStep(6, draft({ monogram: '' }))).toEqual([])
  })
})

describe('validateStepFields', () => {
  it('keys each message by the field that broke it', () => {
    expect(validateStepFields(1, draft({ senderName: '', pin: '12' }))).toEqual({
      senderName: 'Please enter your name.',
      pin: 'PIN must be 4 digits.',
    })
  })

  it('returns no keys for a valid step', () => {
    expect(validateStepFields(1, draft())).toEqual({})
    expect(validateStepFields(2, draft())).toEqual({})
  })

  it('keys the message error on step 3', () => {
    expect(validateStepFields(3, draft({ message: '' }))).toEqual({
      message: 'Please write your message scroll.',
    })
  })

  it('stays in sync with validateStep', () => {
    const broken = draft({ recipientName: '', monogram: 'R', pin: 'abcd' })
    expect(validateStep(1, broken)).toEqual(Object.values(validateStepFields(1, broken)))
  })
})
