import { createRef, useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { HEIC_NOTE } from '../../../lib/file-validation'
import type { ComposePhoto } from '../validation'
import StepPhotos from './StepPhotos'

const MB = 1024 * 1024

function file(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type })
}

const PHOTOS: ComposePhoto[] = [
  { file: file('a.jpg', 'image/jpeg'), previewUrl: 'blob:a', orderIndex: 0 },
  { file: file('b.jpg', 'image/jpeg'), previewUrl: 'blob:b', orderIndex: 1 },
  { file: file('c.jpg', 'image/jpeg'), previewUrl: 'blob:c', orderIndex: 2 },
]

function renderStep({ photos = [] as ComposePhoto[] } = {}) {
  const onUpload = vi.fn()
  const onRemove = vi.fn()
  const onMove = vi.fn()
  const fileInputRef = createRef<HTMLInputElement>()

  const { container } = render(
    <StepPhotos
      photos={photos}
      fileInputRef={fileInputRef}
      onUpload={onUpload}
      onRemove={onRemove}
      onMove={onMove}
      onDragStart={vi.fn()}
      onDragOver={vi.fn()}
      onDrop={vi.fn()}
    />,
  )

  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const choose = (files: File[]) => fireEvent.change(input, { target: { files } })

  return { onUpload, onRemove, onMove, choose, container }
}

describe('StepPhotos uploader', () => {
  it('shows the size error and adds nothing when a file is over 8MB', () => {
    const { onUpload, choose } = renderStep()

    choose([file('huge.jpg', 'image/jpeg', 9 * MB)])

    expect(screen.getByRole('alert')).toHaveTextContent(/too large/i)
    expect(onUpload).not.toHaveBeenCalled()
  })

  it('shows the type error for a non-image such as a PDF', () => {
    const { onUpload, choose } = renderStep()

    choose([file('letter.pdf', 'application/pdf')])

    expect(screen.getByRole('alert')).toHaveTextContent(/letter\.pdf/)
    expect(onUpload).not.toHaveBeenCalled()
  })

  it('queues valid photos', () => {
    const { onUpload, choose } = renderStep()

    choose([file('a.jpg', 'image/jpeg'), file('b.png', 'image/png')])

    expect(onUpload).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('treats a HEIC file with an empty MIME type as a note, not an error', () => {
    const { onUpload, choose } = renderStep()

    choose([file('IMG_0001.HEIC', '')])

    expect(onUpload).toHaveBeenCalledTimes(1)
    // Normalised before it reaches the wizard, so Storage gets image/heic
    // instead of application/octet-stream.
    expect(onUpload.mock.calls[0][0][0].type).toBe('image/heic')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText(HEIC_NOTE)).toBeInTheDocument()
  })
})

describe('StepPhotos gallery', () => {
  it('offers add-memory as a real button that opens the file picker', () => {
    const { container } = renderStep()
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const openPicker = vi.spyOn(input, 'click').mockImplementation(() => {})

    fireEvent.click(screen.getByRole('button', { name: /add a memory/i }))

    expect(openPicker).toHaveBeenCalled()
  })

  it('names the remove button and removes the right photo', () => {
    const { onRemove } = renderStep({ photos: PHOTOS })

    fireEvent.click(screen.getByRole('button', { name: 'Remove memory 2' }))

    expect(onRemove).toHaveBeenCalledWith(1)
  })

  it('reorders with move up/down buttons and announces the new position', () => {
    const { onMove } = renderStep({ photos: PHOTOS })

    fireEvent.click(screen.getByRole('button', { name: 'Move memory 2 up' }))

    expect(onMove).toHaveBeenCalledWith(1, 0)
    expect(screen.getByRole('status')).toHaveTextContent('Memory 2 moved to position 1.')
  })

  it('announces a move down as the new position', () => {
    const { onMove } = renderStep({ photos: PHOTOS })

    fireEvent.click(screen.getByRole('button', { name: 'Move memory 1 down' }))

    expect(onMove).toHaveBeenCalledWith(0, 1)
    expect(screen.getByRole('status')).toHaveTextContent('Memory 1 moved to position 2.')
  })

  it('marks moving past either end as aria-disabled but keeps the buttons focusable', () => {
    renderStep({ photos: PHOTOS })

    const up = screen.getByRole('button', { name: 'Move memory 1 up' })
    const down = screen.getByRole('button', { name: 'Move memory 3 down' })

    expect(up).toHaveAttribute('aria-disabled', 'true')
    expect(down).toHaveAttribute('aria-disabled', 'true')
    // Not the disabled attribute: a button that becomes disabled loses focus.
    expect(up).toBeEnabled()
    expect(down).toBeEnabled()
  })

  it('keeps focus on the pressed move button when a reorder lands the photo at the end', async () => {
    const user = userEvent.setup()
    // A stateful parent, so the reorder really happens and the button the
    // user pressed really ends up at the end of the gallery.
    function Harness() {
      const [photos, setPhotos] = useState(PHOTOS.slice(0, 2))
      return (
        <StepPhotos
          photos={photos}
          fileInputRef={createRef<HTMLInputElement>()}
          onUpload={vi.fn()}
          onRemove={vi.fn()}
          onMove={(from, to) =>
            setPhotos((prev) => {
              const next = [...prev]
              const [moved] = next.splice(from, 1)
              next.splice(to, 0, moved)
              return next
            })
          }
          onDragStart={vi.fn()}
          onDragOver={vi.fn()}
          onDrop={vi.fn()}
        />
      )
    }
    render(<Harness />)

    screen.getByRole('button', { name: 'Move memory 1 down' }).focus()
    await user.keyboard('{Enter}')

    // Memory 1 is now last. The same button node is aria-disabled - not
    // disabled - so focus never falls to <body>.
    const landed = screen.getByRole('button', { name: 'Move memory 2 down' })
    expect(landed).toHaveFocus()
    expect(landed).toHaveAttribute('aria-disabled', 'true')
  })

  it('does not announce a move when the button is pressed at either end', () => {
    renderStep({ photos: PHOTOS })

    fireEvent.click(screen.getByRole('button', { name: 'Move memory 1 up' }))

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('has no axe violations', async () => {
    const { container } = renderStep({ photos: PHOTOS })

    expect((await axe(container)).violations).toEqual([])
  })
})
