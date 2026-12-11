import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Field, Heading, List, NavRow, Said, Screen } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { answer, type AnswerContext } from '@/lib/answer'
import {
  DataError,
  getCoinCandles,
  getPrices,
  getSolanaMint,
  getToken,
  getTokenInfo,
  getWalletBalances,
  searchCoins,
} from '@/lib/coingecko'
import { EXAMPLES, HELP_TEXT, parseIntent } from '@/lib/intents'
import { useListener } from '@/lib/listen'
import { getTestSol } from '@/lib/faucet'
import { getBalanceLamports, getRecentActivity } from '@/lib/solana'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function AskScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { account, client } = useSeekerWallet()
  const { settings, contacts } = useStore()
  const [typed, setTyped] = useState('')
  const [heard, setHeard] = useState('')
  const [said, setSaid] = useState('')
  const [working, setWorking] = useState(false)

  const speak = useCallback((text: string) => {
    setSaid(text)
    void say(text)
  }, [])

  const ask = useCallback(
    async (question: string) => {
      const text = question.trim()
      if (!text) return
      setHeard(text)
      setWorking(true)
      const ctx: AnswerContext = {
        account: account?.address ?? null,
        cluster: AppConfig.clusterName,
        getBalanceLamports: () => getBalanceLamports(client, account!.address),
        getPrices,
        getCoinCandles,
        getTokenInfo,
        getToken,
        searchCoins,
        getSolanaMint,
        getActivity: () => getRecentActivity(client, account!.address, 5),
        getWatchValue: settings.watchAddress ? () => getWalletBalances(settings.watchAddress!) : null,
        nameOf: (address) => contacts.find((c) => c.address === address)?.name,
      }
      try {
        const result = await answer(parseIntent(text), ctx)
        speak(result.text)
        const action = result.action
        if (action?.type === 'chart') {
          router.push({
            pathname: '/chart',
            params: {
              id: action.id,
              symbol: action.symbol,
              mint: action.mint ?? '',
              days: String(action.days),
              play: '1',
            },
          })
        } else if (action?.type === 'send') {
          router.push({
            pathname: '/send',
            params: {
              amount: action.amountLamports !== null ? String(action.amountLamports) : '',
              to: action.recipient ?? '',
            },
          })
        } else if (action?.type === 'receive') {
          router.push('/receive')
        } else if (action?.type === 'airdrop' && account) {
          await getTestSol(client, account.address, speak)
          await queryClient.invalidateQueries({ queryKey: ['balance'] })
        }
      } catch (error) {
        if (error instanceof DataError) speak(error.message)
        else speak('Something went wrong while answering. Try again in a moment.')
      } finally {
        setWorking(false)
      }
    },
    [account, client, contacts, queryClient, router, settings.watchAddress, speak],
  )

  const listener = useListener(
    (text) => void ask(text),
    (message) => speak(message),
  )

  const voiceLabel =
    listener.state === 'listening'
      ? 'Stop listening'
      : listener.state === 'unavailable'
        ? 'Voice input unavailable'
        : 'Ask by voice'

  return (
    <Screen title="Ask" footer={<Attribution onchain />}>
      <Body>Ask about your wallet, a price, a chart or a token’s warning signs, or start a send.</Body>
      <BigButton
        label={voiceLabel}
        detail={listener.state === 'listening' ? 'Listening now' : 'Speak after the tap'}
        hint="Listens for one question"
        variant="primary"
        disabled={listener.state === 'unavailable'}
        busy={working}
        onPress={() => (listener.state === 'listening' ? listener.stop() : void listener.listen())}
        testID="ask-voice"
      />
      <Field
        label="Or type a question"
        hint="For example: how is SOL doing today"
        value={typed}
        onChangeText={setTyped}
        returnKeyType="send"
        onSubmitEditing={() => void ask(typed)}
        autoCapitalize="none"
        testID="ask-input"
      />
      <BigButton label="Ask" onPress={() => void ask(typed)} disabled={!typed.trim() || working} testID="ask-submit" />
      {heard ? <Body muted>You asked: {heard}</Body> : null}
      <Said text={said} onRepeat={() => void say(said)} />
      <Heading>Try one</Heading>
      <List>
        {EXAMPLES.map((example) => (
          <NavRow key={example} label={example} hint="Asks this question" onPress={() => void ask(example)} />
        ))}
      </List>
      <BigButton label="What can I ask?" detail="Hear the full list" onPress={() => speak(HELP_TEXT)} />
    </Screen>
  )
}
