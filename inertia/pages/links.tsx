import { useEffect, useMemo, useRef, useState } from 'react'
import { usePage } from '@inertiajs/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Highlighter,
  Link2,
  NotebookPen,
  Pencil,
  Plus,
  Scissors,
  Tags,
  Trash2,
} from 'lucide-react'
import AppLayout from '~/layouts/app'
import Page from '~/components/page'
import { newStudyId, useStudy, updateStudy } from '~/hooks/use_study'
import { useDraftSave } from '~/hooks/use_draft_save'
import PassageText from '~/components/link_passage'
import { TagPicker, resolveTags, type TagSelection } from '~/components/study_tags'
import {
  chainTitle,
  linkLibrary,
  linkTitle,
  resolveLink,
  type LinkLibrary,
} from '~/lib/study_links'
import LinkPicker from '~/components/link_picker'
import { addLink, LinkDialog } from '~/components/link_dialog'
import { matchesSearch } from '../../shared/global_search.js'
import { linkReading } from '~/lib/link_passages'
import {
  editChain,
  type LinkChain,
  type LinkTarget,
  type StudyLink,
} from '../../shared/study_links.js'
import '../css/links.css'

function Reflection({ chain, link }: { chain: string; link: StudyLink }) {
  const { queue, flush, dirty, failed } = useDraftSave('chains', chain)
  const [draft, setDraft] = useState(link.reflection)
  function change(text: string) {
    setDraft(text)
    const updatedAt = new Date().toISOString()
    queue(link.id, (data) =>
      editChain(data, chain, { type: 'reflect', linkId: link.id, text }, updatedAt)
    )
  }
  return (
    <label className="link-reflection">
      <span>Reflection {dirty && ' · Saving…'}</span>
      <textarea
        rows={4}
        value={dirty || failed ? draft : link.reflection}
        onChange={(e) => change(e.target.value)}
        onBlur={flush}
        maxLength={100000}
        placeholder="How does this connect?"
      />
      {failed && (
        <button type="button" onClick={() => change(draft)}>
          Retry save
        </button>
      )}
    </label>
  )
}

