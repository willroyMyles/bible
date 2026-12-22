import { useOffline } from '~/hooks/use_offline'
import { translations, type Translation } from '../../shared/reader_study.js'

export default function TranslationPicker({
  value,
  onChange,
  esvEnabled,
}: {
  value: Translation | 'esv'
  onChange: (code: Translation | 'esv') => void
  esvEnabled?: boolean
}) {
  const offline = useOffline()
  return (
    <div className="study-version">
      <label className="sr-only" htmlFor="reader-translation">
        Translation
      </label>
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
        {((!offline && esvEnabled) || value === 'esv') && (
          <option value="esv">ESV · English Standard Version (online)</option>
        )}
      </select>
    </div>
  )
}
