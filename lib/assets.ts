// Tokens Earshot can name without a search. Coin ids, mints and decimals were read from
// CoinGecko's /coins/{id} (platforms.solana, detail_platforms.solana.decimal_place); run
// `node scripts/verify-assets.mjs` against the proxy to check them again.
//
// Aliases include what speech recognition tends to hear: "SOL" often comes back as "soul".

export interface Asset {
  /** CoinGecko coin id. */
  id: string
  symbol: string
  name: string
  /** Solana mint address (wrapped SOL for SOL). */
  mint: string
  decimals: number
  /** Lower-case words that name this token in a question. */
  aliases: string[]
}

export const SOL: Asset = {
  id: 'solana',
  symbol: 'SOL',
  name: 'Solana',
  mint: 'So11111111111111111111111111111111111111112',
  decimals: 9,
  aliases: ['sol', 'solana', 'soul', 'sole'],
}

export const ASSETS: Asset[] = [
  SOL,
  {
    id: 'usd-coin',
    symbol: 'USDC',
    name: 'USD Coin',
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    decimals: 6,
    aliases: ['usdc', 'usd coin', 'u s d c', 'usd c'],
  },
  {
    id: 'tether',
    symbol: 'USDT',
    name: 'Tether',
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    aliases: ['usdt', 'tether', 'u s d t'],
  },
  {
    id: 'seeker',
    symbol: 'SKR',
    name: 'Seeker',
    mint: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
    decimals: 6,
    aliases: ['skr', 'seeker', 's k r', 'seeker token'],
  },
  {
    id: 'jupiter-exchange-solana',
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    aliases: ['jup', 'jupiter'],
  },
  {
    id: 'bonk',
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    aliases: ['bonk', 'bong', 'bunk'],
  },
  {
    id: 'dogwifcoin',
    symbol: 'WIF',
    name: 'dogwifhat',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    decimals: 6,
    aliases: ['wif', 'dogwifhat', 'dog wif hat', 'dog with hat', 'dog wif'],
  },
  {
    id: 'jito-governance-token',
    symbol: 'JTO',
    name: 'Jito',
    mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
    decimals: 9,
    aliases: ['jto', 'jito'],
  },
  {
    id: 'pyth-network',
    symbol: 'PYTH',
    name: 'Pyth Network',
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    decimals: 6,
    aliases: ['pyth', 'pith', 'pyth network'],
  },
  {
    id: 'raydium',
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    aliases: ['ray', 'raydium'],
  },
]

const byId = new Map(ASSETS.map((asset) => [asset.id, asset]))
const byMint = new Map(ASSETS.map((asset) => [asset.mint, asset]))

export function assetById(id: string): Asset | undefined {
  return byId.get(id)
}

export function assetByMint(mint: string): Asset | undefined {
  return byMint.get(mint)
}

/**
 * The first known token named in a phrase, matching whole words only, so "solar" is not
 * SOL and "bonkers" is not BONK. Longer aliases win over shorter ones.
 */
export function findAsset(phrase: string): Asset | undefined {
  const text = ` ${phrase
    .toLowerCase()
    .replace(/[^a-z0-9$ ]+/g, ' ')
    .replace(/\s+/g, ' ')} `
  let best: { asset: Asset; length: number } | undefined
  for (const asset of ASSETS) {
    for (const alias of [...asset.aliases, `$${asset.symbol.toLowerCase()}`]) {
      if (text.includes(` ${alias} `) && (!best || alias.length > best.length)) {
        best = { asset, length: alias.length }
      }
    }
  }
  return best?.asset
}
