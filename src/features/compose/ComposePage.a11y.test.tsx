import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ComposePage from './ComposePage'

/**
 * Accessibility audit of the whole compose surface: the wizard is walked
 * through all six steps - including a validation error state and an uploaded
 * photo - and then submitted, so the success screen is scanned too.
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
  it('has no axe violations on any wizard step or the success screen', async () => {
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

    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 3')

    await user.type(screen.getByLabelText(/heartfelt message/i), 'My dearest Juliet...')
    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 4')

    await user.click(screen.getByRole('button', { name: /next/i }))
    // Upload one memory so the gallery is audited, not only the empty state.
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(fileInput, {
      target: { files: [new File(['x'], 'memory.jpg', { type: 'image/jpeg' })] },
    })
    expect(await screen.findByAltText('Memory 1 preview')).toBeInTheDocument()
    await expectNoViolations(container, 'step 5')

    await user.click(screen.getByRole('button', { name: /next/i }))
    await expectNoViolations(container, 'step 6')

    await user.click(screen.getByRole('button', { name: /generate collage/i }))
    expect(
      await screen.findByRole('heading', { name: /your memory collage is locked/i }),
    ).toBeInTheDocument()
    await expectNoViolations(container, 'success screen')
  })
})
