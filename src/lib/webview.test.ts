import { describe, expect, it } from 'vitest'
import { isInAppBrowser } from './webview'

// Real-world user agents of the browsers a shared gift link lands in.
const IOS_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
const WHATSAPP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.23.20.0'
const INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 302.0.0.0'
const FACEBOOK =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/430.0.0.1]'
const LINE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Line/13.4.1'
const SNAPCHAT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/12.20.0'

describe('isInAppBrowser', () => {
  it.each([
    ['WhatsApp', WHATSAPP],
    ['Instagram', INSTAGRAM],
    ['Facebook', FACEBOOK],
    ['Line', LINE],
    ['Snapchat', SNAPCHAT],
  ])('detects the %s in-app browser', (_app, userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(true)
  })

  it('leaves iOS Safari alone', () => {
    expect(isInAppBrowser(IOS_SAFARI)).toBe(false)
  })

  it('leaves Android Chrome alone', () => {
    expect(isInAppBrowser(ANDROID_CHROME)).toBe(false)
  })

  it('is case-insensitive', () => {
    expect(isInAppBrowser(WHATSAPP.toLowerCase())).toBe(true)
  })

  it('does not mistake a word containing "line" for Line', () => {
    expect(isInAppBrowser('Mozilla/5.0 InlineScanner/1.0')).toBe(false)
  })

  it('treats an empty user agent as a normal browser', () => {
    expect(isInAppBrowser('')).toBe(false)
  })
})
