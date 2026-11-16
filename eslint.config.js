import { configApp } from '@adonisjs/eslint-config'
import { react } from '@adonisjs/eslint-config/react'

export default configApp(...react, {
  rules: {
    // Pure graph and study models are shared by the browser and unit tests; no server runtime imports.
    '@adonisjs/no-backend-import-in-frontend': [
      'error',
      {
        allowed: [
          '../../shared/reference_graph.js',
          '../../shared/family_tree.js',
          '../../shared/reader_study.js',
          '../../shared/global_search.js',
          '../../shared/chapter_search.js',
          '../../shared/reader_entities.js',
          '../../shared/dashboard.js',
          '../../shared/study_activity.js',
          '../../shared/study_plans.js',
          '../../shared/study_quiz.js',
          '../../shared/openbible_geocoding.js',
        ],
      },
    ],
  },
})
