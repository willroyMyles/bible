import { test } from '@japa/runner'
import { emptyStudy } from '../../shared/reader_study.js'

test('a legacy workspace with 101 sets can reopen, export and merge without losing annotations', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/study-notes?tab=organize')
  const data = emptyStudy()
  const sets = Array.from({ length: 101 }, (_, i) => 'Group ' + i)
  const original = {
    ...data,
    sets,
    activeSet: sets[100],
    annotations: [
      {
        id: 'one',
        book: 'john',
        chapter: 3,
        translation: 'kjv',
        start: 16,
        end: 16,
        set: sets[100],
        color: '',
        underline: false,
        note: 'Retain me',
        quote: 'For God',
        tags: [],
        updatedAt: new Date().toISOString(),
      },
    ],
  }
  await page.getByText(/Saved in this browser · Export/).waitFor()
  await page.evaluate(`new Promise((resolve,reject)=>{
   const req=indexedDB.open('bible-study',1)
   req.onsuccess=()=>{
     const tx=req.result.transaction('workspace','readwrite')
     tx.objectStore('workspace').put(${JSON.stringify(original)},'data')
     tx.oncomplete=()=>resolve(true)
     tx.onerror=()=>reject(tx.error)
   }
  })`)
  await page.reload()
  await page.getByText(/Your study has 101 sets/).waitFor()
  await page.getByRole('button', { name: 'Export raw recovery copy' }).waitFor()
  assert.isTrue(await page.getByRole('button', { name: 'Create set' }).isDisabled())
  page.once('dialog', (dialog) => void dialog.accept('Group 0'))
  await page.getByRole('button', { name: 'Merge set' }).last().click()
  await page.getByText(/Your study has 101 sets/).waitFor({ state: 'hidden' })
  await page.getByText(/Saved in this browser · Export/).waitFor()
  await page.reload()
  await page.getByText(/Limit of 100/).waitFor()
  assert.isTrue(await page.getByRole('button', { name: 'Create set' }).isDisabled())
  await page.getByRole('tab', { name: 'All notes' }).click()
  await page
    .getByText(/Retain me/)
    .first()
    .waitFor()
})

test('progress from a different chapter does not replace the home or dashboard resume position', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=web&verse=16')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  await saved.waitFor()
  await page.getByRole('link', { name: 'John 4', exact: true }).click({ button: 'right' })
  await page.getByRole('button', { name: 'Mark chapter as read', exact: true }).click()
  await saved.waitFor()
  await page.goto('/dashboard')
  await page.getByRole('link', { name: /Continue reading · John 3/ }).waitFor()
  await page.goto('/')
  await page.getByRole('link', { name: /Continue John 3/ }).waitFor()
})

test('local search does not submit a query and typing saves one note record', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  const drawer = page.getByRole('complementary', { name: 'Global notebook' })
  await drawer.getByRole('button', { name: 'New note' }).click()
  const input = drawer.getByLabel('Notes', { exact: true })
  await input.waitFor()
  await drawer.getByLabel('Note title').fill('Private study')
  await drawer.getByText('Saved', { exact: true }).waitFor()
  await page.evaluate(`(()=>{
    window.writes=[]
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(value,key){
      if(this.name==='workspace')window.writes.push(key)
      return put.apply(this,arguments)
    }
  })()`)
  await input.pressSequentially('twenty private words')
  await drawer.getByText('Saved', { exact: true }).waitFor()
  const keys = await page.evaluate<string[]>('window.writes')
  assert.lengthOf(keys, 1)
  assert.match(keys[0], /^edit:notebook:/)
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  assert.equal(await page.locator('.notebook-entry').count(), 0)
  const requests: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/search') requests.push(r.url())
  })
  await page.getByRole('button', { name: 'Global search', exact: true }).click()
  await page.getByLabel(/My notes only/).check()
  await page
    .getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
    .fill('twenty private')
  await page
    .getByRole('option', { name: /twenty private/ })
    .first()
    .waitFor()
  await page.waitForTimeout(350)
  assert.deepEqual(requests, [])
  await page.goto('/')
  const resume = page.getByRole('complementary', { name: 'Continue studying' })
  await resume.getByText('Recent note').waitFor()
  await resume.locator('a[href*="?note="]').click()
  await page.getByLabel('Notes', { exact: true }).waitFor()
})

test('a fresh Bible opening reuses Genesis and the list and graph share filters', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/bible') requests.push(request.url())
  })
  await page.goto('/bible')
  await page.getByRole('heading', { name: 'Genesis 1', exact: true }).waitFor()
  assert.lengthOf(requests, 1)
  await page.goto('/bible?book=matthew&chapter=4&verse=4&translation=web&threads=incoming')
  await page.getByRole('link', { name: 'Show in List' }).click()
  await page.getByRole('article', { name: 'Matthew 6:11' }).waitFor()
  assert.equal(await page.getByLabel('Community votes').inputValue(), 'supported')
  const views = page.getByRole('navigation', { name: 'Reference views' })
  await views.getByRole('link', { name: 'Graph' }).click()
  await page.getByText('16 verse connections shown').waitFor()
  await views.getByRole('link', { name: 'List' }).click()
  await page.getByRole('article', { name: 'Matthew 6:11' }).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('direction'), 'incoming')
  await page.getByText('Return to Matthew 4:4 · WEB').waitFor()
})
