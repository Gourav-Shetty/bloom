/**
 * Stage machine for the gift experience.
 *
 * The recipient flow is:
 *   loading -> (countdown) -> lock -> bouquet -> envelope -> collage
 *
 * `LOADED` decides between the countdown and the lock screen based on the
 * gift's schedule; `REPLAY` re-enters the same branch. `JUMP` is an extra
 * escape hatch for preview-mode navigation and the replay loading flash; it
 * is not part of the recipient flow.
 */

export type GiftStage =
  | 'loading'
  | 'countdown'
  | 'lock'
  | 'bouquet'
  | 'envelope'
  | 'collage'
  | 'error'

export type GiftEvent =
  | { type: 'LOADED'; scheduledFor: string | null }
  | { type: 'UNLOCKED' }
  | { type: 'PIN_OK' }
  | { type: 'NEXT' }
  | { type: 'REPLAY' }
  | { type: 'ERROR'; message: string }
  | { type: 'JUMP'; stage: GiftStage }

export interface GiftState {
  stage: GiftStage
  error?: string
  /** Kept so REPLAY can decide between the countdown and the lock screen. */
  scheduledFor?: string | null
}

export const initialGiftState: GiftState = { stage: 'loading' }

const NEXT_STAGE: Partial<Record<GiftStage, GiftStage>> = {
  bouquet: 'envelope',
  envelope: 'collage',
}

function isScheduledInFuture(scheduledFor: string | null): boolean {
  if (!scheduledFor) return false
  // An invalid date yields NaN, which is not greater than now: treat it as past.
  return new Date(scheduledFor).getTime() > Date.now()
}

export function giftReducer(state: GiftState, event: GiftEvent): GiftState {
  switch (event.type) {
    case 'LOADED':
      return {
        stage: isScheduledInFuture(event.scheduledFor) ? 'countdown' : 'lock',
        scheduledFor: event.scheduledFor,
      }
    case 'UNLOCKED':
      return { ...state, stage: 'lock' }
    case 'PIN_OK':
      return { ...state, stage: 'bouquet' }
    case 'NEXT': {
      const next = NEXT_STAGE[state.stage]
      return next ? { ...state, stage: next } : state
    }
    case 'REPLAY':
      return { ...state, stage: state.scheduledFor ? 'countdown' : 'lock' }
    case 'ERROR':
      return { ...state, stage: 'error', error: event.message }
    case 'JUMP':
      return state.stage === event.stage ? state : { ...state, stage: event.stage }
  }
}
