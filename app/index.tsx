import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Card, Said, Screen, useTheme } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { shortAddress, spokenAddressEnd } from '@/lib/address'
import { formatAmount, formatUsd, spokenUsd } from '@/lib/format'
import { useBalance, useSolPrice, walletProblem } from '@/lib/hooks'
import { LAMPORTS_PER_SOL } from '@/lib/presign'
import { say } from '@/lib/speech'
import { Text } from 'react-native'

export default function HomeScreen() {
  const router = useRouter()
  const theme = useTheme()
  const { account, connect } = useSeekerWallet()
  const balance = useBalance()
  const price = useSolPrice()
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  const sol = balance.data !== undefined ? balance.data / LAMPORTS_PER_SOL : null
  const usd = sol !== null && price.data ? sol * price.data.usd : null
  const walletLabel = account
    ? `Wallet connected on ${AppConfig.clusterName}, ${spokenAddressEnd(account.address)}. ` +
      (sol !== null
        ? `Balance ${formatAmount(sol)} SOL${usd !== null ? `, about ${spokenUsd(usd)}` : ''}.`
        : 'Reading the balance.')
    : 'No wallet connected.'

  async function onConnect() {
    setBusy(true)
    try {
      const connected = await connect()
      speak(`Connected. Wallet ${spokenAddressEnd(connected.address)}, on ${AppConfig.clusterName}.`)
    } catch (error) {
      const problem = walletProblem(error)
      if (problem) speak(problem)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Earshot" back={false} footer={<Attribution />}>
      <Body>
        A Solana wallet companion for people who use a screen reader. Hear your balance, hear the chart, hear what you
        are about to sign.
      </Body>

      <Card label={walletLabel}>
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>
          {account ? `Wallet ${shortAddress(account.address)}` : 'No wallet connected'}
        </Text>
        {account ? (
          <Text style={{ color: theme.text, fontSize: 20 }}>
            {sol !== null
              ? `${formatAmount(sol)} SOL${usd !== null ? ` · ${formatUsd(usd)}` : ''}`
              : 'Reading balance…'}
          </Text>
        ) : null}
        <Text style={{ color: theme.muted, fontSize: 17 }}>Network: {AppConfig.clusterName} (test SOL)</Text>
      </Card>

      {!account ? (
        <BigButton
          label="Connect wallet"
          hint="Opens your wallet app to approve the connection"
          variant="primary"
          busy={busy}
          onPress={() => void onConnect()}
          testID="connect"
        />
      ) : null}

      <Said text={said} />

      <BigButton
        label="Ask a question"
        detail="By voice or by typing"
        hint="For example: what is my wallet worth"
        variant={account ? 'primary' : 'secondary'}
        onPress={() => router.push('/ask')}
      />
      <BigButton
        label="Hear my portfolio"
        detail="Balances and their value"
        onPress={() => router.push('/portfolio')}
      />
      <BigButton
        label="Hear a chart"
        detail="Prices as sound, touch and speech"
        onPress={() => router.push('/chart')}
      />
      <BigButton
        label="Send SOL"
        detail="Read back in full before you sign"
        onPress={() => router.push('/send')}
        disabled={!account}
        hint={account ? undefined : 'Connect a wallet first'}
      />
      <BigButton label="Contacts" detail="Names for addresses" onPress={() => router.push('/contacts')} />
      <BigButton label="Settings and about" onPress={() => router.push('/settings')} />
    </Screen>
  )
}
