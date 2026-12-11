import Clipboard from '@react-native-clipboard/clipboard'
import { useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  Attribution,
  BigButton,
  Body,
  Card,
  Choice,
  Field,
  Half,
  Heading,
  Line,
  List,
  NavRow,
  Notice,
  Row,
  Said,
  Screen,
} from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { parsePaymentRequest, shortAddress, spokenAddressEnd } from '@/lib/address'
import { announce, quiet } from '@/lib/feedback'
import { formatAmount, formatUsd } from '@/lib/format'
import { useSolPrice, walletProblem } from '@/lib/hooks'
import {
  buildPresignSummary,
  buildReceipt,
  LAMPORTS_PER_SOL,
  parseSolAmount,
  parseUsdAmount,
  plainSol,
  repeatsRecent,
  usdToLamports,
  type PresignInput,
  type PresignSummary,
  type Receipt,
} from '@/lib/presign'
import { asSkrName, resolveSkr, skrNameOf } from '@/lib/skr'
import { estimateTransferFee, getBalanceLamports, transferInstruction, waitForConfirmation } from '@/lib/solana'
import { say } from '@/lib/speech'
import { findContact, useStore } from '@/lib/store'

interface Recipient {
  address: string
  contactName?: string
  skrName?: string
  requestLabel?: string
}

type Step = 'compose' | 'review' | 'sending' | 'done'
type Unit = 'sol' | 'usd'

const TOKEN_REQUEST =
  'This is a request for a token payment, not SOL. Earshot sends SOL only for now, so nothing was filled in.'

