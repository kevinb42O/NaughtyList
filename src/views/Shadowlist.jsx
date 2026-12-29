import {
  Check,
  ChevronRight,
  Copy,
  Crosshair,
  Edit2,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useIntel } from '../context/useIntel.js'
import { profileGameAccounts } from '../utils/gameAccounts.js'
import { formatCountdown, remainingTime, resolveShadowban, SHADOWBAN_DURATION, startShadowban } from '../utils/shadowban.js'
import { useShadowbanClock } from '../utils/useShadowbanClock.js'

function getAvatarForLevel(level) {
  if (level >= 850) return '/avatars/skull.png'
  if (level >= 250) return '/avatars/soldier.png'
  return '/avatars/shield.png'
}

function ShadowbanControl({ account, now, onStart, disabled, detail = false }) {
  const ms = remainingTime(account, now)
  if (ms > 0) {
    return (
      <div className="w-full text-orange-300">
        <div className={detail ? 'text-center' : 'flex min-h-10 flex-wrap items-center justify-between gap-2'}>
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            Shadowbanned
          </span>
          <time
            className={`block whitespace-nowrap font-mono font-bold tabular-nums ${detail ? 'mt-2 text-3xl' : 'text-sm'}`}
            dateTime={`PT${Math.ceil(ms / 1000)}S`}
          >
            {formatCountdown(ms)}
          </time>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-orange-400" style={{ width: `${ms / SHADOWBAN_DURATION * 100}%` }} />
        </div>
      </div>
    )
  }

  const available = account.shadowbanStatus === 'clear'
  const untimed = account.shadowbanStatus === 'shadowbanned'
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wide ${available ? 'text-green-400' : 'text-gray-300'}`}>
        {available && <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        {available ? 'Available' : untimed ? 'Banned' : 'Unknown'}
      </span>
      <button
        type="button"
        onClick={() => onStart(account)}
        disabled={disabled}
        aria-label={`Shadowban ${account.id}`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-orange-400/40 bg-orange-400/10 px-3 font-black uppercase tracking-wide text-orange-200 transition-colors hover:bg-orange-400/25 focus-visible:outline-2 focus-visible:outline-orange-300 disabled:opacity-50"
      >
        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        Shadowban
      </button>
    </div>
  )
}

function AccountCard({ account, now, onClick, onStart, saving }) {
  const isMaxLevel = account.userLevel >= 1250
  return (
    <article className={`overflow-hidden rounded-2xl border bg-zinc-950 ${isMaxLevel ? 'border-yellow-400/60' : 'border-white/10'}`}>
      <button
        type="button"
        onClick={onClick}
        className="group relative flex min-h-32 w-full flex-col justify-between gap-4 overflow-hidden p-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
        aria-label={`Open ${account.id}`}
      >
        <img
          src={getAvatarForLevel(account.userLevel)}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover opacity-50 transition-opacity group-hover:opacity-65"
        />
        <span className="absolute inset-0 bg-linear-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
        <span className="relative flex w-full items-center justify-between">
          <span className={`rounded-md bg-black/75 px-2 py-1 text-xs font-bold tracking-wider ${isMaxLevel ? 'text-yellow-300' : 'text-white'}`}>
            LVL {account.userLevel}
          </span>
          <ChevronRight className="h-5 w-5 text-white" aria-hidden="true" />
        </span>
        <span className="relative block w-full min-w-0">
          <span className="block truncate text-xl font-black uppercase tracking-wide text-white">{account.accountName || account.id}</span>
          <span className="block truncate font-mono text-xs text-gray-300">{account.id}</span>
        </span>
      </button>
      <div className="border-t border-white/10 px-4 py-3">
        <ShadowbanControl account={account} now={now} onStart={onStart} disabled={saving} />
      </div>
    </article>
  )
}

// ─── AddAccountModal Component ─────────────────────────────────────────────────
function AddAccountModal({ onClose, onAdd }) {
  const [activisionId, setActivisionId] = useState('')
  const [accountName, setAccountName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userLevel, setUserLevel] = useState(1)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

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
      profilePicture: getAvatarForLevel(parseInt(userLevel, 10) || 1),
      shadowbanStatus: 'clear',
      shadowbanDate: '',
      shadowbanStartTime: null,
      insuredSlot2: false,
      insuredSlot3: false,
    })
  }

  useEffect(() => {
    window.dispatchEvent(new Event('modal-open'))
    return () => window.dispatchEvent(new Event('modal-close'))
  }, [])

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', animation: 'shadowlistFadeIn 0.2s ease' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[1.8rem] border border-white/10 p-6 sm:p-8"
        style={{
          background: 'rgba(14, 17, 23, 0.96)',
          backdropFilter: 'blur(20px)',
          animation: 'shadowlistSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.8)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Crosshair className="h-5 w-5 text-orange-400" />
            <h2 className="text-lg font-black uppercase tracking-[0.1em] text-white">Add Account</h2>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition">
            <X className="h-4 w-4" />
          </button>
        </div>



        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500 mb-1.5">Activision ID *</label>
            <input
              ref={inputRef}
              value={activisionId}
              onChange={(e) => setActivisionId(e.target.value)}
              className="field font-mono"
              placeholder="YourID#1234"
              maxLength={64}
              required
            />
          </div>
          <div>
            <label className="block text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500 mb-1.5">Account Name</label>
            <input
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="field"
              placeholder="Nickname (optional)"
              maxLength={64}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500 mb-1.5">Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
                placeholder="email@example.com"
                type="email"
              />
            </div>
            <div>
              <label className="block text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500 mb-1.5">Level</label>
              <input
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
            <label className="block text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500 mb-1.5">Password</label>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field font-mono"
              placeholder="Account password (optional)"
            />
          </div>

          <button
            type="submit"
            disabled={!activisionId.trim()}
            className="mt-2 w-full inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-orange-400/40 bg-orange-400/10 text-sm font-black uppercase tracking-[0.16em] text-orange-100 transition hover:bg-orange-400/20 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add to Shadowlist
          </button>
        </form>
      </div>
    </div>
  )
}

// ─── AccountDetailModal Component ─────────────────────────────────────────────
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

  const avatarSrc = getAvatarForLevel(account.userLevel || 1)

  useEffect(() => {
    window.dispatchEvent(new Event('modal-open'))
    return () => window.dispatchEvent(new Event('modal-close'))
  }, [])

  return (
    // Overlay: fixed full-screen backdrop, does NOT scroll.
    // The modal CARD itself scrolls (overflow-y-auto + max-h).
    // This is the only approach that works on iOS Safari + Android.
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.80)', backdropFilter: 'blur(8px)', animation: 'shadowlistFadeIn 0.2s ease' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[1.8rem] border border-white/10 overflow-y-auto overscroll-contain"
        style={{
          background: 'rgba(12, 15, 20, 0.97)',
          backdropFilter: 'blur(24px)',
          animation: 'shadowlistSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
          boxShadow: '0 32px 80px rgba(0,0,0,0.9)',
          maxHeight: '90dvh',
        }}
        onClick={(e) => e.stopPropagation()}
      >
          {/* Hero banner */}
          <div className="relative h-40 overflow-hidden shrink-0">
            <img src={avatarSrc} alt="" className="absolute inset-0 w-full h-full object-cover scale-110" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(10,12,16,0.3), rgba(10,12,16,0.9))' }} />
            <div className="absolute top-4 left-4">
              {showDeleteConfirm ? (
                <div className="flex items-center gap-2 rounded-full border border-red-500/50 bg-zinc-950/90 p-1 pl-3 shadow-lg shadow-black backdrop-blur-md">
                  <span className="text-[0.68rem] font-black uppercase tracking-[0.1em] text-red-400 shrink-0">Sure?</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onDelete(account.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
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
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-zinc-950/80 text-gray-500 hover:text-red-400 hover:bg-zinc-900 transition"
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
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-zinc-950/80 text-emerald-400 hover:bg-emerald-500 hover:text-white transition"
                title="Share account"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-red-500/30 bg-zinc-950/80 text-red-400 hover:bg-red-500 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="absolute bottom-4 left-5">
              <p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-orange-400/80">Account Briefing</p>
            </div>
          </div>

          <fieldset disabled={saving} className="min-w-0 space-y-5 p-4 sm:p-6">
            {/* ── Name & Level ── */}
            <div className="flex items-center justify-between gap-3 min-w-0">
              {/* Editable account name */}
              {isEditingName ? (
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  <input
                    ref={nameInputRef}
                    value={editNameValue}
                    onChange={(e) => setEditNameValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') setIsEditingName(false) }}
                    className="field flex-1 text-lg font-black uppercase"
                    maxLength={64}
                  />
                  <button
                    type="button"
                    onClick={saveName}
                    className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-green-400/40 bg-green-400/10 text-green-300 hover:bg-green-400/20 transition"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditNameValue(account.accountName || account.id); setIsEditingName(false) }}
                    className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-400 hover:text-gray-100 transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { setEditNameValue(account.accountName || account.id); setIsEditingName(true) }}
                  className="group flex min-w-0 items-center gap-2 text-left"
                >
                  <h2 className="text-2xl font-black uppercase tracking-[0.04em] text-white leading-tight truncate">
                    {account.accountName || account.id}
                  </h2>
                  <Edit2 className="h-3.5 w-3.5 shrink-0 text-gray-600 group-hover:text-gray-300 transition" />
                </button>
              )}

              {/* Editable level */}
              <div className="shrink-0 flex items-center gap-2">
                {isEditingLevel ? (
                  <>
                    <input
                      type="number"
                      value={editLevelValue}
                      onChange={(e) => setEditLevelValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { setIsEditingLevel(false); const lvl = parseInt(editLevelValue, 10) || 1; onUpdate({ ...account, userLevel: lvl, profilePicture: getAvatarForLevel(lvl) }) } }}
                      className="field w-20 text-center py-1"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => { setIsEditingLevel(false); const lvl = parseInt(editLevelValue, 10) || 1; onUpdate({ ...account, userLevel: lvl, profilePicture: getAvatarForLevel(lvl) }) }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-green-400/40 bg-green-400/10 text-green-300 hover:bg-green-400/20 transition"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingLevel(true)}
                    className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[0.68rem] font-black uppercase tracking-[0.14em] text-gray-300 hover:text-gray-100 transition"
                  >
                    LVL {account.userLevel ?? 1}
                    <Edit2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* ── Account details ── */}
            <div className="rounded-[1.4rem] border border-white/10 bg-black/30 p-4 space-y-3">
              {/* Activision ID */}
              <div className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500">Activision ID</span>
                <span className="font-mono text-sm text-gray-100 truncate max-w-[200px]">{account.id}</span>
              </div>

              {/* Email */}
              {account.email ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="shrink-0 text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500">Email</span>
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
                <span className="shrink-0 text-[0.68rem] font-black uppercase tracking-[0.16em] text-gray-500">Password</span>
                {isEditingPassword ? (
                  <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
                    <input
                      ref={passwordInputRef}
                      type="text"
                      value={editPasswordValue}
                      onChange={(e) => setEditPasswordValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') savePassword(); if (e.key === 'Escape') setIsEditingPassword(false) }}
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
                    className="inline-flex items-center gap-1 text-[0.65rem] font-black uppercase tracking-[0.14em] text-gray-600 hover:text-gray-300 transition"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                )}
              </div>
            </div>

            {/* ── Insured Weapon Slots ── */}
            <div className="rounded-[1.4rem] border border-white/10 bg-black/30 p-4">
              <p className="text-[0.68rem] font-black uppercase tracking-[0.2em] text-gray-500 mb-3 text-center">Insured Weapon Slots</p>
              <div className="flex gap-3">
                {/* Slot 1 — always unlocked */}
                <div
                  className="flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl border"
                  style={{ borderColor: 'rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.05)', color: '#4ade80' }}
                >
                  <span className="font-mono text-lg font-black">1</span>
                  <Unlock className="h-5 w-5" />
                </div>
                {/* Slot 2 */}
                <button
                  type="button"
                  onClick={() => onUpdate({ ...account, insuredSlot2: !account.insuredSlot2 })}
                  className="flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl border transition-all hover:opacity-100"
                  style={account.insuredSlot2
                    ? { borderColor: 'rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.05)', color: '#4ade80' }
                    : { borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', color: 'rgba(156,163,175,0.6)', opacity: 0.7 }
                  }
                >
                  <span className="font-mono text-lg font-black">2</span>
                  {account.insuredSlot2 ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </button>
                {/* Slot 3 */}
                <button
                  type="button"
                  onClick={() => onUpdate({ ...account, insuredSlot3: !account.insuredSlot3 })}
                  className="flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl border transition-all hover:opacity-100"
                  style={account.insuredSlot3
                    ? { borderColor: 'rgba(34,197,94,0.4)', background: 'rgba(34,197,94,0.05)', color: '#4ade80' }
                    : { borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', color: 'rgba(156,163,175,0.6)', opacity: 0.7 }
                  }
                >
                  <span className="font-mono text-lg font-black">3</span>
                  {account.insuredSlot3 ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <ShadowbanControl account={account} now={now} onStart={onStart} disabled={saving} detail />
            </div>
          </fieldset>
        </div>
    </div>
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
  const available = accounts.filter(account => account.shadowbanStatus === 'clear').length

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
    <div className="pb-20">
      <style>{`
        @keyframes shadowlistFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes shadowlistSlideUp { from { opacity: 0; transform: translateY(20px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-wider text-white">Banlist</h1>
          {accounts.length > 0 && (
            <p className="text-sm tracking-wide text-gray-300">{available} / {accounts.length} available</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          disabled={saving}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 font-bold uppercase tracking-wide text-white hover:bg-white/10 disabled:opacity-50"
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
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {accounts.map(account => (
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
      )}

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
