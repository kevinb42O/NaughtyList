import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeGameAccounts, profileGameAccounts } from '../src/utils/gameAccounts.js'
import { formatCountdown, orderBanlistAccounts, remainingTime, resolveShadowban, startShadowban } from '../src/utils/shadowban.js'

const start = Date.parse('2026-03-27T23:15:12.345+01:00')
const expiry = Date.parse('2026-04-02T00:15:12.345+02:00')
const account = { id: 'Echo#100', userLevel: 42, shadowbanStatus: 'clear' }

test('only available accounts sort by descending level, with stable ties at max level', () => {
  const accounts = Object.freeze([
    { ...account, id: 'low' },
    startShadowban({ id: 'high ban', userLevel: 1250 }, start + 60000),
    { ...account, id: 'first max', userLevel: 1250 },
    { ...account, id: 'mid', userLevel: 720 },
    startShadowban({ id: 'low ban', userLevel: 5 }, start),
    { ...account, id: 'second max', userLevel: 1250 },
  ])
  assert.deepEqual(orderBanlistAccounts(accounts).map(a => a.id), [
    'first max', 'second max', 'mid', 'low', 'low ban', 'high ban',
  ])
})

test('a max-level account returns to the top as soon as its ban expires', () => {
  const max = startShadowban({ id: 'max', userLevel: 1250 }, start)
  const order = now => orderBanlistAccounts(normalizeGameAccounts([account, max], now)).map(a => a.id)
  assert.deepEqual(order(expiry - 1), [account.id, 'max'])
  assert.deepEqual(order(expiry), ['max', account.id])
})

test('available accounts come first, then unknown, then bans from shortest to longest remaining', () => {
  const accounts = Object.freeze([
    startShadowban({ id: 'last' }, start + 3600000),
    { id: 'unknown', shadowbanStatus: 'unknown' },
    account,
    startShadowban({ id: 'soon' }, start),
    { id: 'other', shadowbanStatus: 'clear' },
    startShadowban({ id: 'also soon' }, start),
    startShadowban({ id: 'later' }, start + 1000),
    { id: 'untimed', shadowbanStatus: 'shadowbanned' },
  ])
  assert.deepEqual(orderBanlistAccounts(accounts).map(a => a.id), [
    account.id, 'other', 'unknown', 'soon', 'also soon', 'later', 'last', 'untimed',
  ])
})

test('an expiring account moves to the available group and a fresh ban moves it to the bottom', () => {
  const first = startShadowban(account, start)
  const second = startShadowban({ id: 'second' }, start + 60000)
  const unknown = { id: 'unknown', shadowbanStatus: 'unknown' }
  const ordered = (item, now) => orderBanlistAccounts(normalizeGameAccounts([second, unknown, item], now))
    .map(a => a.id)
  assert.deepEqual(ordered(first, expiry - 1), ['unknown', account.id, 'second'])
  assert.deepEqual(ordered(first, expiry), [account.id, 'unknown', 'second'])
  assert.deepEqual(ordered(startShadowban(first, expiry), expiry), ['unknown', 'second', account.id])
})

test('a single click starts a five-day timer that survives saving and reloading', () => {
  const banned = startShadowban(account, start)
  assert.equal(formatCountdown(remainingTime(banned, start)), '5D 00:00:00')
  const saved = JSON.stringify(normalizeGameAccounts([banned], start + 500))
  const [reloaded] = profileGameAccounts({ game_accounts: JSON.parse(saved) }, start + 1000)
  assert.equal(reloaded.shadowbanStartTime, start)
  assert.equal(reloaded.shadowbanStatus, 'shadowbanned')
  assert.equal(formatCountdown(remainingTime(reloaded, start + 1000)), '4D 23:59:59')
})

test('release occurs exactly after 120 hours even across a daylight saving change', () => {
  const banned = startShadowban(account, start)
  assert.equal(resolveShadowban(banned, expiry - 1).shadowbanStatus, 'shadowbanned')
  assert.equal(formatCountdown(remainingTime(banned, expiry - 1)), '0D 00:00:01')
  const released = resolveShadowban(banned, expiry)
  assert.deepEqual(released, { ...account, shadowbanStartTime: null, shadowbanDate: '' })
  const [reopened] = profileGameAccounts({ game_accounts: [banned] }, expiry + 86400000)
  assert.equal(reopened.shadowbanStatus, 'clear')
  assert.equal(reopened.shadowbanStartTime, null)
})

test('another account and a subsequent ban each keep their own start time', () => {
  const first = startShadowban(account, start)
  const second = startShadowban({ id: 'Delta#200' }, start + 60000)
  const [free, active] = normalizeGameAccounts([first, second], expiry)
  assert.equal(free.shadowbanStatus, 'clear')
  assert.equal(remainingTime(active, expiry), 60000)
  const restarted = startShadowban(free, expiry + 5000)
  assert.equal(restarted.shadowbanStartTime, expiry + 5000)
  assert.equal(remainingTime(restarted, expiry + 5000), 120 * 3600000)
})

test('legacy dates expire at midnight UTC and missing or invalid dates never imply availability', () => {
  const legacy = { ...account, shadowbanStatus: 'shadowbanned', shadowbanDate: '2026-03-01' }
  const end = Date.parse('2026-03-06T00:00:00Z')
  assert.equal(remainingTime(legacy, end - 1), 1)
  assert.equal(resolveShadowban(legacy, end).shadowbanStatus, 'clear')
  for (const shadowbanDate of ['', '2026-02-31']) {
    const [item] = normalizeGameAccounts([{ ...legacy, shadowbanDate }], end)
    assert.equal(item.shadowbanStatus, 'shadowbanned')
    assert.equal(remainingTime(item, end), null)
  }
  assert.equal(normalizeGameAccounts(['Legacy#100'], end)[0].shadowbanStatus, 'unknown')
})