export default function SendScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const params = useLocalSearchParams<{
    to?: string
    amount?: string
    address?: string
    label?: string
    sol?: string
  }>()
  const { account, client, sendTransactions, signTransactions } = useSeekerWallet()
  const { contacts, sentTo, lastSend, rememberSend } = useStore()
  const price = useSolPrice()

  const [to, setTo] = useState(params.address || params.to || '')
  const [unit, setUnit] = useState<Unit>('sol')
  const [amountText, setAmountText] = useState(
    params.sol || (params.amount ? plainSol(Number(params.amount) / LAMPORTS_PER_SOL) : ''),
  )
  /** What a scanned request called itself, kept with the address it came with. */
  const [scanned, setScanned] = useState<{ address: string; label: string } | null>(
    params.address && params.label ? { address: params.address, label: params.label } : null,
  )
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [summary, setSummary] = useState<PresignSummary | null>(null)
  /**
   * The amount and price the review was built from. The wallet is asked to sign exactly this
   * amount, so a dollar amount is not converted again at a newer price after it was read out.
   */
  const [reviewed, setReviewed] = useState<{ lamports: number; solPriceUsd: number | null } | null>(null)
  const [fee, setFee] = useState<number | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [step, setStep] = useState<Step>('compose')
  const [onNetwork, setOnNetwork] = useState(false)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const [signature, setSignature] = useState<string | null>(null)

  // A scan returns here with a new address param; adopt it once.
  const [seenAddress, setSeenAddress] = useState(params.address)
  if (params.address !== seenAddress) {
    setSeenAddress(params.address)
    if (params.address) {
      setTo(params.address)
      setScanned(params.label ? { address: params.address, label: params.label } : null)
      if (params.sol) {
        setUnit('sol')
        setAmountText(params.sol)
      }
    }
  }

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  const solPrice = price.data?.usd ?? null
  const usdTyped = unit === 'usd' ? parseUsdAmount(amountText) : null
  const lamports =
    unit === 'usd' ? (usdTyped !== null ? usdToLamports(usdTyped, solPrice) : null) : parseSolAmount(amountText)
  const preview =
    lamports === null || lamports <= 0 || solPrice === null
      ? null
      : unit === 'usd'
        ? `About ${formatAmount(lamports / LAMPORTS_PER_SOL, 6)} SOL at ${formatUsd(solPrice)} per SOL`
        : `About ${formatUsd((lamports / LAMPORTS_PER_SOL) * solPrice)} at the live SOL price`

  async function resolve(input: string): Promise<Recipient | string> {
    const text = input.trim()
    if (!text) return 'Choose a contact, or enter an address or a .skr name.'
    const contact = findContact(contacts, text)
    if (contact) return { address: contact.address, contactName: contact.name }
    const request = parsePaymentRequest(text)
    if (request) {
      if (request.splToken) return TOKEN_REQUEST
      const saved = contacts.find((c) => c.address === request.recipient)
      const skrName = saved ? undefined : ((await skrNameOf(request.recipient)) ?? undefined)
      const label = request.label ?? (scanned?.address === request.recipient ? scanned.label : undefined)
      return { address: request.recipient, contactName: saved?.name, skrName, requestLabel: saved ? undefined : label }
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
    // A payment link typed or pasted straight into the field can carry its own amount.
    const asked = amountText.trim() ? undefined : parsePaymentRequest(to)
    let amount = lamports
    if (asked && !asked.splToken && asked.amount !== undefined) {
      const text = plainSol(asked.amount)
      amount = parseSolAmount(text)
      setUnit('sol')
      setAmountText(text)
    } else if (unit === 'usd' && usdTyped !== null && solPrice === null) {
      speak('The live SOL price has not loaded, so a dollar amount cannot be converted. Enter the amount in SOL.')
      return
    }
    if (amount === null || amount <= 0) {
      speak(unit === 'usd' ? 'Enter an amount in dollars, for example 5.' : 'Enter an amount of SOL, for example 0.1.')
      return
    }
    setBusy(true)
    try {
      const resolved = await resolve(to)
      if (typeof resolved === 'string') {
        speak(resolved)
        return
      }
      const [balance, feeLamports, recipientLamports] = await Promise.all([
        getBalanceLamports(client, account.address).catch(() => null),
        estimateTransferFee(client, account.address, resolved.address, amount).catch(() => null),
        getBalanceLamports(client, resolved.address).catch(() => null),
      ])
      const input: PresignInput = {
        recipient: resolved,
        amountLamports: amount,
        solPriceUsd: solPrice,
        priceAt: price.data?.updatedAt ?? null,
        feeLamports,
        balanceLamports: balance,
        recipientLamports,
        knownRecipient: sentTo.includes(resolved.address) || contacts.some((c) => c.address === resolved.address),
        known: [...contacts, ...sentTo.map((address) => ({ address }))],
        repeatsRecentSend: repeatsRecent(lastSend, resolved.address, amount, Date.now()),
        senderAddress: account.address,
        cluster: AppConfig.clusterName,
      }
      const built = buildPresignSummary(input)
      setRecipient(resolved)
      setSummary(built)
      setReviewed({ lamports: amount, solPriceUsd: solPrice })
      setFee(feeLamports)
      setStep('review')
      // The summary is on screen line by line, so it is spoken but not repeated in a box.
      setSaid('')
      // A stop or a check gets its own sound and vibration before the words.
      if (!built.canSend) void announce('critical', built.spoken)
      else if (built.warnings.length) void announce('caution', built.spoken)
      else void say(built.spoken)
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    if (!account || !recipient || !summary?.canSend || !reviewed) return
    // The wallet app is about to open and speak for itself.
    quiet()
    setStep('sending')
    setOnNetwork(false)
    let sent: string
    try {
      sent = await sendTransactions([transferInstruction(account.address, recipient.address, reviewed.lamports)])
    } catch (error) {
      setStep('review')
      speak(walletProblem(error) ?? 'You closed the wallet. Nothing was signed.')
      return
    }
    // From here the transaction is with the network. Whatever happens below, the screen must
    // never go back to saying that nothing was signed.
    const at = Date.now()
    setSignature(sent)
    rememberSend(recipient.address, reviewed.lamports)
    setOnNetwork(true)
    setSaid('Sent to the network. Waiting for confirmation.')
    void announce('sent', 'Sent to the network. Waiting for confirmation.')
    const result = await waitForConfirmation(client, sent).catch(() => 'timeout' as const)
    void queryClient.invalidateQueries({ queryKey: ['balance'] })
    const built = buildReceipt({
      outcome: result === 'timeout' ? 'unconfirmed' : result,
      amountLamports: reviewed.lamports,
      recipientName: summary.recipientName,
      recipientAddress: recipient.address,
      feeLamports: fee,
      solPriceUsd: reviewed.solPriceUsd,
      cluster: AppConfig.clusterName,
      at,
    })
    setReceipt(built)
    setStep('done')
    void announce(built.signal, built.spoken)
  }

  async function practice() {
    if (!account || !recipient || !reviewed) return
    quiet()
    setStep('sending')
    setOnNetwork(false)
    try {
      await signTransactions([transferInstruction(account.address, recipient.address, reviewed.lamports)])
      setStep('review')
      const text = 'Your wallet signed the practice transaction. Earshot did not send it, so nothing moved.'
      setSaid(text)
      void announce('good', text)
    } catch (error) {
      setStep('review')
      speak(walletProblem(error) ?? 'You closed the wallet. Nothing was signed.')
    }
  }

  if (!account) {
    return (
      <Screen title="Send SOL">
        <Body>Connect a wallet on the home screen first.</Body>
      </Screen>
    )
  }

  if (step === 'done' && receipt) {
    return (
      <Screen title={receipt.title} footer={<Attribution />}>
        <Notice signal={receipt.signal} title={receipt.title} text={receipt.spoken} />
        <Card label={receipt.lines.map((line) => `${line.label}: ${line.value}`).join('. ')}>
          {receipt.lines.map((line) => (
            <Line key={line.label} label={line.label} value={line.value} />
          ))}
        </Card>
        <BigButton label="Hear it again" onPress={() => void say(receipt.spoken)} />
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
      </Screen>
    )
  }

  if (step === 'review' || step === 'sending') {
    const stops = summary?.warnings.filter((warning) => warning.level === 'stop') ?? []
    const checks = summary?.warnings.filter((warning) => warning.level === 'check') ?? []
    return (
      <Screen title="Check before you sign" footer={<Attribution />}>
        {summary ? (
          <Card label={summary.lines.map((line) => `${line.label}: ${line.value}`).join('. ')}>
            {summary.lines.map((line) => (
              <Line key={line.label} label={line.label} value={line.value} />
            ))}
          </Card>
        ) : null}
        {stops.map((warning) => (
          <Notice key={warning.text} signal="critical" title="Cannot send" text={warning.text} />
        ))}
        {checks.map((warning) => (
          <Notice key={warning.text} signal="caution" title="Check" text={warning.text} />
        ))}
        {summary && !summary.warnings.length ? (
          <Notice
            signal="good"
            title="Nothing to flag"
            text="Earshot found nothing wrong with this send. You decide."
          />
        ) : null}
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
            <BigButton label="Hear it again" onPress={() => summary && void say(summary.spoken)} />
            <BigButton label="Change something" onPress={() => setStep('compose')} />
          </>
        ) : (
          <Notice
            signal={onNetwork ? 'sent' : 'waiting'}
            title={onNetwork ? 'Sent to the network' : 'Waiting for your wallet'}
            text={
              onNetwork
                ? 'Waiting for the network to confirm it. This usually takes a few seconds.'
                : 'Approve or decline in your wallet app. Nothing moves until you approve.'
            }
          />
        )}
      </Screen>
    )
  }

  const pasted = to ? parsePaymentRequest(to) : null
  return (
    <Screen title="Send SOL" footer={<Attribution />}>
      <Body muted>On {AppConfig.clusterName}: test SOL with no real value.</Body>
      {contacts.length ? <Heading>To a contact</Heading> : null}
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
        label={contacts.length ? 'Or an address or .skr name' : 'Address or .skr name'}
        hint="Paste an address, or type a name like dana.skr"
        value={to}
        onChangeText={setTo}
        autoCapitalize="none"
        autoCorrect={false}
        testID="send-to"
      />
      <Row>
        <Half>
          <BigButton
            label="Paste"
            onPress={async () => {
              const text = (await Clipboard.getString()).trim()
              if (!text) {
                void say('The clipboard is empty.')
                return
              }
              const request = parsePaymentRequest(text)
              if (request?.splToken) {
                speak(TOKEN_REQUEST)
                return
              }
              setTo(text)
              // A pasted request can carry its own amount; take it when none was typed.
              const asked = request?.amount !== undefined && !amountText.trim() ? plainSol(request.amount) : null
              if (asked !== null) {
                setUnit('sol')
                setAmountText(asked)
              }
              void say(
                request
                  ? `Pasted an address ${spokenAddressEnd(request.recipient)}.${asked !== null ? ` It asks for ${asked} SOL.` : ''}`
                  : 'Pasted.',
              )
            }}
          />
        </Half>
        <Half>
          <BigButton
            label="Scan code"
            hint="Opens the camera to read a QR code"
            onPress={() => router.push({ pathname: '/scan', params: { for: 'send' } })}
          />
        </Half>
      </Row>
      {pasted ? <Body muted>Address {shortAddress(pasted.recipient)}</Body> : null}

      <Choice
        label="Amount in"
        caption
        value={unit}
        onChange={(next) => {
          setUnit(next)
          setAmountText('')
        }}
        options={[
          { value: 'sol', label: 'SOL' },
          { value: 'usd', label: 'US dollars' },
        ]}
      />
      <Field
        label={unit === 'usd' ? 'Amount in US dollars' : 'Amount in SOL'}
        hint={preview ?? (unit === 'usd' ? 'For example 5' : 'For example 0.1')}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        testID="send-amount"
      />
      {preview ? <Body muted>{preview}</Body> : null}
      <BigButton
        label="Review"
        detail="Earshot reads everything back before your wallet signs"
        variant="primary"
        busy={busy}
        onPress={() => void review()}
        testID="send-review"
      />
      <Said text={said} />
      <List>
        <NavRow label="Contacts" detail="Add names for addresses" onPress={() => router.push('/contacts')} />
      </List>
    </Screen>
  )
}
