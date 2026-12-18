import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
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

  it('disables moving past either end of the gallery', () => {
    renderStep({ photos: PHOTOS })

    expect(screen.getByRole('button', { name: 'Move memory 1 up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move memory 3 down' })).toBeDisabled()
  })

  it('has no axe violations', async () => {
    const { container } = renderStep({ photos: PHOTOS })

    expect((await axe(container)).violations).toEqual([])
  })
})
