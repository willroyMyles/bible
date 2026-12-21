import { test } from '@japa/runner'

for (const view of ['cross', 'graph']) {
  test(`${view} browses book, chapter and verse connections with reference previews`, async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit(`/cross-references?view=${view}`)
    await page.setViewportSize({ width: 1440, height: 1000 })
    if (view === 'cross')
      await page
        .getByRole('navigation', { name: 'Source books' })
        .getByRole('link', { name: 'Matthew', exact: true })
        .click()
    else
      await page.getByRole('button', { name: 'Show connections from Matthew', exact: true }).click()
    await page.getByRole('heading', { name: 'Matthew · Chapters', exact: true }).waitFor()
    assert.equal(
      await page.getByRole('navigation', { name: 'Matthew chapters' }).getByRole('link').count(),
      28
    )
    const target = page.getByRole('button', { name: 'References to Deuteronomy', exact: true })
    if (view === 'graph') await target.click()
    else await target.hover()
    const tooltip = page.getByRole('dialog', { name: 'References to Deuteronomy', exact: true })
    await tooltip.getByRole('navigation', { name: 'Reference preview pages' }).waitFor()
    await tooltip.hover()
    await tooltip.getByRole('button', { name: 'Next', exact: true }).click()
    await tooltip.getByText(/^2 \/ /).waitFor()
    await page.keyboard.press('Escape')
    await tooltip.waitFor({ state: 'hidden' })
    await page.getByRole('link', { name: 'Matthew chapter 4', exact: true }).click()
    await page.getByRole('navigation', { name: 'Matthew 4 verses' }).waitFor()
    assert.equal(
      await page.getByRole('navigation', { name: 'Matthew 4 verses' }).getByRole('link').count(),
      25
    )
    await page.getByRole('link', { name: 'Matthew 4:4', exact: true }).click()
    await page
      .locator(view === 'graph' ? '#graph-title' : '#connections-title')
      .filter({ hasText: 'Matthew 4:4' })
      .waitFor()
    if (view === 'graph') await target.click()
    else await target.hover()
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).click()
    const chapter = page.locator('dialog.reference-modal')
    await chapter.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
    assert.include(await chapter.locator('[aria-current="location"]').innerText(), 'bread only')
    await page.keyboard.press('Escape')
    await chapter.waitFor({ state: 'hidden' })
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'All verses', exact: true }).click()
    await page.reload()
    await page.getByRole('navigation', { name: 'Matthew 4 verses' }).waitFor()
    await page
      .getByRole('navigation', { name: 'Reference views' })
      .getByRole('link', { name: view === 'graph' ? 'Cross' : 'Graph', exact: true })
      .click()
    await page.getByRole('navigation', { name: 'Matthew 4 verses' }).waitFor()
    await page.goBack()
    await page.getByRole('navigation', { name: 'Matthew 4 verses' }).waitFor()
    await page.setViewportSize({ width: 390, height: 844 })
    await page
      .getByRole('navigation', { name: 'Matthew 4 verses' })
      .getByRole('link', { name: 'Matthew 4:4', exact: true })
      .click()
    await target.click()
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
    await page.screenshot({ path: `tmp/reference-explorer-${view}-mobile.png`, fullPage: false })
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).click()
    await chapter.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await chapter.waitFor({ state: 'hidden' })
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1440, height: 1000 })
    if (view === 'graph') {
      await page
        .getByRole('button', { name: 'Show connections from Deuteronomy', exact: true })
        .hover()
      assert.isFalse(await tooltip.isVisible())
      await target.hover()
      assert.isFalse(await tooltip.isVisible())
    }
    await page.keyboard.press('Escape')
    await page.getByRole('searchbox', { name: 'Bible verse' }).focus()
    await target.focus()
    if (view === 'graph') await page.keyboard.press('Enter')
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await chapter.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await chapter.waitFor({ state: 'hidden' })
    await page.keyboard.press('Escape')
    await page.getByRole('searchbox', { name: 'Bible verse' }).hover()
    if (view === 'graph') await target.click()
    else await target.hover()
    await tooltip.getByRole('link', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
    await page.screenshot({ path: `tmp/reference-explorer-${view}-desktop.png`, fullPage: false })
  })
}
