import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { COLLAGE_THEMES } from '../presets'
import StepTheme from './StepTheme'

describe('StepTheme', () => {
  it('offers every theme as a button whose pressed state reflects the choice', () => {
    render(<StepTheme stickerTheme="soft-floral" onStickerThemeChange={vi.fn()} />)

    expect(screen.getAllByRole('button')).toHaveLength(COLLAGE_THEMES.length)
    expect(screen.getByRole('button', { name: /soft floral/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /red valentine/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('groups the cards under a collage theme label', () => {
    render(<StepTheme stickerTheme="red-valentine" onStickerThemeChange={vi.fn()} />)

    expect(screen.getByRole('group', { name: /collage theme/i })).toBeInTheDocument()
  })

  it('reports the chosen theme when its card is pressed', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StepTheme stickerTheme="red-valentine" onStickerThemeChange={onChange} />)

    await user.click(screen.getByRole('button', { name: /golden birthday/i }))

    expect(onChange).toHaveBeenCalledWith('golden-birthday')
  })

  it('shows each theme name and description', () => {
    render(<StepTheme stickerTheme="red-valentine" onStickerThemeChange={vi.fn()} />)

    for (const theme of COLLAGE_THEMES) {
      expect(screen.getByText(theme.name)).toBeInTheDocument()
      expect(screen.getByText(theme.desc)).toBeInTheDocument()
    }
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <StepTheme stickerTheme="red-valentine" onStickerThemeChange={vi.fn()} />,
    )

    expect((await axe(container)).violations).toEqual([])
  })
})
