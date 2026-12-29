import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import IntelDialog from './IntelDialog.jsx'
import { useIntel } from '../context/useIntel.js'

function formatKillDate(value) {
  if (!value) return 'Unknown time'

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function KillLogModal({ open, onClose, player }) {
  const { fetchPlayerKillLog } = useIntel()
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const clanKillTotals = useMemo(() => {
    const totalsByClan = entries.reduce((totals, entry) => {
      const clanTag = entry.clanTag || entry.profileClanTag

      if (!clanTag) {
        return totals
      }

      totals.set(clanTag, (totals.get(clanTag) ?? 0) + 1)
      return totals
    }, new Map())

    return [...totalsByClan.entries()]
      .map(([clanTag, killCount]) => ({ clanTag, killCount }))
      .sort((first, second) => second.killCount - first.killCount || first.clanTag.localeCompare(second.clanTag))
  }, [entries])

  useEffect(() => {
    if (!open || !player?.id) return undefined

    let active = true

    fetchPlayerKillLog(player.id)
      .then((nextEntries) => {
        if (active) setEntries(nextEntries)
      })
      .catch((logError) => {
        if (active) setError(logError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchPlayerKillLog, open, player?.id])

  if (!open || !player) return null

  const killCount = player.killCount ?? entries.length
  const latestLogger = entries[0]?.displayName || player.lastKillDisplayName

  return (
    <IntelDialog title="Kill history" onClose={onClose}>
      <div className="intel-scroll">
        <div className="intel-identity">
          <h3>
            {player.clan && <span>[{player.clan}] </span>}
            {player.name}
          </h3>
          <span className="text-[var(--gold)]">{killCount} {killCount === 1 ? 'kill' : 'kills'}</span>
        </div>
        {latestLogger && <p className="mt-1 wrap-anywhere text-[var(--muted)]">Last logged by {latestLogger}</p>}

        {loading ? (
          <p role="status" className="flex items-center gap-2 py-6">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />Loading log…
          </p>
        ) : error ? (
          <p role="alert" className="pt-4 text-red-200">{error}</p>
        ) : entries.length ? (
          <>
            <h3 className="intel-label mt-6">Latest first · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}</h3>
            <ol className="intel-log">
              {entries.map(entry => {
                const clan = entry.clanTag || entry.profileClanTag
                return (
                  <li key={entry.killId}>
                    <div>
                      {clan && <span className="text-[var(--muted)]">[{clan}] </span>}
                      {entry.displayName || 'Operator'}
                      <p className="mt-1 text-xs text-[var(--muted)]">{formatKillDate(entry.loggedAt)}</p>
                    </div>
                    <span>{entry.userKillTotal} total</span>
                  </li>
                )
              })}
            </ol>

            {clanKillTotals.length > 0 && (
              <>
                <h3 className="intel-label mt-6">Clan scoreboard</h3>
                <ol className="intel-log">
                  {clanKillTotals.map(({ clanTag, killCount }, index) => (
                    <li key={clanTag}>
                      <div><span className="mr-3 text-[var(--muted)]">{index + 1}</span>{clanTag}</div>
                      <span>{killCount} {killCount === 1 ? 'kill' : 'kills'}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </>
        ) : (
          <p className="pt-4 text-[var(--muted)]">No kills logged yet.</p>
        )}
      </div>
    </IntelDialog>
  )
}

export default KillLogModal
