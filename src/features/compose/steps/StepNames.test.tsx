import { fireEvent, render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import StepNames from './StepNames'

type StepNamesProps = Parameters<typeof StepNames>[0]

function renderStep(overrides: Partial<StepNamesProps> = {}) {
  const props: StepNamesProps = {
    senderName: '',
    recipientName: '',
    monogram: '',
    pin: '',
    scheduledFor: '',
    onSenderNameChange: vi.fn(),
    onRecipientNameChange: vi.fn(),
    onMonogramChange: vi.fn(),
    onPinChange: vi.fn(),
    onScheduledForChange: vi.fn(),
    ...overrides,
  }
  const { container } = render(<StepNames {...props} />)
  return { props, container }
}

const ALL_ERRORS = {
  recipientName: 'Please enter her name.',
  senderName: 'Please enter your name.',
  monogram: 'Monogram must be 2 characters.',
  pin: 'PIN must be 4 digits.',
}

describe('StepNames', () => {
  it('labels every field', () => {
    renderStep()

    expect(screen.getByLabelText('Her name')).toHaveAttribute('id', 'recipientName')
    expect(screen.getByLabelText('Your name')).toHaveAttribute('id', 'senderName')
    expect(screen.getByLabelText('Monogram')).toHaveAttribute('id', 'monogram')
    expect(screen.getByLabelText('Secret 4-digit PIN')).toHaveAttribute('id', 'pin')
  })

  it('renders one alert under each invalid field, tied to its input', () => {
    renderStep({ errors: ALL_ERRORS })

    expect(screen.getAllByRole('alert')).toHaveLength(4)

    for (const [field, message] of Object.entries(ALL_ERRORS)) {
      const input = document.getElementById(field)
      expect(input).not.toBeNull()
      expect(input).toHaveAttribute('aria-invalid', 'true')
      expect(input).toHaveAttribute('aria-describedby', `${field}-error`)

      const alert = document.getElementById(`${field}-error`)
      expect(alert).toHaveTextContent(message)
      // The message belongs to this field, not somewhere else on the page.
      expect(input!.parentElement).toContainElement(alert)
    }
  })

  it('leaves valid fields without an alert', () => {
    renderStep({ errors: { pin: 'PIN must be 4 digits.' } })

    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByLabelText('Her name')).not.toHaveAttribute('aria-invalid')
  })

  it('reports edits to both names', () => {
    const { props } = renderStep()

    fireEvent.change(screen.getByLabelText('Her name'), { target: { value: 'Juliet' } })
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Romeo' } })

    expect(props.onRecipientNameChange).toHaveBeenCalledWith('Juliet')
    expect(props.onSenderNameChange).toHaveBeenCalledWith('Romeo')
  })

  it('caps the monogram at two characters', () => {
    const { props } = renderStep()

    fireEvent.change(screen.getByLabelText('Monogram'), { target: { value: 'RJX' } })

    expect(props.onMonogramChange).toHaveBeenCalledWith('RJ')
  })

  it('strips the PIN down to four digits', () => {
    const { props } = renderStep()

    fireEvent.change(screen.getByLabelText('Secret 4-digit PIN'), { target: { value: '12a34b5' } })

    expect(props.onPinChange).toHaveBeenCalledWith('1234')
  })

  it('keeps the optional reveal date and its explanation', () => {
    const { props } = renderStep()

    const date = screen.getByLabelText('Reveal on a date (optional)')
    expect(date).toHaveAttribute('type', 'datetime-local')

    fireEvent.change(date, { target: { value: '2027-02-14T18:00' } })
    expect(props.onScheduledForChange).toHaveBeenCalledWith('2027-02-14T18:00')
    expect(screen.getByText(/until this date/i)).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = renderStep({ errors: ALL_ERRORS })

    expect((await axe(container)).violations).toEqual([])
  })
})
