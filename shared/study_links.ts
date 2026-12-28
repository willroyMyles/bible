import type { StudyData } from './reader_study.js'

// Keep personal writing in the notebook. Its canonical URL resolves to the current record.
export type LinkTarget =
  | { kind: 'Notebook'; href: string }
  | {
      kind: 'Passage' | 'Cross-reference' | 'Library' | 'Custom'
      href: string
      title: string
      detail: string
    }

export type StudyLink = {
  id: string
  name?: string
  tags?: string[]
  target: LinkTarget
  reflection: string
}
export type LinkChain = {
  id: string
  title?: string
  tags?: string[]
  links: StudyLink[]
  updatedAt: string
}

export function validLinkUrl(url: string) {
  if (url.length > 2000 || /[\s\\\p{Cc}]/u.test(url)) return false
  if (/^\/(?!\/)/.test(url)) return true
  return /^https?:\/\//i.test(url) && URL.canParse(url)
}

function validTarget(target: LinkTarget) {
  if (!target || typeof target.href !== 'string') return false
  if (target.kind === 'Notebook')
    return target.href.startsWith('/study-notes?') && validLinkUrl(target.href)
  return (
    ['Passage', 'Cross-reference', 'Library', 'Custom'].includes(target.kind) &&
    typeof target.title === 'string' &&
    target.title.trim() &&
    target.title.length <= 500 &&
    typeof target.detail === 'string' &&
    target.detail.length <= 100000 &&
    ((target.kind === 'Custom' && !target.href) || validLinkUrl(target.href))
  )
}

export function validChains(
  chains: unknown,
  validTags: (tags: unknown) => boolean
): chains is LinkChain[] {
  const id = (s: unknown) => typeof s === 'string' && s.length > 0 && s.length <= 100
  return (
    Array.isArray(chains) &&
    chains.length <= 50000 &&
    chains.every(
      (chain: LinkChain) =>
        chain &&
        id(chain.id) &&
        (chain.title === undefined ||
          (typeof chain.title === 'string' && chain.title.trim() && chain.title.length <= 500)) &&
        (chain.tags === undefined || validTags(chain.tags)) &&
        typeof chain.updatedAt === 'string' &&
        Number.isFinite(Date.parse(chain.updatedAt)) &&
        Array.isArray(chain.links) &&
        chain.links.length <= 50000 &&
        chain.links.every(
          (link) =>
            link &&
            id(link.id) &&
            (link.tags === undefined || validTags(link.tags)) &&
            validTarget(link.target) &&
            (link.name === undefined ||
              (typeof link.name === 'string' && link.name.trim() && link.name.length <= 500)) &&
            typeof link.reflection === 'string' &&
            link.reflection.length <= 100000
        ) &&
        new Set(chain.links.map((link) => link.id)).size === chain.links.length
    ) &&
    new Set(chains.map((chain) => chain.id)).size === chains.length
  )
}

export type ChainEdit =
  | { type: 'start'; link: StudyLink }
  | { type: 'insert'; after: string | null; link: StudyLink }
  | { type: 'remove'; linkId: string }
  | { type: 'rename'; title: string }
  | { type: 'tags'; linkId?: string; tags: string[] }
  | { type: 'reflect'; linkId: string; text: string }
  | { type: 'split'; after: string; newId: string }
  | { type: 'join'; otherId: string }

// Updates are replayed against the latest IndexedDB snapshot. Locate cards by ID, never by
// the index they occupied at render time. Empty chains are deletion markers for backup merges.
export function editChain(
  data: StudyData,
  id: string,
  edit: ChainEdit,
  updatedAt: string
): StudyData {
  const chains = [...data.chains]
  const index = chains.findIndex((chain) => chain.id === id)
  if (edit.type === 'start') {
    if (index !== -1) return data
    return { ...data, chains: [{ id, links: [edit.link], updatedAt }, ...chains] }
  }
  if (index < 0 || !chains[index].links.length) return data
  const chain = { ...chains[index], updatedAt }
  const links = [...chain.links]
  switch (edit.type) {
    case 'insert':
    case 'split': {
      const position = edit.after === null ? 0 : links.findIndex((l) => l.id === edit.after) + 1
      if (edit.after !== null && !position) return data
      if (edit.type === 'insert') links.splice(position, 0, edit.link)
      else {
        if (position === links.length || chains.some((c) => c.id === edit.newId)) return data
        chains.splice(index + 1, 0, {
          id: edit.newId,
          links: links.splice(position),
          updatedAt,
          ...(chain.tags && { tags: chain.tags }),
        })
      }
      break
    }
    case 'rename':
      if (edit.title.trim()) chain.title = edit.title.trim()
      else delete chain.title
      break
    case 'remove':
    case 'tags':
    case 'reflect': {
      if (edit.type === 'tags' && edit.linkId === undefined) {
        chain.tags = edit.tags
        break
      }
      const i = links.findIndex((l) => l.id === edit.linkId)
      if (i < 0) return data
      if (edit.type === 'remove') links.splice(i, 1)
      else if (edit.type === 'reflect') links[i] = { ...links[i], reflection: edit.text }
      else links[i] = { ...links[i], tags: edit.tags }
      break
    }
    case 'join': {
      const other = chains.findIndex((c) => c.id === edit.otherId)
      if (other < 0 || other === index || !chains[other].links.length) return data
      const joined = chains[other]
      if (joined.tags?.length) chain.tags = [...new Set([...(chain.tags ?? []), ...joined.tags])]
      links.push(...joined.links)
      chains[other] = { ...chains[other], links: [], updatedAt }
      break
    }
  }
  chains[index] = { ...chain, links }
  return { ...data, chains }
}
