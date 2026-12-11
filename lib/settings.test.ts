import { describe, expect, it } from 'vitest'
import { migrateSettings } from '@/lib/settings'

describe('settings saved by an earlier version', () => {
  it('keep a palette that was chosen by name', () => {
    expect(migrateSettings({ theme: 'contrast' }).theme).toBe('contrast')
    expect(migrateSettings({ theme: 'light', speechRate: 1.3 })).toMatchObject({ theme: 'light', speechRate: 1.3 })
  })

  it('read the old yes or no: "no" was the light palette, "yes" is now the default dark one', () => {
    expect(migrateSettings({ highContrast: false }).theme).toBe('light')
    expect(migrateSettings({ highContrast: true }).theme).toBe('dark')
    expect(migrateSettings({}).theme).toBe('dark')
  })

  it('let a palette chosen by name win over the old setting', () => {
    expect(migrateSettings({ highContrast: false, theme: 'contrast' }).theme).toBe('contrast')
  })

  it('fall back to dark for a palette this version does not have', () => {
    expect(migrateSettings({ theme: 'sepia' as never }).theme).toBe('dark')
  })

  it('do not carry the old key forward, and fill in anything that is missing', () => {
    const settings = migrateSettings({ highContrast: false, watchAddress: null })
    expect(settings).not.toHaveProperty('highContrast')
    expect(settings).toMatchObject({ voiceMode: 'auto', speechRate: 1, signalSounds: true })
  })
})
