import { readerPanelTabs } from '../../shared/reader_study.js'
import { updateStudy, useStudy } from '~/hooks/use_study'

export default function ReaderPanelSettings() {
  const { data, ready, saving, error } = useStudy()
  const hidden = data.preferences.hiddenTabs ?? []
  return (
    <section className="section" aria-labelledby="reader-panel-title">
      <div className="section__header">
        <h2 className="section__title" id="reader-panel-title">
          Reader study tabs
        </h2>
        <p className="section__description">
          Choose which tabs appear in the reader’s right panel. Removing a tab keeps your saved
          notes and annotations.
        </p>
      </div>
      <fieldset className="section__body reader-panel-settings" disabled={!ready}>
        <legend className="sr-only">Visible study tabs</legend>
        {readerPanelTabs.map(({ id, label }) => (
          <label className="devotional-checkbox" key={id}>
            <input
              type="checkbox"
              checked={!hidden.includes(id)}
              onChange={(event) => {
                const visible = event.target.checked
                void updateStudy((current) => ({
                  ...current,
                  preferences: {
                    ...current.preferences,
                    hiddenTabs: visible
                      ? (current.preferences.hiddenTabs ?? []).filter((tab) => tab !== id)
                      : [...new Set([...(current.preferences.hiddenTabs ?? []), id])],
                  },
                }))
              }}
            />
            {label}
          </label>
        ))}
        <p className="section__description" role="status">
          {saving ? 'Saving…' : 'Saved in this browser.'}
        </p>
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </section>
  )
}
