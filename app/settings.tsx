import Clipboard from '@react-native-clipboard/clipboard'
import Constants from 'expo-constants'
import { useState } from 'react'
import { Linking } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Choice, Field, Heading, Said, Screen } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { isSolanaAddress, spokenAddressEnd } from '@/lib/address'
import { walletProblem } from '@/lib/hooks'
import { asSkrName, resolveSkr } from '@/lib/skr'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function SettingsScreen() {
  const { settings, updateSettings } = useStore()
  const { account, disconnect, signIn } = useSeekerWallet()
  const [watch, setWatch] = useState(settings.watchAddress ?? '')
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  async function saveWatch() {
    const text = watch.trim()
    if (!text) {
      updateSettings({ watchAddress: null })
      speak('Watched address removed.')
      return
    }
    let target: string | null = isSolanaAddress(text) ? text : null
    const skr = target ? null : asSkrName(text)
    if (!target && skr) target = await resolveSkr(skr).catch(() => null)
    if (!target) {
      speak('That is not a Solana address or a registered .skr name.')
      return
    }
    updateSettings({ watchAddress: target })
    speak(`Watching the mainnet wallet ${spokenAddressEnd(target)}. Earshot only reads it.`)
  }

  async function verifyWallet() {
    setBusy(true)
    try {
      const result = await signIn({ statement: 'Prove to Earshot that you control this wallet. This costs nothing.' })
      speak(`Signed. Your wallet proved it controls the address ${spokenAddressEnd(String(result.address))}.`)
    } catch (error) {
      const problem = walletProblem(error)
      if (problem) speak(problem)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Settings and about" footer={<Attribution onchain />}>
      <Heading>Voice</Heading>
      <Choice
        label="Who speaks"
        value={settings.voiceMode}
        onChange={(voiceMode) => updateSettings({ voiceMode })}
        options={[
          { value: 'auto', label: 'TalkBack when on' },
          { value: 'app', label: 'Earshot voice' },
        ]}
      />
      <Choice
        label="Earshot voice speed"
        value={String(settings.speechRate)}
        onChange={(rate) => updateSettings({ speechRate: Number(rate) })}
        options={[
          { value: '0.8', label: 'Slower' },
          { value: '1', label: 'Normal' },
          { value: '1.3', label: 'Faster' },
        ]}
      />
      <BigButton label="Test the voice" onPress={() => speak('This is how Earshot sounds.')} />

      <Heading>Display</Heading>
      <Choice
        label="Colours"
        value={settings.highContrast ? 'contrast' : 'standard'}
        onChange={(value) => updateSettings({ highContrast: value === 'contrast' })}
        options={[
          { value: 'contrast', label: 'High contrast' },
          { value: 'standard', label: 'Standard' },
        ]}
      />

      <Heading>Wallet</Heading>
      {account ? (
        <>
          <Body>
            Connected on {AppConfig.clusterName}, {spokenAddressEnd(account.address)}.
          </Body>
          <BigButton
            label="Verify this wallet"
            detail="Signs a free message, nothing is sent"
            busy={busy}
            onPress={() => void verifyWallet()}
            testID="verify-wallet"
          />
          <BigButton
            label="Copy my address"
            detail="To receive SOL or get test SOL"
            onPress={() => {
              Clipboard.setString(account.address)
              speak(`Copied your address, ${spokenAddressEnd(account.address)}.`)
            }}
          />
          <BigButton
            label="Disconnect"
            variant="danger"
            onPress={() => void disconnect().then(() => speak('Disconnected.'))}
          />
        </>
      ) : (
        <Body>No wallet connected. Connect from the home screen.</Body>
      )}

      <Said text={said} />

      <Heading>Watched mainnet wallet</Heading>
      <Body muted>Optional. Earshot reads what this address holds, priced by CoinGecko. It never signs for it.</Body>
      <Field
        label="Mainnet address or .skr name"
        value={watch}
        onChangeText={setWatch}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <BigButton label="Save watched address" onPress={() => void saveWatch()} />

      <Heading>About</Heading>
      <Body>
        Earshot is a Solana wallet companion for blind and low-vision people who use TalkBack. It speaks balances and
        prices, plays price charts as sound and vibration, and reads every send back in full before your wallet signs.
      </Body>
      <Body>
        Prices, charts, token safety signals and wallet holdings come from the CoinGecko API, through Earshot’s own
        server, so no API key is stored in the app. Wallet actions use Solana Mobile’s Seeker Connect and Mobile Wallet
        Adapter: Earshot never sees your keys, and sends only happen after you approve them in your wallet.
      </Body>
      <Body>
        Earshot has no account and no tracking. Questions you speak go to your phone’s speech recognition service.
        Contacts and settings stay on this phone.
      </Body>
      <Body muted>
        Version {Constants.expoConfig?.version ?? '1.0.0'}. Network: {AppConfig.clusterName}.
      </Body>
      <BigButton
        label="Source code"
        hint="Opens the project page in your browser"
        onPress={() => void Linking.openURL(AppConfig.identity.uri)}
      />
    </Screen>
  )
}
