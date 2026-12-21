import { useOffline } from '~/hooks/use_offline'
import { translations, type Translation } from '../../shared/reader_study.js'

export default function TranslationPicker({
  value,
  onChange,
  externalUrl,
  chapterLabel,
  onShowBooks,
}: {
  value: Translation | 'esv'
  onChange: (code: Translation | 'esv') => void
  externalUrl?: string
  chapterLabel: string
  onShowBooks: () => void
}) {
  const offline = useOffline()
  return (
    <div className="study-version">
      <div className="study-version__label">
        <label className="sr-only" htmlFor="reader-translation">
          Translation
        </label>
        <button
          className="reader-location"
          type="button"
          aria-controls="bible-books-list"
          onClick={onShowBooks}
          title="Show current chapter in books"
        >
          {chapterLabel} · {value.toUpperCase()} <span aria-hidden="true">⌄</span>
        </button>
        {!offline && externalUrl && (
          <a
            className="il"
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Read this passage in the English Standard Version on ESV.org (new tab)"
          >
            ESV ↗
          </a>
        )}
      </div>
      <select
        id="reader-translation"
        value={value}
        onChange={(event) => onChange(event.target.value as Translation | 'esv')}
      >
        {translations.map((t) => (
          <option key={t.code} value={t.code}>
            {t.code.toUpperCase()} · {t.name}
          </option>
        ))}
        {((!offline && !externalUrl) || value === 'esv') && (
          <option value="esv">ESV · English Standard Version (online)</option>
        )}
      </select>
    </div>
  )
}
