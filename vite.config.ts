import { defineConfig } from 'vite'
import { offlineBuild } from './scripts/offline.js'
import react from '@vitejs/plugin-react'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  plugins: [
    react(),
    offlineBuild(),
    adonisjs({
      entryPoints: ['inertia/app.tsx', 'inertia/offline/worker.ts'],
      reload: ['resources/views/**/*.edge'],
    }),
  ],

  /**
   * Define aliases for importing modules from
   * your frontend code
   */
  resolve: {
    alias: {
      '~/': `${import.meta.dirname}/inertia/`,
      '@generated': `${import.meta.dirname}/.adonisjs/client/`,
    },
  },

  server: {
    allowedHosts: ['all', 'willroy-bible.loca.lt'],
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
