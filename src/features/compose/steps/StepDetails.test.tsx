import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import StepBouquet from './StepBouquet'
import StepLetter from './StepLetter'
import StepSoundtrack from './StepSoundtrack'
import StepTheme from './StepTheme'

describe('selectable preset cards', () => {
  it('renders bouquet presets as pressed buttons and reports a new choice', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StepBouquet bouquetStyle="spring-tulips" onBouquetStyleChange={onChange} />)

    expect(screen.getByRole('button', { name: /spring tulips/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /blushing pink roses/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    await user.click(screen.getByRole('button', { name: /blushing pink roses/i }))

    expect(onChange).toHaveBeenCalledWith('blushing-roses')
  })

  it('exposes the selected theme with aria-pressed', () => {
    render(<StepTheme stickerTheme="soft-floral" onStickerThemeChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: /soft floral/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /red valentine/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })
})

describe('letter step', () => {
  function LetterHarness() {
    const [message, setMessage] = useState('')
    return <StepLetter monogram="RJ" message={message} onMessageChange={setMessage} />
  }

  it('counts characters as the letter grows', async () => {
    const user = userEvent.setup()
    render(<LetterHarness />)

    await user.type(screen.getByLabelText(/heartfelt message/i), 'Hello')

    expect(screen.getByText('5 characters')).toBeInTheDocument()
  })
})

describe('soundtrack step', () => {
  it('shows the inline error and hides the preview for an invalid link', () => {
    render(
      <StepSoundtrack
        spotifyLink="https://example.com/song"
        trackId="abc"
        errors={{ spotifyLink: 'Paste a Spotify track link.' }}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText(/choose a song/i)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Paste a Spotify track link.')).toBeInTheDocument()
    expect(screen.queryByTitle(/spotify track preview/i)).not.toBeInTheDocument()
  })

  it('embeds a titled preview only for a real Spotify track link', () => {
    render(
      <StepSoundtrack
        spotifyLink="https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv"
        trackId="7n3BVENCi9odYvNeFwcmCv"
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect(screen.getByTitle('Spotify track preview')).toBeInTheDocument()
  })
})
