import {
  Ban,
  Check,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useIntel } from '../context/useIntel.js'
import { profileGameAccounts } from '../utils/gameAccounts.js'
import {
  formatCountdown,
  orderBanlistAccounts,
  remainingTime,
  resolveShadowban,
  SHADOWBAN_DURATION,
  startShadowban,
} from '../utils/shadowban.js'
import { useShadowbanClock } from '../utils/useShadowbanClock.js'
import './Shadowlist.css'

const MAX_LEVEL = 1250
const accountSections = [
  { status: 'clear', title: 'Available', icon: CircleCheck },
  { status: 'unknown', title: 'Unknown', icon: CircleHelp },
  { status: 'shadowbanned', title: 'Shadowbanned', icon: Ban },
]

function getPortrait(id, level) {
  // Keep the same portrait on refresh and in the detail view.
  if (level >= MAX_LEVEL) {
    const seed = Array.from(id).reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 0)
    return seed & 32 ? '/operators/aurum.webp' : '/operators/onyx.webp'
  }
  if (level >= 850) return '/operators/monsoon.webp'
  if (level >= 250) return '/operators/blizzard.webp'
  return '/operators/timber.webp'
}

function Rank({ level }) {
  if (level < MAX_LEVEL) {
    return <span className="operator-rank">LVL <b>{level}</b></span>
  }
  return (
    <span className="operator-rank operator-rank--max">
      <svg width="32" height="38" viewBox="0 0 32 38" aria-hidden="true">
        <path fill="#ffe7ad" d="M16 0 31 16 16 10 1 16Z" />
        <path fill="#c99549" d="M16 0v10L1 16Z" />
        <path fill="#ffe7ad" d="m1 19 10 4 5 15Z" />
        <path fill="#b77c33" d="m31 19-10 4-5 15Z" />
        <path fill="#f3bd69" d="m16 13 6 5-6 7-6-7Z" />
        <path fill="#fff3cf" d="M16 13v12l-6-7Z" />
      </svg>
      <span>Max level<b>{level}</b></span>
    </span>
  )
}

function ShadowbanControl({ account, now, onStart, disabled, detail = false }) {
  const ms = remainingTime(account, now)
  if (ms > 0) {
    return (
      <div className={`operator-timer${detail ? ' operator-timer--detail' : ''}`}>
        <span className="operator-status">
          <Ban size={15} aria-hidden="true" />
          Shadowbanned
        </span>
        <time dateTime={`PT${Math.ceil(ms / 1000)}S`}>{formatCountdown(ms)}</time>
        <div className="operator-progress">
          <div style={{ transform: `scaleX(${ms / SHADOWBAN_DURATION})` }} />
        </div>
      </div>
    )
  }

  const available = account.shadowbanStatus === 'clear'
  const untimed = account.shadowbanStatus === 'shadowbanned'
  return (
    <div className="operator-actions">
      <span className="operator-status">
        {available ? 'Available' : untimed ? 'Banned' : 'Unknown'}
      </span>
      <button
        type="button"
        onClick={() => onStart(account)}
        disabled={disabled}
        aria-label={`Shadowban ${account.id}`}
        className="operator-ban"
      >
        <ShieldAlert size={15} strokeWidth={1.7} aria-hidden="true" />
        Shadowban
      </button>
    </div>
  )
}

// Only run the edge highlight while a ready account is in view.
function observeFrame(node) {
  if (!('IntersectionObserver' in window)) return
  const observer = new IntersectionObserver(([entry]) => {
    node.classList.toggle('is-visible', entry.isIntersecting)
  })
  observer.observe(node)
  return () => observer.disconnect()
}

