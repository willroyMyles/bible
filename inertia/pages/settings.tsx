import { preferencesPath } from '../../shared/offline.js'
import { useContext } from 'react'
import { ReaderSession } from '~/hooks/use_update_toast'
import { useOffline } from '~/hooks/use_offline'
import { useDownload } from '~/components/offline_download'
import { useState } from 'react'
import { formatNumber } from '../../shared/format_number.js'
import { Form, Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { ExternalLink, RefreshCw } from 'lucide-react'
import type { DevotionalSettings } from '../../shared/devotionals'
import AppLayout from '~/layouts/app'
import SettingsLayout from '~/layouts/settings'
import '~/css/devotionals.css'

const savedDate = (date: string | null) =>
  date ? new Date(date).toLocaleString() : 'Not imported yet'

export default function Settings({ settings }: { settings: DevotionalSettings }) {
  const offline = useOffline()
  const { canImport } = useContext(ReaderSession)
  const { saved } = useDownload()
  const [notice, setNotice] = useState('')
  const fields = (processing: boolean) => (
    <div className="section__body devotional-preferences">
      <div className="devotional-preferences-fields">
        <label className="field" htmlFor="page-size">
          <span className="field__label">Results per page</span>
          <select
            className="field__input"
            name="pageSize"
            id="page-size"
            defaultValue={settings.pageSize}
          >
            {[12, 24, 48].map((size) => (
              <option key={size} value={size}>
                {size} devotionals
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="preview-length">
          <span className="field__label">Preview length</span>
          <select
            className="field__input"
            name="previewLength"
            id="preview-length"
            defaultValue={settings.previewLength}
          >
            <option value="160">Short · 160 characters</option>
            <option value="240">Standard · 240 characters</option>
            <option value="360">Long · 360 characters</option>
          </select>
        </label>
      </div>
      {!offline && (
        <label className="devotional-checkbox">
          <input type="checkbox" name="showImages" defaultChecked={settings.showImages} />
          Show source images in previews
        </label>
      )}
      <div>
        <button className="btn btn--primary" type="submit" disabled={processing}>
          {processing ? 'Saving…' : 'Save display settings'}
        </button>
      </div>
    </div>
  )
  return (
    <div className="devotional-settings">
      <section className="section" aria-labelledby="source-title">
        <div className="section__header">
          <h2 className="section__title" id="source-title">
            Devotional sources
          </h2>
          <p className="section__description">
            Build a searchable library of previews, then read each article at its source.
          </p>
        </div>
        <div className="section__body">
          <div className="devotional-source-heading">
            <div>
              <h3>Impactus</h3>
              <p className="section__description">Daily devotionals for men</p>
            </div>
            <a
              className="il devotional-inline-link"
              href="https://www.impactus.org/resources/daily-devotional/"
              target="_blank"
              rel="noreferrer"
            >
              Visit source <ExternalLink size={14} />
            </a>
          </div>
          <dl className="devotional-source-facts">
            <div>
              <dt>Saved previews</dt>
              <dd>
                {formatNumber(settings.total)}
                {settings.sourceTotal !== null
                  ? ` of ${formatNumber(settings.sourceTotal)} at last import`
                  : ''}
              </dd>
            </div>
            <div>
              <dt>Last successful import</dt>
              <dd>{savedDate(settings.lastSyncedAt)}</dd>
            </div>
            <div>
              <dt>Full archive imported</dt>
              <dd>{savedDate(settings.archiveSyncedAt)}</dd>
            </div>
          </dl>
          {settings.lastError && (
            <div className="devotional-notice" role="alert">
              <strong>Last import did not finish</strong>
              <p>{settings.lastError}</p>
            </div>
          )}
          {offline ? (
            <p>Reconnect to import new previews.</p>
          ) : !canImport ? (
            <p>Library operators manage imports.</p>
          ) : settings.syncing ? (
            <div className="devotional-notice" role="status">
              <p>An import is running. Saved previews remain available.</p>
              <button className="btn btn--secondary" onClick={() => router.reload()}>
                Refresh status
              </button>
            </div>
          ) : (
            <Form route="settings.devotionals.sync">
              {({ processing }) => (
                <div className="devotional-import" aria-busy={processing}>
                  <label className="field" htmlFor="import-mode">
                    <span className="field__label">Import scope</span>
                    <select
                      className="field__input"
                      id="import-mode"
                      name="mode"
                      defaultValue={settings.total ? 'latest' : 'archive'}
                      disabled={processing}
                    >
                      <option value="latest">Latest 30 devotionals</option>
                      <option value="archive">Full devotional archive</option>
                    </select>
                  </label>
                  <button className="btn btn--primary" type="submit" disabled={processing}>
                    <RefreshCw size={15} />
                    {processing ? 'Importing previews…' : 'Import previews'}
                  </button>
                  <p className="field__hint devotional-import-hint" role="status">
                    {processing
                      ? 'Fetching and checking the source. The full archive can take a few minutes. Keep this page open.'
                      : 'Imports update existing previews without duplicates. Run a full import to refresh older articles too.'}
                  </p>
                </div>
              )}
            </Form>
          )}
          <p className="section__description">
            Titles, excerpts, dates, authors, scripture references, categories, tags, and source
            links are saved here. Full articles open on Impactus. Operators can refresh this
            library. There is no automatic schedule.
          </p>
          <Link className="il" href="/devotionals">
            Browse devotionals
          </Link>
        </div>
      </section>
      <section className="section" aria-labelledby="preview-title">
        <div className="section__header">
          <h2 className="section__title" id="preview-title">
            Preview display
          </h2>
          <p className="section__description">
            {offline
              ? 'Changes apply to your offline copy in this browser.'
              : 'Changes apply to previews in this browser.'}
          </p>
        </div>
        {offline ? (
          <form
            onSubmit={async (event) => {
              event.preventDefault()
              const values = new FormData(event.currentTarget)
              try {
                if (!saved) throw new Error()
                await saved.cache.put(
                  preferencesPath,
                  Response.json({
                    pageSize: Number(values.get('pageSize')),
                    previewLength: Number(values.get('previewLength')),
                  })
                )
                setNotice('Display settings saved offline.')
              } catch {
                setNotice('Could not save offline settings.')
              }
            }}
          >
            {fields(!saved)}
            <p role="status">{notice}</p>
          </form>
        ) : (
          <Form
            route="settings.devotionals.update"
            key={`${settings.pageSize}-${settings.previewLength}-${settings.showImages}`}
          >
            {({ processing }) => fields(processing)}
          </Form>
        )}
      </section>
      <p className="devotional-source-note">
        Content belongs to Impactus and its authors.{' '}
        <a
          className="il"
          href="https://www.impactus.org/permissions/"
          target="_blank"
          rel="noreferrer"
        >
          Source permissions
        </a>
      </p>
    </div>
  )
}

Settings.layout = [AppLayout, SettingsLayout]
