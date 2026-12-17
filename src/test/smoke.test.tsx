import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('app', () => {
  it('renders the compose route by default', async () => {
    window.history.pushState({}, '', '/compose')
    render(<App />)
    expect(await screen.findByText(/BLOOM/i, { selector: 'h1' })).toBeInTheDocument()
  })
})
