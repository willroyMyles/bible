import { test } from '@japa/runner'

test('the first reader tab stop skips navigation and the book picker', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1')
  await page.locator('#chapter-title').waitFor()
  await page.keyboard.press('Tab')
  await page.locator('.skip-link:focus').waitFor()
  await page.keyboard.press('Enter')
  await page.locator('#chapter-title:focus').waitFor()
})

test('keyboard annotation starts in the note field and uses a single color tab stop', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  const trigger = page.getByRole('button', { name: 'Annotate John 3:16', exact: true })
  await trigger.press('Enter')
  const editor = page.getByRole('region', { name: 'Verse annotation' })
  await editor.locator('textarea:focus').waitFor()
  await page.keyboard.type('Draft')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  const colors = editor.getByRole('toolbar', { name: 'Choose highlight color' })
  await colors.locator('[aria-label="yellow highlight"]:focus').waitFor()
  await page.keyboard.press('ArrowLeft')
  await colors.locator('button:last-child:focus[aria-pressed="true"]').waitFor()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await colors.locator('[aria-label="green highlight"]:focus[aria-pressed="true"]').waitFor()
  assert.equal(await colors.locator('button[tabindex="0"]').count(), 1)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await editor.locator('textarea:focus').waitFor()
  assert.equal(await editor.getByLabel('Verse note').inputValue(), 'Draft')
  await page.keyboard.press('Escape')
  await page.locator('#verse-16 sup button:focus').waitFor()
})

test('Escape leaves a reference dialog before returning from Explainer to its word', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  const word = page.locator('#verse-16').getByRole('button', { name: 'Explain God', exact: true })
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 850 })
    await word.press('Enter')
    const panel = page.locator('#study-tool-panel-explainer')
    await page.locator('#study-tool-panel-explainer:focus').waitFor()
    const reference = panel.locator('a[aria-haspopup="dialog"]').first()
    await reference.press('Enter')
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await panel.locator('a:focus').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('#verse-16 [aria-label="Explain God"]:focus').waitFor()
  }
})
