import { defineConfig } from 'vite'
import { offlineBuild } from './scripts/offline.js'
import react from '@vitejs/plugin-react'
import adonisjs from '@adonisjs/vite/client'
import pkg from './package.json' with { type: 'json' }

const version = process.env.BIBLE_BUILD_VERSION ?? pkg.version

export default defineConfig({
  plugins: [
    react(),
    offlineBuild(version),
    adonisjs({
      entryPoints: ['inertia/app.tsx'],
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
    allowedHosts: ['all', 'willroy-bible.loca.lt', 'weak-cities-ask-kbqg.loca.lt'],
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
