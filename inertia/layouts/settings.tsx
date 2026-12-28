import { useOffline } from '~/hooks/use_offline'
import { ReadingPreferences } from '~/components/reader_settings_button'
import Page from '~/components/page'
import { type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const offline = useOffline()
  const { url } = usePage()
  const current = new URL(url, 'https://bible.local')
  const reading =
    current.pathname === '/settings' && current.searchParams.get('tab') !== 'devotionals'
  return (
    <Page
      title="Settings"
      description="Manage reading preferences, your account and library sources."
    >
      <div className="sidebar-layout">
        <nav className="sidebar-layout__nav" aria-label="Settings">
          {[
            ['Reading & appearance', '/settings'],
            ['Devotional sources', '/settings?tab=devotionals'],
            ['Downloads', '/downloads'],
            ['Study backup', '/study-notes?tab=backup'],
            ...(!offline ? [['Account & backup', '/settings/account']] : []),
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                (reading ? href === '/settings' : current.pathname + current.search === href)
                  ? 'page'
                  : undefined
              }
              className="sidebar-layout__item"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-layout__content panel">
          {reading ? <ReadingPreferences /> : children}
        </div>
      </div>
    </Page>
  )
}
