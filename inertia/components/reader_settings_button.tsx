import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import ReaderSettings from './reader_settings'
import { useStudy } from '~/hooks/use_study'
import '../css/study.css'

function SettingsModal({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { data, ready, saving, error } = useStudy()

  useEffect(() => {
    const element = dialog.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      id="reading-settings-dialog"
      className="reader-settings-modal"
      aria-labelledby="reading-settings-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="study-workspace reader-settings-modal__panel">
        <header className="reader-settings-modal__header">
          <h2 id="reading-settings-title">Reading settings</h2>
          <button
            type="button"
            className="iconbtn"
            aria-label="Close reading settings"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="reader-settings-modal__body">
          {error && (
            <p className="study-error" role="alert">
              {error}
            </p>
          )}
          <fieldset className="study-fieldset" disabled={!ready}>
            <ReaderSettings preferences={data.preferences} />
          </fieldset>
        </div>
        <footer className="reader-settings-modal__footer" role="status">
          {error
            ? 'Changes could not be saved.'
            : !ready
              ? 'Opening reading settings…'
              : saving
                ? 'Saving settings…'
                : 'Settings save automatically in this browser.'}
        </footer>
      </div>
    </dialog>
  )
}

export default function ReaderSettingsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className="iconbtn"
        aria-label="Reading settings"
        title="Reading settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'reading-settings-dialog' : undefined}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
      </button>
      {open && <SettingsModal onClose={() => setOpen(false)} />}
    </>
  )
}
