import { Form } from '@adonisjs/inertia/react'
import { router, usePage } from '@inertiajs/react'
import { LogOut, Monitor } from 'lucide-react'
import AppLayout from '~/layouts/app'
import SettingsLayout from '~/layouts/settings'
import AccountField from '~/components/account_field'
import '~/css/account.css'

type Session = {
  id: number
  device: string
  createdAt: string
  lastUsedAt: string
  current: boolean
}
function deviceName(agent: string) {
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox\//.test(agent)
      ? 'Firefox'
      : /Chrome\//.test(agent)
        ? 'Chrome'
        : /Safari\//.test(agent)
          ? 'Safari'
          : 'Browser'
  const system = /iPhone|iPad/.test(agent)
    ? 'iOS'
    : /Android/.test(agent)
      ? 'Android'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Mac/.test(agent)
          ? 'Mac'
          : /Linux/.test(agent)
            ? 'Linux'
            : 'another device'
  return `${browser} on ${system}`
}
function FormError({ errors }: { errors: Record<string, string> }) {
  return errors.credentials ? (
    <p className="field__error" role="alert">
      {errors.credentials}
    </p>
  ) : null
}

export default function Account({
  sessions,
  hasRecoveryCode,
}: {
  sessions: Session[]
  hasRecoveryCode: boolean
}) {
  const account = usePage().props.account
  if (!account) return null
  return (
    <div className="account-settings">
      <section className="section" aria-labelledby="account-profile">
        <div className="section__header">
          <h2 id="account-profile" className="section__title">
            Your account
          </h2>
          <p className="section__description">Update your name and sign-in email.</p>
        </div>
        <Form
          action="/settings/account/profile"
          method="post"
          errorBag="profile"
          resetOnSuccess={['current_password']}
          className="account-form"
          key={`${account.name}-${account.email}`}
        >
          {({ errors, processing }) => (
            <>
              <FormError errors={errors} />
              <AccountField
                label="Name"
                name="name"
                autoComplete="name"
                defaultValue={account.name}
                error={errors.name}
              />
              <AccountField
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={account.email}
                error={errors.email}
              />
              <AccountField
                label="Current password"
                name="current_password"
                type="password"
                autoComplete="current-password"
                error={errors.current_password}
              />
              <button className="btn btn--primary" disabled={processing}>
                {processing ? 'Saving…' : 'Save account details'}
              </button>
            </>
          )}
        </Form>
      </section>
      <section className="section" aria-labelledby="account-password">
        <div className="section__header">
          <h2 id="account-password" className="section__title">
            Change password
          </h2>
          <p className="section__description">
            Changing your password signs out your other sessions.
          </p>
        </div>
        <Form
          action="/settings/account/password"
          method="post"
          errorBag="password"
          resetOnSuccess
          className="account-form"
        >
          {({ errors, processing }) => (
            <>
              <FormError errors={errors} />
              <AccountField
                label="Current password"
                name="current_password"
                type="password"
                autoComplete="current-password"
                error={errors.current_password}
              />
              <AccountField
                label="New password"
                name="password"
                type="password"
                autoComplete="new-password"
                error={errors.password}
              />
              <AccountField
                label="Confirm new password"
                name="password_confirmation"
                type="password"
                autoComplete="new-password"
                error={errors.password_confirmation}
              />
              <button className="btn btn--secondary" disabled={processing}>
                {processing ? 'Updating…' : 'Change password'}
              </button>
            </>
          )}
        </Form>
      </section>
      <section className="section" aria-labelledby="account-recovery">
        <div className="section__header">
          <h2 id="account-recovery" className="section__title">
            Account recovery
          </h2>
          <p className="section__description">
            {hasRecoveryCode
              ? 'Your recovery code is active. A new code replaces the previous one.'
              : 'Generate a recovery code so you can reset a forgotten password.'}{' '}
            Keep it somewhere safe. Each code can be used once and has no time limit.
          </p>
        </div>
        <Form
          action="/settings/account/recovery"
          method="post"
          errorBag="recovery"
          resetOnSuccess
          className="account-form"
        >
          {({ errors, processing }) => (
            <>
              <FormError errors={errors} />
              <AccountField
                label="Current password"
                name="current_password"
                type="password"
                autoComplete="current-password"
                error={errors.current_password}
              />
              <button className="btn btn--secondary" disabled={processing}>
                {processing ? 'Generating…' : 'Generate recovery code'}
              </button>
            </>
          )}
        </Form>
      </section>
      <section className="section" aria-labelledby="account-sessions">
        <div className="section__header">
          <h2 id="account-sessions" className="section__title">
            Signed-in sessions
          </h2>
          <p className="section__description">
            Sessions stay active until you sign out, revoke them, or reset your password.
          </p>
        </div>
        <ul className="account-sessions">
          {sessions.map((session) => (
            <li key={session.id}>
              <Monitor size={19} />
              <div>
                <strong>
                  {deviceName(session.device)}{' '}
                  {session.current && <span className="tag">This session</span>}
                </strong>
                <span>Last active {new Date(session.lastUsedAt).toLocaleString()}</span>
                <span>Signed in {new Date(session.createdAt).toLocaleString()}</span>
              </div>
              <Form action={`/settings/account/sessions/${session.id}`} method="delete">
                {({ processing }) => (
                  <button
                    disabled={processing}
                    className="il"
                    aria-label={`Sign out ${session.current ? 'this session' : deviceName(session.device)}`}
                  >
                    Sign out
                  </button>
                )}
              </Form>
            </li>
          ))}
        </ul>
        {sessions.length > 1 && (
          <Form action="/settings/account/sessions/others" method="delete">
            {({ processing }) => (
              <button className="btn btn--secondary" disabled={processing}>
                Sign out other sessions
              </button>
            )}
          </Form>
        )}
      </section>
      <p className="account-local-note">
        Your notebook and reading history stay in this browser, including after sign-out. They are
        not synced to your account. Use Study notes → Backup to export them before clearing browser
        data.
      </p>
      <button className="btn btn--secondary" onClick={() => router.post('/logout')}>
        <LogOut size={16} /> Sign out
      </button>
    </div>
  )
}
Account.layout = [AppLayout, SettingsLayout]
