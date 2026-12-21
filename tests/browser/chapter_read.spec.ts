import { test } from '@japa/runner'

test('marking a chapter read persists and shades its chapter selector', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  const navigation = page.getByRole('navigation', { name: 'Chapter navigation', exact: true })
  const chapter = page.getByRole('link', { name: 'John 3', exact: true })
  const markRead = navigation.getByRole('button', { name: 'Mark as read', exact: true })
  await markRead.waitFor()
  assert.isNull(await chapter.getAttribute('data-read'))
  await markRead.click()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  assert.equal(
    await page.evaluate<string>(
      `getComputedStyle(document.querySelector('.bible-chapters a[aria-label="John 3"]')).backgroundColor`
    ),
    'rgb(229, 229, 229)'
  )
  await page.reload()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  await navigation.getByRole('link', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  await markRead.waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  assert.isNull(
    await page.getByRole('link', { name: 'John 4', exact: true }).getAttribute('data-read')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await markRead.scrollIntoViewIfNeeded()
  const previous = await navigation
    .getByRole('link', { name: 'Previous chapter: John 3' })
    .boundingBox()
  const mark = await markRead.boundingBox()
  const next = await navigation.getByRole('link', { name: 'Next chapter: John 5' }).boundingBox()
  assert.isAtMost(previous!.x + previous!.width, mark!.x)
  assert.isAtMost(mark!.x + mark!.width, next!.x)
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/chapter-read-mobile.png' })
})
