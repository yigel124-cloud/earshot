// What Earshot remembers on the phone: settings, saved contacts, and the addresses the user
// has already sent to (so a first-time recipient can be flagged). Stored with AsyncStorage;
// none of it leaves the device.

import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { configureFeedback } from '@/lib/feedback'
import type { RecentSend } from '@/lib/presign'
import type { Arrival } from '@/lib/receive'
import { configureSpeech, type VoiceMode } from '@/lib/speech'

export interface Contact {
  name: string
  address: string
}

export interface Settings {
  voiceMode: VoiceMode
  speechRate: number
  /** True for the dark, high-contrast palette (the default); false for the light one. */
  highContrast: boolean
  /** Whether signals play their sound. Their vibration and their words stay either way. */
  signalSounds: boolean
  /** Optional mainnet address whose holdings Earshot reads out (read only). */
  watchAddress: string | null
}

const DEFAULT_SETTINGS: Settings = {
  voiceMode: 'auto',
  speechRate: 1,
  highContrast: true,
  signalSounds: true,
  watchAddress: null,
}

const KEYS = { settings: 'earshot.settings.v1', contacts: 'earshot.contacts.v1', sentTo: 'earshot.sent-to.v1' }

interface StoreValue {
  ready: boolean
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  contacts: Contact[]
  saveContact: (contact: Contact) => void
  removeContact: (address: string) => void
  sentTo: string[]
  /** The last send from this session, so an accidental repeat can be questioned. */
  lastSend: RecentSend | null
  rememberSend: (address: string, lamports?: number) => void
  /** Payments noticed since the app was opened, newest first. Not kept after it closes. */
  arrivals: Arrival[]
  addArrival: (arrival: Arrival) => void
}

const StoreContext = createContext<StoreValue | null>(null)

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? ({ ...(Array.isArray(fallback) ? {} : fallback), ...JSON.parse(raw) } as T) : fallback
  } catch {
    return fallback
  }
}

async function loadList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function persist(key: string, value: unknown) {
  void AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => undefined)
}

export function StoreProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [contacts, setContacts] = useState<Contact[]>([])
  const [sentTo, setSentTo] = useState<string[]>([])
  const [lastSend, setLastSend] = useState<RecentSend | null>(null)
  const [arrivals, setArrivals] = useState<Arrival[]>([])

  useEffect(() => {
    let alive = true
    void Promise.all([
      load<Settings>(KEYS.settings, DEFAULT_SETTINGS),
      loadList<Contact>(KEYS.contacts),
      loadList<string>(KEYS.sentTo),
    ]).then(([storedSettings, storedContacts, storedSentTo]) => {
      if (!alive) return
      setSettings(storedSettings)
      setContacts(storedContacts.filter((c) => typeof c?.name === 'string' && typeof c?.address === 'string'))
      setSentTo(storedSentTo.filter((a) => typeof a === 'string'))
      setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    configureSpeech({ mode: settings.voiceMode, rate: settings.speechRate })
  }, [settings.voiceMode, settings.speechRate])

  useEffect(() => {
    configureFeedback({ sounds: settings.signalSounds })
  }, [settings.signalSounds])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      persist(KEYS.settings, next)
      return next
    })
  }, [])

  const saveContact = useCallback((contact: Contact) => {
    setContacts((current) => {
      const next = [
        ...current.filter((c) => c.address !== contact.address && c.name.toLowerCase() !== contact.name.toLowerCase()),
        { name: contact.name.trim(), address: contact.address.trim() },
      ].sort((a, b) => a.name.localeCompare(b.name))
      persist(KEYS.contacts, next)
      return next
    })
  }, [])

  const removeContact = useCallback((address: string) => {
    setContacts((current) => {
      const next = current.filter((c) => c.address !== address)
      persist(KEYS.contacts, next)
      return next
    })
  }, [])

  const rememberSend = useCallback((address: string, lamports?: number) => {
    if (lamports !== undefined) setLastSend({ address, lamports, at: Date.now() })
    setSentTo((current) => {
      if (current.includes(address)) return current
      const next = [...current, address].slice(-200)
      persist(KEYS.sentTo, next)
      return next
    })
  }, [])

  const addArrival = useCallback((arrival: Arrival) => {
    setArrivals((current) => [arrival, ...current].slice(0, 10))
  }, [])

  const value = useMemo(
    () => ({
      ready,
      settings,
      updateSettings,
      contacts,
      saveContact,
      removeContact,
      sentTo,
      lastSend,
      rememberSend,
      arrivals,
      addArrival,
    }),
    [
      ready,
      settings,
      updateSettings,
      contacts,
      saveContact,
      removeContact,
      sentTo,
      lastSend,
      rememberSend,
      arrivals,
      addArrival,
    ],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore must be used inside StoreProvider')
  return value
}

/** A saved contact whose name matches what the user said or typed ("dana", "Dana Lee"). */
export function findContact(contacts: Contact[], spoken: string): Contact | undefined {
  const target = spoken
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!target) return undefined
  return (
    contacts.find((c) => c.name.toLowerCase() === target) ??
    contacts.find((c) => c.name.toLowerCase().split(' ')[0] === target) ??
    contacts.find((c) => c.name.toLowerCase().startsWith(target))
  )
}
