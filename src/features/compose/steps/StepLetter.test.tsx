import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import type { FieldErrors } from '../validation'
import StepLetter from './StepLetter'

/** The letter is controlled: the harness feeds edits back like ComposePage does. */
function LetterHarness({ initial = '', errors }: { initial?: string; errors?: FieldErrors }) {
  const [message, setMessage] = useState(initial)
  return <StepLetter monogram="RJ" message={message} errors={errors} onMessageChange={setMessage} />
}

describe('StepLetter', () => {
  it('counts the letter against the 2000 character limit', async () => {
    const user = userEvent.setup()
    render(<LetterHarness />)

    await user.type(screen.getByLabelText(/heartfelt message/i), 'Hello')

    expect(screen.getByText('5 / 2000')).toBeInTheDocument()
  })

  it('caps the letter at 2000 characters', async () => {
    const user = userEvent.setup()
    render(<LetterHarness initial={'a'.repeat(1999)} />)

    const letter = screen.getByLabelText(/heartfelt message/i)
    expect(letter).toHaveAttribute('maxlength', '2000')

    await user.type(letter, 'bc')

    expect(letter).toHaveValue(`${'a'.repeat(1999)}b`)
    expect(screen.getByText('2000 / 2000')).toBeInTheDocument()
  })

  it('does not claim the draft is autosaved', () => {
    render(<LetterHarness />)

    expect(screen.queryByText(/autosaved/i)).not.toBeInTheDocument()
  })

  it('renders the message error as an alert tied to the field', () => {
    render(<LetterHarness errors={{ message: 'Please write your message.' }} />)

    const letter = screen.getByLabelText(/heartfelt message/i)
    expect(letter).toHaveAttribute('aria-invalid', 'true')
    expect(letter).toHaveAttribute('aria-describedby', expect.stringContaining('message-error'))
    expect(screen.getByRole('alert')).toHaveTextContent('Please write your message.')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <LetterHarness errors={{ message: 'Please write your message.' }} />,
    )

    expect((await axe(container)).violations).toEqual([])
  })
})
