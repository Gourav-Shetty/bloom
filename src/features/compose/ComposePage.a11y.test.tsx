import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ComposePage from './ComposePage'

/**
 * Accessibility audit of the whole compose surface: the wizard is walked
 * through all six steps - auditing each step clean, with a choice made, and
 * in every inline-error state it can show (validation, upload, submission) -
 * and then submitted, so the success screen is scanned too.
 * Contrast is not part of this file (jsdom has no layout); it is covered by
 * the design tokens and the manual matrix.
 */

// ComposePage only reaches the backend through the Supabase client: the
// create_gift / add_gift_photo RPCs and the photo bucket upload.
const { rpcMock, uploadMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  uploadMock: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  BUCKET: 'photos',
  generateUUID: () => 'test-uuid',
  supabase: {
    rpc: rpcMock,
    storage: { from: () => ({ upload: uploadMock }) },
  },
}))

/** Rule id, impact and offending HTML - a bare [] vs [object] is useless. */
function summarize(results: Awaited<ReturnType<typeof axe>>) {
  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.html),
  }))
}

async function expectNoViolations(container: HTMLElement, where: string) {
  // The soundtrack step embeds a third-party Spotify iframe. axe would try to
  // scan its document, which jsdom cannot provide ("must be a frame in the
  // current window"); `iframes: false` skips the contents while the iframe
  // element itself (title rule) is still audited.
  expect(summarize(await axe(container, { iframes: false })), `axe violations on ${where}`).toEqual(
    [],
  )
}

beforeEach(() => {
  rpcMock.mockReset()
  uploadMock.mockReset()

  rpcMock.mockImplementation((fn: string) =>
    Promise.resolve(
      fn === 'create_gift'
        ? { data: { gift_id: 'gift-1', manage_token: 'token-1' }, error: null }
        : { data: null, error: null },
    ),
  )
  uploadMock.mockResolvedValue({ data: { path: 'gift-1/test-uuid.jpg' }, error: null })

  // jsdom does not implement object URLs; the gallery only needs a stable src.
  URL.createObjectURL = vi.fn(() => 'blob:memory-1')
  URL.revokeObjectURL = vi.fn()
})

