import { useEffect, useState } from 'react'
import { Clock3, Crosshair, ExternalLink, History, ShieldCheck, Target, TriangleAlert } from 'lucide-react'
import { getThreatStyle } from '../utils/threat.js'

const threatIcons = { hostile: Target, caution: TriangleAlert, friendly: ShieldCheck }

const killCooldownMs = 10 * 60 * 1000

function KillButton({ player, pending, onLogKill }) {
  const [now, setNow] = useState(Date.now)
  const end = Date.parse(player.myKillCooldownEndsAt)
  const active = end > now

  useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active])

  const seconds = active ? Math.ceil((end - now) / 1000) : 0
  const label = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const progress = Math.max(0, 1 - (end - now) / killCooldownMs)

  return (
    <button
      type="button"
      className="intel-kill"
      onClick={() => onLogKill(player)}
      disabled={pending || active}
      aria-label={active ? `Kill cooldown, ${label}` : `Log kill for ${player.name}`}
    >
      {active ? (
        <>
          <Clock3 size={15} aria-hidden="true" />
          {label}
          <span className="intel-cooldown" style={{ transform: `scaleX(${progress})` }} />
        </>
      ) : (
        <>
          <Crosshair size={15} aria-hidden="true" />
          {pending ? 'Logging…' : 'Log Kill'}
        </>
      )}
    </button>
  )
}

function PlayerRow({
  player,
  dragHandle,
  number,
  onLogKill,
  onOpenKillLog,
  killPending,
  killMessage,
  killTone,
}) {
  const { label } = getThreatStyle(player.threatLevel)
  const ThreatIcon = threatIcons[player.threatLevel] ?? TriangleAlert
  const lastClan = player.lastKillClanTag || player.lastKillProfileClanTag
  const hasLogger = Boolean(player.lastKillAt || player.lastKillUserId)
  const tags = player.tags.filter(tag => tag.toLowerCase() !== label.toLowerCase())
  const kills = player.killCount ?? 0

  return (
    <article className="intel-row" data-threat={player.threatLevel}>
      <div className="intel-rank">
        {dragHandle}
        <span>{String(number).padStart(2, '0')}</span>
      </div>
      <div className="intel-identity">
        <h3>
          {player.clan && <span>[{player.clan}] </span>}
          {player.name}
        </h3>
        <span className="intel-threat"><ThreatIcon size={15} aria-hidden="true" />{label}</span>
      </div>

      <div className="intel-info">
        {player.notes && <p className="intel-note">{player.notes}</p>}
        {(player.evidenceUrl || tags.length > 0 || hasLogger) && (
          <div className="intel-meta">
            {player.evidenceUrl && (
              <a href={player.evidenceUrl} target="_blank" rel="noreferrer">
                <ExternalLink size={13} aria-hidden="true" />Clip
              </a>
            )}
            {tags.length > 0 && <span className="intel-tags">{tags.join(' · ')}</span>}
            {hasLogger && (
              <span>
                Logged by <strong>{lastClan && `[${lastClan}] `}{player.lastKillDisplayName || 'Operator'}</strong>
                {' · '}{player.lastKillUserTotal ?? 0} total
              </span>
            )}
          </div>
        )}
        {killMessage && <p role="status" className={killTone === 'error' ? 'text-red-300' : 'text-amber-200'}>{killMessage}</p>}
      </div>

      <div className="intel-actions">
        <button
          type="button"
          className="intel-history"
          onClick={() => onOpenKillLog(player)}
          aria-label={`Kill history for ${player.name}, ${kills} kills`}
          aria-haspopup="dialog"
          title="Kill history"
        >
          <History size={16} aria-hidden="true" />
          {kills} {kills === 1 ? 'kill' : 'kills'}
        </button>
        {onLogKill && (
          <KillButton
            key={player.myKillCooldownEndsAt}
            player={player}
            pending={killPending}
            onLogKill={onLogKill}
          />
        )}
      </div>
    </article>
  )
}

export default PlayerRow
