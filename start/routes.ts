/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.on('/').renderInertia('home', {}).as('home')
router.get('/dashboard', [controllers.Dashboard, 'index']).as('dashboard')
router.get('/bible', [controllers.Bible, 'index']).as('bible.index')
router.get('/bible/reference', [controllers.Bible, 'reference']).as('bible.reference')
router.get('/bible/chapter', [controllers.Bible, 'chapter']).as('bible.chapter')
router.get('/concordance', [controllers.Concordance, 'index']).as('concordance.index')
router.get('/concordance/lookup', [controllers.Concordance, 'lookup']).as('concordance.lookup')
router.on('/study-notes').renderInertia('study_notes', {}).as('studyNotes.index')
router.get('/reference', [controllers.References, 'index']).as('reference.index')
router.get('/cross-references', [controllers.CrossReferences, 'index']).as('crossReferences.index')
router
  .get('/cross-references/book-references', [controllers.CrossReferences, 'bookReferences'])
  .as('crossReferences.bookReferences')
router
  .get('/cross-references/graph-data', [controllers.CrossReferences, 'graph'])
  .as('crossReferences.graph')
router.get('/names', [controllers.Names, 'index']).as('names.index')
router.post('/names/sync', [controllers.Names, 'sync']).as('names.sync')

router.get('/atlas', [controllers.Atlas, 'index']).as('atlas.index')
router.get('/atlas/:id', [controllers.Atlas, 'show']).as('atlas.show')
router.get('/names/:id', [controllers.Names, 'show']).as('names.show')

router.get('/family-tree', [controllers.FamilyTree, 'index']).as('familyTree.index')
