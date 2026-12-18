import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('renders its children as an accessible button', () => {
    render(<Button>Send the gift</Button>)

    expect(screen.getByRole('button', { name: 'Send the gift' })).toBeInTheDocument()
  })

  it('defaults to the primary variant, medium size and a non-submit type', () => {
    render(<Button>Open</Button>)

    const button = screen.getByRole('button', { name: 'Open' })
    expect(button).toHaveClass('bg-crimson')
    expect(button).toHaveClass('min-h-12')
    expect(button).toHaveAttribute('type', 'button')
  })

  it.each([
    ['primary', 'bg-crimson'],
    ['ghost', 'bg-transparent'],
    ['seal', 'ring-tan/60'],
  ] as const)('renders the %s variant with its own treatment', (variant, expectedClass) => {
    render(<Button variant={variant}>Wax seal</Button>)

    expect(screen.getByRole('button', { name: 'Wax seal' })).toHaveClass(expectedClass)
  })

  it.each([
    ['sm', 'min-h-11'],
    ['md', 'min-h-12'],
    ['lg', 'min-h-14'],
  ] as const)('renders the %s size with a 44px-minimum target', (size, expectedClass) => {
    render(<Button size={size}>Seal it</Button>)

    expect(screen.getByRole('button', { name: 'Seal it' })).toHaveClass(expectedClass)
  })

  it('forwards native props and merges a custom className', () => {
    render(
      <Button type="submit" disabled aria-label="Submit the letter" className="mt-4">
        Send
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Submit the letter' })
    expect(button).toHaveAttribute('type', 'submit')
    expect(button).toBeDisabled()
    expect(button).toHaveClass('mt-4')
    expect(button).toHaveClass('bg-crimson')
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Press</Button>)

    await user.click(screen.getByRole('button', { name: 'Press' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('is reachable and operable by keyboard', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Enter</Button>)

    await user.tab()
    expect(screen.getByRole('button', { name: 'Enter' })).toHaveFocus()

    await user.keyboard('{Enter}')
    await user.keyboard(' ')

    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it.each(['primary', 'ghost', 'seal'] as const)('has no axe violations (%s)', async (variant) => {
    const { container } = render(<Button variant={variant}>Wax seal</Button>)

    const results = await axe(container)

    expect(results.violations).toEqual([])
  })
})