function RenameChain({
  chain,
  original,
  onClose,
  onSaved,
}: {
  chain: LinkChain
  original: string
  onClose: () => void
  onSaved: () => void
}) {
  const [title, setTitle] = useState(chain.title ?? original.slice(0, 500))
  const { error, saving } = useStudy()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  async function save(value: string) {
    const updatedAt = new Date().toISOString()
    const edit = { type: 'rename' as const, title: value }
    if (await updateStudy((data) => editChain(data, chain.id, edit, updatedAt))) onSaved()
  }
  return (
    <LinkDialog title="Edit chain title" onClose={onClose}>
      <form
        className="link-custom"
        onSubmit={(event) => {
          event.preventDefault()
          if (title.trim()) void save(title)
        }}
      >
        <label className="field">
          Chain title
          <input
            ref={input}
            className="field__input"
            value={title}
            maxLength={500}
            required
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {chain.title && (
          <button className="il" type="button" disabled={saving} onClick={() => void save('')}>
            Use original title
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="chain-toolbar">
          <button className="btn btn--secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" disabled={!title.trim() || saving}>
            Save title
          </button>
        </div>
      </form>
    </LinkDialog>
  )
}

function TagEditor({
  chain,
  link,
  onClose,
}: {
  chain: LinkChain
  link?: StudyLink
  onClose: () => void
}) {
  const { data, saving, error } = useStudy()
  const [selection, setSelection] = useState<TagSelection>({
    tags: (link ?? chain).tags ?? [],
    newTags: [],
  })
  async function save() {
    const updatedAt = new Date().toISOString()
    const saved = await updateStudy((current) => {
      const { allTags, tags } = resolveTags(current.tags, selection)
      return editChain(
        { ...current, tags: allTags },
        chain.id,
        { type: 'tags', linkId: link?.id, tags },
        updatedAt
      )
    })
    if (saved) onClose()
  }
  return (
    <LinkDialog title={link ? 'Edit link tags' : 'Edit chain tags'} onClose={onClose}>
      <TagPicker
        available={data.tags}
        value={selection}
        onChange={setSelection}
        disabled={saving}
      />
      {error && <p role="alert">{error}</p>}
      <div className="chain-toolbar">
        <button className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn--primary" onClick={save} disabled={saving}>
          Save tags
        </button>
      </div>
    </LinkDialog>
  )
}

function TagList({ tags, colors }: { tags?: string[]; colors: Map<string, string> }) {
  if (!tags?.length) return null
  return (
    <div className="notebook-entry__tags">
      {tags.map((tag) => (
        <span key={tag} style={{ borderInlineStartColor: colors.get(tag) }}>
          #{tag}
        </span>
      ))}
    </div>
  )
}

type Destination = { chain: LinkChain; after: string | null }
type BoardProps = {
  chain: LinkChain
  match: number
  library: LinkLibrary
  tagColors: Map<string, string>
  onAdd: (destination: Destination) => void
  onSplit: (after: string) => void
  onRename: () => void
  onTags: (link?: StudyLink) => void
  onRemove: (link: StudyLink) => void
}
function ChainBoard({
  chain,
  match,
  library,
  tagColors,
  onAdd,
  onSplit,
  onRename,
  onTags,
  onRemove,
}: BoardProps) {
  const strip = useRef<HTMLOListElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const el = strip.current!
    if (match >= 0 && !collapsed) el.scrollLeft = (el.children[match] as HTMLElement).offsetLeft
  }, [match, collapsed])
  const [edges, setEdges] = useState({ start: true, end: true })
  const [expanded, setExpanded] = useState<string[]>([])
  useEffect(() => {
    const el = strip.current!
    const check = () =>
      setEdges({
        start: el.scrollLeft < 2,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      })
    const observer = new ResizeObserver(check)
    observer.observe(el)
    el.addEventListener('scroll', check)
    check()
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', check)
    }
  }, [chain.links.length])
  const move = (direction: number) => {
    const el = strip.current!
    el.scrollBy({
      left: direction * (el.children[0] as HTMLElement).offsetWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }
  const title = chainTitle(chain, library)
  return (
    <section className="chain-board" aria-label={'Chain ' + title} id={'chain-' + chain.id}>
      <div className="chain-toolbar">
        <h2>
          <button
            className="chain-head"
            aria-expanded={!collapsed}
            aria-controls={'strip-' + chain.id}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
            <span>{title}</span>
          </button>
          <small>
            {chain.links.length} {chain.links.length === 1 ? 'link' : 'links'}
          </small>
          <button
            className="app-icon-button"
            title="Edit chain title"
            aria-label="Edit chain title"
            onClick={onRename}
          >
            <Pencil size={15} />
          </button>
          <button
            className="app-icon-button"
            title="Edit chain tags"
            aria-label="Edit chain tags"
            onClick={() => onTags()}
          >
            <Tags size={16} />
          </button>
        </h2>
        <div className="chain-controls" hidden={collapsed}>
          {(!edges.start || !edges.end) && (
            <>
              <button
                className="app-icon-button"
                aria-label="Scroll left"
                disabled={edges.start}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="app-icon-button"
                aria-label="Scroll right"
                disabled={edges.end}
                onClick={() => move(1)}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
          <button
            className="btn btn--secondary btn--sm"
            onClick={() => onAdd({ chain, after: chain.links.at(-1)!.id })}
          >
            <Plus size={15} />
            Add link
          </button>
        </div>
      </div>
      <TagList colors={tagColors} tags={chain.tags} />
      <ol
        hidden={collapsed}
        id={'strip-' + chain.id}
        className="chain-strip"
        ref={strip}
        tabIndex={0}
        aria-label="Linked items"
      >
        {chain.links.map((link, index) => {
          const item = resolveLink(link.target, library)
          const Icon =
            item.kind === 'Question'
              ? CircleHelp
              : item.kind === 'Annotation'
                ? Highlighter
                : item.kind === 'Note'
                  ? NotebookPen
                  : item.kind === 'Passage'
                    ? BookOpen
                    : Link2
          const { passages, detail } = linkReading(item)
          const long = detail.length > 320 || detail.split('\n').length > 7
          const open = expanded.includes(link.id)
          const excerpt =
            long && !open ? detail.slice(0, 320).split('\n').slice(0, 7).join('\n') + '…' : detail
          const hasNext = index < chain.links.length - 1
          return (
            <li
              data-match={match === index || undefined}
              key={link.id}
              id={'link-' + chain.id + '-' + link.id}
            >
              <article className="link-card">
                <header>
                  <span>
                    <Icon size={15} />
                    {index + 1} · {item.kind}
                  </span>
                  <button
                    className="app-icon-button"
                    title="Edit link tags"
                    aria-label={'Edit link tags ' + (index + 1)}
                    onClick={() => onTags(link)}
                  >
                    <Tags size={16} />
                  </button>
                  <button
                    className="app-icon-button"
                    title="Remove link"
                    aria-label={'Remove link ' + (index + 1)}
                    onClick={() => onRemove(link)}
                  >
                    <Trash2 size={15} />
                  </button>
                </header>
                <div className="link-content">
                  <h3>
                    {item.href ? (
                      <a
                        href={item.href}
                        rel="noreferrer"
                        target={item.href.startsWith('/') ? undefined : '_blank'}
                      >
                        {link.name ?? item.title} <ArrowUpRight size={15} />
                      </a>
                    ) : (
                      (link.name ?? item.title)
                    )}
                  </h3>
                  <TagList colors={tagColors} tags={link.tags} />
                  {passages.map((passage) => (
                    <PassageText
                      key={passage.href}
                      passage={passage}
                      item={link.name ? { ...item, title: link.name } : item}
                      excerpt={excerpt}
                    />
                  ))}
                  {excerpt && <p>{excerpt}</p>}
                  {long && (
                    <button
                      className="il"
                      aria-expanded={open}
                      onClick={() =>
                        setExpanded(
                          open ? expanded.filter((id) => id !== link.id) : [...expanded, link.id]
                        )
                      }
                    >
                      {open ? 'Show less' : 'Read more'}
                    </button>
                  )}
                </div>
                <Reflection chain={chain.id} link={link} />
                <footer>
                  {index === 0 && (
                    <button className="chain-action" onClick={() => onAdd({ chain, after: null })}>
                      <ArrowLeft size={14} />
                      Add before
                    </button>
                  )}
                  <button className="chain-action" onClick={() => onAdd({ chain, after: link.id })}>
                    Add after
                    <ArrowRight size={14} />
                  </button>
                </footer>
              </article>
              {hasNext && (
                <div className="chain-connector">
                  <ArrowRight size={20} aria-hidden />
                  <button
                    onClick={() => onSplit(link.id)}
                    title="Split into two chains"
                    aria-label={'Break link after item ' + (index + 1)}
                  >
                    <Scissors size={16} />
                    Break
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default function Links() {
  const { data, ready, saving, error } = useStudy()
  const { url } = usePage()
  const [query, setQuery] = useState('')
  const [picker, setPicker] = useState<Destination | 'new' | null>(null)
  const [renaming, setRenaming] = useState<LinkChain | null>(null)
  const [tagging, setTagging] = useState<{ chain: LinkChain; link?: StudyLink } | null>(null)
  const [removing, setRemoving] = useState<{ chain: LinkChain; link: StudyLink } | null>(null)
  const [notice, setNotice] = useState('')
  const [focus, setFocus] = useState('')
  const library = useMemo(() => linkLibrary(data), [data])
  const tagColors = useMemo(
    () => new Map(data.tags.map((tag) => [tag.name, tag.color])),
    [data.tags]
  )
  const chains = data.chains.filter((c) => c.links.length)
  const visible = chains.flatMap((chain) => {
    if (!query.trim()) return [{ chain, match: -1 }]
    const metadata = [chain.title, ...(chain.tags ?? []).map((tag) => '#' + tag)].join(' ')
    if (matchesSearch(metadata, query)) return [{ chain, match: -1 }]
    const match = chain.links.findIndex((link) => {
      const item = resolveLink(link.target, library)
      return matchesSearch(
        [
          metadata,
          ...(link.tags ?? []).map((tag) => '#' + tag),
          link.name,
          item.title,
          item.kind,
          item.passage?.title,
          item.quote,
          item.detail,
          link.reflection,
        ].join(' '),
        query
      )
    })
    return match < 0 ? [] : [{ chain, match }]
  })
  useEffect(() => {
    if (!ready) return
    const params = new URL(url, 'https://bible.local').searchParams
    const chain = params.get('chain')
    if (chain)
      document
        .getElementById('link-' + chain + '-' + params.get('link'))
        ?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [url, ready])
  useEffect(() => {
    if (focus)
      document.getElementById(focus)?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [focus])
  function show(id: string, linkId: string, message: string) {
    setQuery('')
    setPicker(null)
    setNotice(message)
    setFocus('link-' + id + '-' + linkId)
  }
  const dest = picker && picker !== 'new' ? picker : null
  async function pick(target: LinkTarget) {
    const added = await addLink(target, dest?.chain.id, dest?.after)
    if (added) show(added.id, added.linkId, dest ? 'Link added.' : 'Chain started.')
  }
  async function split(chain: LinkChain, after: string) {
    const newId = newStudyId()
    const updatedAt = new Date().toISOString()
    const next = chain.links[chain.links.findIndex((link) => link.id === after) + 1]
    if (
      await updateStudy((d) => editChain(d, chain.id, { type: 'split', after, newId }, updatedAt))
    )
      show(newId, next.id, 'Split into two chains. Both keep their reflections.')
  }
  async function join(other: LinkChain) {
    if (!dest) return
    const id = dest.chain.id
    const updatedAt = new Date().toISOString()
    if (await updateStudy((d) => editChain(d, id, { type: 'join', otherId: other.id }, updatedAt)))
      show(id, other.links[0].id, 'Chains joined.')
  }
  async function remove() {
    if (!removing) return
    const { chain, link } = removing
    const updatedAt = new Date().toISOString()
    if (
      await updateStudy((d) =>
        editChain(d, chain.id, { type: 'remove', linkId: link.id }, updatedAt)
      )
    ) {
      setRemoving(null)
      setNotice('Link removed.')
    }
  }
  const previous = dest?.chain.links.find((l) => l.id === dest.after)
  const source =
    previous && (previous.target.kind === 'Notebook' ? library.get(previous.target.href) : null)
  const verse =
    source?.type === 'Question'
      ? source.source.title
      : previous
        ? resolveLink(previous.target, library).title
        : ''
  return (
    <Page title="Links">
      <div className="links-workspace">
        {error && <p role="alert">{error}</p>}
        {!ready && !error && <p>Opening links…</p>}
        {ready && !chains.length && (
          <div className="links-welcome panel">
            <Link2 size={28} />
            <h2>Start your first chain</h2>
            <p>
              Choose a starting point, then add related items and write about what connects them.
            </p>
            <LinkPicker library={library} onPick={pick} />
          </div>
        )}
        {!!chains.length && (
          <>
            <div className="links-heading">
              <h2>
                Chains <small>{chains.length}</small>
              </h2>
              <input
                type="search"
                className="field__input"
                aria-label="Search chains"
                placeholder="Search chains…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button className="btn btn--primary" onClick={() => setPicker('new')}>
                <Plus size={16} />
                New chain
              </button>
            </div>
            <p role="status" className="chain-status">
              {saving ? 'Saving…' : error ? 'Changes not saved' : notice || 'Saved in this browser'}
            </p>
            {visible.map(({ chain, match }) => (
              <ChainBoard
                match={match}
                key={chain.id}
                chain={chain}
                library={library}
                tagColors={tagColors}
                onAdd={setPicker}
                onSplit={(after) => void split(chain, after)}
                onRename={() => setRenaming(chain)}
                onTags={(link) => setTagging({ chain, link })}
                onRemove={(link) => setRemoving({ chain, link })}
              />
            ))}
            {!visible.length && <p>No chains match your search.</p>}
          </>
        )}
      </div>
      {picker && (
        <LinkDialog title={dest ? 'Add link' : 'New chain'} onClose={() => setPicker(null)}>
          {error && <p role="alert">{error}</p>}
          <LinkPicker
            library={library}
            onPick={pick}
            initialVerse={threadVerse(verse)}
            join={
              dest && dest.after === dest.chain.links.at(-1)?.id
                ? { chain: dest.chain, onJoin: join }
                : undefined
            }
          />
        </LinkDialog>
      )}
      {tagging && <TagEditor {...tagging} onClose={() => setTagging(null)} />}
      {renaming && (
        <RenameChain
          chain={renaming}
          original={linkTitle(renaming.links[0], library)}
          onClose={() => setRenaming(null)}
          onSaved={() => {
            setRenaming(null)
            setQuery('')
            setNotice('Chain title updated.')
          }}
        />
      )}
      {removing && (
        <LinkDialog title="Remove link?" onClose={() => setRemoving(null)}>
          <p className="chain-summary">{linkTitle(removing.link, library)}</p>
          <p>
            {removing.chain.links.length === 1
              ? 'This removes the last link and its chain.'
              : 'The remaining links will stay connected.'}{' '}
            {removing.link.reflection && 'This reflection will be deleted.'} The source stays
            unchanged.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="chain-toolbar">
            <button className="btn btn--secondary" onClick={() => setRemoving(null)}>
              Cancel
            </button>
            <button className="btn btn--primary" onClick={remove}>
              Remove link
            </button>
          </div>
        </LinkDialog>
      )}
    </Page>
  )
}

function threadVerse(title: string) {
  return title.match(/^[1-3]?\s*[a-zA-Z ]+ \d+:\d+/)?.[0] ?? ''
}

Links.layout = [AppLayout]
