export const SHADOWBAN_DURATION = 5 * 24 * 60 * 60 * 1000

export function startShadowban(account, now = Date.now()) {
  return {
    ...account,
    shadowbanStatus: 'shadowbanned',
    shadowbanStartTime: now,
    shadowbanDate: new Date(now).toISOString().slice(0, 10),
  }
}

export function shadowbanStart(account) {
  if (account?.shadowbanStatus !== 'shadowbanned') return null

  const start = account.shadowbanStartTime
  if (Number.isFinite(start) && start > 0) return start

  // Older profile entries only recorded a UTC calendar date.
  const day = account.shadowbanDate
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  const time = Date.parse(day + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(day) ? time : null
}

export function remainingTime(account, now) {
  const start = shadowbanStart(account)
  if (start === null) return null
  return Math.max(0, Math.min(SHADOWBAN_DURATION, start + SHADOWBAN_DURATION - now))
}

export function resolveShadowban(account, now = Date.now()) {
  if (remainingTime(account, now) !== 0) return account
  return { ...account, shadowbanStatus: 'clear', shadowbanStartTime: null, shadowbanDate: '' }
}

const statusOrder = { clear: 0, unknown: 1, shadowbanned: 2 }

// Only sort the view. Equal levels and equal expiry times keep their stored order.
export function orderBanlistAccounts(accounts) {
  return [...accounts].sort((a, b) => {
    const group = statusOrder[a.shadowbanStatus] - statusOrder[b.shadowbanStatus]
    if (group) return group
    if (a.shadowbanStatus === 'clear') return (b.userLevel ?? 1) - (a.userLevel ?? 1)
    if (a.shadowbanStatus !== 'shadowbanned') return 0

    // All bans last 120 hours, so the earliest start also expires first.
    const first = shadowbanStart(a) ?? Number.MAX_SAFE_INTEGER
    const second = shadowbanStart(b) ?? Number.MAX_SAFE_INTEGER
    return first - second
  })
}

export function formatCountdown(ms) {
  const seconds = Math.ceil(ms / 1000)
  const days = Math.floor(seconds / 86400)
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
  return days + 'D ' + clock.map(value => String(value).padStart(2, '0')).join(':')
}
