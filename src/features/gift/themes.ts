import type { CSSProperties } from 'react'

export interface ThemeDecoration {
  text: string
  style: CSSProperties
}

/** Emoji decorations scattered over the collage for each sticker theme. */
export function getThemeDecorations(theme?: string | null): ThemeDecoration[] {
  if (theme === 'golden-birthday') {
    return [
      { text: '🎈', style: { top: '15%', left: '8%', fontSize: '40px' } },
      { text: '🎂', style: { top: '35%', right: '12%', fontSize: '45px' } },
      { text: '🎁', style: { bottom: '25%', left: '14%', fontSize: '38px' } },
      { text: '🧁', style: { bottom: '15%', right: '16%', fontSize: '35px' } },
    ]
  }
  if (theme === 'rose-anniversary') {
    return [
      { text: '💖', style: { top: '10%', left: '12%', fontSize: '40px' } },
      { text: '🥂', style: { top: '40%', right: '8%', fontSize: '45px' } },
      { text: '🕯️', style: { bottom: '20%', left: '10%', fontSize: '35px' } },
      { text: '💍', style: { bottom: '12%', right: '14%', fontSize: '38px' } },
    ]
  }
  if (theme === 'graduation-star') {
    return [
      { text: '🎓', style: { top: '12%', left: '6%', fontSize: '45px' } },
      { text: '📜', style: { top: '38%', right: '14%', fontSize: '38px' } },
      { text: '✨', style: { bottom: '22%', left: '16%', fontSize: '40px' } },
      { text: '⭐', style: { bottom: '10%', right: '12%', fontSize: '42px' } },
    ]
  }
  if (theme === 'friendship-sunshine') {
    return [
      { text: '☀️', style: { top: '8%', left: '14%', fontSize: '48px' } },
      { text: '🌻', style: { top: '42%', right: '6%', fontSize: '44px' } },
      { text: '🍦', style: { bottom: '24%', left: '8%', fontSize: '36px' } },
      { text: '👯', style: { bottom: '15%', right: '15%', fontSize: '40px' } },
    ]
  }
  if (theme === 'long-distance') {
    return [
      { text: '✈️', style: { top: '14%', left: '10%', fontSize: '42px' } },
      { text: '🌍', style: { top: '36%', right: '10%', fontSize: '44px' } },
      { text: '✉️', style: { bottom: '28%', left: '12%', fontSize: '38px' } },
      { text: '📍', style: { bottom: '14%', right: '18%', fontSize: '36px' } },
    ]
  }
  return []
}

const THEME_BACKGROUNDS: Record<string, string> = {
  'red-valentine': 'bg-crimson-crumpled',
  'soft-floral': 'bg-stone-100',
  'pastel-dream': 'bg-indigo-50/50',
  'golden-birthday': 'bg-golden-birthday',
  'rose-anniversary': 'bg-rose-anniversary',
  'graduation-star': 'bg-graduation-star',
  'friendship-sunshine': 'bg-friendship-sunshine',
  'long-distance': 'bg-long-distance',
}

/**
 * Collage background class for a sticker theme. A missing or unknown theme
 * (legacy gifts, ids from a future release) falls back to the crimson
 * scrapbook canvas - cream polaroids, parchment cards and letter on deep
 * crimson - so the default stays BLOOM's romantic look instead of a pale
 * neutral.
 */
export function getThemeBackgroundClass(theme?: string | null): string {
  return (theme && THEME_BACKGROUNDS[theme]) || 'bg-crimson-crumpled'
}
