import { describe, expect, it } from 'vitest'
import { chromeUrl, dismissDays, installOffer, isHandheld, isIOS, isOtherAndroid, saysInstalled } from './installPrompt'
import { hasInstallStep } from './views/InstallOffer'

const now = new Date('2026-11-15T12:00:00Z')
const base = { standalone: false, canPrompt: false, ios: false, dismissedAt: null, now }

describe('install offer', () => {
  it('offers chrome its own dialog, and iOS the share sheet hint', () => {
    expect(installOffer({ ...base, canPrompt: true })).toBe('prompt')
    expect(installOffer({ ...base, ios: true })).toBe('ios')
    expect(installOffer(base)).toBeNull()
  })

  it('sends firefox on android over to chrome', () => {
    expect(installOffer({ ...base, otherAndroid: true })).toBe('chrome')
    expect(isOtherAndroid('Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0')).toBe(true)
    expect(isOtherAndroid('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36')).toBe(false)
    expect(isOtherAndroid('Mozilla/5.0 (Windows NT 10.0; rv:132.0) Gecko/20100101 Firefox/132.0')).toBe(false)
    expect(chromeUrl('https://example.github.io/my-mail/?a=1#inbox')).toBe('intent://example.github.io/my-mail/?a=1#Intent;scheme=https;package=com.android.chrome;end')
  })

  it('says it was installed only where the app is not already open', () => {
    expect(saysInstalled({ installed: true, standalone: false })).toBe(true)
    // A computer: chrome moved the page into the app's window, so there is nothing to go and find.
    expect(saysInstalled({ installed: true, standalone: true })).toBe(false)
    expect(saysInstalled({ installed: false, standalone: false })).toBe(false)
  })

  it('offers nothing to the installed app', () => {
    expect(installOffer({ ...base, standalone: true, canPrompt: true })).toBeNull()
  })

  it('holds a dismissal for two weeks, then asks again', () => {
    const day = 86_400_000
    const recent = new Date(now.getTime() - (dismissDays - 1) * day).toISOString()
    const old = new Date(now.getTime() - (dismissDays + 1) * day).toISOString()
    expect(installOffer({ ...base, canPrompt: true, dismissedAt: recent })).toBeNull()
    expect(installOffer({ ...base, canPrompt: true, dismissedAt: old })).toBe('prompt')
  })
})

describe('devices', () => {
  it('counts an iPad that calls itself a mac', () => {
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
  })

  it('tells a phone from a laptop', () => {
    expect(isHandheld('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile', 5)).toBe(true)
    expect(isHandheld('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBe(false)
  })
})

describe('install step', () => {
  it('comes before connecting while there is a way to install, and until it is skipped', () => {
    expect(hasInstallStep({ offer: 'chrome', installed: false }, false)).toBe(true)
    expect(hasInstallStep({ offer: 'prompt', installed: false }, false)).toBe(true)
    expect(hasInstallStep({ offer: 'ios', installed: false }, false)).toBe(true)
    expect(hasInstallStep({ offer: null, installed: true }, false)).toBe(true)
    expect(hasInstallStep({ offer: 'chrome', installed: false }, true)).toBe(false)
    expect(hasInstallStep({ offer: null, installed: false }, false)).toBe(false)
  })
})
