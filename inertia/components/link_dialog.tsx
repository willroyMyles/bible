import { useModal } from '~/hooks/use_modal'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link2, Plus, X } from 'lucide-react'
import { Link } from '@adonisjs/inertia/react'
import { newStudyId, updateStudy, useStudy } from '~/hooks/use_study'
import { linkLibrary, chainTitle, resolveLink } from '~/lib/study_links'
import { editChain, type LinkTarget } from '../../shared/study_links.js'
import '../css/links.css'

export function LinkDialog({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const { dialog } = useModal(onClose)
  return createPortal(
    <dialog
      className="link-dialog"
      ref={dialog}
      aria-label={title}
      onCancel={onClose}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="chain-toolbar">
        <h2>{title}</h2>
        <button
          type="button"
          className="app-icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>,
    document.body
  )
}

export function addLink(target: LinkTarget, chainId?: string, after: string | null = null) {
  const id = chainId ?? newStudyId()
  const link = { id: newStudyId(), target, reflection: '' }
  const updatedAt = new Date().toISOString()
  return updateStudy((data) =>
    editChain(
      data,
      id,
      chainId ? { type: 'insert', after, link } : { type: 'start', link },
      updatedAt
    )
  ).then((saved) => (saved ? { id, linkId: link.id } : null))
}

function ChooseChain({
  target,
  onClose,
  onNavigate,
}: {
  target: LinkTarget
  onClose: () => void
  onNavigate?: () => void
}) {
  const { data, ready, error } = useStudy()
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(false)
  const library = linkLibrary(data)
  const item = resolveLink(target, library)
  async function save(id?: string, after?: string) {
    setBusy(true)
    if (await addLink(target, id, after)) setAdded(true)
    setBusy(false)
  }
  return (
    <LinkDialog title={added ? 'Added to Links' : 'Add to chain'} onClose={onClose}>
      <p className="chain-summary">{item.title}</p>
      {error && <p role="alert">{error}</p>}
      <div className="link-results">
        {!added && (
          <button type="button" disabled={busy || !ready} onClick={() => void save()}>
            <Plus size={16} />
            Start a new chain
          </button>
        )}
        {data.chains
          .filter((chain) => chain.links.length)
          .map((chain) => {
            const match = chain.links.find(
              (l) =>
                l.target.kind === target.kind &&
                (l.target.kind === 'Cross-reference'
                  ? l.target.title === item.title
                  : l.target.href === target.href)
            )
            const head = chainTitle(chain, library)
            return match ? (
              <Link
                key={chain.id}
                href={'/links?' + new URLSearchParams({ chain: chain.id, link: match.id })}
                onClick={() => {
                  onClose()
                  onNavigate?.()
                }}
              >
                <Link2 size={16} />
                <span>
                  <small>View chain · {chain.links.length}</small>
                  <strong>{head}</strong>
                </span>
              </Link>
            ) : (
              !added && (
                <button
                  type="button"
                  key={chain.id}
                  disabled={busy}
                  onClick={() => void save(chain.id, chain.links.at(-1)!.id)}
                >
                  <Plus size={16} />
                  <span>
                    <small>Add to end · {chain.links.length}</small>
                    <strong>{head}</strong>
                  </span>
                </button>
              )
            )
          })}
      </div>
    </LinkDialog>
  )
}

export default function AddToChain({
  target,
  onNavigate,
}: {
  target: LinkTarget
  onNavigate?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="chain-action" onClick={() => setOpen(true)}>
        <Link2 size={15} />
        Add to chain
      </button>
      {open && (
        <ChooseChain target={target} onClose={() => setOpen(false)} onNavigate={onNavigate} />
      )}
    </>
  )
}
