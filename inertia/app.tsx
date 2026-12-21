import './css/app.css'
import { restoreTheme } from './lib/theme'
import { client } from './client'
import { createRoot } from 'react-dom/client'
import { TuyauProvider } from '@adonisjs/inertia/react'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'
import { createInertiaApp, type ResolvedComponent } from '@inertiajs/react'

const appName = import.meta.env.VITE_APP_NAME || 'Bible'

createInertiaApp({
  defaults: {
    visitOptions: (_, options) => ({
      headers: { ...options.headers, 'X-Bible-Entry': new URL(import.meta.url).pathname },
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
  setup({ el, App, props }) {
    const theme = restoreTheme()
    if (props.initialPage.props.offline) props.initialPage.props.preferences = { theme }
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
