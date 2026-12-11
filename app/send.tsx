import Clipboard from '@react-native-clipboard/clipboard'
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Card, Field, Heading, Said, Screen, useTheme } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { parsePaymentRequest, shortAddress, spokenAddressEnd } from '@/lib/address'
import { formatAmount, formatUsd } from '@/lib/format'
import { useSolPrice, walletProblem } from '@/lib/hooks'
import {
  buildPresignSummary,
  LAMPORTS_PER_SOL,
  parseSolAmount,
  type PresignInput,
  type PresignSummary,
} from '@/lib/presign'
import { asSkrName, resolveSkr, skrNameOf } from '@/lib/skr'
import { estimateTransferFee, getBalanceLamports, transferInstruction, waitForConfirmation } from '@/lib/solana'
import { say } from '@/lib/speech'
import { findContact, useStore } from '@/lib/store'

interface Recipient {
  address: string
  contactName?: string
  skrName?: string
}

type Step = 'compose' | 'review' | 'sending' | 'done'

export default function SendScreen() {
  const theme = useTheme()
  const router = useRouter()
  const queryClient = useQueryClient()
  const params = useLocalSearchParams<{ to?: string; amount?: string; address?: string }>()
  const { account, client, sendTransactions, signTransactions } = useSeekerWallet()
  const { contacts, sentTo, rememberSend } = useStore()
  const price = useSolPrice()

  const [to, setTo] = useState(params.address || params.to || '')
  const [amountText, setAmountText] = useState(
    params.amount ? formatAmount(Number(params.amount) / LAMPORTS_PER_SOL).replace(/,/g, '') : '',
  )
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [summary, setSummary] = useState<PresignSummary | null>(null)
  const [step, setStep] = useState<Step>('compose')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const [signature, setSignature] = useState<string | null>(null)

  // A scan returns here with a new address param; adopt it once.
  const [seenAddress, setSeenAddress] = useState(params.address)
  if (params.address !== seenAddress) {
    setSeenAddress(params.address)
    if (params.address) setTo(params.address)
  }

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  const lamports = parseSolAmount(amountText)
  const usdPreview = useMemo(
    () => (lamports !== null && price.data ? formatUsd((lamports / LAMPORTS_PER_SOL) * price.data.usd) : null),
    [lamports, price.data],
  )

  async function resolve(input: string): Promise<Recipient | string> {
    const text = input.trim()
    if (!text) return 'Choose a contact, or enter an address or a .skr name.'
    const contact = findContact(contacts, text)
    if (contact) return { address: contact.address, contactName: contact.name }
    const request = parsePaymentRequest(text)
    if (request) {
      if (request.amount !== undefined && !amountText) setAmountText(String(request.amount))
      const saved = contacts.find((c) => c.address === request.recipient)
      const skrName = saved ? undefined : ((await skrNameOf(request.recipient)) ?? undefined)
      return { address: request.recipient, contactName: saved?.name ?? request.label, skrName }
    }
    const skr = asSkrName(text)
    if (skr) {
      const owner = await resolveSkr(skr).catch(() => null)
      if (!owner) return `${skr} is not a registered .skr name.`
      const saved = contacts.find((c) => c.address === owner)
      return { address: owner, contactName: saved?.name, skrName: skr }
    }
    return `I do not know who ${text} is. Use a saved contact, a Solana address, or a .skr name.`
  }

  async function review() {
    if (!account) {
      speak('Connect a wallet on the home screen first.')
      return
    }
    if (lamports === null || lamports <= 0) {
      speak('Enter an amount of SOL, for example 0.1.')
      return
    }
    setBusy(true)
    try {
      const resolved = await resolve(to)
      if (typeof resolved === 'string') {
        speak(resolved)
        return
      }
      const [balance, fee, recipientLamports] = await Promise.all([
        getBalanceLamports(client, account.address).catch(() => null),
        estimateTransferFee(client, account.address, resolved.address, lamports).catch(() => null),
        getBalanceLamports(client, resolved.address).catch(() => null),
      ])
      const input: PresignInput = {
        recipient: resolved,
        amountLamports: lamports,
        solPriceUsd: price.data?.usd ?? null,
        feeLamports: fee,
        balanceLamports: balance,
        recipientLamports,
        knownRecipient: sentTo.includes(resolved.address) || contacts.some((c) => c.address === resolved.address),
        senderAddress: account.address,
        cluster: AppConfig.clusterName,
      }
      const built = buildPresignSummary(input)
      setRecipient(resolved)
      setSummary(built)
      setStep('review')
      speak(built.spoken)
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    if (!account || !recipient || !summary?.canSend || lamports === null) return
    setStep('sending')
    try {
      const sent = await sendTransactions([transferInstruction(account.address, recipient.address, lamports)])
      setSignature(sent)
      rememberSend(recipient.address)
      speak('Sent to the network. Waiting for confirmation.')
      const confirmed = await waitForConfirmation(client, sent)
      await queryClient.invalidateQueries({ queryKey: ['balance'] })
      setStep('done')
      speak(
        confirmed
          ? `Confirmed. ${formatAmount(lamports / LAMPORTS_PER_SOL)} SOL went to ${summary.recipientName}.`
          : 'The network has not confirmed it yet. Check your recent transactions in a minute before sending again.',
      )
    } catch (error) {
      setStep('review')
      const problem = walletProblem(error)
      speak(problem ?? 'You closed the wallet. Nothing was signed.')
    }
  }

  async function practice() {
    if (!account || !recipient || lamports === null) return
    setStep('sending')
    try {
      await signTransactions([transferInstruction(account.address, recipient.address, lamports)])
      setStep('review')
      speak('Your wallet signed the practice transaction. Earshot did not send it, so nothing moved.')
    } catch (error) {
      setStep('review')
      const problem = walletProblem(error)
      speak(problem ?? 'You closed the wallet. Nothing was signed.')
    }
  }

  if (!account) {
    return (
      <Screen title="Send SOL">
        <Body>Connect a wallet on the home screen first.</Body>
      </Screen>
    )
  }

  if (step === 'review' || step === 'sending' || step === 'done') {
    return (
      <Screen title={step === 'done' ? 'Sent' : 'Check before you sign'} footer={<Attribution />}>
        {summary ? (
          <Card label={summary.lines.map((line) => `${line.label}: ${line.value}`).join('. ')}>
            {summary.lines.map((line) => (
              <View key={line.label} style={styles.line}>
                <Text style={[styles.lineLabel, { color: theme.muted }]}>{line.label}</Text>
                <Text style={[styles.lineValue, { color: theme.text }]}>{line.value}</Text>
              </View>
            ))}
          </Card>
        ) : null}
        {summary?.warnings.map((warning) => (
          <Card
            key={warning.text}
            label={`${warning.level === 'stop' ? 'Cannot send' : 'Check'}: ${warning.text}`}
            role="alert"
          >
            <Text style={[styles.warningTitle, { color: warning.level === 'stop' ? theme.danger : theme.accent }]}>
              {warning.level === 'stop' ? '⛔ Cannot send' : '⚠ Check'}
            </Text>
            <Text style={[styles.lineValue, { color: theme.text }]}>{warning.text}</Text>
          </Card>
        ))}
        <Said text={said} />
        {step === 'review' ? (
          <>
            <BigButton
              label="Confirm and sign"
              hint="Opens your wallet to approve this send"
              variant="primary"
              disabled={!summary?.canSend}
              onPress={() => void confirm()}
              testID="confirm-send"
            />
            <BigButton
              label="Practice sign"
              detail="Your wallet signs this transaction; nothing is sent"
              variant={summary?.canSend ? 'secondary' : 'primary'}
              onPress={() => void practice()}
              testID="practice-sign"
            />
            <BigButton label="Hear it again" onPress={() => summary && speak(summary.spoken)} />
            <BigButton label="Change something" onPress={() => setStep('compose')} />
          </>
        ) : null}
        {step === 'sending' ? <BigButton label="Waiting for the wallet…" busy onPress={() => undefined} /> : null}
        {step === 'done' ? (
          <>
            {signature ? (
              <BigButton
                label="View on Solana Explorer"
                hint="Opens the transaction in your browser"
                onPress={() => void Linking.openURL(AppConfig.explorerTx(signature))}
              />
            ) : null}
            {recipient && !recipient.contactName ? (
              <BigButton
                label="Save as a contact"
                onPress={() =>
                  router.push({
                    pathname: '/contacts',
                    params: { address: recipient.address, name: recipient.skrName ?? '' },
                  })
                }
              />
            ) : null}
            <BigButton label="Done" variant="primary" onPress={() => router.dismissTo('/')} />
          </>
        ) : null}
      </Screen>
    )
  }

  return (
    <Screen title="Send SOL" footer={<Attribution />}>
      <Body muted>On {AppConfig.clusterName}: test SOL with no real value.</Body>
      {contacts.length ? <Heading>Contacts</Heading> : null}
      {contacts.map((contact) => (
        <BigButton
          key={contact.address}
          label={contact.name}
          detail={spokenAddressEnd(contact.address)}
          hint="Sends to this contact"
          variant={to === contact.name ? 'primary' : 'secondary'}
          onPress={() => {
            setTo(contact.name)
            void say(`${contact.name} selected.`)
          }}
        />
      ))}
      <Field
        label="Address or .skr name"
        hint="Paste an address, or type a name like dana.skr"
        value={to}
        onChangeText={setTo}
        autoCapitalize="none"
        autoCorrect={false}
        testID="send-to"
      />
      <View style={styles.row}>
        <View style={styles.half}>
          <BigButton
            label="Paste"
            onPress={async () => {
              const text = (await Clipboard.getString()).trim()
              if (text) {
                setTo(text)
                const request = parsePaymentRequest(text)
                void say(request ? `Pasted an address ${spokenAddressEnd(request.recipient)}.` : 'Pasted.')
              } else void say('The clipboard is empty.')
            }}
          />
        </View>
        <View style={styles.half}>
          <BigButton label="Scan QR code" onPress={() => router.push({ pathname: '/scan', params: { for: 'send' } })} />
        </View>
      </View>
      {to && parsePaymentRequest(to) ? (
        <Body muted>Address {shortAddress(parsePaymentRequest(to)!.recipient)}</Body>
      ) : null}
      <Field
        label="Amount in SOL"
        hint={usdPreview ? `About ${usdPreview}` : 'For example 0.1'}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        testID="send-amount"
      />
      {usdPreview ? <Body muted>About {usdPreview} at the live SOL price</Body> : null}
      <BigButton
        label="Review"
        detail="Earshot reads everything back before your wallet signs"
        variant="primary"
        busy={busy}
        onPress={() => void review()}
        testID="send-review"
      />
      <Said text={said} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  line: { gap: 2, paddingVertical: 4 },
  lineLabel: { fontSize: 17, fontWeight: '700' },
  lineValue: { fontSize: 20, fontWeight: '600' },
  warningTitle: { fontSize: 20, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
})
