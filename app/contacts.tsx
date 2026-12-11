import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { BigButton, Body, Field, Heading, Said, Screen } from '@/components/ui'
import { isSolanaAddress, parsePaymentRequest, spokenAddressEnd } from '@/lib/address'
import { asSkrName, resolveSkr } from '@/lib/skr'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function ContactsScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ address?: string; name?: string }>()
  const { contacts, saveContact, removeContact } = useStore()
  const [name, setName] = useState(params.name?.replace(/\.skr$/, '') ?? '')
  const [address, setAddress] = useState(params.address ?? '')
  const [said, setSaid] = useState('')
  const [saving, setSaving] = useState(false)

  // A scan returns here with a new address param; adopt it once.
  const [seenAddress, setSeenAddress] = useState(params.address)
  if (params.address !== seenAddress) {
    setSeenAddress(params.address)
    if (params.address) setAddress(params.address)
  }

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  async function save() {
    const label = name.trim()
    if (!label) {
      speak('Enter a name for this contact.')
      return
    }
    setSaving(true)
    try {
      let target = parsePaymentRequest(address)?.recipient ?? null
      const skr = target ? null : asSkrName(address)
      if (!target && skr) target = await resolveSkr(skr).catch(() => null)
      if (!target || !isSolanaAddress(target)) {
        speak('That is not a Solana address or a registered .skr name.')
        return
      }
      saveContact({ name: label, address: target })
      setName('')
      setAddress('')
      speak(`Saved ${label}, ${spokenAddressEnd(target)}.`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen title="Contacts">
      <Body>Give addresses names, so Earshot can say “Dana” instead of 44 characters.</Body>
      {contacts.length ? <Heading>Saved</Heading> : <Body muted>No contacts yet.</Body>}
      {contacts.map((contact) => (
        <View key={contact.address} style={styles.contact}>
          <BigButton
            label={`Send to ${contact.name}`}
            detail={spokenAddressEnd(contact.address)}
            onPress={() => router.push({ pathname: '/send', params: { to: contact.name } })}
          />
          <BigButton
            label={`Remove ${contact.name}`}
            variant="danger"
            onPress={() => {
              removeContact(contact.address)
              speak(`Removed ${contact.name}.`)
            }}
          />
        </View>
      ))}

      <Heading>Add a contact</Heading>
      <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" testID="contact-name" />
      <Field
        label="Address or .skr name"
        hint="Paste an address, type a .skr name, or scan a QR code"
        value={address}
        onChangeText={setAddress}
        autoCapitalize="none"
        autoCorrect={false}
        testID="contact-address"
      />
      <BigButton label="Scan QR code" onPress={() => router.push({ pathname: '/scan', params: { for: 'contact' } })} />
      <BigButton
        label="Save contact"
        variant="primary"
        busy={saving}
        onPress={() => void save()}
        testID="contact-save"
      />
      <Said text={said} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  contact: { gap: 8, paddingBottom: 8 },
})
