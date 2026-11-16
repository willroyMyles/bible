import { recordActivity } from '~/hooks/use_activity'
import { passageLabel, passageUrl, type StudyData } from '../../shared/reader_study.js'

// Rich text remains a deliberately small, safe subset. Never restore arbitrary backup HTML.
export function sanitizeNote(html: string): string {
  const input = new DOMParser().parseFromString(html, 'text/html')
  const allowed = new Set([
    'P',
    'BR',
    'DIV',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'UL',
    'OL',
    'LI',
    'BLOCKQUOTE',
    'H2',
    'H3',
    'A',
  ])
  function clean(node: Node): Node {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent ?? '')
    if (!(node instanceof Element)) return document.createTextNode('')
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH'].includes(node.tagName))
      return document.createTextNode('')
    const target = allowed.has(node.tagName)
      ? document.createElement(node.tagName.toLowerCase())
      : document.createElement('span')
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? ''
      if (/^\/bible\?[^\s]*$/.test(href)) target.setAttribute('href', href)
    }
    node.childNodes.forEach((child) => target.appendChild(clean(child)))
    return target
  }
  const output = document.createElement('div')
  input.body.childNodes.forEach((node) => output.appendChild(clean(node)))
  return output.innerHTML
}

export function noteMarkdown(html: string): string {
  const body = new DOMParser().parseFromString(sanitizeNote(html), 'text/html').body
  function walk(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE)
      return (node.textContent ?? '').replace(/([\\`*_\[\]<>])/g, '\\$1')
    const content = [...node.childNodes].map(walk).join('')
    if (!(node instanceof Element)) return content
    switch (node.tagName) {
      case 'STRONG':
      case 'B':
        return `**${content}**`
      case 'EM':
      case 'I':
        return `*${content}*`
      case 'BR':
        return '\n'
      case 'H2':
        return `\n## ${content}\n\n`
      case 'H3':
        return `\n### ${content}\n\n`
      case 'LI':
        return `${node.parentElement?.tagName === 'OL' ? '1.' : '-'} ${content.trim()}\n`
      case 'BLOCKQUOTE':
        return `\n${content
          .trim()
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n')}\n\n`
      case 'A':
        return node.hasAttribute('href') ? `[${content}](${node.getAttribute('href')})` : content
      case 'P':
      case 'DIV':
      case 'UL':
      case 'OL':
        return `${content}\n\n`
      default:
        return content
    }
  }
  return walk(body)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function studyMarkdown(data: StudyData): string {
  const escape = (text: string) => text.replace(/([\\`*_\[\]<>#])/g, '\\$1')
  const questions = data.questions
    .map(
      (q) =>
        `## ${escape(q.question)}\n\n${passageLabel(q.book, q.chapter, q.start, q.end)} (${q.translation.toUpperCase()})\n\n> ${escape(q.quote).split('\n').join('\n> ')}\n\n${q.answers.map((a, index) => `### Answer ${index + 1}\n\n${escape(a.text)}\n`).join('\n')}\n[Read passage](${passageUrl(q.book, q.chapter, q.translation, q.start, q.end)})\n`
    )
    .join('\n---\n\n')
  const notebook = data.notebook
    .map(
      (page) =>
        `## ${escape(page.title || 'Untitled page')}\n\n${escape(page.text)}\n\nTags: ${page.tags.map(escape).join(', ')}\n\nColor: ${page.color || 'none'}\n\n[${escape(page.source.title)}](${page.source.href.replace(/\(/g, '%28').replace(/\)/g, '%29')})\n`
    )
    .join('\n---\n\n')
  return `# Global notebook\n\n${notebook}\n# Bible study notes\n\n${data.annotations.map((a) => `## ${passageLabel(a.book, a.chapter, a.start, a.end)} (${a.translation.toUpperCase()})\n\nSet: ${escape(a.set)}\n\n> ${a.quote.split('\n').join('\n> ')}\n\n${escape(a.note)}\n\n${a.tags.map((t) => `#${t.replace(/\s+/g, '-')}`).join(' ')}\n\n[Read passage](${passageUrl(a.book, a.chapter, a.translation, a.start, a.end)})\n`).join('\n---\n\n')}\n# Sermon notes\n\n${data.sermons.map((s) => `## ${escape(s.title || 'Untitled sermon')}\n\n${escape(s.date)} · ${escape(s.speaker)}\n\n${noteMarkdown(s.html)}\n`).join('\n---\n\n')}\n# Questions & answers\n\n${questions}`
}

export function downloadStudy(content: string, name: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  if (name === 'bible-study-backup.json') void recordActivity({ event: 'backupExports' })
  if (name === 'bible-study-notes.md') void recordActivity({ event: 'markdownExports' })
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
