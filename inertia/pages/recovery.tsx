import { Link } from '@adonisjs/inertia/react'
import { Head, usePage } from '@inertiajs/react'
import { useState } from 'react'
import MarketingLayout from '~/layouts/marketing'
import '~/css/account.css'

export default function Recovery() {
  const code = usePage().flash.recoveryCode
  const [saved, setSaved] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  return (
    <>
      <Head title="Save your recovery code" />
      <div className="account-auth">
        <p className="tag">Account recovery</p>
        <h1>Keep a way back in.</h1>
        {code ? (
          <>
            <p className="account-intro">
              Save this code in your password manager or another safe place. You’ll need it if you
              forget your password. It works once and never expires.
            </p>
            <output className="account-recovery-code" aria-label="Your recovery code">
              {code}
            </output>
            <button
              className="btn btn--secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code)
                  setCopyStatus('Copied to clipboard.')
                } catch {
                  setCopyStatus('Select and copy the code above.')
                }
              }}
            >
              Copy recovery code
            </button>
            <p role="status" className="field__hint">
              {copyStatus}
            </p>
            <p className="account-local-note">
              This code is shown only once. A new code replaces any previous one.
            </p>
            <label className="account-confirm">
              <input
                type="checkbox"
                checked={saved}
                onChange={(event) => setSaved(event.target.checked)}
              />{' '}
              I have saved my recovery code
            </label>
            <Link
              href="/settings/account"
              className="btn btn--primary"
              onClick={(event) => {
                if (!saved) event.preventDefault()
              }}
              aria-disabled={!saved}
            >
              Continue to account
            </Link>
          </>
        ) : (
          <>
            <p className="account-intro">
              Your code is no longer displayed. If you did not save it, generate a new one in
              Account settings.
            </p>
            <Link className="btn btn--primary" href="/settings/account">
              Open account settings
            </Link>
          </>
        )}
      </div>
    </>
  )
}
Recovery.layout = [MarketingLayout]
