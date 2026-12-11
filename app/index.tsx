import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  Attribution,
  BigButton,
  Body,
  Caption,
  Card,
  Delta,
  Display,
  Half,
  List,
  Mono,
  NavRow,
  Row,
  Said,
  Screen,
  SmallButton,
  useTheme,
} from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { font, TOUCH, type } from '@/constants/theme'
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
  /** The wallet in words: what the card says to TalkBack, and what "Hear it" says aloud. */
  const walletSpoken = account
    ? `Wallet on ${AppConfig.clusterName}, ${spokenAddressEnd(account.address)}. ` +
      (sol !== null
        ? `Balance ${formatAmount(sol)} SOL${usd !== null ? `, about ${spokenUsd(usd)}` : ''}. `
        : 'Reading the balance. ') +
      (price.data
        ? `SOL is ${spokenUsd(price.data.usd)}${change !== null ? `, ${spokenChange(change)} today` : ''}.`
        : '')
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
      {account ? (
        <View>
          <View style={styles.walletLine}>
            <View style={styles.walletName} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Caption>Wallet on {AppConfig.clusterName}</Caption>
              <Mono style={styles.walletAddress}>{shortAddress(account.address)}</Mono>
            </View>
            <SmallButton
              label="Hear it"
              accessibilityLabel="Hear my balance"
              hint="Says your balance and today’s SOL price"
              onPress={() => void say(walletSpoken)}
              testID="hear-balance"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${walletSpoken} Opens balances and recent activity.`}
            onPress={() => router.push('/portfolio')}
            style={({ pressed }) => [styles.wallet, { opacity: pressed ? 0.7 : 1 }]}
            testID="wallet-card"
          >
            <View importantForAccessibility="no-hide-descendants">
              <Display>
                {usd !== null ? formatUsd(usd) : sol !== null ? `${formatAmount(sol)} SOL` : 'Reading…'}
              </Display>
              {usd !== null && sol !== null ? (
                <Text style={[styles.amount, { color: theme.text }]}>{formatAmount(sol)} SOL</Text>
              ) : null}
              {price.data ? (
                <View style={styles.priceRow}>
                  <Delta pct={change} suffix=" today" />
                  <Caption>SOL {formatUsd(price.data.usd)}</Caption>
                </View>
              ) : null}
              <View style={[styles.more, { borderColor: theme.border, borderTopWidth: theme.line }]}>
                <Text style={[styles.moreText, { color: theme.text }]}>Balances and activity</Text>
                <Text style={[styles.chevron, { color: theme.muted }]}>›</Text>
              </View>
            </View>
          </Pressable>
        </View>
      ) : (
        <>
          <Body muted>A Solana wallet companion you can use by ear, by touch and without colour.</Body>
          <Card label="No wallet connected. Connect one to send, receive and hear your balance.">
            <Text style={[styles.amount, { color: theme.text }]}>No wallet connected</Text>
            <Caption>Connect one to send, receive and hear your balance. Earshot never sees your keys.</Caption>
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
      <List>
        <NavRow label="Hear a chart" detail="Prices as sound, touch and shape" onPress={() => router.push('/chart')} />
        <NavRow
          label="Ask"
          detail="By voice or by typing"
          hint="For example: what is my wallet worth"
          onPress={() => router.push('/ask')}
        />
        <NavRow label="Settings" detail="Voice, colours and signals" onPress={() => router.push('/settings')} />
      </List>
    </Screen>
  )
}

const styles = StyleSheet.create({
  walletLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  walletName: { flexShrink: 1 },
  walletAddress: { fontSize: type.small, lineHeight: type.small * 1.4 },
  wallet: { minHeight: TOUCH, paddingTop: 6 },
  amount: { fontFamily: font.medium, fontSize: type.body, lineHeight: type.body * 1.35 },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4, marginTop: 6 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    marginTop: 18,
  },
  moreText: { fontFamily: font.semibold, fontSize: type.button },
  chevron: { fontFamily: font.regular, fontSize: 28, lineHeight: 32 },
})
