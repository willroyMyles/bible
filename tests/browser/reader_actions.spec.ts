import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'

const progress = (
  book: string,
  chapter: number,
  translation: string
) => `new Promise((resolve, reject) => {
  const request = indexedDB.open('bible-study', 1)
  request.onsuccess = () => {
    const db = request.result
    const read = db.transaction('workspace').objectStore('workspace').get('data')
    read.onsuccess = () => {
      db.close()
      resolve(read.result.history.find(h => h.book === '${book}' && h.chapter === ${chapter} && h.translation === '${translation}')?.completed)
    }
    read.onerror = () => reject(read.error)
  }
})`

test('selection actions keep a gap, mark selected verses and preserve word context', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=web')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(16, 11, 16, 16))
  const bar = page.getByRole('group', { name: 'Selected scripture actions' })
  await bar.waitFor()
  const rect = await bar.boundingBox()
  assert.isAtLeast(rect!.x, 8)
  assert.isAtMost(rect!.x + rect!.width, 382)
  assert.isTrue(
    await page.evaluate<boolean>(`(() => {
    const text = getSelection().getRangeAt(0).getBoundingClientRect()
    const popup = document.querySelector('.study-selection-popup').getBoundingClientRect()
    return popup.bottom + 12 <= text.top || popup.top >= text.bottom + 12
  })()`)
  )
  await page.screenshot({ path: 'tmp/reader-selection-mobile.png' })
  await bar.getByRole('button', { name: 'Strong’s for selected scripture' }).hover()
  const tooltip = `getComputedStyle(document.querySelector('.study-selection-popup [data-tooltip="Word study"]'), '::after')`
  assert.equal(await page.evaluate<string>(`${tooltip}.transitionDelay`), '0.25s')
  await page.waitForFunction(`${tooltip}.visibility === 'visible'`, undefined, { timeout: 2000 })
  await page.getByRole('button', { name: 'Word study', exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.waitFor()
  assert.equal(await modal.locator('.strong-context mark').textContent(), 'loved')
  assert.equal(await modal.locator('h2').first().textContent(), 'loved')
  await modal.getByRole('button', { name: 'loved', exact: true }).click()
  assert.equal(await modal.locator('.strong-context mark').textContent(), 'loved')
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await page.locator('#verse-18').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(18, 0, 19, 10))
  await bar.getByRole('button', { name: 'Mark selected scripture as read' }).click()
  await bar.waitFor({ state: 'hidden' })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.sameMembers(await page.evaluate<number[]>(progress('john', 3, 'web')), [16, 18, 19])
  await page.getByRole('button', { name: 'Next chapter: John 4' }).click()
  await page.getByRole('button', { name: 'Mark as read and next chapter' }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  await page.reload()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.sameMembers(
    await page.evaluate<number[]>(progress('john', 3, 'web')),
    Array.from({ length: 36 }, (_, index) => index + 1)
  )
  assert.equal(
    await page.locator('.bible-chapters a[aria-label="John 3"]').getAttribute('data-read'),
    'true'
  )
})

test('saving ranges and following a thread adds progress without completing the chapter', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=web&verse=5')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await page.getByLabel('Through verse').selectOption('18')
  await page.getByRole('button', { name: 'Save annotation' }).click()
  await page.getByRole('button', { name: 'Edit annotation on verse 18' }).waitFor()
  await page.locator('#verse-10').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(10, 0, 11, 8))
  await page.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  await page.getByLabel('Your question', { exact: true }).fill('What did Jesus mean?')
  await page.getByRole('button', { name: 'Save question' }).click()
  await page.getByRole('button', { name: 'View 1 question on John 3:10' }).waitFor()
  await page.getByRole('tab', { name: 'Cross-references', exact: true }).click()
  await page.getByLabel('Thread verse').selectOption('8')
  await page.getByRole('heading', { name: 'John 3:8', exact: true }).waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.sameMembers(
    await page.evaluate<number[]>(progress('john', 3, 'web')),
    [5, 8, 10, 11, 16, 17, 18]
  )
})

test('reader highlights without an outline, excludes lowercase father and maps Egypt directly', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=43&verse=2&translation=asv')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('#verse-2').waitFor()
  assert.include(await page.locator('#verse-2').textContent(), 'their father')
  assert.equal(
    await page.locator('#verse-2 .study-entity-word').filter({ hasText: 'father' }).count(),
    0
  )
  await page.goto('/bible?book=genesis&chapter=13&verse=1&translation=web')
  const egypt = page.locator('#verse-1').getByRole('button', { name: 'Explain Egypt' })
  await egypt.waitFor()
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('#verse-1')).outlineStyle"
    ),
    'none'
  )
  await egypt.click()
  const map = page.getByRole('link', { name: 'Show Egypt on the 3D atlas' })
  await map.waitFor()
  await page.waitForFunction(
    "document.querySelector('.study-reader-shell').getAnimations().length === 0"
  )
  await page.screenshot({ path: 'tmp/reader-map-link.png' })
  await map.click()
  await page.locator('.pg h3').filter({ hasText: 'Egypt' }).waitFor()
  assert.include(page.url(), 'place=egypt_memphis')
  assert.include(page.url(), 'translation=web')
  await page.screenshot({ path: 'tmp/reader-map-egypt.png' })
  await page.goto('/bible?book=genesis&chapter=14&verse=1&translation=kjv')
  await page.locator('#verse-1').getByRole('button', { name: 'Explain Ellasar' }).click()
  await page.getByRole('link', { name: 'Show Ellasar on the 3D atlas' }).click()
  await page.locator('.pg h3').filter({ hasText: 'Ellasar' }).waitFor()
  assert.include(page.url(), 'place=study-')
})

test('older study notes count on reopening the chapter and respect omitted verses', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=acts&chapter=8&translation=rv')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.evaluate(`new Promise((resolve, reject) => {
    const request = indexedDB.open('bible-study', 1)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('workspace', 'readwrite')
      const store = tx.objectStore('workspace')
      const read = store.get('data')
      read.onsuccess = () => {
        const data = read.result
        data.history = []
        data.questions = [{
          id: 'legacy', book: 'acts', chapter: 8, translation: 'rv', start: 36, end: 38,
          quote: 'water', question: 'What happened here?', answers: [], updatedAt: new Date().toISOString()
        }]
        store.put(data, 'data')
      }
      tx.oncomplete = () => { db.close(); resolve(true) }
      tx.onerror = () => reject(tx.error)
    }
  })`)
  await page.reload()
  await page.getByRole('button', { name: 'View 1 question on Acts 8:38' }).waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.sameMembers(await page.evaluate<number[]>(progress('acts', 8, 'rv')), [36, 38])
})
