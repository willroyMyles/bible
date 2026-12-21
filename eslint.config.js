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
          '../../shared/chronology.js',
          '../../shared/reader_study.js',
          '../../shared/esv.js',
          '../../shared/bible_catalog.js',
          '../../shared/global_search.js',
          '../../shared/chapter_search.js',
          '../../shared/reader_entities.js',
          '../../shared/dashboard.js',
          '../../shared/study_activity.js',
          '../../shared/study_plans.js',
          '../../shared/passage_query.js',
          '../../shared/offline.js',
          '../../shared/analyze_passage.js',
          '../../shared/scripture_reader.js',
          '../../shared/scripture_search.js',
          '../../shared/topics.js',
          '../../shared/cross_references.js',
          '../../shared/reader_threads.js',
          '../../shared/scripture_links.js',
          '../../shared/study_backup.js',
          '../../shared/study_quiz.js',
          '../../shared/openbible_geocoding.js',
        ],
      },
    ],
  },
})
