import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ManagePage from './ManagePage'

// The page talks to Supabase only through these two calls.
const { rpcMock, invokeMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  invokeMock: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: rpcMock, functions: { invoke: invokeMock } },
}))

const MANAGE_STATE = {
  recipient_name: 'Juliet',
  created_at: '2026-12-18T10:00:00+00:00',
  photos_count: 3,
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/manage/gift-1/token-abc']}>
      <Routes>
        <Route path="/manage/:giftId/:token" element={<ManagePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

async function typeConfirmation(user: ReturnType<typeof userEvent.setup>, word = 'delete') {
  await user.type(await screen.findByLabelText(/type delete to confirm/i), word)
}

describe('ManagePage', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    invokeMock.mockReset()
  })

  it('renders the recipient name and photo count for a valid management link', async () => {
    rpcMock.mockResolvedValue({ data: MANAGE_STATE, error: null })

    renderPage()

    expect(await screen.findByText('Juliet')).toBeInTheDocument()
    expect(screen.getByText('3 photos')).toBeInTheDocument()
    expect(rpcMock).toHaveBeenCalledWith('get_manage_state', {
      p_gift_id: 'gift-1',
      p_token: 'token-abc',
    })
  })

  it('shows an invalid-link message when the token does not match', async () => {
    rpcMock.mockResolvedValue({ data: null, error: null })

    renderPage()

    expect(await screen.findByText(/management link is invalid/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /delete this gift forever/i })).not.toBeInTheDocument()
  })

  it('only enables the destructive button after typing delete', async () => {
    const user = userEvent.setup()
    rpcMock.mockResolvedValue({ data: MANAGE_STATE, error: null })

    renderPage()

    const button = await screen.findByRole('button', { name: /delete this gift forever/i })
    expect(button).toBeDisabled()

    await typeConfirmation(user, 'dele')
    expect(button).toBeDisabled()

    await typeConfirmation(user, 'te')
    expect(button).toBeEnabled()
  })

  it('shows the success state when the revoke function deletes the gift', async () => {
    const user = userEvent.setup()
    rpcMock.mockResolvedValue({ data: MANAGE_STATE, error: null })
    invokeMock.mockResolvedValue({ data: { deleted: true }, error: null })

    renderPage()

    await typeConfirmation(user)
    await user.click(screen.getByRole('button', { name: /delete this gift forever/i }))

    expect(await screen.findByText(/gift has been deleted/i)).toBeInTheDocument()
    expect(invokeMock).toHaveBeenCalledWith('revoke-gift', {
      body: { gift_id: 'gift-1', token: 'token-abc' },
    })
    expect(screen.queryByRole('button', { name: /delete this gift forever/i })).not.toBeInTheDocument()
  })

  it('shows an error and no success state when the function answers 403', async () => {
    const user = userEvent.setup()
    rpcMock.mockResolvedValue({ data: MANAGE_STATE, error: null })
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code', context: { status: 403 } },
    })

    renderPage()

    await typeConfirmation(user)
    await user.click(screen.getByRole('button', { name: /delete this gift forever/i }))

    expect(await screen.findByText(/cannot delete this gift/i)).toBeInTheDocument()
    expect(screen.queryByText(/gift has been deleted/i)).not.toBeInTheDocument()
    // The form stays usable so the sender can retry.
    expect(screen.getByRole('button', { name: /delete this gift forever/i })).toBeEnabled()
  })
})
