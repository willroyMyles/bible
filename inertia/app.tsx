import './css/app.css'
import './lib/install'
import { assetVersion } from './hooks/use_update_toast'
import { initializeWorkspace } from './lib/workspace'
import { initializeTheme } from './lib/theme'
import { client } from './client'
import { createRoot } from 'react-dom/client'
import { TuyauProvider } from '@adonisjs/inertia/react'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'
import { createInertiaApp, type ResolvedComponent } from '@inertiajs/react'

const appName = import.meta.env.VITE_APP_NAME || 'Bible'

createInertiaApp({
  defaults: {
    visitOptions: (_, options) => ({
      headers: {
        ...(assetVersion ? { 'X-Inertia-Version': assetVersion } : {}),
        ...options.headers,
        'X-Bible-Entry': new URL(import.meta.url).pathname,
      },
    }),
  },
  title: (title) => (title ? `${title} - ${appName}` : appName),
  resolve: async (name) => {
    const page = await resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx')
    )
    return page.default
  },
  async setup({ el, App, props }) {
    const theme = initializeTheme()
    const page = props.initialPage
    await initializeWorkspace(page.props.account?.id, !!page.props.offlineBundles)
    if (page.props.offlineBundles) {
      // The tab may know it is offline before the worker does.
      if (page.component === 'home' && !navigator.onLine) {
        window.location.replace('/bible')
        return
      }
      if (!navigator.onLine) page.props.offline = true
      page.props.preferences = { theme }
    }
    createRoot(el).render(
      <TuyauProvider client={client}>
        <App {...props} />
      </TuyauProvider>
    )
  },
  progress: {
    color: '#4B5563',
  },
})
