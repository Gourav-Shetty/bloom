import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HEIC_NOTE } from '../../../lib/file-validation'
import StepPhotos from './StepPhotos'

const MB = 1024 * 1024

function file(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type })
}

function renderStep() {
  const onUpload = vi.fn()
  const fileInputRef = createRef<HTMLInputElement>()

  const { container } = render(
    <StepPhotos
      photos={[]}
      fileInputRef={fileInputRef}
      onUpload={onUpload}
      onRemove={vi.fn()}
      onDragStart={vi.fn()}
      onDragOver={vi.fn()}
      onDrop={vi.fn()}
    />,
  )

  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const choose = (files: File[]) => fireEvent.change(input, { target: { files } })

  return { onUpload, choose }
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
    expect(screen.getByRole('status')).toHaveTextContent(HEIC_NOTE)
  })
})
