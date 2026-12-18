import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PinPad from './PinPad'
import { PinSubmitError } from './use-pin'

type User = ReturnType<typeof userEvent.setup>

function renderPad(onSubmit: (pin: string) => Promise<void> = vi.fn().mockResolvedValue(undefined)) {
  const view = render(<PinPad onSubmit={onSubmit} recipientName="Juliet" senderName="Romeo" />)
  return { onSubmit, ...view }
}

const digit = (value: number) => screen.getByRole('button', { name: String(value) })

async function typePin(user: User, pin: string) {
  for (const value of pin) {
    await user.click(digit(Number(value)))
  }
}

/** A promise the test settles by hand, to hold the pad in its checking state. */
function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const originalMatchMedia = window.matchMedia

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.useRealTimers()
})

describe('PinPad', () => {
  it('calls onSubmit exactly once with the PIN when the fourth digit lands', async () => {
    const user = userEvent.setup()
    const pending = deferred()
    const onSubmit = vi.fn(() => pending.promise)
    renderPad(onSubmit)

    await typePin(user, '123')
    expect(onSubmit).not.toHaveBeenCalled()

    await user.click(digit(4))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith('1234')

    await act(async () => pending.resolve())
  })

  it('removes the last digit with backspace and never exceeds four digits', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderPad(onSubmit)

    await typePin(user, '123')
    expect(screen.getByText('3 of 4 digits entered')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete last digit' }))
    expect(screen.getByText('2 of 4 digits entered')).toBeInTheDocument()

    await typePin(user, '78')
    expect(onSubmit).toHaveBeenCalledWith('1278')
  })

  it('clears every entered digit', async () => {
    const user = userEvent.setup()
    renderPad()

    await typePin(user, '12')
    await user.click(screen.getByRole('button', { name: 'Clear PIN' }))

    expect(screen.queryByText(/digits entered/)).not.toBeInTheDocument()
  })

  it('ignores further input while a check is running', async () => {
    const user = userEvent.setup()
    const pending = deferred()
    const onSubmit = vi.fn(() => pending.promise)
    renderPad(onSubmit)

    await typePin(user, '1234')
    expect(digit(5)).toBeDisabled()

    await user.keyboard('5{Backspace}{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)

    await act(async () => pending.resolve())
    expect(screen.queryByText(/digits entered/)).not.toBeInTheDocument()
  })

  it('drives the pad from the physical keyboard', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderPad(onSubmit)

    await user.keyboard('123')
    expect(screen.getByText('3 of 4 digits entered')).toBeInTheDocument()

    await user.keyboard('{Backspace}')
    expect(screen.getByText('2 of 4 digits entered')).toBeInTheDocument()

    await user.keyboard('45')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith('1245')
  })

  it('never submits an incomplete PIN with Enter', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderPad(onSubmit)

    await user.keyboard('12{Enter}')

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows the wrong-PIN message politely and shakes the dots', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new PinSubmitError({ code: 'WRONG_PIN' }))
    const { container } = renderPad(onSubmit)

    await typePin(user, '1234')

    const message = await screen.findByText('Incorrect PIN. Please try again.')
    expect(message).toHaveAttribute('aria-live', 'polite')
    expect(container.querySelector('.shake-anim')).not.toBeNull()
  })

  it('shows a media failure without blaming the PIN or shaking the dots', async () => {
    const user = userEvent.setup()
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new PinSubmitError({ code: 'MEDIA', message: "Couldn't load your memories - try again." }),
      )
    const { container } = renderPad(onSubmit)

    await typePin(user, '1234')

    expect(await screen.findByText("Couldn't load your memories - try again.")).toBeInTheDocument()
    // The PIN was accepted; only the photos failed, so the dots stay still.
    expect(container.querySelector('.shake-anim')).toBeNull()
  })

  it('replaces the wrong-PIN message with a lockout and its retry time', async () => {
    const user = userEvent.setup()
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new PinSubmitError({ code: 'WRONG_PIN' }))
      .mockRejectedValueOnce(new PinSubmitError({ code: 'LOCKED', retryAfterSeconds: 900 }))
    const { container } = renderPad(onSubmit)

    await typePin(user, '1111')
    expect(await screen.findByText(/incorrect pin/i)).toBeInTheDocument()

    await typePin(user, '2222')

    expect(await screen.findByText(/too many attempts/i)).toBeInTheDocument()
    expect(screen.queryByText(/incorrect pin/i)).not.toBeInTheDocument()
    expect(screen.getByText('15:00')).toBeInTheDocument()
    expect(digit(1)).toBeDisabled()
    // A lockout is not a wrong PIN: the dots stay still.
    expect(container.querySelector('.shake-anim')).toBeNull()
  })

  it('keeps the ticking retry time out of the live region', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new PinSubmitError({ code: 'LOCKED', retryAfterSeconds: 900 }))
    renderPad(onSubmit)

    await typePin(user, '1234')

    const announcement = await screen.findByText(/too many attempts/i)
    expect(announcement.closest('[aria-live="polite"]')).not.toBeNull()
    expect(screen.getByText(/try again in/i).closest('[aria-live]')).toBeNull()
  })

  it('counts the lockout down and re-enables the pad when it ends', async () => {
    vi.useFakeTimers()
    const onSubmit = vi.fn().mockRejectedValue(new PinSubmitError({ code: 'LOCKED', retryAfterSeconds: 2 }))
    renderPad(onSubmit)

    for (const value of '1234') fireEvent.click(digit(Number(value)))
    await act(async () => {})

    expect(screen.getByText('0:02')).toBeInTheDocument()
    expect(digit(1)).toBeDisabled()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText('0:01')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.queryByText(/try again in/i)).not.toBeInTheDocument()
    expect(digit(1)).toBeEnabled()
  })

  it('clears its lockout timer on unmount', async () => {
    vi.useFakeTimers()
    const onSubmit = vi.fn().mockRejectedValue(new PinSubmitError({ code: 'LOCKED', retryAfterSeconds: 900 }))
    const { unmount } = renderPad(onSubmit)

    for (const value of '1234') fireEvent.click(digit(Number(value)))
    await act(async () => {})
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not shake when the user prefers reduced motion', async () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockRejectedValue(new PinSubmitError({ code: 'WRONG_PIN' }))
    const { container } = renderPad(onSubmit)

    await typePin(user, '1234')
    await screen.findByText(/incorrect pin/i)

    expect(container.querySelector('.shake-anim')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = renderPad()

    const results = await axe(container)

    expect(results.violations).toEqual([])
  })
})
