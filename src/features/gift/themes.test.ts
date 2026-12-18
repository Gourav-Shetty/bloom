import { describe, expect, it } from 'vitest'
import { getThemeBackgroundClass, getThemeDecorations } from './themes'

describe('getThemeBackgroundClass', () => {
  it('maps every known sticker theme to its own background', () => {
    const known = [
      'red-valentine',
      'soft-floral',
      'pastel-dream',
      'golden-birthday',
      'rose-anniversary',
      'graduation-star',
      'friendship-sunshine',
      'long-distance',
    ]

    const classes = known.map((theme) => getThemeBackgroundClass(theme))

    expect(classes.every((cls) => cls.length > 0)).toBe(true)
    expect(new Set(classes).size).toBe(known.length)
  })

  it('keeps the pale indigo backdrop for the pastel-dream theme', () => {
    expect(getThemeBackgroundClass('pastel-dream')).toBe('bg-indigo-50/50')
  })

  it.each([undefined, null, '', 'a-theme-from-the-future'])(
    'falls back to the romantic crimson canvas for %j',
    (theme) => {
      expect(getThemeBackgroundClass(theme)).toBe('bg-crimson-crumpled')
    },
  )
})

describe('getThemeDecorations', () => {
  it('has no decorations for the default theme', () => {
    expect(getThemeDecorations(undefined)).toEqual([])
  })

  it('returns decorations for a themed collage', () => {
    expect(getThemeDecorations('golden-birthday').length).toBeGreaterThan(0)
  })
})
