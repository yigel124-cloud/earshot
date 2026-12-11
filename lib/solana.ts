// Devnet reads and the one transaction Earshot builds: a SOL transfer. Signing and sending
// go through the wallet (Seeker Connect over Mobile Wallet Adapter); nothing here holds a key.

import { getTransferSolInstruction } from '@solana-program/system'
import {
  address,
  appendTransactionMessageInstructions,
  compileTransactionMessage,
  createNoopSigner,
  createTransactionMessage,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  lamports,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from '@solana/kit'
import type { Client } from '@wallet-ui/react-native-kit'

export const AIRDROP_LAMPORTS = 1_000_000_000
/** Devnet's RPC faucet is closed; test SOL now comes from this web page (GitHub sign-in). */
export const WEB_FAUCET_URL = 'https://faucet.solana.com'

/** The newest balance reading seen for each account, kept per RPC client. */
const newestReadings = new WeakMap<object, Map<string, { slot: bigint; lamports: number }>>()

/**
 * An account's balance in lamports. The public RPC is several servers, and one that is a little
 * behind can answer with an older balance than the app has already shown. A reading from an
 * earlier slot than the newest one seen is dropped, so a balance never steps back in time, and
 * SOL that was just sent is not announced as SOL that arrived.
 */
export async function getBalanceLamports(client: Client, owner: string): Promise<number> {
  const { context, value } = await client.rpc.getBalance(address(owner)).send()
  const lamports = Number(value)
  if (context?.slot === undefined) return lamports
  const slot = BigInt(context.slot)
  let readings = newestReadings.get(client)
  if (!readings) {
    readings = new Map()
    newestReadings.set(client, readings)
  }
  const newest = readings.get(owner)
  if (newest && slot < newest.slot) return newest.lamports
  readings.set(owner, { slot, lamports })
  return lamports
}

export function transferInstruction(from: string, to: string, amountLamports: number): Instruction {
  return getTransferSolInstruction({
    source: createNoopSigner(address(from)),
    destination: address(to),
    amount: lamports(BigInt(amountLamports)),
  })
}

/** The fee the network will charge for this transfer, from getFeeForMessage. */
export async function estimateTransferFee(client: Client, from: string, to: string, amountLamports: number) {
  const { value: blockhash } = await client.rpc.getLatestBlockhash().send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(address(from) as Address, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions([transferInstruction(from, to, amountLamports)], m),
    compileTransactionMessage,
  )
  const bytes = getCompiledTransactionMessageEncoder().encode(message)
  const base64 = getBase64Decoder().decode(bytes)
  // getFeeForMessage takes the message as base64.
  const { value } = await client.rpc.getFeeForMessage(base64 as never).send()
  return value === null ? null : Number(value)
}

export class AirdropError extends Error {}
/** The cluster's RPC faucet is closed; test SOL has to come from the web faucet. */
export class FaucetClosedError extends AirdropError {}

/** Asks the devnet faucet for test SOL. The public faucet is often rate limited. */
export async function requestDevnetSol(client: Client, owner: string): Promise<string> {
  try {
    const signature = await client.rpc.requestAirdrop(address(owner), lamports(BigInt(AIRDROP_LAMPORTS))).send()
    return signature
  } catch (error) {
    const text = String((error as Error)?.message ?? error)
    if (/410|faucet is closed|faucet\.solana\.com/i.test(text)) {
      throw new FaucetClosedError('The devnet faucet no longer gives SOL inside apps.')
    }
    if (/429|rate|limit|airdrop/i.test(text)) {
      throw new AirdropError(
        'The devnet faucet is busy or has reached its limit for now. Try again in a few minutes, or use faucet.solana.com in a browser.',
      )
    }
    throw new AirdropError('The devnet faucet did not answer. Try again in a minute.')
  }
}

export type Confirmation = 'confirmed' | 'failed' | 'timeout'

/**
 * Waits until a signature is confirmed. `failed` means the network processed the transaction
 * and rejected it; `timeout` means nothing was heard either way within `timeoutMs`.
 */
export async function waitForConfirmation(
  client: Client,
  signature: string,
  timeoutMs = 45_000,
  pollMs = 1500,
): Promise<Confirmation> {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    try {
      const { value } = await client.rpc.getSignatureStatuses([signature as never]).send()
      const status = value[0]
      if (status?.err) return 'failed'
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return 'confirmed'
    } catch {
      // A request that did not get through is not an answer. Keep asking until the time runs out,
      // so a moment without signal is never reported as a transaction that failed.
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs))
  }
  return 'timeout'
}

export interface Activity {
  signature: string
  time: number | null
  /** Positive when SOL came in, negative when it went out, in lamports. */
  changeLamports: number
  counterparty: string | null
  failed: boolean
}

/** The account's recent transactions, as SOL in or out and the other party. */
export async function getRecentActivity(client: Client, owner: string, limit = 5): Promise<Activity[]> {
  const signatures = await client.rpc.getSignaturesForAddress(address(owner), { limit }).send()
  const out: Activity[] = []
  for (const entry of signatures) {
    const tx = await client.rpc
      .getTransaction(entry.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 })
      .send()
      .catch(() => null)
    const keys = (tx?.transaction.message.accountKeys ?? []) as unknown as { pubkey: string }[]
    const index = keys.findIndex((key) => key.pubkey === owner)
    const pre = tx?.meta?.preBalances?.[index]
    const post = tx?.meta?.postBalances?.[index]
    const change = index >= 0 && pre !== undefined && post !== undefined ? Number(post) - Number(pre) : 0
    let counterparty: string | null = null
    for (const instruction of (tx?.transaction.message.instructions ?? []) as unknown as {
      parsed?: { type?: string; info?: { source?: string; destination?: string } }
    }[]) {
      const info = instruction.parsed?.type === 'transfer' ? instruction.parsed.info : undefined
      if (info?.source === owner && info.destination) counterparty = info.destination
      else if (info?.destination === owner && info.source) counterparty = info.source
    }
    out.push({
      signature: entry.signature,
      time: entry.blockTime ? Number(entry.blockTime) * 1000 : null,
      changeLamports: change,
      counterparty,
      failed: entry.err !== null,
    })
  }
  return out
}
