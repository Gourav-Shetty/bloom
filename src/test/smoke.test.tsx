import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'

// Routes are lazy-loaded, so a cold chunk under parallel load can take longer
// than the 1s default query timeout. Give the async finds room to breathe.
const SLOW_LOAD = { timeout: 5000 }

describe('app', () => {
  it('renders the compose route by default', async () => {
    window.history.pushState({}, '', '/compose')
    render(<App />)
    expect(
      await screen.findByRole('heading', { level: 1, name: /bloom/i }, SLOW_LOAD),
    ).toBeInTheDocument()
  })

  it('routes /manage/:giftId/:token to the management page', async () => {
    window.history.pushState({}, '', '/manage/gift-1/token-abc')
    render(<App />)
    expect(await screen.findByText(/management link is invalid/i, undefined, SLOW_LOAD)).toBeInTheDocument()
  })
})
