import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Card, Delta, Half, Row, Said, Screen, useTheme } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { TOUCH, type } from '@/constants/theme'
import { shortAddress, spokenAddressEnd } from '@/lib/address'
import { announce } from '@/lib/feedback'
import { formatAmount, formatUsd, spokenChange, spokenUsd } from '@/lib/format'
import { useBalance, useSolPrice, walletProblem } from '@/lib/hooks'
import { LAMPORTS_PER_SOL } from '@/lib/presign'
import { say } from '@/lib/speech'

export default function HomeScreen() {
  const router = useRouter()
  const theme = useTheme()
  const { account, connect } = useSeekerWallet()
  const balance = useBalance()
  const price = useSolPrice()
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')

  const sol = balance.data !== undefined ? balance.data / LAMPORTS_PER_SOL : null
  const usd = sol !== null && price.data ? sol * price.data.usd : null
  const change = price.data?.change24h ?? null
  const walletLabel = account
    ? `Wallet on ${AppConfig.clusterName}, ${spokenAddressEnd(account.address)}. ` +
      (sol !== null
        ? `Balance ${formatAmount(sol)} SOL${usd !== null ? `, about ${spokenUsd(usd)}` : ''}. `
        : 'Reading the balance. ') +
      (price.data
        ? `SOL is ${spokenUsd(price.data.usd)}${change !== null ? `, ${spokenChange(change)} today` : ''}. `
        : '') +
      'Opens balances and recent activity.'
    : 'No wallet connected.'

  async function onConnect() {
    setBusy(true)
    try {
      const connected = await connect()
      const text = `Connected. Wallet ${spokenAddressEnd(connected.address)}, on ${AppConfig.clusterName}.`
      setSaid(text)
      void announce('good', text)
    } catch (error) {
      const problem = walletProblem(error)
      if (problem) {
        setSaid(problem)
        void say(problem)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title="Earshot" back={false} footer={<Attribution />}>
      <Body muted>A Solana wallet companion you can use by ear, by touch and without colour.</Body>

      {account ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={walletLabel}
          onPress={() => router.push('/portfolio')}
          style={({ pressed }) => [
            styles.wallet,
            { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
          ]}
          testID="wallet-card"
        >
          <View importantForAccessibility="no-hide-descendants" style={styles.walletInner}>
            <Text style={[styles.caption, { color: theme.muted }]}>
              Wallet {shortAddress(account.address)} · {AppConfig.clusterName}, test SOL
            </Text>
            <Text style={[styles.value, { color: theme.text }]}>
              {usd !== null ? formatUsd(usd) : sol !== null ? `${formatAmount(sol)} SOL` : 'Reading balance…'}
            </Text>
            {usd !== null && sol !== null ? (
              <Text style={[styles.amount, { color: theme.text }]}>{formatAmount(sol)} SOL</Text>
            ) : null}
            {price.data ? (
              <View style={styles.priceRow}>
                <Text style={[styles.caption, { color: theme.muted }]}>SOL {formatUsd(price.data.usd)}</Text>
                <Delta pct={change} suffix=" today" />
              </View>
            ) : null}
            <Text style={[styles.more, { color: theme.text }]}>Balances and activity ›</Text>
          </View>
        </Pressable>
      ) : (
        <>
          <Card label="No wallet connected. Connect one to send, receive and hear your balance.">
            <Text style={[styles.amount, { color: theme.text }]}>No wallet connected</Text>
            <Text style={[styles.caption, { color: theme.muted }]}>
              Connect one to send, receive and hear your balance. Earshot never sees your keys.
            </Text>
          </Card>
          <BigButton
            label="Connect wallet"
            hint="Opens your wallet app to approve the connection"
            variant="primary"
            busy={busy}
            onPress={() => void onConnect()}
            testID="connect"
          />
        </>
      )}

      {account && sol === 0 ? (
        <Body muted>
          This wallet has no SOL yet. Open Receive to get test SOL, or try a send with Practice sign, which needs none.
        </Body>
      ) : null}

      <Said text={said} />

      <Row>
        <Half>
          <BigButton
            label="Send"
            shape="arrow-out"
            variant={account ? 'primary' : 'secondary'}
            onPress={() => router.push('/send')}
            disabled={!account}
            hint={account ? 'Earshot reads everything back before your wallet signs' : 'Connect a wallet first'}
            testID="home-send"
          />
        </Half>
        <Half>
          <BigButton
            label="Receive"
            shape="arrow-in"
            onPress={() => router.push('/receive')}
            disabled={!account}
            hint={account ? 'Your address, and a signal when money arrives' : 'Connect a wallet first'}
            testID="home-receive"
          />
        </Half>
      </Row>
      <BigButton label="Hear a chart" detail="Prices as sound, touch and shape" onPress={() => router.push('/chart')} />
      <BigButton
        label="Ask"
        detail="By voice or by typing"
        hint="For example: what is my wallet worth"
        onPress={() => router.push('/ask')}
      />
      <BigButton label="Settings" detail="Voice, colours and signals" onPress={() => router.push('/settings')} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  wallet: { minHeight: TOUCH, borderWidth: 2, borderRadius: 16, padding: 16 },
  walletInner: { gap: 6 },
  caption: { fontSize: type.small, fontWeight: '600' },
  value: { fontSize: 40, fontWeight: '800' },
  amount: { fontSize: type.body, fontWeight: '700' },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4 },
  more: { fontSize: type.small, fontWeight: '800', marginTop: 4 },
})
