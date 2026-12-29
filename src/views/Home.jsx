import { GripVertical, Plus, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useMemo, useState } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import AddPlayerModal from '../components/AddPlayerModal.jsx'
import { DailyOpsModal, DailyOpsSummary } from '../components/DailyCheckInPanel.jsx'
import KillLogModal from '../components/KillLogModal.jsx'
import PlayerRow from '../components/PlayerRow.jsx'
import { useIntel } from '../context/useIntel.js'
import { comparePlayersByPriority } from '../utils/threat.js'
import './Home.css'

const threatFilters = [
  ['all', 'All'],
  ['hostile', 'KOS'],
  ['caution', 'Caution'],
  ['friendly', 'Friendly'],
]

function SortablePlayerRow({ player, ...props }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: player.id })
  const dragHandle = (
    <button
      type="button"
      {...listeners}
      {...attributes}
      className="intel-drag"
      aria-label={`Reorder ${player.name}`}
    >
      <GripVertical size={18} aria-hidden="true" />
    </button>
  )

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? .65 : 1 }}
    >
      <PlayerRow player={player} dragHandle={dragHandle} {...props} />
    </div>
  )
}

function IntelBoard({ initialQuery, openAddModal }) {
  const { players, loading, error, isAdmin, isAuthenticated, registerPlayerKill, reorderPlayers } = useIntel()
  const [query, setQuery] = useState(initialQuery)
  const [threatFilter, setThreatFilter] = useState('all')
  const [orderError, setOrderError] = useState('')
  const [killFeedbackByPlayer, setKillFeedbackByPlayer] = useState({})
  const [killLogPlayer, setKillLogPlayer] = useState(null)
  const isFiltering = query.trim() !== '' || threatFilter !== 'all'

  const filteredPlayers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return players
      .filter((player) => {
        const matchesQuery =
          !normalizedQuery ||
          player.name.toLowerCase().includes(normalizedQuery) ||
          player.clan.toLowerCase().includes(normalizedQuery) ||
          player.notes.toLowerCase().includes(normalizedQuery)
        const matchesThreat = threatFilter === 'all' || player.threatLevel === threatFilter
        return matchesQuery && matchesThreat
      })
      .sort(isFiltering ? comparePlayersByPriority : (a, b) => a.sortOrder - b.sortOrder)
  }, [players, query, threatFilter, isFiltering])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
  )

  function handleDragEnd(event) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = filteredPlayers.findIndex(player => player.id === active.id)
    const newIndex = filteredPlayers.findIndex(player => player.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return

    const ids = filteredPlayers.map(player => player.id)
    setOrderError('')
    reorderPlayers(arrayMove(ids, oldIndex, newIndex)).catch(() => setOrderError('Could not save this order.'))
  }

  async function handleRegisterKill(player) {
    if (!isAuthenticated || killFeedbackByPlayer[player.id]?.pending) return

    const setFeedback = feedback => {
      setKillFeedbackByPlayer(current => ({ ...current, [player.id]: feedback }))
    }

    setFeedback({ pending: true })
    try {
      const result = await registerPlayerKill(player.id)
      setFeedback(!result.accepted && !result.cooldown_ends_at ? { message: result.reason } : null)
    } catch (killError) {
      setFeedback({ message: killError.message, tone: 'error' })
    }
  }

  const canReorder = isAdmin && !isFiltering
  const Player = canReorder ? SortablePlayerRow : PlayerRow
  const rows = filteredPlayers.map((player, index) => {
    const feedback = killFeedbackByPlayer[player.id]

    return (
      <Player
        key={player.id}
        player={player}
        number={index + 1}
        onLogKill={isAuthenticated ? handleRegisterKill : undefined}
        onOpenKillLog={setKillLogPlayer}
        killPending={feedback?.pending}
        killMessage={feedback?.message}
        killTone={feedback?.tone}
      />
    )
  })

  return (
    <section className="intel-board" aria-label="Operators">
      <div className="intel-toolbar">
        <label className="intel-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search intel"
            title="Search operator, clan or note"
            aria-label="Search operator, clan or note"
            autoComplete="off"
          />
        </label>
        <div className="intel-filters" role="group" aria-label="Threat level">
          {threatFilters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={threatFilter === value}
              data-threat={value}
              onClick={() => setThreatFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={openAddModal} className="intel-add" aria-haspopup="dialog">
          <Plus size={17} aria-hidden="true" />New Intel
        </button>
      </div>

      <div className="intel-list-header">
        <h2>Operators <span>{filteredPlayers.length}</span></h2>
        {canReorder && <span>Drag to reorder</span>}
      </div>

      {orderError && <p className="text-red-300" role="alert">{orderError}</p>}
      {rows.length ? (
        <div className="intel-list">
          {canReorder ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={filteredPlayers.map(player => player.id)} strategy={verticalListSortingStrategy}>
                {rows}
              </SortableContext>
            </DndContext>
          ) : rows}
        </div>
      ) : (
        <p className="intel-empty" role="status">
          {loading ? 'Loading operators…' : error ? 'Could not load operators.' : isFiltering
            ? 'No operators match your search or filter.'
            : 'No operators yet. Use New Intel to add the first one.'}
        </p>
      )}

      <KillLogModal
        key={killLogPlayer?.id ?? 'closed'}
        open={Boolean(killLogPlayer)}
        onClose={() => setKillLogPlayer(null)}
        player={killLogPlayer}
      />
    </section>
  )
}

function Home() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [dailyOpsOpen, setDailyOpsOpen] = useState(false)
  const [addModalOpen, setAddModalOpen] = useState(false)
  const isAddRouteOpen = searchParams.get('add') === '1'
  const searchQuery = searchParams.get('q') ?? ''

  function closeAddModal() {
    setAddModalOpen(false)
    if (isAddRouteOpen) {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('add')
      setSearchParams(nextParams, { replace: true })
    }
  }

  return (
    <div className="home-page">
      <div className="home-banner">
        <div className="home-art">
          <img
            src="/operators/squad-1086.webp"
            srcSet="/operators/squad-1086.webp 1086w, /operators/squad-2172.webp 2172w"
            sizes="(max-width: 600px) 540px, (max-width: 1152px) 100vw, 1088px"
            alt=""
            width="2172"
            height="724"
            decoding="async"
            fetchPriority="high"
          />
          <h1>Most <span aria-hidden="true" className="home-mark" /><br />Wanted</h1>
        </div>
        <DailyOpsSummary onOpen={() => setDailyOpsOpen(true)} />
      </div>

      <IntelBoard key={searchQuery} initialQuery={searchQuery} openAddModal={() => setAddModalOpen(true)} />
      <AddPlayerModal open={addModalOpen || isAddRouteOpen} onClose={closeAddModal} />
      <DailyOpsModal open={dailyOpsOpen} onClose={() => setDailyOpsOpen(false)} />
    </div>
  )
}

export default Home
