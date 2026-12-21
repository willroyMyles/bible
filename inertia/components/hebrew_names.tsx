import { Link } from '@adonisjs/inertia/react'
import type { HebrewName } from '../../shared/hebrew_names'

export function HebrewNames({ forms, note }: { forms: HebrewName[]; note?: string }) {
  const uncertain = /\b(uncertain|unknown)\b/i.test(note ?? '')
  if (!forms.length) return <span className="names-meta">No Hebrew match</span>
  return (
    <>
      {forms.map(({ id, spelling, transliteration, meaning, greekId }) => (
        <div className="names-hebrew" key={id}>
          <div className="names-hebrew__form">
            <bdi lang="he" dir="rtl">
              {spelling}
            </bdi>
            {transliteration && <span>{transliteration}</span>}
          </div>
          {meaning ? (
            <span>
              {uncertain && <span className="names-meta">Possibly </span>}
              {meaning}
            </span>
          ) : (
            <span className="names-meta">Meaning unavailable</span>
          )}
          <span className="names-detail">
            <Link className="il" href={`/concordance?id=${id}`}>
              Strong’s {id}
            </Link>
            {greekId && (
              <>
                {' '}
                ·{' '}
                <Link className="il" href={`/concordance?id=${greekId}`}>
                  Greek {greekId}
                </Link>
              </>
            )}
          </span>
        </div>
      ))}
    </>
  )
}

export function HebrewSource() {
  return (
    <>
      Hebrew spellings and suggested meanings come from{' '}
      <a className="il" href="/licenses/stepbible.txt" target="_blank" rel="noreferrer">
        STEPBible
      </a>{' '}
      and{' '}
      <a className="il" href="/licenses/strongs-sources.txt" target="_blank" rel="noreferrer">
        Strong’s
      </a>
      . A Hebrew spelling can also represent a name from another language.
    </>
  )
}
