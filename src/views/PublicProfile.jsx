import { ArrowLeft, Check, Copy, MessageSquare, Pencil } from 'lucide-react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MemberIdentity, TeamAccount, TeamBanner } from '../components/ProfileCard.jsx'
import { useIntel } from '../context/useIntel.js'
import { formatEuropeanDate, formatEuropeanDateTime } from '../utils/dates.js'
import { levelProgress } from '../utils/gamification.js'
import { profileGameAccounts } from '../utils/gameAccounts.js'
import { isProfileOnline } from '../utils/profiles.js'
import { profileLongestLoginStreak } from '../utils/streaks.js'
import { useShadowbanClock } from '../utils/useShadowbanClock.js'
import './Team.css'

function CopyAccount({ id }) {
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!feedback) return
    const timeout = window.setTimeout(() => setFeedback(''), 2000)
    return () => window.clearTimeout(timeout)
  }, [feedback])

  async function copy() {
    try {
      await navigator.clipboard.writeText(id)
      setFeedback('Copied')
    } catch {
      setFeedback('Copy failed')
    }
  }

  return (
    <button type="button" className="team-copy" onClick={copy} aria-label={`Copy Activision ID ${id}`} title={feedback || 'Copy ID'}>
      {feedback === 'Copied' ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
      <span role="status">{feedback || 'Copy'}</span>
    </button>
  )
}

function PublicProfile() {
  const { profileId } = useParams()
  const { isAuthenticated, loading, error, onlineUserIds, profiles, user } = useIntel()
  const profile = profiles.find(member => member.id === profileId)
  const now = useShadowbanClock(profile?.game_accounts)
  const back = <Link className="team-back" to="/profiles"><ArrowLeft size={17} aria-hidden="true" /> Back to Team</Link>

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [profileId])

  if (!profile) {
    return (
      <div className="team-page">
        {back}
        <p className="team-empty" role="status">
          {loading ? 'Loading profile…' : error ? 'Could not load this profile. Try reloading the page.' : 'Profile not found.'}
        </p>
      </div>
    )
  }

  const online = isProfileOnline(profile, onlineUserIds)
  const accounts = profileGameAccounts(profile, now)
  const bio = profile.bio?.trim()
  const { level, progressPercent, neededForNext } = levelProgress(profile)
  const best = profileLongestLoginStreak(profile)

  return (
    <div className="team-page team-detail">
      <div className="team-detail-nav">
        {back}
        {user?.id === profile.id ? (
          <Link className="team-action" to="/profile">
            <Pencil size={16} aria-hidden="true" /> Edit profile
          </Link>
        ) : isAuthenticated && (
          <Link className="team-action" to={`/messages?to=${profile.id}`}>
            <MessageSquare size={17} aria-hidden="true" /> Message
          </Link>
        )}
      </div>

      <TeamBanner cover={profile.banner_image_url}>
        <MemberIdentity profile={profile} detail online={online} />
      </TeamBanner>
      {bio && <p className="team-bio">{bio}</p>}

      <div className="team-detail-body">
        <section>
          <h2 className="team-heading">Game accounts <span>{accounts.length}</span></h2>
          {accounts.length ? (
            <ul className="team-accounts team-list">
              {accounts.map(account => (
                <TeamAccount key={account.id} account={account}>
                  <CopyAccount id={account.id} />
                </TeamAccount>
              ))}
            </ul>
          ) : <p className="team-empty">No linked accounts yet.</p>}
        </section>

        <section>
          <h2 className="team-heading">Profile</h2>
          <div className="team-list team-facts">
            <div className="team-progress">
              <span>Level {level}</span>
              <span>{neededForNext} XP to level {level + 1}</span>
              <progress max="100" value={progressPercent} aria-label="Level progress" />
            </div>
            <dl>
              <div><dt>Best streak</dt><dd>{best} {best === 1 ? 'day' : 'days'}</dd></div>
              {profile.last_seen && <div><dt>Last seen</dt><dd>{formatEuropeanDateTime(profile.last_seen)}</dd></div>}
              {profile.created_at && <div><dt>Joined</dt><dd>{formatEuropeanDate(profile.created_at)}</dd></div>}
              {profile.updated_at && <div><dt>Updated</dt><dd>{formatEuropeanDate(profile.updated_at)}</dd></div>}
            </dl>
          </div>
        </section>
      </div>
    </div>
  )
}

export default PublicProfile
