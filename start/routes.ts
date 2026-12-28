/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { numberingOverrides } from '../shared/offline.js'
import { controllers } from '#generated/controllers'
import app from '@adonisjs/core/services/app'
import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import { canImport, publicAccount } from '#services/accounts'
import { esvEnabled } from '#services/esv'
import pkg from '../package.json' with { type: 'json' }

router.get('/version.json', ({ inertia, response, request, account }) => {
  response.header('Cache-Control', 'no-store')
  response.header('X-Inertia-Version', inertia.getVersion())
  response.header('X-Bible-ESV', esvEnabled() ? '1' : '0')
  // A downloaded start page is anonymous. Restore its session without reloading the passage.
  if (request.header('X-Bible-Session') === '1') {
    response.header('Cache-Control', 'private, no-store')
    return {
      version: pkg.version,
      canImport: canImport(account),
      account: account ? publicAccount(account.user) : null,
    }
  }
  return { version: pkg.version }
})

const Offline = () => import('#controllers/offline_controller')
router.get('/offline/library', [Offline, 'library'])
router.get('/offline/atlas', [Offline, 'atlas'])

// Serve at the root so the installed reader can handle a cold start on any page.
router.get('/offline-worker.js', ({ response }) => {
  response.header('Cache-Control', 'no-cache')
  return response.download(app.publicPath('assets/offline-worker.js'))
})

router
  .get('/', async ({ inertia }) => {
    const { bibleBooks, chapterVerseCounts } = await import('#services/bible_reader')
    const { inventory } = await import('#services/dashboard')
    const { translations } = await inventory()
    return inertia.render('home', {
      numbering: numberingOverrides(translations),
      books: bibleBooks.map((book) => ({
        ...book,
        chapterVerseCounts: chapterVerseCounts[book.id],
      })),
    })
  })
  .as('home')
router.on('/downloads').renderInertia('downloads', {}).as('downloads')
router.get('/dashboard', [controllers.Dashboard, 'index']).as('dashboard')
router.get('/bible', [controllers.Bible, 'index']).as('bible.index')
router.get('/bible/reference', [controllers.Bible, 'reference']).as('bible.reference')
router.get('/bible/threads', [controllers.Bible, 'threads']).as('bible.threads')
router.get('/bible/chapter', [controllers.Bible, 'chapter']).as('bible.chapter')
router.get('/bible/analysis', [controllers.Bible, 'analysis']).as('bible.analysis')
const BibleResources = () => import('#controllers/bible_resources_controller')
router.get('/bible/resources/catalog', [BibleResources, 'catalog']).as('bible.resources.catalog')
router.get('/bible/resources/chapter', [BibleResources, 'chapter']).as('bible.resources.chapter')
router.get('/concordance', [controllers.Concordance, 'index']).as('concordance.index')
router.get('/concordance/lookup', [controllers.Concordance, 'lookup']).as('concordance.lookup')
router.get('/concordance/chapter', [controllers.Concordance, 'chapter']).as('concordance.chapter')
router.get('/concordance/verse', [controllers.Concordance, 'verse']).as('concordance.verse')
router.on('/links').renderInertia('links', {}).as('links.index')
router.on('/study-notes').renderInertia('study_notes', {}).as('studyNotes.index')
const StudyPlans = () => import('#controllers/study_plans_controller')
router.get('/study-plans', [StudyPlans, 'index']).as('studyPlans.index')
router.get('/study-plans/:plan', [StudyPlans, 'index']).as('studyPlans.show')
router.get('/study-plans/:plan/:lesson', [StudyPlans, 'index']).as('studyPlans.lesson')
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
router.get('/atlas/map/passage', [controllers.Atlas, 'passage']).as('atlas.passage')
router.get('/atlas/map/place/:id', [controllers.Atlas, 'profile']).as('atlas.profile')
router.get('/atlas/:id', [controllers.Atlas, 'show']).as('atlas.show')
router.get('/names/:id', [controllers.Names, 'show']).as('names.show')

router.on('/timeline').renderInertia('timeline', {}).as('timeline.index')
router.get('/family-tree', [controllers.FamilyTree, 'index']).as('familyTree.index')

router.get('/devotionals', [controllers.Devotionals, 'index']).as('devotionals.index')
router.get('/settings', [controllers.Devotionals, 'settings']).as('settings.index')
router
  .post('/settings/devotionals', [controllers.Devotionals, 'update'])
  .as('settings.devotionals.update')
router
  .post('/settings/devotionals/sync', [controllers.Devotionals, 'sync'])
  .as('settings.devotionals.sync')

router.get('/search', [() => import('#controllers/search_controller'), 'index']).as('search.index')

const StudyCopies = () => import('#controllers/study_copies_controller')
const Accounts = () => import('#controllers/accounts_controller')
for (const path of ['/login', '/signup', '/forgot-password']) {
  router.get(path, [Accounts, 'form']).as(`accounts.${path.slice(1)}.form`)
}
router.post('/signup', [Accounts, 'signup']).use(middleware.accountAttempt())
router.post('/login', [Accounts, 'login']).use(middleware.accountAttempt())
router.post('/forgot-password', [Accounts, 'reset']).use(middleware.accountAttempt())
router.post('/logout', [Accounts, 'logout'])
router
  .group(() => {
    router.get('/account/study-copy', [StudyCopies, 'show'])
    router.post('/account/study-copy', [StudyCopies, 'update'])
    router.delete('/account/study-copy', [StudyCopies, 'update']).as('study_copies.remove')
    router.get('/settings/account', [Accounts, 'account']).as('settings.account')
    router.get('/account/recovery', [Accounts, 'recovery'])
    router.post('/settings/account/profile', [Accounts, 'profile']).use(middleware.accountAttempt())
    router
      .post('/settings/account/password', [Accounts, 'password'])
      .use(middleware.accountAttempt())
    router
      .post('/settings/account/recovery', [Accounts, 'newRecoveryCode'])
      .use(middleware.accountAttempt())
    router.delete('/settings/account/sessions/:id', [Accounts, 'revoke'])
  })
  .use(middleware.account())
