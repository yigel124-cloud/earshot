import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { BigButton, Body, Choice, Heading, List, NavRow, Said, Screen } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { THEME_OPTIONS } from '@/constants/theme'
import { spokenAddressEnd } from '@/lib/address'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function SettingsScreen() {
  const router = useRouter()
  const { settings, updateSettings } = useStore()
  const { account, disconnect } = useSeekerWallet()
  const [said, setSaid] = useState('')

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  return (
    <Screen title="Settings">
      <Heading>Sound and voice</Heading>
      <Choice
        label="Who speaks"
        caption
        value={settings.voiceMode}
        onChange={(voiceMode) => updateSettings({ voiceMode })}
        options={[
          { value: 'auto', label: 'TalkBack when on' },
          { value: 'app', label: 'Earshot voice' },
        ]}
      />
      <Choice
        label="Earshot voice speed"
        caption
        value={String(settings.speechRate)}
        onChange={(rate) => updateSettings({ speechRate: Number(rate) })}
        options={[
          { value: '0.8', label: 'Slower' },
          { value: '1', label: 'Normal' },
          { value: '1.3', label: 'Faster' },
        ]}
      />
      <Choice
        label="Signal sounds"
        caption
        value={settings.signalSounds ? 'on' : 'off'}
        onChange={(value) => updateSettings({ signalSounds: value === 'on' })}
        options={[
          { value: 'on', label: 'Sounds on' },
          { value: 'off', label: 'Vibration only' },
        ]}
      />
      <BigButton label="Test the voice" onPress={() => speak('This is how Earshot sounds.')} />

      <Heading>Display</Heading>
      <Choice
        label="Colours"
        caption
        value={settings.theme}
        onChange={(theme) => updateSettings({ theme })}
        options={THEME_OPTIONS}
      />
      <Body muted>
        Maximum contrast draws every edge in white, twice as thick. Text follows your phone’s font size. No palette uses
        red against green, and nothing is shown by colour alone.
      </Body>
      <List>
        <NavRow
          label="Signals guide"
          detail="Every shape, sound and vibration, and how they look with different colour vision"
          onPress={() => router.push('/signals')}
          testID="open-signals"
        />
      </List>

      <Heading>Wallet</Heading>
      <Body>
        {account
          ? `Connected on ${AppConfig.clusterName}, ${spokenAddressEnd(account.address)}.`
          : 'No wallet connected. Connect from the home screen.'}
      </Body>
      <List>
        <NavRow label="Contacts" detail="Names for addresses" onPress={() => router.push('/contacts')} />
      </List>
      {account ? (
        <BigButton
          label="Disconnect"
          variant="danger"
          onPress={() => void disconnect().then(() => speak('Disconnected.'))}
          testID="disconnect"
        />
      ) : null}

      <Said text={said} />

      <Heading>About</Heading>
      <Body>
        Earshot is a Solana wallet companion for people who are blind, have low vision or do not see every colour. It
        speaks balances and prices, plays price charts as sound and vibration, draws them without relying on colour,
        reads every send back in full before your wallet signs, and tells you when money arrives.
      </Body>
      <Body>
        Prices, charts, token data and wallet holdings come from the CoinGecko API, through Earshot’s own server, so no
        API key is stored in the app. Wallet actions use Solana Mobile’s Seeker Connect and Mobile Wallet Adapter:
        Earshot never sees your keys, and sends only happen after you approve them in your wallet.
      </Body>
      <Body>
        Earshot has no account and no tracking. Questions you speak go to your phone’s speech recognition service.
        Contacts and settings stay on this phone.
      </Body>
      <Body muted>
        Version {Constants.expoConfig?.version ?? '1.0.0'}. Network: {AppConfig.clusterName}.
      </Body>
      <List>
        <NavRow
          label="Source code"
          hint="Opens the project page in your browser"
          onPress={() => void Linking.openURL(AppConfig.identity.uri)}
        />
      </List>
    </Screen>
  )
}
