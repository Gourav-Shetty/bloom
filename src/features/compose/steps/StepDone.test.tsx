import { act, fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StepDone from './StepDone'

const SHARE = 'https://bloom.example/g/gift-1'
const MANAGE = 'https://bloom.example/manage/gift-1/token-abc'

function renderDone(overrides: Partial<Parameters<typeof StepDone>[0]> = {}) {
  return render(
    <StepDone
      shareLink={SHARE}
      manageLink={MANAGE}
      recipientName="Juliet"
      onRestart={vi.fn()}
      {...overrides}
    />,
  )
}

/** Clicks a copy button and flushes the clipboard promise it starts. */
async function clickCopy(name: RegExp) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

describe('StepDone success screen', () => {
  let writeText: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('moves focus to the sealed heading on mount', () => {
    renderDone()

    expect(screen.getByRole('heading', { name: /it's sealed/i })).toHaveFocus()
  })

  it('shows the share link, the QR code and the manage link', () => {
    renderDone()

    expect(screen.getByText(SHARE)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /qr code/i })).toBeInTheDocument()
    expect(screen.getByText(MANAGE)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /copy gift link/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /copy manage link/i })).toBeInTheDocument()
  })

  it('warns that the manage link is the only way to delete the gift', () => {
    renderDone()

    expect(screen.getByText(/only way to delete/i)).toBeInTheDocument()
  })

  it('hides the manage link and its warning when the gift has no manage token', () => {
    renderDone({ manageLink: '' })

    expect(screen.queryByText(MANAGE)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /copy manage link/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/only way to delete/i)).not.toBeInTheDocument()
  })

  it('copies the share link and shows Copied for two seconds', async () => {
    renderDone()

    await clickCopy(/copy gift link/i)

    expect(writeText).toHaveBeenCalledWith(SHARE)
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1999)
    })
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.getByRole('button', { name: /copy gift link/i })).toBeInTheDocument()
  })

  it('keeps the copied state for the latest copy instead of clearing it early', async () => {
    renderDone()

    await clickCopy(/copy gift link/i)

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    await clickCopy(/copy manage link/i)

    // The share link's timer must not switch off the manage link's feedback.
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByRole('button', { name: /copy manage link/i })).toBeInTheDocument()
  })

  it('shows inline feedback instead of an alert when copying fails', async () => {
    writeText.mockRejectedValue(new Error('clipboard blocked'))
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    renderDone()

    await clickCopy(/copy gift link/i)

    expect(alertSpy).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(/copy it manually/i)
  })

  it('offers a way to compose another gift', () => {
    const onRestart = vi.fn()
    renderDone({ onRestart })

    fireEvent.click(screen.getByRole('button', { name: /compose another/i }))

    expect(onRestart).toHaveBeenCalledTimes(1)
  })

  it('has no axe violations', async () => {
    vi.useRealTimers()
    const { container } = renderDone()

    expect((await axe(container)).violations).toEqual([])
  })
})
