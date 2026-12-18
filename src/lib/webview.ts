/**
 * In-app browsers (the webviews inside WhatsApp, Instagram, Facebook, Line and
 * Snapchat) are still real browsers but they block audio autoplay more
 * aggressively and cannot install the PWA. The gift uses this to offer an
 * "open in your browser" hint instead of pretending the soundtrack plays.
 */
const IN_APP_BROWSER_PATTERN = /WhatsApp|Instagram|FBAN|FBAV|\bLine\b|Snapchat/i

export function isInAppBrowser(userAgent: string): boolean {
  return IN_APP_BROWSER_PATTERN.test(userAgent)
}
