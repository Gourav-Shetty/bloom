import { useCallback, useEffect, useRef, useState } from 'react'

export type PinStatus = 'idle' | 'checking' | 'error' | 'locked'

/**
 * `WRONG_PIN` blames the entry and shakes the dots; `LOCKED` starts the
 * lockout; `MEDIA` means the PIN was accepted but the photos failed to load,
 * so it shows a message without blaming the entry.
 */
export type PinFailureCode = 'WRONG_PIN' | 'LOCKED' | 'MEDIA'

export interface PinFailure {
  code: PinFailureCode
  retryAfterSeconds?: number
  /** Overrides the default message for this code. */
  message?: string
}

/**
 * Reported by `onSubmit` when a PIN check fails. `LOCKED` carries the seconds
 * left before the recipient may try again; anything else shows `message`.
 */
/**
 * Reported by `onSubmit` when a PIN check fails. `LOCKED` carries the seconds
 * left before the recipient may try again; anything else shows `message`.
 */
const DEFAULT_MESSAGES: Record<PinFailureCode, string> = {
  WRONG_PIN: 'Incorrect PIN. Please try again.',
  LOCKED: 'Too many attempts.',
  MEDIA: "Couldn't load your memories - try again.",
}

export class PinSubmitError extends Error {
  readonly code: PinFailureCode
  readonly retryAfterSeconds?: number

  constructor({ code, retryAfterSeconds, message }: PinFailure) {
    super(message ?? DEFAULT_MESSAGES[code])
    this.name = 'PinSubmitError'
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** Lockout used when a LOCKED answer omits its retry time (matches the server rule). */
export const DEFAULT_LOCKOUT_SECONDS = 15 * 60

export interface UsePinOptions {
  length?: number
  /** Verifies a complete PIN; reject with PinSubmitError to report a failure. */
  onSubmit: (pin: string) => Promise<void>
}

export interface UsePinResult {
  pin: string
  status: PinStatus
  /** Why the last check failed; null while idle, checking or locked. */
  errorCode: PinFailureCode | null
  errorMessage: string | null
  /** Seconds left before a lockout lifts; 0 when not locked. */
  retryAfterSeconds: number
  press(digit: string): void
  backspace(): void
  clear(): void
}

/**
 * PIN entry state machine for the gift lock screen.
 *
 * A complete PIN is submitted exactly once, from the press that completes it;
 * input is ignored while the check runs and while a lockout is active. A
 * rejected `onSubmit` either locks the pad for `retryAfterSeconds` or shows its
 * message and lets the recipient try again.
 */
export function usePin({ length = 4, onSubmit }: UsePinOptions): UsePinResult {
  const [pin, setPin] = useState('')
  const [status, setStatus] = useState<PinStatus>('idle')
  const [errorCode, setErrorCode] = useState<PinFailureCode | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0)

  // Mirrors of the state above: presses arrive as events, and the guards must
  // see the value written by the previous press, not the last rendered one.
  const pinRef = useRef('')
  const statusRef = useRef<PinStatus>('idle')

  const applyStatus = useCallback((next: PinStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const submit = useCallback(
    async (value: string) => {
      applyStatus('checking')
      setErrorCode(null)
      setErrorMessage(null)
      try {
        await onSubmit(value)
        // The caller usually leaves the screen; reset so the pad stays usable.
        pinRef.current = ''
        setPin('')
        applyStatus('idle')
      } catch (error) {
        pinRef.current = ''
        setPin('')
        if (error instanceof PinSubmitError && error.code === 'LOCKED') {
          // A lockout is not a wrong PIN: drop the stale message, keep the timer.
          applyStatus('locked')
          setErrorCode(null)
          setErrorMessage(null)
          setRetryAfterSeconds(Math.max(1, error.retryAfterSeconds ?? DEFAULT_LOCKOUT_SECONDS))
        } else {
          applyStatus('error')
          setErrorCode(error instanceof PinSubmitError ? error.code : 'WRONG_PIN')
          setErrorMessage(error instanceof PinSubmitError ? error.message : 'Incorrect PIN. Please try again.')
        }
      }
    },
    [applyStatus, onSubmit],
  )

  const press = useCallback(
    (digit: string) => {
      if (!/^\d$/.test(digit)) return
      if (statusRef.current === 'checking' || statusRef.current === 'locked') return
      if (pinRef.current.length >= length) return

      const next = pinRef.current + digit
      pinRef.current = next
      setPin(next)
      if (statusRef.current === 'error') {
        applyStatus('idle')
        setErrorCode(null)
        setErrorMessage(null)
      }
      if (next.length === length) void submit(next)
    },
    [applyStatus, length, submit],
  )

  const backspace = useCallback(() => {
    if (statusRef.current === 'checking' || statusRef.current === 'locked') return
    if (!pinRef.current) return

    const next = pinRef.current.slice(0, -1)
    pinRef.current = next
    setPin(next)
    if (statusRef.current === 'error') {
      applyStatus('idle')
      setErrorCode(null)
      setErrorMessage(null)
    }
  }, [applyStatus])

  const clear = useCallback(() => {
    if (statusRef.current === 'checking' || statusRef.current === 'locked') return
    pinRef.current = ''
    setPin('')
    setErrorCode(null)
    setErrorMessage(null)
    applyStatus('idle')
  }, [applyStatus])

  // Ticks the lockout down; when it reaches zero the pad unlocks.
  useEffect(() => {
    if (status !== 'locked' || retryAfterSeconds <= 0) return
    const timer = setTimeout(() => {
      const next = retryAfterSeconds - 1
      setRetryAfterSeconds(next)
      if (next <= 0) applyStatus('idle')
    }, 1000)
    return () => clearTimeout(timer)
  }, [applyStatus, retryAfterSeconds, status])

  return { pin, status, errorCode, errorMessage, retryAfterSeconds, press, backspace, clear }
}
