import { LogIn, Save } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIntel } from '../context/useIntel.js'
import { b21Tags, threatLevels } from '../data/mockPlayers.js'
import { useMobileModalFocusScroll } from '../utils/mobileForm.js'
import { useModalViewportHeight } from '../utils/mobileViewport.js'
import IntelDialog from './IntelDialog.jsx'

const defaultForm = {
  name: '',
  clan: '',
  threatLevel: 'hostile',
  trustScore: 50,
  tags: [],
  evidenceUrl: '',
  notes: '',
}

function AddPlayerModal({ open, onClose }) {
  const { addPlayer, clans, isAuthenticated } = useIntel()
  const dialogRef = useRef(null)
  const contentRef = useRef(null)
  const [form, setForm] = useState(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useMobileModalFocusScroll({ open, dialogRef, scrollRef: contentRef })
  const vpHeight = useModalViewportHeight()

  if (!open) return null

  function updateField(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }))
  }

  function toggleTag(tag) {
    setForm((currentForm) => ({
      ...currentForm,
      tags: currentForm.tags.includes(tag)
        ? currentForm.tags.filter((currentTag) => currentTag !== tag)
        : [...currentForm.tags, tag],
    }))
  }

  function resetAndClose() {
    if (saving) return
    setError('')
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!form.name.trim()) {
      setError('Operator name is required.')
      return
    }

    setSaving(true)

    try {
      await addPlayer({
        ...form,
        name: form.name.trim(),
        clan: form.clan.trim(),
        trustScore: Number(form.trustScore),
        evidenceUrl: form.evidenceUrl.trim(),
        notes: form.notes.trim(),
      })
      setForm(defaultForm)
      onClose()
    } catch (addError) {
      setError(addError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <IntelDialog title="New Intel" onClose={resetAndClose} busy={saving} dialogRef={dialogRef} height={vpHeight}>
      {!isAuthenticated ? (
        <div className="intel-scroll">
          <Link to="/auth" onClick={onClose} className="intel-add w-full">
            <LogIn size={17} aria-hidden="true" />
            Log in to add intel
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="intel-scroll grid gap-4" ref={contentRef}>
            <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3">
              <div>
                <label htmlFor="modal-player-name" className="intel-label">Player name</label>
                <input
                  id="modal-player-name"
                  value={form.name}
                  onChange={event => updateField('name', event.target.value)}
                  className="field"
                  placeholder="Gamer tag"
                  autoComplete="off"
                  required
                />
              </div>
              <div>
                <label htmlFor="modal-clan-name" className="intel-label">Clan tag</label>
                <input
                  id="modal-clan-name"
                  list="modal-known-clans"
                  value={form.clan}
                  onChange={event => updateField('clan', event.target.value)}
                  className="field"
                  placeholder="Clan"
                  autoComplete="off"
                />
                <datalist id="modal-known-clans">
                  {clans.map(clan => <option key={clan.id} value={clan.name} />)}
                </datalist>
              </div>
            </div>

            <fieldset>
              <legend className="intel-label">Threat level</legend>
              <div className="grid grid-cols-3 gap-2">
                {threatLevels.map(level => (
                  <label key={level.id} className="intel-option" data-threat={level.id}>
                    <input
                      type="radio"
                      name="threatLevel"
                      value={level.id}
                      checked={form.threatLevel === level.id}
                      onChange={event => updateField('threatLevel', event.target.value)}
                      className="sr-only"
                    />
                    {level.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="modal-trust-score" className="intel-label">
                Trust score <output className="float-right text-white">{form.trustScore}</output>
              </label>
              <input
                id="modal-trust-score"
                type="range"
                min="1"
                max="100"
                value={form.trustScore}
                onChange={event => updateField('trustScore', event.target.value)}
                className="block h-5 w-full accent-[var(--gold)]"
              />
            </div>

            <fieldset>
              <legend className="intel-label">B21 tags</legend>
              <div className="flex flex-wrap gap-2">
                {b21Tags.map(tag => (
                  <label key={tag} className="intel-option">
                    <input
                      type="checkbox"
                      checked={form.tags.includes(tag)}
                      onChange={() => toggleTag(tag)}
                      className="sr-only"
                    />
                    {tag}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="modal-evidence-url" className="intel-label">Evidence clip</label>
              <input
                id="modal-evidence-url"
                type="url"
                value={form.evidenceUrl}
                onChange={event => updateField('evidenceUrl', event.target.value)}
                className="field"
                placeholder="https://"
              />
            </div>

            <div>
              <label htmlFor="modal-notes" className="intel-label">Death comms / Notes</label>
              <textarea
                id="modal-notes"
                value={form.notes}
                onChange={event => updateField('notes', event.target.value)}
                className="field block resize-y"
                rows={2}
              />
            </div>
          </div>

          <div className="shrink-0 border-t border-white/10 px-4 py-3 sm:px-6">
            {error && <p role="alert" className="mb-3 text-red-200">{error}</p>}
            <button type="submit" disabled={saving || !form.name.trim()} className="intel-add w-full disabled:opacity-50">
              <Save size={17} aria-hidden="true" />
              {saving ? 'Saving…' : 'Save Intel'}
            </button>
          </div>
        </form>
      )}
    </IntelDialog>
  )
}

export default AddPlayerModal