describe('ComposePage accessibility', () => {
  // Fifteen axe scans plus a full wizard walk: comfortably over the 5s
  // default when the whole suite runs in parallel.
  it('has no axe violations on any wizard step or the success screen', { timeout: 30_000 }, async () => {
    const user = userEvent.setup()
    const { container } = render(<ComposePage />)

    await expectNoViolations(container, 'step 1')

    // The inline-error state is a different tree (alerts, aria-invalid, red
    // borders) and must be audited as well as the clean one.
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getAllByRole('alert')).toHaveLength(4)
    await expectNoViolations(container, 'step 1 with validation errors')

    await user.type(screen.getByLabelText(/her name/i), 'Juliet')
    await user.type(screen.getByLabelText(/your name/i), 'Romeo')
    await user.type(screen.getByLabelText(/monogram/i), 'RJ')
    await user.type(screen.getByLabelText(/secret 4-digit pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 2')

    // A chosen bouquet swaps the check icon in and flips aria-pressed.
    await user.click(screen.getByRole('button', { name: /blushing pink roses/i }))
    await expectNoViolations(container, 'step 2 with a selected bouquet')

    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 3')

    // The letter is required: its error state is its own tree too.
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/write your message/i)
    await expectNoViolations(container, 'step 3 with validation error')

    await user.type(screen.getByLabelText(/heartfelt message/i), 'My dearest Juliet...')
    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 4')

    // The song must be a Spotify track link: audit the invalid link state.
    const songInput = screen.getByLabelText(/choose a song/i)
    await user.clear(songInput)
    await user.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/spotify track link/i)
    await expectNoViolations(container, 'step 4 with validation error')

    await user.type(songInput, 'https://open.spotify.com/track/7n3BVENCi9odYvNeFwcmCv')
    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 5')

    // The uploader's rejection alert is a third kind of error state.
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(fileInput, {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/not a supported image/i)
    await expectNoViolations(container, 'step 5 with an upload error')

    // Upload one memory so the gallery and its reorder controls are audited.
    fireEvent.change(fileInput, {
      target: { files: [new File(['x'], 'memory.jpg', { type: 'image/jpeg' })] },
    })
    expect(await screen.findByAltText('Memory 1 preview')).toBeInTheDocument()
    await expectNoViolations(container, 'step 5 with a photo')

    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 6')

    await user.click(screen.getByRole('button', { name: /soft floral/i }))
    await expectNoViolations(container, 'step 6 with a selected theme')

    // A failed submission shows an alert above the rail - also audited.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpcMock.mockImplementationOnce(() =>
      Promise.resolve({ data: null, error: { message: 'Backend unavailable' } }),
    )
    await user.click(screen.getByRole('button', { name: /seal it/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not generate your gift/i)
    consoleError.mockRestore()
    await expectNoViolations(container, 'step 6 with a submit error')

    // Retry, now with the working backend, and audit the success screen.
    await user.click(screen.getByRole('button', { name: /seal it/i }))
    expect(await screen.findByRole('heading', { name: /it's sealed/i })).toBeInTheDocument()
    await expectNoViolations(container, 'success screen')
  })

  it('walks the whole wizard by keyboard alone', { timeout: 20_000 }, async () => {
    const user = userEvent.setup()
    render(<ComposePage />)

    const next = () => screen.getByRole('button', { name: /next/i })

    // Tabs until `expected` has focus. Fails loudly instead of hanging when a
    // control is missing from the tab order.
    const tabTo = async (expected: HTMLElement, cap = 50) => {
      for (let press = 0; press < cap; press += 1) {
        await user.tab()
        if (document.activeElement === expected) return
      }
      throw new Error(`Never reached "${expected.textContent?.trim()}" by keyboard`)
    }

    // Step 1: every field is reached in order and takes typing.
    await user.tab()
    expect(screen.getByLabelText(/her name/i)).toHaveFocus()
    await user.keyboard('Juliet')
    await user.tab()
    expect(screen.getByLabelText(/your name/i)).toHaveFocus()
    await user.keyboard('Romeo')
    await user.tab()
    expect(screen.getByLabelText(/monogram/i)).toHaveFocus()
    await user.keyboard('RJ')
    await user.tab()
    expect(screen.getByLabelText(/secret 4-digit pin/i)).toHaveFocus()
    await user.keyboard('1234')
    await user.tab()
    expect(screen.getByLabelText(/reveal on a date/i)).toHaveFocus()

    await tabTo(next())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Her bouquet.' })).toHaveFocus()

    // Step 2: the bouquet cards are in the tab order; Enter picks one.
    await user.tab()
    expect(screen.getByRole('button', { name: /spring tulips/i })).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: /blushing pink roses/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await tabTo(next())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Your letter.' })).toHaveFocus()

    // Step 3: the letter takes typing, then Next moves on.
    await user.tab()
    expect(screen.getByLabelText(/heartfelt message/i)).toHaveFocus()
    await user.keyboard('My dearest Juliet...')

    await tabTo(next())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Your song.' })).toHaveFocus()

    // Step 4: the default song link is valid, so Next accepts it as is.
    await user.tab()
    expect(screen.getByLabelText(/choose a song/i)).toHaveFocus()

    await tabTo(next())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Your moments.' })).toHaveFocus()

    // Step 5: the upload trigger is a button in the tab order (the file
    // input behind it is hidden); no photo is required to continue.
    await user.tab()
    expect(screen.getByRole('button', { name: /add a memory/i })).toHaveFocus()

    await tabTo(next())
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'The mood.' })).toHaveFocus()

    // Step 6: theme cards are buttons; Enter picks one, then Seal it submits.
    await user.tab()
    expect(screen.getByRole('button', { name: /red valentine/i })).toHaveFocus()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: /soft floral/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await tabTo(screen.getByRole('button', { name: /seal it/i }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: /it's sealed/i })).toHaveFocus()

    // The success screen's actions follow its heading in the tab order.
    await user.tab()
    expect(screen.getByRole('button', { name: /copy gift link/i })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: /copy manage link/i })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: /compose another/i })).toHaveFocus()
  })
})