function AccountCard({ account, now, onClick, onStart, saving }) {
  const { id, userLevel, accountName, shadowbanStatus } = account
  const name = accountName || id
  return (
    <article
      className="operator-card"
      data-max={userLevel >= MAX_LEVEL}
      data-status={shadowbanStatus}
    >
      {shadowbanStatus === 'clear' && (
        <span className="operator-light" ref={observeFrame} aria-hidden="true" />
      )}
      <div className="operator-surface">
        <button type="button" className="operator-portrait" onClick={onClick} aria-label={`Open ${id}`}>
          <img src={getPortrait(id, userLevel)} loading="lazy" decoding="async" alt="" />
          <Rank level={userLevel} />
          <span className="operator-identity">
            <span className="operator-name" title={name}>{name}</span>
            <span className="operator-id">{id}</span>
          </span>
          <ChevronRight className="operator-open" size={18} strokeWidth={1.65} aria-hidden="true" />
        </button>
        <div className="operator-footer">
          <ShadowbanControl account={account} now={now} onStart={onStart} disabled={saving} />
        </div>
      </div>
    </article>
  )
}

function AccountDialog({ label, onClose, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog.showModal()
    dialog.querySelector('[data-initial-focus]')?.focus()
    window.dispatchEvent(new Event('modal-open'))
    return () => {
      dialog.close()
      opener?.focus({ preventScroll: true })
      window.dispatchEvent(new Event('modal-close'))
    }
  }, [])

  return (
    <dialog
      className="operator-dialog"
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}

function AddAccountModal({ onClose, onAdd }) {
  const [activisionId, setActivisionId] = useState('')
  const [accountName, setAccountName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userLevel, setUserLevel] = useState(1)

  function handleSubmit(e) {
    e.preventDefault()
    const id = activisionId.trim()
    if (!id) return
    onAdd({
      id,
      accountName: accountName.trim() || id,
      email: email.trim(),
      password,
      userLevel: parseInt(userLevel, 10) || 1,
      profilePicture: getPortrait(id, parseInt(userLevel, 10) || 1),
      shadowbanStatus: 'clear',
      shadowbanDate: '',
      shadowbanStartTime: null,
      insuredSlot2: false,
      insuredSlot3: false,
    })
  }

  return (
    <AccountDialog label="Add account" onClose={onClose}>
      <div className="operator-form">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="operator-name">Add Account</h2>
          <button type="button" onClick={onClose} className="operator-icon" aria-label="Close form">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="operator-caption mb-1.5 block" htmlFor="banlist-id">Activision ID *</label>
            <input id="banlist-id"
              data-initial-focus
              value={activisionId}
              onChange={(e) => setActivisionId(e.target.value)}
              className="field font-mono"
              placeholder="YourID#1234"
              maxLength={64}
              required
            />
          </div>
          <div>
            <label className="operator-caption mb-1.5 block" htmlFor="banlist-name">Account Name</label>
            <input id="banlist-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="field"
              placeholder="Nickname (optional)"
              maxLength={64}
            />
          </div>
          <div className="grid grid-cols-1 min-[375px]:grid-cols-[1fr_5.5rem] gap-3">
            <div>
              <label className="operator-caption mb-1.5 block" htmlFor="banlist-email">Email</label>
              <input id="banlist-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
                placeholder="name@site.com"
                type="email"
              />
            </div>
            <div>
              <label className="operator-caption mb-1.5 block" htmlFor="banlist-level">Level</label>
              <input id="banlist-level"
                value={userLevel}
                onChange={(e) => setUserLevel(e.target.value)}
                className="field"
                type="number"
                min={1}
                max={9999}
              />
            </div>
          </div>
          <div>
            <label className="operator-caption mb-1.5 block" htmlFor="banlist-password">Password</label>
            <input id="banlist-password" type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field font-mono"
              placeholder="Account password (optional)"
            />
          </div>

          <button
            type="submit"
            disabled={!activisionId.trim()}
            className="banlist-add mt-2 w-full"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </form>
      </div>
    </AccountDialog>
  )
}

function editKeys(event, save, cancel) {
  if (event.key === 'Enter') save()
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
  }
}

