import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import ComposePage from './ComposePage'
import { Wizard } from './Wizard'

// The wizard never reaches the backend in these tests; the mock keeps the
// page importable without Supabase credentials.
vi.mock('../../lib/supabase', () => ({
  BUCKET: 'photos',
  generateUUID: () => 'test-id',
  supabase: {},
}))

/** Drives the real Wizard with minimal step content. */
function WizardHarness({ totalSteps = 3 }: { totalSteps?: number }) {
  const [step, setStep] = useState(1)
  return (
    <Wizard step={step} totalSteps={totalSteps} onStepChange={setStep}>
      <h2>Step {step} heading</h2>
      <p>Step {step} content</p>
    </Wizard>
  )
}

describe('Wizard frame', () => {
  it('renders the stepper as a nav with text labels and marks the current step', () => {
    render(<WizardHarness />)

    expect(screen.getByRole('navigation', { name: /compose steps/i })).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveAttribute('aria-current', 'step')
    expect(items[0]).toHaveTextContent('Step 1')
    expect(items[1]).not.toHaveAttribute('aria-current')
  })

  it('moves focus to the new step heading when the step changes', async () => {
    const user = userEvent.setup()
    render(<WizardHarness />)

    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.getByRole('heading', { name: 'Step 2 heading' })).toHaveFocus()
  })

  it('walks back and disables Back on the first step', async () => {
    const user = userEvent.setup()
    render(<WizardHarness />)

    expect(screen.getByRole('button', { name: /back/i })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /next/i }))
    await user.click(screen.getByRole('button', { name: /back/i }))

    expect(screen.getByRole('heading', { name: 'Step 1 heading' })).toHaveFocus()
  })

  it('asks to submit past the last step', async () => {
    const user = userEvent.setup()
    const onStepChange = vi.fn()
    render(
      <Wizard step={3} totalSteps={3} onStepChange={onStepChange}>
        <h2>Final step</h2>
      </Wizard>,
    )

    await user.click(screen.getByRole('button', { name: /generate collage/i }))

    expect(onStepChange).toHaveBeenCalledWith(4)
  })

  it('has no axe violations', async () => {
    const { container } = render(<WizardHarness />)

    expect((await axe(container)).violations).toEqual([])
  })
})

describe('ComposePage inline validation', () => {
  it('shows an alert under each invalid field and does not advance', async () => {
    const user = userEvent.setup()
    render(<ComposePage />)

    await user.click(screen.getByRole('button', { name: /next/i }))

    // Empty names, monogram and PIN: one alert per field, each tied to its input.
    expect(screen.getAllByRole('alert')).toHaveLength(4)
    expect(screen.getByLabelText(/her name/i)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/her name/i)).toHaveAttribute('aria-describedby', 'recipientName-error')
    expect(screen.getByLabelText(/your name/i)).toHaveAttribute('aria-invalid', 'true')
    expect(document.getElementById('recipientName-error')).toHaveTextContent('Please enter her name.')

    // The first invalid field in reading order takes focus.
    expect(screen.getByLabelText(/her name/i)).toHaveFocus()

    // Still on step 1: the stepper and the step heading agree.
    expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('heading', { name: /step 2/i })).not.toBeInTheDocument()
  })

  it('advances a valid step and lands on the next step heading', async () => {
    const user = userEvent.setup()
    render(<ComposePage />)

    await user.type(screen.getByLabelText(/her name/i), 'Juliet')
    await user.type(screen.getByLabelText(/your name/i), 'Romeo')
    await user.type(screen.getByLabelText(/monogram/i), 'RJ')
    await user.type(screen.getByLabelText(/secret 4-digit pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /step 2/i })).toHaveFocus()
    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
  })

  it('clears a field error as soon as that field is edited', async () => {
    const user = userEvent.setup()
    render(<ComposePage />)

    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getAllByRole('alert')).toHaveLength(4)

    await user.type(screen.getByLabelText(/her name/i), 'J')

    expect(screen.getAllByRole('alert')).toHaveLength(3)
    expect(document.getElementById('recipientName-error')).toBeNull()
  })
})
