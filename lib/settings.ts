// The settings Earshot keeps on the phone, their defaults, and how settings saved by an earlier
// version are brought up to date. Kept apart from lib/store.tsx so it has nothing native in it.

import type { ThemeName } from '@/constants/theme'
import type { VoiceMode } from '@/lib/speech'

export interface Settings {
  voiceMode: VoiceMode
  speechRate: number
  /** Which palette to draw with (constants/theme.ts). */
  theme: ThemeName
  /** Whether signals play their sound. Their vibration and their words stay either way. */
  signalSounds: boolean
  /** Optional mainnet address whose holdings Earshot reads out (read only). */
  watchAddress: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  voiceMode: 'auto',
  speechRate: 1,
  theme: 'dark',
  signalSounds: true,
  watchAddress: null,
}

const THEMES: readonly ThemeName[] = ['dark', 'contrast', 'light']

/**
 * Settings as saved by any earlier version, brought up to date. The palette used to be a yes or
 * no called `highContrast`, where "no" meant the light palette.
 */
export function migrateSettings(stored: Partial<Settings> & { highContrast?: boolean }): Settings {
  const { highContrast, ...rest } = stored
  const chosen = THEMES.includes(rest.theme as ThemeName) ? (rest.theme as ThemeName) : undefined
  const theme = chosen ?? (highContrast === false ? 'light' : DEFAULT_SETTINGS.theme)
  return { ...DEFAULT_SETTINGS, ...rest, theme }
}
