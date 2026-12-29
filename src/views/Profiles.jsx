import { LogIn, Pencil, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ProfileCard, { TeamBanner } from '../components/ProfileCard.jsx'
import { useIntel } from '../context/useIntel.js'
import { profileGameAccounts } from '../utils/gameAccounts.js'
import { displayProfileName, isProfileOnline } from '../utils/profiles.js'
import { useShadowbanClock } from '../utils/useShadowbanClock.js'
import './Team.css'

function matchesSearch({ profile, name, accounts }, search) {
  const fields = [name, profile.bio, profile.clan_tag, ...(profile.activision_ids ?? [])]
  return fields.some(field => field?.toLowerCase().includes(search)) ||
    accounts.some(account => account.id.toLowerCase().includes(search))
}

function Profiles() {
  const { isAuthenticated, profiles, onlineUserIds, loading, error } = useIntel()
  const [query, setQuery] = useState('')
  const accounts = useMemo(() => profiles.flatMap(profile => profile.game_accounts ?? []), [profiles])
  const now = useShadowbanClock(accounts)
  const members = useMemo(() => profiles.map(profile => ({
    profile,
    name: displayProfileName(profile),
    accounts: profileGameAccounts(profile, now),
  })).sort((a, b) => a.name.localeCompare(b.name)), [profiles, now])

  const search = query.trim().toLowerCase()
  const groups = [
    { title: 'Online', online: true, members: [] },
    { title: 'Offline', online: false, members: [] },
  ]

  for (const member of members) {
    if (search && !matchesSearch(member, search)) continue
    const group = isProfileOnline(member.profile, onlineUserIds) ? groups[0] : groups[1]
    group.members.push(member)
  }

  return (
    <div className="team-page">
      <TeamBanner>
        <h1>Team <span className="team-mark" aria-hidden="true" /></h1>
      </TeamBanner>

      <div className="team-toolbar">
        <label className="team-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search team"
            aria-label="Search by name, bio, clan or Activision ID"
            title="Search by name, bio, clan or Activision ID"
            autoComplete="off"
          />
        </label>
        {isAuthenticated ? (
          <Link className="team-action" to="/profile">
            <Pencil size={16} aria-hidden="true" /> Edit profile
          </Link>
        ) : (
          <Link className="team-action" to="/auth">
            <LogIn size={17} aria-hidden="true" /> Log in
          </Link>
        )}
      </div>

      {groups.map(group => group.members.length > 0 && (
        <section key={group.title} className="team-group" data-online={group.online}>
          <h2 className="team-heading">{group.title} <span>{group.members.length}</span></h2>
          <div className="team-list">
            {group.members.map(({ profile, accounts }) => (
              <ProfileCard key={profile.id} profile={profile} accounts={accounts} online={group.online} search={search} />
            ))}
          </div>
        </section>
      ))}

      {groups.every(group => !group.members.length) && (
        <p className="team-empty" role="status">
          {loading ? 'Loading team…' : error && !profiles.length ? 'Could not load the team. Try reloading the page.'
            : search ? 'No team members match your search.' : 'No team members yet.'}
        </p>
      )}
    </div>
  )
}

export default Profiles
