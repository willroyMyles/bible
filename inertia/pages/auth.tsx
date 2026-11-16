import { Link } from '@adonisjs/inertia/react'
import { Head, useForm } from '@inertiajs/react'
import { type FormEvent } from 'react'
import MarketingLayout from '~/layouts/marketing'
import AccountField from '~/components/account_field'
import '~/css/account.css'

export default function Auth({
  mode,
  next,
}: {
  mode: 'login' | 'signup' | 'recovery'
  next: string
}) {
  const form = useForm({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    code: '',
    next,
  })
  const title =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'recovery'
        ? 'Reset your password'
        : 'Welcome back'
  const target = mode === 'signup' ? '/signup' : mode === 'recovery' ? '/forgot-password' : '/login'
  const errors = form.errors as Record<string, string>
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    form.transform(() => ({ ...values, next }))
    form.post(target, {
      onSuccess: () => form.reset(),
      onError: () => document.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
    })
  }
  return (
    <>
      <Head title={title} />
      <div className="account-auth">
        <p className="tag">Your Bible companion</p>
        <h1>{title}</h1>
        <p className="account-intro">
          {mode === 'signup'
            ? 'A place for your account, with Scripture always open to explore.'
            : mode === 'recovery'
              ? 'Use the recovery code you saved when you created your account.'
              : 'Sign in to manage your Bible account.'}
        </p>
        <form onSubmit={submit} className="account-form" aria-busy={form.processing}>
          {errors.credentials && (
            <p className="field__error" role="alert">
              {errors.credentials}
            </p>
          )}
          {mode === 'signup' && (
            <AccountField label="Name" name="name" autoComplete="name" error={errors.name} />
          )}
          <AccountField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            error={errors.email}
          />
          {mode === 'recovery' && (
            <AccountField
              label="Recovery code"
              name="code"
              autoComplete="off"
              error={errors.code}
            />
          )}
          <AccountField
            label={mode === 'recovery' ? 'New password' : 'Password'}
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            error={errors.password}
          />
          {mode !== 'login' && (
            <>
              <AccountField
                label="Confirm password"
                name="password_confirmation"
                type="password"
                autoComplete="new-password"
                error={errors.password_confirmation}
              />
            </>
          )}
          {mode === 'login' && (
            <Link href="/forgot-password" className="il account-forgot">
              Forgot password?
            </Link>
          )}
          <button className="btn btn--primary" disabled={form.processing}>
            {form.processing
              ? 'Please wait…'
              : mode === 'signup'
                ? 'Create account'
                : mode === 'recovery'
                  ? 'Reset password'
                  : 'Sign in'}
          </button>
        </form>
        <p className="account-switch">
          {mode === 'login' ? (
            <>
              New here?{' '}
              <Link className="il" href={`/signup?next=${encodeURIComponent(next)}`}>
                Create an account
              </Link>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <Link className="il" href={`/login?next=${encodeURIComponent(next)}`}>
                Sign in
              </Link>
            </>
          )}
        </p>
        {mode === 'recovery' && (
          <p className="account-local-note">
            Without your password or recovery code, this account cannot be recovered. If you are
            still signed in elsewhere, you can manage your account there.
          </p>
        )}
        <p className="account-local-note">
          Your notebook and reading history are saved in this browser. Signing in does not upload or
          sync them.
        </p>
        <Link href="/bible" className="account-guest il">
          Continue reading without an account
        </Link>
      </div>
    </>
  )
}
Auth.layout = [MarketingLayout]
