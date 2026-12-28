import type { InertiaPages } from '@adonisjs/inertia/types'
import { appUrl } from '#config/app'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'

type Page = {
  [K in keyof InertiaPages]: { component: K; props: InertiaPages[K]; url: string }
}[keyof InertiaPages]

const titles: Partial<Record<keyof InertiaPages, string>> = {
  atlas: 'Study atlas',
  concordance: 'Strong’s concordance',
  cross_references: 'Cross references',
  dashboard: 'Study dashboard',
  devotionals: 'Devotionals',
  downloads: 'Offline downloads',
  family_tree: 'Family tree',
  links: 'Links',
  names: 'Names',
  reference: 'Topics',
  reference_graph: 'Cross references',
  study_notes: 'Notebook',
  study_plans: 'Study plans',
  timeline: 'Chronological timeline',
}

export function openGraph(page: Page) {
  const url = new URL('/', appUrl)
  // Keep personal filters and tracking parameters out of shared URLs.
  url.pathname = page.url.split('?')[0]
  let title = titles[page.component]
  let description =
    'Read Scripture, explore the people and places of the Bible, and keep your study notes together.'

  if (page.component === 'bible' && /[?&](book|chapter|reference|verse)=/.test(page.url)) {
    const { selectedBook, chapter, translation, translationName, verse, endVerse } = page.props
    const passage = passageLabel(selectedBook.id, chapter, verse, endVerse)
    title = `${passage} (${translation.toUpperCase()})`
    description = `Read ${passage} in the ${translationName} and explore related passages in context.`
    url.search = new URL(
      passageUrl(selectedBook.id, chapter, translation, verse, endVerse),
      appUrl
    ).search
  } else if (page.component === 'atlas_entry') {
    title = page.props.entry.name
    description = page.props.entry.summary
  } else if (page.component === 'name_entry') {
    title = page.props.record.name
    description = `Explore the meaning of ${title} and related passages in Scripture.`
  } else if (page.component === 'study_plans') {
    const { lesson, plan } = page.props
    title = lesson?.title || plan?.title || title
    description =
      lesson?.excerpt ||
      'Follow a Bible study plan with lessons, Scripture and discussion questions.'
  }

  return {
    title: title ? `${title} · Bible` : 'Explore the Bible',
    description,
    url: url.href,
    image: new URL('/og.jpg', appUrl).href,
    imageAlt: 'Read the Bible in context. An olive tree overlooks a sunlit valley.',
  }
}
