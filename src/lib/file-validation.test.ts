import { describe, expect, it } from 'vitest'
import { HEIC_NOTE, normalizePhotoFile, validatePhotoFiles } from './file-validation'

const MB = 1024 * 1024

function file(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe('validatePhotoFiles', () => {
  it('accepts clean JPEG, PNG and WebP files', () => {
    const files = [
      file('a.jpg', 'image/jpeg'),
      file('b.png', 'image/png'),
      file('c.webp', 'image/webp'),
    ]

    expect(validatePhotoFiles(0, files)).toEqual([])
  })

  it('accepts the 6th photo but rejects a 7th', () => {
    expect(validatePhotoFiles(5, [file('sixth.jpg', 'image/jpeg')])).toEqual([])

    const messages = validatePhotoFiles(6, [file('seventh.jpg', 'image/jpeg')])

    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatch(/maximum of 6/i)
  })

  it('rejects a file over 8MB', () => {
    const messages = validatePhotoFiles(0, [file('huge.jpg', 'image/jpeg', 9 * MB)])

    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatch(/8 ?MB/i)
  })

  it('accepts a file exactly at the 8MB limit', () => {
    expect(validatePhotoFiles(0, [file('exact.jpg', 'image/jpeg', 8 * MB)])).toEqual([])
  })

  it('rejects a non-image such as a PDF', () => {
    const messages = validatePhotoFiles(0, [file('letter.pdf', 'application/pdf')])

    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatch(/letter\.pdf/)
  })

  it('accepts HEIC but notes that it may be converted', () => {
    const messages = validatePhotoFiles(0, [file('iphone.heic', 'image/heic')])

    expect(messages).toEqual([HEIC_NOTE])
  })

  it('accepts a HEIC/HEIF file whose MIME type is empty, using its extension', () => {
    // iPhone uploads often arrive with no MIME type at all.
    expect(validatePhotoFiles(0, [file('IMG_0001.HEIC', '')])).toEqual([HEIC_NOTE])
    expect(validatePhotoFiles(0, [file('portrait.heif', '')])).toEqual([HEIC_NOTE])
  })

  it('still rejects an empty MIME type with a non-HEIC extension', () => {
    const messages = validatePhotoFiles(0, [file('mystery.jpg', '')])

    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatch(/mystery\.jpg/)
  })

  it('reports every problem in a mixed batch', () => {
    const messages = validatePhotoFiles(6, [
      file('huge.jpg', 'image/jpeg', 9 * MB),
      file('letter.pdf', 'application/pdf'),
    ])

    expect(messages).toHaveLength(3)
  })
})

describe('normalizePhotoFile', () => {
  it('labels an empty-MIME HEIC/HEIF file with its real type, keeping its bytes', () => {
    for (const name of ['IMG_0001.HEIC', 'portrait.heif']) {
      const original = file(name, '', 2048)
      const normalized = normalizePhotoFile(original)

      expect(normalized.type).toBe('image/heic')
      expect(normalized.name).toBe(name)
      expect(normalized.size).toBe(2048)
    }
  })

  it('leaves files with a MIME type, or a non-HEIC name, untouched', () => {
    const jpeg = file('a.jpg', 'image/jpeg')
    expect(normalizePhotoFile(jpeg)).toBe(jpeg)

    const mystery = file('mystery.jpg', '')
    expect(normalizePhotoFile(mystery)).toBe(mystery)
  })
})
