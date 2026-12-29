import { useEffect, useState } from 'react'
import { shadowbanStart, SHADOWBAN_DURATION } from './shadowban.js'

// Only the banlist displays seconds. Other screens wake up at the next expiry.
export function useShadowbanClock(accounts, countdown = false) {
  const [now, setNow] = useState(Date.now)
  let nextExpiry = Infinity
  for (const account of accounts ?? []) {
    const start = shadowbanStart(account)
    if (start === null) continue
    const end = start + SHADOWBAN_DURATION
    if (end > now) nextExpiry = Math.min(nextExpiry, end)
  }

  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return

    const tick = () => setNow(Date.now())
    const delay = Math.min(nextExpiry - Date.now(), countdown ? 1000 : SHADOWBAN_DURATION)
    const timer = window.setTimeout(tick, delay)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
      window.removeEventListener('focus', tick)
    }
  }, [now, nextExpiry, countdown])

  return now
}
