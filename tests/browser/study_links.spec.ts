import { test } from '@japa/runner'
import { emptyStudy, passageUrl } from '../../shared/reader_study.js'

function seedStudy(study: unknown) {
  return `new Promise((resolve,reject)=>{
    const request=indexedDB.open('bible-study',1)
    request.onsuccess=()=>{
      const tx=request.result.transaction('workspace','readwrite')
      tx.objectStore('workspace').put(${JSON.stringify(study)},'data')
      tx.oncomplete=()=>{request.result.close();resolve(true)}
      tx.onabort=()=>reject(tx.error)
    }
  })`
}

test('readers build, split and rejoin mixed chains without removing the sources', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/study-notes')
  await page.getByText(/Saved in this browser · Export/).waitFor()
  const source = { title: 'Notebook', href: '/study-notes' }
  const passage = { title: 'John 3:16–17', href: passageUrl('john', 3, 'bsb', 16, 17) }
  const updatedAt = new Date().toISOString()
  const study = {
    ...emptyStudy(),
    questions: ['What is love?', 'Who receives it?'].map((question, i) => ({
      id: 'q' + i,
      question,
      source,
      answers: [],
      updatedAt,
    })),
    notebook: [
      {
        id: 'a',
        title: 'Love gives',
        text: 'A gift',
        tags: [],
        color: '',
        source: passage,
        updatedAt,
      },
      { id: 'b', title: 'General thoughts', text: '', tags: [], color: '', source, updatedAt },
      {
        id: 'c',
        title: 'A short verse',
        text: 'A moment of grief',
        tags: [],
        color: '',
        source: { title: 'John 11:35', href: passageUrl('john', 11, 'kjv', 35) },
        updatedAt,
      },
    ],
    annotations: [
      {
        id: 'a',
        book: 'john',
        chapter: 3,
        start: 16,
        end: 16,
        translation: 'kjv',
        color: '',
        underline: false,
        set: 'Study',
        note: 'Given freely',
        tags: [],
        quote: 'For God so loved the world',
        updatedAt,
      },
    ],
  }
  await page.evaluate(seedStudy(study))
  await page.reload()
  await page.getByRole('button', { name: /A short verse/ }).scrollIntoViewIfNeeded()
  await page
    .locator('.notebook-verse')
    .filter({ hasText: /Jesus wept/ })
    .waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: /What is love/ }).click()
  await page.locator('.study-question-body').getByText('Add to chain').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Start a new chain').click()
  await dialog.getByText('Added to Links').waitFor()
  await dialog.getByText('View chain', { exact: false }).click()
  const boards = page.locator('.chain-board')
  const cards = page.locator('.link-card')
  const add = async () => {
    await boards.first().getByRole('button', { name: 'Add link', exact: true }).click()
    await dialog.waitFor()
  }
  for (const title of ['Who receives it?', 'Love gives', 'John 3:16']) {
    await add()
    if (title === 'Love gives') {
      await dialog
        .getByRole('button', { name: /Love gives/ })
        .getByText(passage.title)
        .waitFor()
      const plain = dialog.getByRole('button', { name: /General thoughts/ })
      assert.notInclude(await plain.innerText(), 'Notebook')
    }
    await dialog.getByText(title, { exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  const annotation = cards.nth(3)
  await annotation
    .locator('blockquote')
    .getByText(/only begotten Son/)
    .waitFor()
  await annotation.getByText('Given freely').waitFor()
  const note = cards.nth(2)
  assert.equal(
    await note.getByRole('link', { name: 'Love gives' }).getAttribute('href'),
    '/study-notes?note=a'
  )
  assert.equal(
    await note.getByRole('link', { name: passage.title }).getAttribute('href'),
    passage.href
  )
  await note.scrollIntoViewIfNeeded()
  const quote = note.locator('blockquote')
  await quote.getByText(/His one and only Son/).waitFor()
  await quote.getByText(/to save the world through Him/).waitFor()
  assert.deepEqual(await quote.locator('sup').allTextContents(), ['16 ', '17 '])
  await note.getByText('A gift', { exact: true }).waitFor()
  await add()
  await dialog.getByText('Cross-references', { exact: true }).click()
  assert.equal(await dialog.getByRole('searchbox').inputValue(), 'John 3:16')
  await dialog.locator('.link-results button').first().click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await cards.count(), 5)
  await cards.nth(2).locator('textarea').fill('Love connects these thoughts.')
  await boards.getByRole('button', { name: 'Break link after item 2' }).click()
  await page.getByText(/Split into two chains/).waitFor()
  await page.reload()
  await boards.nth(1).waitFor()
  assert.equal(await boards.first().locator('article').count(), 2)
  assert.equal(await boards.nth(1).locator('article').count(), 3)
  assert.equal(await cards.nth(2).locator('textarea').inputValue(), 'Love connects these thoughts.')
  const search = page.getByRole('searchbox', { name: 'Search chains' })
  await search.fill(passage.title)
  await page
    .locator('.chain-strip li[data-match]')
    .getByRole('link', { name: 'Love gives' })
    .waitFor()
  await search.fill('connects these thoughts')
  assert.equal(await boards.count(), 1)
  await boards.getByRole('button', { name: 'Love gives', exact: true }).click()
  assert.isFalse(await cards.first().isVisible())
  await boards.getByRole('button', { name: 'Love gives', exact: true }).click()
  await search.clear()
  await page.setViewportSize({ width: 390, height: 844 })
  await add()
  await dialog.getByText('Join chain', { exact: true }).click()
  await dialog.getByText('Love gives').click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await boards.count(), 1)
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await boards.getByRole('button', { name: 'Remove link 3', exact: true }).click()
  await dialog.getByRole('button', { name: 'Remove link', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await cards.count(), 4)
  await add()
  await dialog.getByText('Love gives', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await cards.first().getByRole('link').click()
  await page.getByLabel('Add an answer', { exact: true }).fill('Love gives life.')
  await page.getByRole('button', { name: 'Save answer' }).click()
  await page
    .getByRole('list', { name: 'Answers' })
    .getByText('Love gives life.', { exact: true })
    .waitFor()
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Links', exact: true })
    .click()
  await cards.first().getByText('Love gives life.', { exact: true }).waitFor()
  await page.route('**/bible/chapter?book=john&chapter=11&**', (route) => route.abort(), {
    times: 1,
  })
  await add()
  await dialog.getByText('A short verse', { exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await cards.last().getByRole('button', { name: 'Retry' }).click()
  await cards.last().locator('blockquote').getByText('Jesus wept.', { exact: true }).waitFor()
}).timeout(60000)

test('a new chain accepts passages and custom links, and opens the selected cross-reference', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/links')
  await page.getByRole('searchbox', { name: 'Search Bible & library' }).fill('John 3:16')
  await page.locator('.link-results button').first().click()
  const cards = page.locator('.link-card')
  await cards
    .first()
    .getByText(/For God so loved the world/)
    .waitFor()
  assert.equal(await cards.first().locator('.link-content > p').count(), 0)
  await page.getByText('Add before').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Custom', { exact: true }).click()
  await dialog.getByLabel('Title', { exact: true }).fill('A gift of love')
  await dialog.getByLabel('URL (optional)').fill('javascript:alert(1)')
  assert.isTrue(await dialog.getByText('Add link', { exact: true }).last().isDisabled())
  await dialog.getByLabel('URL (optional)').clear()
  await dialog.getByRole('button', { name: 'Add link', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await cards.first().getByText('A gift of love').waitFor()
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await dialog.getByText('Cross-references', { exact: true }).click()
  await dialog.locator('.link-results button').nth(3).click()
  await dialog.waitFor({ state: 'hidden' })
  const connection = cards.last().locator('h3 a')
  await cards
    .last()
    .locator('blockquote')
    .first()
    .getByText(/only begotten Son/)
    .waitFor()
  await cards.last().locator('.link-passage').nth(1).scrollIntoViewIfNeeded()
  await cards.last().locator('blockquote').nth(1).waitFor()
  const id = decodeURIComponent((await connection.getAttribute('href'))!.split('#')[1])
  await connection.click()
  const target = page.locator('[id="' + id + '"]')
  await target.waitFor()
  await page.waitForFunction(
    `document.getElementById(${JSON.stringify(id)}).getBoundingClientRect().top < window.innerHeight`
  )
  await target.getByText('Add to chain').click()
  await dialog.getByText(/View chain/).waitFor()
}).timeout(30000)

test('Links reads saved and written passages across card types without losing the original content', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/links')
  await page.getByRole('searchbox', { name: 'Search Bible & library' }).waitFor()
  const updatedAt = new Date().toISOString()
  const targets = [
    { kind: 'Notebook', href: '/study-notes?question=q' },
    { kind: 'Notebook', href: '/study-notes?tab=sermons&note=s' },
    {
      kind: 'Passage',
      title: 'John 1:1–5',
      href: passageUrl('john', 1, 'kjv', 1, 5),
      detail: 'Morning reading',
    },
    { kind: 'Library', title: 'Grief', href: '/reference', detail: 'See John 11:35.' },
    { kind: 'Custom', title: 'Read Psalm 23:1 and Psalm 23:1 again', href: '', detail: '' },
    {
      kind: 'Cross-reference',
      title: 'John 3:16 ← John 1:51–2:2',
      href: '/cross-references?verse=John+3%3A16&translation=bsb',
      detail: 'Short preview',
    },
    {
      kind: 'Custom',
      title: 'The Jordan',
      href: '/atlas?passage=John+3%3A16&translation=bsb',
      detail: '',
    },
    { kind: 'Custom', title: 'No verse', href: '', detail: '' },
  ]
  await page.evaluate(
    seedStudy({
      ...emptyStudy(),
      questions: [
        {
          id: 'q',
          question: 'Why give?',
          book: 'john',
          chapter: 3,
          start: 16,
          end: 17,
          translation: 'bsb',
          quote: 'so loved',
          answers: [{ id: 'a', text: 'A generous gift', updatedAt }],
          updatedAt,
        },
      ],
      sermons: [
        {
          id: 's',
          title: 'A message',
          speaker: 'Sam',
          date: '2026-12-01',
          updatedAt,
          html: '<p>The gift</p><blockquote><a href="/bible?book=john&chapter=3&translation=bsb&verse=16">John 3:16 (BSB)</a></blockquote>',
        },
      ],
      chains: [
        {
          id: 'test',
          updatedAt,
          links: targets.map((target, i) => ({ id: String(i), target, reflection: '' })),
        },
      ],
    })
  )
  await page.reload()
  const cards = page.locator('.link-card')
  const reveal = async (index: number) => {
    const card = cards.nth(index)
    await card.scrollIntoViewIfNeeded()
    return card
  }
  const question = await reveal(0)
  await question
    .locator('blockquote')
    .getByText(/to save the world through Him/)
    .waitFor()
  await question.getByText('A generous gift').waitFor()
  assert.equal(await question.getByText('so loved', { exact: true }).count(), 0)
  const sermon = await reveal(1)
  await sermon
    .locator('blockquote')
    .getByText(/His one and only Son/)
    .waitFor()
  await sermon.getByText(/The gift/).waitFor()
  const reading = await reveal(2)
  await reading
    .locator('blockquote')
    .getByText(/light shineth in darkness/)
    .waitFor()
  await reading.getByText('Morning reading').waitFor()
  const library = await reveal(3)
  await library.getByText('Jesus wept.').waitFor()
  const custom = await reveal(4)
  await custom.getByText(/my shepherd/).waitFor()
  assert.equal(await custom.locator('blockquote').count(), 1)
  const cross = await reveal(5)
  await cross
    .locator('blockquote')
    .first()
    .getByText(/His one and only Son/)
    .waitFor()
  for (const block of await cross.locator('.link-passage').all()) {
    await block.scrollIntoViewIfNeeded()
    await block.locator('blockquote').waitFor()
  }
  assert.equal(await cross.locator('blockquote').count(), 3)
  assert.equal(await cross.locator('blockquote').last().locator('sup').count(), 2)
  const atlas = await reveal(6)
  await atlas
    .locator('blockquote')
    .getByText(/His one and only Son/)
    .waitFor()
  assert.equal(await cards.last().locator('.link-passage').count(), 0)
}).timeout(30000)

test('edit chain title and tags without changing card titles, destinations or passage previews', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/links')
  await page.getByRole('searchbox', { name: 'Search Bible & library' }).waitFor()
  const href = '/cross-references?verse=John+3%3A16&translation=bsb'
  const title = 'John 3:16 → John 11:35'
  const target = { kind: 'Cross-reference', title, href, detail: '' }
  await page.evaluate(
    seedStudy({
      ...emptyStudy(),
      chains: [
        {
          id: 'chain',
          updatedAt: new Date().toISOString(),
          links: [{ id: 'link', target, reflection: 'A reflection' }],
        },
      ],
    })
  )
  await page.reload()
  const rename = page.getByRole('button', { name: 'Edit chain title' })
  await rename.click()
  const dialog = page.getByRole('dialog', { name: 'Edit chain title' })
  const name = dialog.getByLabel('Chain title')
  assert.equal(await name.inputValue(), title)
  await name.fill('   ')
  assert.isTrue(await dialog.getByRole('button', { name: 'Save title' }).isDisabled())
  await name.fill('Compassion')
  await name.press('Enter')
  await dialog.waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByRole('button', { name: 'Compassion' }).waitFor()
  await page.getByRole('searchbox', { name: 'Search chains' }).fill('Compassion')
  assert.equal(await page.getByRole('link', { name: title }).getAttribute('href'), href)
  assert.equal(await page.locator('.link-passage').count(), 2)
  assert.equal(await page.locator('.link-card textarea').inputValue(), 'A reflection')
  await rename.click()
  await dialog.getByRole('button', { name: 'Use original title' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.locator('.chain-head').getByText(title).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [label, tag] of [
    ['Edit chain tags', 'Mercy'],
    ['Edit link tags 1', 'Kindness'],
  ]) {
    await page.getByRole('button', { name: label }).click()
    const editor = page.getByRole('dialog')
    await editor.getByLabel('New tag').fill(tag)
    await editor.getByRole('button', { name: 'Add tag' }).click()
    await editor.getByRole('button', { name: 'Save tags' }).click()
    await editor.waitFor({ state: 'hidden' })
  }
  await page.reload()
  const search = page.getByRole('searchbox', { name: 'Search chains' })
  await search.fill('Mercy')
  await page.locator('.chain-board > .notebook-entry__tags').getByText('#Mercy').waitFor()
  await search.fill('Kindness')
  await page.locator('.chain-strip li[data-match]').getByText('#Kindness').waitFor()
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.screenshot({ path: 'tmp/links-tags-phone.png' })
}).timeout(30000)
