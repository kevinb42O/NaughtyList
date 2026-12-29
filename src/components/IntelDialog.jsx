import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef } from 'react'

function IntelDialog({ title, onClose, busy, children, dialogRef, height }) {
  const titleId = useId()
  const ref = useRef(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    window.dispatchEvent(new Event('modal-open'))
    return () => {
      dialog.close()
      window.dispatchEvent(new Event('modal-close'))
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="intel-dialog"
      aria-labelledby={titleId}
      style={{ height: height ?? undefined }}
      onCancel={event => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div ref={dialogRef} className="intel-window">
        <header>
          <h2 id={titleId}>{title}</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export default IntelDialog