function AccountDetailModal({ account, now, onStart, saving, onClose, onUpdate, onDelete }) {
  const [isEditingLevel, setIsEditingLevel] = useState(false)
  const [editLevelValue, setEditLevelValue] = useState(account.userLevel ?? 1)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editNameValue, setEditNameValue] = useState(account.accountName || account.id)
  const [isEditingPassword, setIsEditingPassword] = useState(false)
  const [editPasswordValue, setEditPasswordValue] = useState(account.password || '')
  const [showPassword, setShowPassword] = useState(false)
  const [copySuccess, setCopySuccess] = useState(false)
  const [emailCopySuccess, setEmailCopySuccess] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const nameInputRef = useRef(null)
  const passwordInputRef = useRef(null)

  // Focus inputs when entering edit mode
  useEffect(() => {
    if (isEditingName) nameInputRef.current?.focus()
  }, [isEditingName])
  useEffect(() => {
    if (isEditingPassword) passwordInputRef.current?.focus()
  }, [isEditingPassword])

  function copyPassword() {
    navigator.clipboard.writeText(account.password || '')
    setCopySuccess(true)
    setTimeout(() => setCopySuccess(false), 2000)
  }

  function copyEmail() {
    if (!account.email) return
    navigator.clipboard.writeText(account.email)
    setEmailCopySuccess(true)
    setTimeout(() => setEmailCopySuccess(false), 2000)
  }

  function saveName() {
    const trimmed = editNameValue.trim()
    if (trimmed && trimmed !== account.accountName) {
      onUpdate({ ...account, accountName: trimmed })
    }
    setIsEditingName(false)
  }

  function savePassword() {
    onUpdate({ ...account, password: editPasswordValue })
    setIsEditingPassword(false)
  }

  function handleShare() {
    const token = `[shadowlist:${encodeURIComponent(account.id)}:${account.userLevel || 1}:${account.shadowbanStatus}]`
    navigator.clipboard.writeText(token)
  }

  function saveLevel() {
    const userLevel = parseInt(editLevelValue, 10) || 1
    setIsEditingLevel(false)
    onUpdate({ ...account, userLevel, profilePicture: getPortrait(account.id, userLevel) })
  }

  return (
    <AccountDialog label={account.accountName || account.id} onClose={onClose}>
      <div
        className="operator-detail"
        data-max={account.userLevel >= MAX_LEVEL}
        data-status={account.shadowbanStatus}
      >
        <div className="operator-detail-art">
          <img src={getPortrait(account.id, account.userLevel)} alt="" />
          <div className="absolute top-4 left-4">
            {showDeleteConfirm ? (
              <div className="flex items-center gap-2 rounded-full border border-red-500/50 bg-zinc-950/90 p-1 pl-3 shadow-lg shadow-black backdrop-blur-md">
                <span className="text-[0.68rem] font-black uppercase tracking-[0.1em] text-red-400 shrink-0">Sure?</span>
                <button
                  type="button"
                  disabled={saving}
                  aria-label="Confirm account deletion"
                  onClick={() => onDelete(account.id)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Keep account"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-gray-400 hover:bg-white/10 hover:text-gray-200 transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="operator-icon"
                title="Delete account"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="absolute top-4 right-4 flex gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="operator-icon"
              title="Share account"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              data-initial-focus
              aria-label="Close account"
              className="operator-icon"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <fieldset disabled={saving} className="min-w-0 space-y-5 px-4 pb-4 sm:px-6 sm:pb-6">
          {/* ── Name & Level ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
            {/* Editable account name */}
            {isEditingName ? (
              <div className="flex flex-1 items-center gap-2 min-w-0">
                <input
                  ref={nameInputRef}
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  onKeyDown={event => editKeys(event, saveName, () => setIsEditingName(false))}
                  aria-label="Account name"
                  className="field min-w-0 flex-1 text-lg font-black uppercase"
                  maxLength={64}
                />
                <button
                  type="button"
                  aria-label="Save name"
                  onClick={saveName}
                  className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-green-400/40 bg-green-400/10 text-green-300 hover:bg-green-400/20 transition"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel name change"
                  onClick={() => setIsEditingName(false)}
                  className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-400 hover:text-gray-100 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => { setEditNameValue(account.accountName || account.id); setIsEditingName(true) }}
                className="group flex min-h-11 min-w-0 flex-auto items-center gap-2 text-left"
              >
                <h2 className="operator-name">
                  {account.accountName || account.id}
                </h2>
                <Edit2 className="h-3.5 w-3.5 shrink-0 text-gray-400 group-hover:text-gray-200 transition" />
              </button>
            )}

            {/* Editable level */}
            <div className={isEditingName ? 'hidden' : 'shrink-0 flex items-center gap-2'}>
              {isEditingLevel ? (
                <>
                  <input
                    type="number"
                    aria-label="Account level"
                    value={editLevelValue}
                    onChange={(e) => setEditLevelValue(e.target.value)}
                    onKeyDown={event => editKeys(event, saveLevel, () => setIsEditingLevel(false))}
                    className="field w-20 text-center py-1"
                    autoFocus
                  />
                  <button
                    type="button"
                    aria-label="Save level"
                    onClick={saveLevel}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-green-400/40 bg-green-400/10 text-green-300 hover:bg-green-400/20 transition"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => { setEditLevelValue(account.userLevel); setIsEditingLevel(true) }}
                  aria-label={`Edit level ${account.userLevel}`}
                  className="flex min-h-11 items-center gap-2 text-gray-400 hover:text-white"
                >
                  <Rank level={account.userLevel} />
                  <Edit2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* ── Account details ── */}
          <div className="operator-info space-y-3">
            {/* Activision ID */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="operator-caption">Activision ID</span>
              <span className="ml-auto min-w-0 break-all text-right font-mono text-sm text-gray-100">{account.id}</span>
            </div>

            {/* Email */}
            {account.email ? (
              <div className="flex items-center justify-between gap-3">
                <span className="operator-caption">Email</span>
                <div className="flex min-w-0 items-center gap-2 justify-end">
                  <span className="font-mono text-sm text-gray-300 break-all text-right">{account.email}</span>
                  <button type="button" onClick={copyEmail} className={`transition shrink-0 ${emailCopySuccess ? 'text-green-400' : 'text-gray-500 hover:text-gray-200'}`}>
                    {emailCopySuccess ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Password — always visible, add/edit/show/copy */}
            <div className="flex items-center justify-between gap-3">
              <span className="operator-caption">Password</span>
              {isEditingPassword ? (
                <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
                  <input
                    ref={passwordInputRef}
                    type="text"
                    value={editPasswordValue}
                    onChange={(e) => setEditPasswordValue(e.target.value)}
                    onKeyDown={event => editKeys(event, savePassword, () => setIsEditingPassword(false))}
                    className="field font-mono text-sm py-1 flex-1 min-w-0"
                    placeholder="Enter password"
                  />
                  <button type="button" onClick={savePassword} className="shrink-0 text-green-400 hover:text-green-300 transition">
                    <Check className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => { setEditPasswordValue(account.password || ''); setIsEditingPassword(false) }} className="shrink-0 text-gray-500 hover:text-gray-300 transition">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : account.password ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-sm text-gray-200">
                    {showPassword ? account.password : '••••••••••'}
                  </span>
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-gray-500 hover:text-gray-200 transition">
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={copyPassword} className={`transition ${copySuccess ? 'text-green-400' : 'text-gray-500 hover:text-gray-200'}`}>
                    {copySuccess ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={() => { setEditPasswordValue(account.password || ''); setIsEditingPassword(true) }} className="text-gray-500 hover:text-gray-200 transition">
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { setEditPasswordValue(''); setIsEditingPassword(true) }}
                  className="operator-caption inline-flex items-center gap-1 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              )}
            </div>
          </div>

          {/* ── Insured Weapon Slots ── */}
          <div className="operator-info">
            <p className="operator-caption">Insured weapon slots</p>
            <div className="flex gap-2">
              <span className="operator-slot" data-unlocked="true" aria-label="Slot 1 always unlocked">
                <Unlock size={15} aria-hidden="true" />1
              </span>
              {[2, 3].map(slot => {
                const field = `insuredSlot${slot}`
                const unlocked = account[field]
                const Icon = unlocked ? Unlock : Lock
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-label={`Unlock slot ${slot}`}
                    aria-pressed={unlocked}
                    data-unlocked={unlocked}
                    className="operator-slot"
                    onClick={() => onUpdate({ ...account, [field]: !unlocked })}
                  >
                    <Icon size={15} aria-hidden="true" />{slot}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="operator-info">
            <ShadowbanControl account={account} now={now} onStart={onStart} disabled={saving} detail />
          </div>
        </fieldset>
      </div>
    </AccountDialog>
  )
}

function Shadowlist() {
  const { isAuthenticated, profile, loading, error, updateProfile } = useIntel()
  const [selectedId, setSelectedId] = useState(null)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [pendingAccounts, setPendingAccounts] = useState(null)
  const [saveError, setSaveError] = useState('')
  const saving = pendingAccounts !== null
  const now = useShadowbanClock(pendingAccounts ?? profile?.game_accounts, true)
  const accounts = pendingAccounts
    ? pendingAccounts.map(account => resolveShadowban(account, now))
    : profileGameAccounts(profile, now)
  const selectedAccount = accounts.find(account => account.id === selectedId)
  const orderedAccounts = orderBanlistAccounts(accounts)

  if (!isAuthenticated && !loading) return <Navigate to="/auth" replace />
  if (!profile) {
    return <p className="py-8 text-center text-gray-300">{error || 'Loading accounts…'}</p>
  }

  async function persistAccounts(next) {
    if (saving) return
    setSaveError('')
    setPendingAccounts(next)
    try {
      await updateProfile({ gameAccounts: next }, { accountsOnly: true })
    } catch (err) {
      setSaveError(err.message)
      setSelectedId(null)
    } finally {
      setPendingAccounts(null)
    }
  }

  function addAccount(newAccount) {
    setIsAddModalOpen(false)
    persistAccounts([...accounts, newAccount])
  }

  function updateAccount(updatedAccount) {
    persistAccounts(accounts.map(account => account.id === updatedAccount.id ? updatedAccount : account))
  }

  function banAccount(account) {
    updateAccount(startShadowban(account))
  }

  function deleteAccount(accountId) {
    setSelectedId(null)
    persistAccounts(accounts.filter(account => account.id !== accountId))
  }

  return (
    <div className="banlist pb-20">
      <div className="banlist-header">
        <h1>Banlist</h1>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          disabled={saving}
          className="banlist-add"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Account
        </button>
      </div>

      {saveError && <p role="alert" className="mb-4 text-red-300">{saveError}</p>}

      {accounts.length === 0 ? (
        <div className="py-12 text-center text-gray-300">
          <Shield className="mx-auto mb-4 h-10 w-10" aria-hidden="true" />
          No accounts tracked
        </div>
      ) : accountSections.map(({ status, title, icon: Icon }) => {
        const group = orderedAccounts.filter(account => account.shadowbanStatus === status)
        if (!group.length) return null

        return (
          <section key={status} className="banlist-group" data-group={status} aria-labelledby={`banlist-${status}`}>
            <h2 id={`banlist-${status}`}>
              <Icon size={19} aria-hidden="true" />
              {title} <span>{group.length}</span>
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.map(account => (
                <AccountCard
                  key={account.id}
                  account={account}
                  now={now}
                  onClick={() => setSelectedId(account.id)}
                  onStart={banAccount}
                  saving={saving}
                />
              ))}
            </div>
          </section>
        )
      })}

      {isAddModalOpen && (
        <AddAccountModal onClose={() => setIsAddModalOpen(false)} onAdd={addAccount} />
      )}
      {selectedAccount && (
        <AccountDetailModal
          key={selectedId}
          account={selectedAccount}
          now={now}
          onStart={banAccount}
          saving={saving}
          onClose={() => setSelectedId(null)}
          onUpdate={updateAccount}
          onDelete={deleteAccount}
        />
      )}
    </div>
  )
}

export default Shadowlist
