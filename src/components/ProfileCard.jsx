import { Ban, BadgeCheck, CircleCheck, CircleHelp, Flame, MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatEuropeanDate, formatEuropeanDateTime } from '../utils/dates.js'
import { levelProgress } from '../utils/gamification.js'
import { displayProfileName } from '../utils/profiles.js'
import { shadowbanStart } from '../utils/shadowban.js'
import { currentStreakReward, profileLoginStreak } from '../utils/streaks.js'
import { hasSupporterReward, supporterTierMeta } from '../utils/supporters.js'
import ProfileAvatar from './ProfileAvatar.jsx'

const statuses = {
  clear: { label: 'Available', Icon: CircleCheck },
  unknown: { label: 'Unknown', Icon: CircleHelp },
  shadowbanned: { label: 'Shadowbanned', Icon: Ban },
}

export function TeamBanner({ cover, children }) {
  const [unavailableCover, setUnavailableCover] = useState(null)
  const customCover = cover && cover !== unavailableCover

  return (
    <div className="team-banner">
      <img
        src={customCover ? cover : '/operators/team-1086.webp'}
        srcSet={customCover ? undefined : '/operators/team-1086.webp 1086w, /operators/team.webp 2172w'}
        sizes="(max-width: 1152px) 100vw, 1088px"
        referrerPolicy="no-referrer"
        alt=""
        decoding="async"
        fetchPriority="high"
        onError={() => setUnavailableCover(cover)}
      />
      {children}
    </div>
  )
}

export function MemberIdentity({ profile, detail = false, online }) {
  const [unavailableImage, setUnavailableImage] = useState(null)
  const name = displayProfileName(profile)
  const clan = profile.clan_tag?.trim()
  const { level, xpTotal } = levelProgress(profile)
  const streak = profileLoginStreak(profile)
  const reward = currentStreakReward(streak)
  const supporter = hasSupporterReward(profile) && supporterTierMeta(profile.supporter_tier)
  const role = profile.role === 'admin' ? 'Admin' : profile.role === 'moderator' ? 'Mod' : ''
  const identity = <>{clan && <span className="team-clan">[{clan}] </span>}{name}</>

  return (
    <div className="team-identity" onErrorCapture={() => setUnavailableImage(profile.avatar_image_url)}>
      <ProfileAvatar
        profile={profile}
        imageUrl={unavailableImage === profile.avatar_image_url ? '' : undefined}
        size={detail ? '2xl' : 'lg'}
        className="team-avatar"
      />
      <div className="min-w-0">
        <div className="team-name">
          {detail ? <h1>{identity}</h1> : (
            <h3>
              <Link to={`/profiles/${profile.id}`} aria-label={`Open ${name} profile`}>{identity}</Link>
            </h3>
          )}
          {role && <span className="team-role">{role}</span>}
          {supporter && <span className="team-role"><BadgeCheck size={14} aria-hidden="true" />{supporter.label}</span>}
        </div>
        <div className="team-stats">
          {detail && <span className="team-presence" data-online={online}>{online ? 'Online' : 'Offline'}</span>}
          <span>Lv {level}</span>
          <span>{xpTotal.toLocaleString('en-US')} XP</span>
          {streak > 0 && (
            <span title={reward?.label}>
              <Flame size={14} aria-hidden="true" />{streak}d streak
              {detail && reward && ` · ${reward.label}`}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export function TeamAccount({ account, children }) {
  const { label, Icon } = statuses[account.shadowbanStatus] ?? statuses.unknown
  const suffix = account.id.lastIndexOf('#')
  const started = shadowbanStart(account)

  return (
    <li className="team-account" data-status={account.shadowbanStatus}>
      <span className="team-id">
        {suffix > 0 ? <>{account.id.slice(0, suffix)}<span>{account.id.slice(suffix)}</span></> : account.id}
      </span>
      <div className="team-state">
        <span className="team-status"><Icon size={14} aria-hidden="true" />{label}</span>
        {children && started !== null && <span className="team-since">Since {formatEuropeanDate(started)}</span>}
      </div>
      {children}
    </li>
  )
}

function ProfileCard({ profile, online, accounts, search }) {
  const matches = account => Number(account.id.toLowerCase().includes(search))
  const preview = search && accounts.length > 5
    ? [...accounts].sort((a, b) => matches(b) - matches(a)).slice(0, 5)
    : accounts.slice(0, 5)
  const bio = profile.bio?.trim()
  const lastSeen = !online && profile.last_seen && formatEuropeanDateTime(profile.last_seen, '')

  return (
    <article className="team-member">
      {profile.banner_image_url && (
        <img
          className="team-cover"
          src={profile.banner_image_url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={event => { event.currentTarget.hidden = true }}
        />
      )}
      <div className="team-member-info">
        <MemberIdentity profile={profile} />
        {bio && <p className="team-bio">{bio}</p>}
        {lastSeen && <p className="team-seen">Last seen {lastSeen}</p>}
      </div>
      {preview.length > 0 && (
        <ul className="team-accounts" aria-label="Game accounts">
          {preview.map(account => <TeamAccount key={account.id} account={account} />)}
          {accounts.length > preview.length && <li className="team-more">+{accounts.length - preview.length} more</li>}
        </ul>
      )}
      <Link
        className="team-dm"
        to={`/messages?to=${profile.id}`}
        aria-label={`Direct message ${displayProfileName(profile)}`}
      >
        <MessageSquare size={17} aria-hidden="true" />
        <span>DM</span>
      </Link>
    </article>
  )
}

export default ProfileCard
