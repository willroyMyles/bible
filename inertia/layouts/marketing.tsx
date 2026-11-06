import Logo from '~/components/logo'
import { type ReactNode } from 'react'
import { Link } from '@adonisjs/inertia/react'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="header header--floating">
        <div className="header__inner">
          <Logo size={28} />
          <nav className="header__right" aria-label="Main navigation">
            <ThemeToggle />
            <Link route="names.index" className="btn btn--primary btn--sm">
              Open library
            </Link>
          </nav>
        </div>
      </header>
      <main id="main-content">{children}</main>
      <FlashToasts />
    </>
  )
}
