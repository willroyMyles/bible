import { Link } from '@adonisjs/inertia/react'
import { useEffect, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  GitBranch,
  House,
  Library,
  NotebookPen,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react'
import OfflineDownload, { useDownload, type SavedBible } from '~/components/offline_download'
import Page from '~/components/page'
import { useOffline } from '~/hooks/use_offline'
import AppLayout from '~/layouts/app'
import { translations } from '../../shared/reader_study.js'
import '~/css/downloads.css'

const tools = [
  {
    icon: BookOpen,
    name: 'Bible reader',
    href: '/bible',
    detail: 'Scripture search, passage analysis, commentary and both reading fonts',
  },
  {
    icon: GitBranch,
    name: 'Cross References',
    href: '/cross-references',
    detail: 'Verse connections, Threads and the reference graph',
  },
  {
    icon: Library,
    name: 'Topics',
    href: '/reference',
    detail: 'Browse subjects and preview passages',
  },
  {
    icon: Users,
    name: 'Family tree',
    href: '/family-tree',
    detail: 'Explore generations in both tree views',
  },
  {
    icon: NotebookPen,
    name: 'Study notes',
    href: '/study-notes',
    detail: 'Read and edit notes stored in this browser',
  },
  {
    icon: House,
    name: 'Study dashboard',
    href: '/dashboard',
    detail: 'View reading progress and activity on this device',
  },
] as const

async function fileSizes({ cache, files }: SavedBible) {
  const entries = await Promise.all(
    files.map(async (file) => {
      const response = await cache.match(file)
      if (!response) throw new Error('Missing file')
      const length = response.headers.get('content-length')
      let bytes = Number(length)
      if (!length || response.headers.has('content-encoding')) {
        const body = await response.blob()
        bytes = body.size
      }
      return [file, bytes] as const
    })
  )
  return new Map(entries)
}

function megabytes(bytes: number) {
  return (bytes / 1_000_000).toFixed(1) + ' MB'
}

function Inventory({ saved }: { saved: SavedBible }) {
  const offline = useOffline()
  const { remove } = useDownload()
  const [sizes, setSizes] = useState<Map<string, number>>()
  useEffect(() => {
    let active = true
    fileSizes(saved)
      .then((result) => {
        if (active) setSizes(result)
      })
      .catch(() => {
        if (active) setSizes(new Map())
      })
    return () => {
      active = false
    }
  }, [saved])

  const editions = translations.flatMap(({ code, name }) => {
    const file = saved.files.find((path) => path.startsWith('/assets/offline-' + code + '-'))
    return file ? [{ code, name, bytes: sizes?.get(file) }] : []
  })
  const total = sizes && Array.from(sizes.values()).reduce((sum, value) => sum + value, 0)
  return (
    <Page
      title="Offline downloads"
      description={
        <span className="downloads-status" role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          {editions.length} translations saved in this browser
          {total ? ' · ' + megabytes(total) : ''}
          {saved.savedAt &&
            ' · ' + new Date(saved.savedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </span>
      }
      actions={
        <Link href="/bible" className="btn btn--primary">
          <BookOpen size={16} />
          Open Bible
        </Link>
      }
    >
      <div className="downloads-grid">
        <section className="panel downloads-panel" aria-labelledby="downloaded-translations">
          <h2 className="section__title" id="downloaded-translations">
            Downloaded translations
          </h2>
          {sizes?.size === 0 && (
            <p role="alert">Couldn’t verify the saved files. Reload to check your download.</p>
          )}
          <ul>
            {editions.map(({ code, name, bytes }) => (
              <li key={code}>
                <Link href={'/bible?translation=' + code}>
                  <span className="mono">{code.toUpperCase()}</span>
                  <span>{name}</span>
                  {bytes !== undefined && <small>{megabytes(bytes)}</small>}
                  <ChevronRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <div className="downloads-aside">
          <section className="panel downloads-panel">
            <h2 className="section__title">Available offline</h2>
            <ul>
              {tools.map(({ icon: Icon, name, href, detail }) => (
                <li key={href}>
                  <Link href={href}>
                    <Icon size={17} aria-hidden="true" />
                    <span>
                      {name}
                      <small>{detail}</small>
                    </span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="section__title">
              <Wifi size={16} />
              Requires internet
            </h2>
            <p className="section__description">
              Names, word studies, the atlas and maps, study plans, devotionals, online resources
              and account sync.
            </p>
          </section>
          <section>
            <h2 className="section__title">Manage download</h2>
            <p className="section__description">
              {offline ? 'Reconnect to remove the download. ' : ''}
              Removing the download keeps your notes, annotations and reading progress.
            </p>
            {!offline && (
              <button type="button" className="btn btn--secondary" onClick={remove}>
                <Trash2 size={15} /> Remove download
              </button>
            )}
          </section>
        </div>
      </div>
    </Page>
  )
}

export default function Downloads() {
  const { state, saved } = useDownload()
  if (state === 'ready' && saved) return <Inventory saved={saved} />
  return (
    <Page title="Offline downloads">
      <div className="panel">
        {state === 'checking' ? <p role="status">Checking downloads…</p> : <OfflineDownload />}
      </div>
    </Page>
  )
}

Downloads.layout = [AppLayout]
