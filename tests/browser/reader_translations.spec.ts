import { test } from '@japa/runner'
import { translations, translationSourceUrl } from '../../shared/reader_study.js'

test('additional translations switch, retain navigation and show their source on desktop and mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=acts&chapter=8')
  for (const code of ['rv', 'webu', 'wmb', 'wmbbe'] as const) {
    if (code === 'wmb') await page.setViewportSize({ width: 390, height: 844 })
    await page.getByLabel('Translation', { exact: true }).selectOption(code)
    await page.waitForURL((url) => url.searchParams.get('translation') === code)
    assert.lengthOf(
      await page
        .getByLabel('Translation', { exact: true })
        .locator('option:not([value=esv])')
        .all(),
      translations.length
    )
    await page.locator('#verse-38').waitFor()
    assert.equal(await page.locator('#verse-37').count(), 0)
    assert.match((await page.locator('#verse-38').textContent()) ?? '', /chariot/)
    assert.equal(
      await page.getByRole('link', { name: 'Text source', exact: true }).getAttribute('href'),
      translationSourceUrl(code)
    )
    await page.getByRole('button', { name: 'Next chapter: Acts 9', exact: true }).click()
    await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
    await page.getByRole('heading', { name: 'Acts 9', exact: true }).waitFor()
    assert.include(page.url(), `translation=${code}`)
    await page.reload()
    assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), code)
    await page.getByRole('link', { name: 'Previous chapter: Acts 8', exact: true }).click()
    await page.getByRole('heading', { name: 'Acts 8', exact: true }).waitFor()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
  }
})
