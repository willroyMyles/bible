import { BookOpen, CheckCircle2, ChevronDown, Download } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { allBundles, articlesPath, studyBundles, type OfflineBundle } from '../../shared/offline.js'
import { translations } from '../../shared/reader_study.js'
import { useOffline } from '~/hooks/use_offline'
import { useDownload } from './offline_download'

const options = {
  references: {
    title: 'Commentary & cross-references',
    detail: 'Passage analysis, Matthew Henry’s notes, Threads and the reference graph',
    mb: 3.3,
  },
  words: {
    title: 'Word studies',
    detail: 'Strong’s concordance, Hebrew and Greek words, and interlinear text',
    mb: 22.6,
  },
  atlas: {
    title: 'Study atlas',
    detail: 'Maps, 3D journeys, people and places linked to passages',
    mb: 5.3,
  },
  plans: {
    title: 'Study plans',
    detail: 'Lesson transcripts, discussion questions and progress',
    mb: 4.2,
  },
  library: {
    title: 'Names & devotionals',
    detail: 'Name meanings, devotional previews and the study dashboard',
    mb: 1,
  },
}
const extra = translations.filter((t) => t.code !== 'kjv')
const baseSize = 4
const editionSize = 1.4
const articleSize = 6

function DownloadButton({
  progress,
  children,
  secondary,
  disabled,
  onClick,
}: {
  progress?: number
  children: ReactNode
  secondary?: boolean
  disabled: boolean
  onClick: () => void
}) {
  const busy = progress !== undefined
  return (
    <div className="bundle-action" data-busy={busy}>
      <button
        className={secondary ? 'btn btn--secondary' : 'btn btn--primary'}
        disabled={disabled || busy}
        aria-busy={busy}
        onClick={onClick}
      >
        {children}
      </button>
      {busy && (
        <div role="progressbar" aria-label="Bible download progress" aria-valuenow={progress}>
          <span style={{ transform: `scaleX(${progress / 100})` }} />
          Downloading {progress}%
        </div>
      )}
    </div>
  )
}

