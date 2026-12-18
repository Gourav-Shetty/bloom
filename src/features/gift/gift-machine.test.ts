import { describe, expect, it } from 'vitest'
import { giftReducer, initialGiftState, type GiftState } from './gift-machine'

const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString()
const PAST = new Date(Date.now() - 60 * 60 * 1000).toISOString()

function collageState(scheduledFor: string | null): GiftState {
  return { stage: 'collage', scheduledFor }
}

describe('giftReducer', () => {
  it('starts on the loading stage', () => {
    expect(initialGiftState.stage).toBe('loading')
  })

  it('moves to the countdown when the gift is scheduled in the future', () => {
    const state = giftReducer(initialGiftState, { type: 'LOADED', scheduledFor: FUTURE })
    expect(state.stage).toBe('countdown')
    expect(state.scheduledFor).toBe(FUTURE)
  })

  it('moves to the lock screen when the gift has no schedule', () => {
    const state = giftReducer(initialGiftState, { type: 'LOADED', scheduledFor: null })
    expect(state.stage).toBe('lock')
  })

  it('moves to the lock screen when the scheduled date is already past', () => {
    const state = giftReducer(initialGiftState, { type: 'LOADED', scheduledFor: PAST })
    expect(state.stage).toBe('lock')
  })

  it('unlocks the countdown into the lock screen', () => {
    const counting = giftReducer(initialGiftState, { type: 'LOADED', scheduledFor: FUTURE })
    expect(giftReducer(counting, { type: 'UNLOCKED' }).stage).toBe('lock')
  })

  it('moves from the lock screen to the bouquet after a correct PIN', () => {
    const locked = giftReducer(initialGiftState, { type: 'LOADED', scheduledFor: null })
    expect(giftReducer(locked, { type: 'PIN_OK' }).stage).toBe('bouquet')
  })

  it('walks bouquet -> envelope -> collage with NEXT', () => {
    let state = giftReducer(initialGiftState, { type: 'PIN_OK' })
    expect(state.stage).toBe('bouquet')

    state = giftReducer(state, { type: 'NEXT' })
    expect(state.stage).toBe('envelope')

    state = giftReducer(state, { type: 'NEXT' })
    expect(state.stage).toBe('collage')
  })

  it('ignores NEXT outside the bouquet and envelope stages', () => {
    expect(giftReducer(initialGiftState, { type: 'NEXT' })).toBe(initialGiftState)
    expect(giftReducer(collageState(null), { type: 'NEXT' }).stage).toBe('collage')
  })

  it('replays into the countdown when the gift is scheduled', () => {
    expect(giftReducer(collageState(FUTURE), { type: 'REPLAY' }).stage).toBe('countdown')
  })

  it('replays into the lock screen when the gift is not scheduled', () => {
    expect(giftReducer(collageState(null), { type: 'REPLAY' }).stage).toBe('lock')
  })

  it('jumps straight to a named stage, including the error stage', () => {
    const errorState = giftReducer(initialGiftState, { type: 'JUMP', stage: 'error' })
    expect(errorState.stage).toBe('error')

    expect(giftReducer(errorState, { type: 'JUMP', stage: 'lock' }).stage).toBe('lock')
    // Jumping to the stage it is already on keeps the same state object.
    expect(giftReducer(errorState, { type: 'JUMP', stage: 'error' })).toBe(errorState)
  })

  it('enters the error stage and keeps the message', () => {
    const state = giftReducer(initialGiftState, {
      type: 'ERROR',
      message: 'Could not find this secret gift code.',
    })
    expect(state.stage).toBe('error')
    expect(state.error).toBe('Could not find this secret gift code.')
  })
})
