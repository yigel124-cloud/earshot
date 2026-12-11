// Notices money arriving, on whichever screen the user is. It compares each balance reading
// with the one before for the same wallet; when the balance went up it plays the arrival
// signal, says how much came and what it is worth, and keeps a note for the Receive screen.
// Renders nothing.

import { useEffect, useRef } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { announce } from '@/lib/feedback'
import { useBalance, useSolPrice } from '@/lib/hooks'
import { describeArrival } from '@/lib/receive'
import { useStore } from '@/lib/store'

export function ArrivalWatcher() {
  const { account } = useSeekerWallet()
  const { addArrival } = useStore()
  const balance = useBalance()
  const price = useSolPrice()
  const owner = account?.address
  const solPrice = price.data?.usd ?? null
  const last = useRef<{ owner: string; lamports: number } | null>(null)

  useEffect(() => {
    if (!owner || balance.data === undefined) return
    // A different wallet's balance is not an arrival.
    const before = last.current?.owner === owner ? last.current.lamports : undefined
    last.current = { owner, lamports: balance.data }
    const arrival = describeArrival(before, balance.data, solPrice)
    if (!arrival) return
    addArrival(arrival)
    void announce('received', arrival.spoken)
  }, [owner, balance.data, solPrice, addArrival])

  return null
}
