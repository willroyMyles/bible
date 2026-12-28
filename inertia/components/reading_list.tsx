import { useId, useState } from 'react'
import { router } from '@inertiajs/react'
import type { ReaderChapter } from './study_reader'
import { createPortal } from 'react-dom'
import { Link } from '@adonisjs/inertia/react'
import { ArrowUp, ArrowDown, Bookmark, ListPlus, Pencil, X, Check } from 'lucide-react'
import { useModal } from '~/hooks/use_modal'
import { updateStudy, useStudy, withReadVerses } from '~/hooks/use_study'
import {
  passageLabel,
  passageUrl,
  readingId,
  type ReadingItem,
  type ReadingTarget,
} from '../../shared/reader_study.js'
import '~/css/reading.css'

type Kind = ReadingItem['kind']
const reference = (t: ReadingTarget) => passageLabel(t.book, t.chapter, t.verse, t.endVerse)
const ordered = (items: ReadingItem[], kind: Kind) =>
  items
    .filter((i) => i.kind === kind)
    .sort((a, b) =>
      kind === 'bookmark'
        ? b.updatedAt.localeCompare(a.updatedAt)
        : a.order - b.order || a.id.localeCompare(b.id)
    )

function itemUrl(item: ReadingItem) {
  const href = passageUrl(item.book, item.chapter, item.translation, item.verse, item.endVerse)
  return item.kind === 'queue' ? href.replace(/(?=#|$)/, '&queue=1') : href
}

export function QueuedPassage({ chapter: c }: { chapter: ReaderChapter }) {
  const { data, ready, saving } = useStudy()
  const queue = ordered(data.readingItems, 'queue')
  const item = queue.find(
    (i) =>
      i.book === c.selectedBook.id &&
      i.chapter === c.chapter &&
      i.translation === c.translation &&
      i.verse === c.verse &&
      (i.endVerse ?? i.verse) === c.endVerse
  )
  if (!item) return null
  const next = queue.find((i) => i.id !== item.id)
  const numbers = c.verseNumbers.filter(
    (n) => item.verse === undefined || (n >= item.verse && n <= (item.endVerse ?? item.verse))
  )
  return (
    <div className="reading-line queue-progress">
      <span>Reading queue · {reference(item)}</span>
      <button
        disabled={!ready || saving}
        onClick={async () => {
          const ok = await updateStudy((current) => {
            if (!current.readingItems.some((i) => i.id === item.id)) return current
            return {
              ...withReadVerses(current, item, numbers),
              readingItems: current.readingItems.filter((i) => i.id !== item.id),
            }
          })
          if (ok && next) router.visit(itemUrl(next))
        }}
      >
        {next ? 'Mark read & open ' + reference(next) : 'Mark read & finish queue'}
      </button>
    </div>
  )
}

function move(id: string, direction: number) {
  const updatedAt = new Date().toISOString()
  void updateStudy((data) => {
    const queue = ordered(data.readingItems, 'queue')
    const index = queue.findIndex((i) => i.id === id)
    if (index < 0 || !queue[index + direction]) return data
    const [item] = queue.splice(index, 1)
    queue.splice(index + direction, 0, item)
    return {
      ...data,
      readingItems: [
        ...data.readingItems.filter((i) => i.kind !== 'queue'),
        ...queue.map((entry, order) =>
          entry.order === order ? entry : { ...entry, order, updatedAt }
        ),
      ],
    }
  })
}

function addReadingItem(kind: Kind, pick: ReadingTarget, label = '') {
  const id = readingId(kind, pick)
  const updatedAt = new Date().toISOString()
  return updateStudy((current) => {
    if (current.readingItems.some((i) => i.id === id)) return current
    const order = (ordered(current.readingItems, kind).at(-1)?.order ?? -1) + 1
    return {
      ...current,
      readingItems: [
        ...current.readingItems,
        { ...pick, id, kind, order, label: label.trim(), updatedAt },
      ],
    }
  })
}

export function QueueButton({
  target,
  compact = false,
}: {
  target: ReadingTarget
  compact?: boolean
}) {
  const { data, ready } = useStudy()
  const id = readingId('queue', target)
  const queued = data.readingItems.some((item) => item.id === id)
  const label = queued ? 'Already queued' : 'Add to queue'
  const Icon = queued ? Check : ListPlus
  return (
    <button
      type="button"
      className="reading-queue-button"
      aria-label={label}
      data-tooltip={compact ? label : undefined}
      disabled={!ready || queued}
      onClick={() => void addReadingItem('queue', target)}
    >
      <Icon size={compact ? 19 : 16} aria-hidden="true" />
      {!compact && label}
    </button>
  )
}

function BookmarkHeart({ filled }: { filled: boolean }) {
  const id = useId()
  const heart = 'M12 21 3.8 13C-2 6.6 6 0 12 6.5 18 0 26 6.6 20.2 13Z'
  return (
    <svg
      className="bookmark-heart"
      data-filled={filled}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id}>
          <path d={heart} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <g className="bookmark-heart__level">
          <path
            className="bookmark-heart__wave"
            fill="currentColor"
            d="M0 0 q6 -4 12 0 t12 0 t12 0 t12 0 v26 H0Z"
          />
        </g>
      </g>
      <path d={heart} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

function ReadingLists({ target, onNavigate }: { target?: ReadingTarget; onNavigate?: () => void }) {
  const { data, ready, error } = useStudy()
  const [kind, setKind] = useState<Kind>('bookmark')
  const [whole, setWhole] = useState(false)
  const [label, setLabel] = useState('')
  const [edit, setEdit] = useState<ReadingItem | null>(null)
  const passage =
    target && whole
      ? { book: target.book, chapter: target.chapter, translation: target.translation }
      : target
  const items = ordered(data.readingItems, kind)
  const exists = passage && items.some((i) => i.id === readingId(kind, passage))
  const bookmarks = kind === 'bookmark'
  return (
    <div className="reading-lists">
      <div className="reading-switch" role="group" aria-label="Saved reading">
        <button aria-pressed={bookmarks} onClick={() => setKind('bookmark')}>
          <Bookmark size={15} />
          Bookmarks
        </button>
        <button aria-pressed={!bookmarks} onClick={() => setKind('queue')}>
          <ListPlus size={16} />
          Reading queue
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {passage && target && (
        <form
          className="reading-add"
          onSubmit={(e) => {
            e.preventDefault()
            if (exists) return
            void addReadingItem(kind, passage, bookmarks ? label : '').then((ok) => {
              if (ok) setLabel('')
            })
          }}
        >
          <div className="reading-line">
            <strong>
              {reference(passage)} · {passage.translation.toUpperCase()}
            </strong>
            {target.verse && (
              <label>
                <input
                  type="checkbox"
                  checked={whole}
                  onChange={(e) => setWhole(e.target.checked)}
                />{' '}
                Whole chapter
              </label>
            )}
          </div>
          <div className="reading-line">
            {bookmarks && !exists && (
              <input
                type="text"
                aria-label="Bookmark name"
                placeholder="Name this bookmark (optional)"
                maxLength={100}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            )}
            <button className="btn btn--primary" disabled={!ready || exists}>
              {bookmarks && <BookmarkHeart filled={!!exists} />}
              {exists
                ? bookmarks
                  ? 'Bookmarked'
                  : 'Already queued'
                : bookmarks
                  ? 'Add bookmark'
                  : 'Add to queue'}
            </button>
          </div>
        </form>
      )}
      {!items.length ? (
        <p className="reading-hint">
          {bookmarks
            ? 'Bookmark a verse or chapter in the reader to return to it here.'
            : 'Add passages from the reader, then arrange them in reading order.'}
        </p>
      ) : (
        <ol className="reading-entries">
          {items.map((item, index) => {
            const title = reference(item)
            return (
              <li key={item.id}>
                {!bookmarks && <small>{index + 1}</small>}
                {edit?.id === item.id ? (
                  <form
                    className="reading-line"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const updatedAt = new Date().toISOString()
                      void updateStudy((d) => ({
                        ...d,
                        readingItems: d.readingItems.map((i) =>
                          i.id === item.id ? { ...i, label: edit.label.trim(), updatedAt } : i
                        ),
                      })).then((ok) => {
                        if (ok) setEdit(null)
                      })
                    }}
                  >
                    <input
                      autoFocus
                      aria-label="Edit bookmark name"
                      type="text"
                      value={edit.label}
                      maxLength={100}
                      onChange={(e) => setEdit({ ...edit, label: e.target.value })}
                    />
                    <button aria-label="Save name">
                      <Check size={16} />
                    </button>
                    <button type="button" aria-label="Cancel rename" onClick={() => setEdit(null)}>
                      <X size={16} />
                    </button>
                  </form>
                ) : (
                  <>
                    <Link href={itemUrl(item)} onClick={onNavigate}>
                      <strong>{item.label || title}</strong>
                      <small>
                        {item.label && title + ' · '}
                        {item.translation.toUpperCase()}
                        {!bookmarks && index === 0 && ' · Up next'}
                      </small>
                    </Link>
                    {bookmarks ? (
                      <button
                        title="Rename"
                        aria-label={'Rename ' + title}
                        onClick={() => setEdit(item)}
                      >
                        <Pencil size={15} />
                      </button>
                    ) : (
                      <>
                        <button
                          title="Move up"
                          aria-label={'Move ' + title + ' up'}
                          disabled={!index}
                          onClick={() => move(item.id, -1)}
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          title="Move down"
                          aria-label={'Move ' + title + ' down'}
                          disabled={index === items.length - 1}
                          onClick={() => move(item.id, 1)}
                        >
                          <ArrowDown size={16} />
                        </button>
                      </>
                    )}
                    <button
                      title="Remove"
                      aria-label={'Remove ' + title}
                      onClick={() =>
                        void updateStudy((d) => ({
                          ...d,
                          readingItems: d.readingItems.filter((i) => i.id !== item.id),
                        }))
                      }
                    >
                      <X size={16} />
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

export function ReadingDialog({ target, onClose }: { target: ReadingTarget; onClose: () => void }) {
  const { dialog, close } = useModal(onClose)
  return createPortal(
    <dialog
      ref={dialog}
      className="reader-settings-modal saved-reading"
      aria-label="Save for later"
      onCancel={(e) => {
        e.preventDefault()
        void close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) void close()
      }}
    >
      <div className="reader-settings-modal__panel">
        <header className="reader-settings-modal__header">
          <h2>Save for later</h2>
          <button
            className="app-icon-button"
            aria-label="Close saved reading"
            onClick={() => void close()}
          >
            <X size={18} />
          </button>
        </header>
        <div className="reader-settings-modal__body">
          <ReadingLists target={target} onNavigate={onClose} />
        </div>
      </div>
    </dialog>,
    document.body
  )
}
export default ReadingLists