export default function DownloadBundles({ cancel }: { cancel: () => void }) {
  const { saved, download, state, progress, articleCount, verifyDownload, saveArticles } =
    useDownload()
  const offline = useOffline()
  const [selected, setSelected] = useState<OfflineBundle[]>(saved?.bundles ?? ['kjv'])
  const [full, setFull] = useState(false)
  const [everything, setEverything] = useState(false)
  const offerArticles = selected.includes('library') && !saved?.files.includes(articlesPath)
  const addArticles = offerArticles && full
  const busy = state === 'downloading'
  const failed = state === 'failed'
  const count = extra.filter((t) => selected.includes(t.code)).length
  const size = studyBundles.reduce(
    (sum, id) => sum + (selected.includes(id) ? options[id].mb : 0),
    baseSize + count * editionSize + (addArticles ? articleSize : 0)
  )
  const unchanged =
    saved && allBundles.every((id) => selected.includes(id) === saved.bundles.includes(id))
  const toggle = (id: OfflineBundle) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  return (
    <div className="bundle-picker">
      <section className="panel bundle-options" aria-labelledby="bundle-title">
        <h2 id="bundle-title" className="section__title">
          Choose bundles
        </h2>
        <div className="bundle-row">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Bible reader · Included</strong>
            <p className="section__description">
              King James Version (KJV), search, notes, topics, timeline and family tree
            </p>
          </div>
          <small>{baseSize} MB</small>
        </div>
        <details className="bundle-editions">
          <summary className="bundle-row">
            <BookOpen size={18} aria-hidden="true" />
            <span>
              <strong>
                More translations <ChevronDown size={15} aria-hidden="true" />
              </strong>
              <span className="section__description">
                {count
                  ? count + ' of ' + extra.length + ' selected'
                  : 'Choose individual editions or all ' + extra.length}
              </span>
            </span>
            <small>
              {count ? (count * editionSize).toFixed(1) + ' MB' : editionSize + ' MB each'}
            </small>
          </summary>
          <div className="bundle-list">
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={count === extra.length}
                onChange={() =>
                  setSelected((current) => [
                    ...current.filter((id) => !extra.some((t) => t.code === id)),
                    ...(count === extra.length ? [] : extra.map((t) => t.code)),
                  ])
                }
              />
              <strong>All additional translations</strong>
            </label>
            {extra.map(({ code, name }) => (
              <label key={code}>
                <input
                  type="checkbox"
                  checked={selected.includes(code)}
                  disabled={busy}
                  onChange={() => toggle(code)}
                />
                <span>
                  {name} ({code.toUpperCase()})
                </span>
              </label>
            ))}
          </div>
        </details>
        {studyBundles.map((id) => (
          <label key={id} className="bundle-row">
            <input
              type="checkbox"
              aria-label={options[id].title}
              checked={selected.includes(id)}
              disabled={busy}
              onChange={() => toggle(id)}
            />
            <span>
              <strong>{options[id].title}</strong>
              <span className="section__description">{options[id].detail}</span>
            </span>
            <small>{options[id].mb} MB</small>
          </label>
        ))}
        {offerArticles && (
          <label className="bundle-row bundle-articles">
            <input type="checkbox" checked={full} disabled={busy} onChange={() => setFull(!full)} />
            <span>
              <strong>Full devotionals</strong>
              <span className="section__description">
                Save articles from Impactus for noncommercial reading
              </span>
            </span>
            <small>{articleSize} MB</small>
          </label>
        )}
      </section>
      <section className="panel bundle-summary" aria-label="Your download">
        <div aria-live="polite">
          <h2 className="section__title">Estimated storage</h2>
          <strong>About {Number(size.toFixed(1))} MB</strong>
          <p className="section__description">
            {saved
              ? 'Unchecked bundles will be removed. Your notes and progress stay on this device.'
              : 'You can add or remove bundles later.'}
          </p>
          {articleCount > 0 && saved && (
            <p className="section__description">
              {selected.includes('library')
                ? 'Full devotionals are kept separately and excluded from this estimate.'
                : 'This will also remove your saved devotional articles.'}
            </p>
          )}
        </div>
        {failed && (
          <p role="alert">
            Download failed. Check your connection and available storage, then try again.{' '}
            {saved && 'Your previous download is still available.'}
          </p>
        )}
        {offline && !busy && <p role="status">Reconnect to change your download.</p>}
        <DownloadButton
          progress={busy && !everything ? progress : undefined}
          disabled={busy || offline || (!!unchanged && !addArticles)}
          onClick={() => {
            setEverything(false)
            if (unchanged && addArticles && !failed) {
              saveArticles()
              cancel()
            } else download(selected, addArticles)
          }}
        >
          <Download size={16} />
          {failed ? 'Retry download' : saved ? 'Update download' : 'Download selection'}
        </DownloadButton>
        {saved ? (
          <button
            className="btn btn--secondary"
            disabled={busy}
            onClick={() => {
              if (failed) void verifyDownload()
              cancel()
            }}
          >
            Cancel
          </button>
        ) : (
          <>
            <DownloadButton
              secondary
              disabled={busy || offline}
              progress={busy && everything ? progress : undefined}
              onClick={() => {
                setEverything(true)
                setSelected(allBundles)
                setFull(true)
                download(allBundles, true)
              }}
            >
              Download everything · ~63 MB
            </DownloadButton>
            <p className="section__description">
              Everything includes all {translations.length} translations, every bundle and full
              devotionals from Impactus for noncommercial reading.
            </p>
          </>
        )}
        {busy && <p role="status">Keep this tab open.</p>}
        <p className="section__description">
          ESV, streaming media and account sync require internet.
        </p>
      </section>
    </div>
  )
}
