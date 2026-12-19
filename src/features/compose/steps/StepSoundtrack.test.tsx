import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import StepSoundtrack from './StepSoundtrack'

const VALID_LINK = 'https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv'
const VALID_TRACK = '7n3BVENCi9odYvNeFwcmCv'

describe('StepSoundtrack', () => {
  it('shows the step error and hides the preview for an invalid link', () => {
    render(
      <StepSoundtrack
        spotifyLink="https://example.com/song"
        trackId="abc"
        errors={{ spotifyLink: 'Paste a Spotify track link.' }}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText(/choose a song/i)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Paste a Spotify track link.')
    expect(screen.queryByTitle(/spotify track preview/i)).not.toBeInTheDocument()
  })

  it('shows the error instead of the hint while the link is invalid', () => {
    render(
      <StepSoundtrack
        spotifyLink="https://example.com/song"
        trackId="abc"
        errors={{ spotifyLink: 'Paste a Spotify track link.' }}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect(screen.queryByText(/paste the track link here/i)).not.toBeInTheDocument()
  })

  it('embeds a titled preview only for a real Spotify track link', () => {
    render(
      <StepSoundtrack
        spotifyLink={VALID_LINK}
        trackId={VALID_TRACK}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    const preview = screen.getByTitle('Spotify track preview')
    expect(preview).toHaveAttribute('src', `https://open.spotify.com/embed/track/${VALID_TRACK}`)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not preview the fallback track behind a non-Spotify link', () => {
    render(
      <StepSoundtrack
        spotifyLink="https://example.com/song"
        trackId={VALID_TRACK}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect(screen.queryByTitle(/spotify track preview/i)).not.toBeInTheDocument()
  })

  it('reports edits to the link', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<StepSoundtrack spotifyLink="" trackId="" onSpotifyLinkChange={onChange} />)

    await user.type(screen.getByLabelText(/choose a song/i), 'h')

    expect(onChange).toHaveBeenCalledWith('h')
  })

  it('has no axe violations with the inline error', async () => {
    const { container } = render(
      <StepSoundtrack
        spotifyLink="https://example.com/song"
        trackId="abc"
        errors={{ spotifyLink: 'Paste a Spotify track link.' }}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    expect((await axe(container)).violations).toEqual([])
  })

  it('has no axe violations with the embed preview', async () => {
    const { container } = render(
      <StepSoundtrack
        spotifyLink={VALID_LINK}
        trackId={VALID_TRACK}
        onSpotifyLinkChange={vi.fn()}
      />,
    )

    // The Spotify iframe's document is third-party; jsdom cannot provide it.
    expect((await axe(container, { iframes: false })).violations).toEqual([])
  })
})
