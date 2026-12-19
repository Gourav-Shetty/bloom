import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { BOUQUET_PRESETS } from '../presets'
import StepBouquet from './StepBouquet'

describe('StepBouquet', () => {
  it('offers every preset as a button whose pressed state reflects the choice', () => {
    render(<StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={vi.fn()} />)

    expect(screen.getAllByRole('button')).toHaveLength(BOUQUET_PRESETS.length)
    expect(screen.getByRole('button', { name: /spring tulips/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /blushing pink roses/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('groups the cards under a bouquet label', () => {
    render(<StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={vi.fn()} />)

    expect(screen.getByRole('group', { name: /bouquet style/i })).toBeInTheDocument()
  })

  it('reports the chosen preset when its card is pressed', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /blushing pink roses/i }))

    expect(onChange).toHaveBeenCalledWith('blushing-roses')
  })

  it('shows each preset name and description', () => {
    render(<StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={vi.fn()} />)

    for (const preset of BOUQUET_PRESETS) {
      expect(screen.getByText(preset.name)).toBeInTheDocument()
      expect(screen.getByText(preset.desc)).toBeInTheDocument()
    }
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={vi.fn()} />,
    )

    expect((await axe(container)).violations).toEqual([])
  })
})
