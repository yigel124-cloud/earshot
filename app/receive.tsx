// Receiving. Your address as a code to scan, to copy, to share or to hear. While this screen is
// open the balance is read every few seconds, so the arrival signal (components/arrival-watcher)
// comes almost at once: how much came and what it is worth, without taking a payer's word for it.

import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Share, StyleSheet, Text } from 'react-native'
import { QrCode } from '@/components/qr-code'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  Attribution,
  BigButton,
  Body,
  Card,
  Half,
  Heading,
  Mono,
  Notice,
  Row,
  Said,
  Screen,
  useTheme,
} from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { font } from '@/constants/theme'
import { spell, spokenAddress } from '@/lib/address'
import { getTestSol } from '@/lib/faucet'
import { announce } from '@/lib/feedback'
import { groupAddress } from '@/lib/receive'
import { skrNameOf } from '@/lib/skr'
import { getBalanceLamports } from '@/lib/solana'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

/** How often the balance is read while this screen is open. */
const WATCH_MS = 4000

export default function ReceiveScreen() {
  const theme = useTheme()
  const queryClient = useQueryClient()
  const { account, client } = useSeekerWallet()
  const { arrivals } = useStore()
  const owner = account?.address
  const [said, setSaid] = useState('')
  const [funding, setFunding] = useState(false)

  // Same query as the rest of the app, read faster while this screen is open.
  useQuery({
    queryKey: ['balance', owner],
    queryFn: () => getBalanceLamports(client, owner as string),
    enabled: Boolean(owner),
    refetchInterval: WATCH_MS,
  })
  const skr = useQuery({
    queryKey: ['skr-name', owner],
    queryFn: () => skrNameOf(owner as string),
    enabled: Boolean(owner),
    staleTime: Infinity,
  })

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  if (!owner) {
    return (
      <Screen title="Receive">
        <Body>Connect a wallet on the home screen first.</Body>
      </Screen>
    )
  }

  const name = skr.data ?? null
  const spoken = `${name ? `${name}. ` : ''}Your address, ${spokenAddress(owner)}.`

  async function fund() {
    setFunding(true)
    try {
      await getTestSol(client, owner as string, speak)
      await queryClient.invalidateQueries({ queryKey: ['balance'] })
    } finally {
      setFunding(false)
    }
  }

  return (
    <Screen title="Receive" footer={<Attribution />}>
      <Body muted>
        Let the payer scan this code, or send them your address. On {AppConfig.clusterName}: test SOL with no real
        value.
      </Body>

      <QrCode value={owner} label="QR code of your address. Hold the screen towards the payer’s camera." />

      <Card label={spoken}>
        {name ? <Text style={[styles.name, { color: theme.text }]}>{name}</Text> : null}
        <Mono style={styles.address} selectable>
          {groupAddress(owner)}
        </Mono>
      </Card>

      <Row>
        <Half>
          <BigButton
            label="Copy"
            hint="Copies your address"
            onPress={() => {
              Clipboard.setString(owner)
              const text = `Copied your address, ${spokenAddress(owner)}.`
              setSaid(text)
              void announce('good', text)
            }}
            testID="receive-copy"
          />
        </Half>
        <Half>
          <BigButton
            label="Share"
            hint="Sends your address through another app"
            onPress={() => void Share.share({ message: name ? `${name}\n${owner}` : owner }).catch(() => undefined)}
            testID="receive-share"
          />
        </Half>
      </Row>
      <BigButton
        label="Hear my address"
        detail="Its first four and last four characters"
        onPress={() => speak(spoken)}
      />
      <BigButton
        label="Spell every character"
        detail="To read it out to someone"
        onPress={() => speak(`Your address, one character at a time. ${spell(owner)}.`)}
      />

      <Heading>Arrivals</Heading>
      {arrivals.length ? (
        arrivals.map((arrival) => (
          <Notice key={arrival.at} signal="received" text={arrival.line} label={`Received ${arrival.line}`} />
        ))
      ) : (
        <Notice
          signal="waiting"
          title="Watching for payments"
          text="Keep this screen open. Earshot tells you the moment money arrives: a rising sound, two short buzzes and a longer one, then the amount."
        />
      )}
      <Said text={said} onRepeat={() => void say(said)} />

      <BigButton
        label="Get test SOL"
        detail={`From the ${AppConfig.clusterName} faucet, to hear an arrival`}
        hint="If the faucet only works on the web, Earshot copies your address and opens it"
        busy={funding}
        onPress={() => void fund()}
        testID="airdrop"
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  name: { fontFamily: font.semibold, fontSize: 24 },
  address: { fontSize: 22, lineHeight: 34, letterSpacing: 0.5 },
})
