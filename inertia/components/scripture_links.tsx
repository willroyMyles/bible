import { useState } from 'react'
import { scriptureParts } from '../../shared/scripture_links.js'
import ReferenceModal, { referenceHref } from './reference_modal'

export default function ScriptureLinks({ text, valid }: { text: string; valid: string[] }) {
  const [reference, setReference] = useState('')
  return (
    <>
      {scriptureParts(text).map((part, i) =>
        i % 2 && valid.includes(part) ? (
          <a
            key={i}
            className="il"
            href={referenceHref(part)}
            aria-haspopup="dialog"
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
              e.preventDefault()
              setReference(part)
            }}
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
      {reference && <ReferenceModal reference={reference} onClose={() => setReference('')} />}
    </>
  )
}
