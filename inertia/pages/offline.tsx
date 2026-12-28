import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'

export default function Offline() {
  return (
    <Page
      title="Unavailable offline"
      description="Reconnect to open this page. Your downloaded Bible and study notes are available here."
    >
      <div className="study-actions">
        <Link className="btn btn--primary" href="/bible">
          Open Bible
        </Link>
        <Link className="btn btn--secondary" href="/study-notes">
          Notebook
        </Link>
        <Link className="btn btn--secondary" href="/downloads">
          View downloads
        </Link>
        <button className="btn btn--secondary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    </Page>
  )
}
Offline.layout = [AppLayout]
