import { useContext } from 'react'
import { ReaderSession } from '~/hooks/use_update_toast'
import { useAvailableBundles } from './offline_download'
import { useOffline } from '~/hooks/use_offline'
import { ChevronDown } from 'lucide-react'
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
  const session = useContext(ReaderSession)
  const bundles = useAvailableBundles()
  return (
    <div className="study-version">
      <span aria-hidden="true">
        {value.toUpperCase()} <ChevronDown size={14} />
      </span>
      <select
        id="reader-translation"
        aria-label="Translation"
        value={value}
        onChange={(event) => onChange(event.target.value as Translation | 'esv')}
      >
        {translations
          .filter((t) => t.code === value || bundles.includes(t.code))
          .map((t) => (
            <option key={t.code} value={t.code}>
              {t.code.toUpperCase()} · {t.name}
            </option>
          ))}
        {((!offline && (esvEnabled ?? session.esvEnabled)) || value === 'esv') && (
          <option value="esv">ESV · English Standard Version (online)</option>
        )}
      </select>
    </div>
  )
}
