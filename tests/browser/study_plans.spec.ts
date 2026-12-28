import { test } from '@japa/runner'
import { bibleTalk } from '#services/bibletalk'
import { studyPlan, studyLesson } from '../fixtures/study_plans.js'

test('study plans stay in the app, remember progress, and support mobile reading and retries', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const originals = { plans: bibleTalk.plans, plan: bibleTalk.plan, lesson: bibleTalk.lesson }
  cleanup(() => {
    Object.assign(bibleTalk, originals)
  })
  bibleTalk.plans = async () => [{ slug: 'basic', title: 'Basic', level: 1 }]
  bibleTalk.plan = async () => studyPlan
  bibleTalk.lesson = async (slug) => studyLesson(slug)
  const page = await browserContext.visit('/study-plans')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.getByRole('heading', { name: 'Study Plan', exact: true }).waitFor()
  await page.getByText('1 series · 2 lessons', { exact: true }).waitFor()
  await page.getByText('Start with Foundations (2 lessons)', { exact: true }).waitFor()
  assert.equal(
    await page.getByRole('link', { name: 'Study Plans', exact: true }).getAttribute('aria-current'),
    'page'
  )
  await page.getByRole('link', { name: 'Explore plan' }).click()
  await page.getByRole('link', { name: 'Start studying' }).click()
  await page.getByRole('heading', { name: 'First lesson', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Answer in notebook' }).click()
  await page.getByText('What did you learn?', { exact: true }).waitFor()
  await page.getByLabel('Add an answer').fill('My reflection on this lesson.')
  await page.getByRole('button', { name: 'Save answer' }).click()
  await page
    .getByRole('list', { name: 'Answers' })
    .getByText('My reflection on this lesson.', { exact: true })
    .waitFor()
  await page.locator('.notebook-source').click()
  await page.getByRole('button', { name: 'Answer in notebook' }).click()
  await page
    .getByRole('list', { name: 'Answers' })
    .getByText('My reflection on this lesson.', { exact: true })
    .waitFor()
  await page.locator('.notebook-source').click()
  await page.getByRole('heading', { name: 'First lesson', exact: true }).waitFor()
  assert.equal(
    await page.locator('video').getAttribute('src'),
    'https://bibletalk.tv/first-lesson.mp4'
  )
  await page.getByRole('button', { name: 'Read lesson', exact: true }).click()
  await page.getByText('This lesson is available to read inside the application.').waitFor()
  await page.getByRole('button', { name: 'Mark lesson complete' }).click()
  await page.getByText('1 of 2 lessons complete', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Next lesson' }).click()
  await page.getByRole('heading', { name: 'Second lesson', exact: true }).waitFor()
  await page.reload()
  await page.getByText('1 of 2 lessons complete', { exact: true }).waitFor()
  await page.goto('/study-plans/basic')
  assert.match(
    (await page.getByRole('link', { name: 'Continue studying' }).getAttribute('href')) ?? '',
    /second-lesson$/
  )
  await page.getByRole('link', { name: 'Continue studying' }).click()
  await page.getByRole('button', { name: 'Mark lesson complete' }).click()
  await page.getByText('2 of 2 lessons complete', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Completed — mark incomplete' }).click()
  await page.getByText('1 of 2 lessons complete', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Read lesson', exact: true }).click()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/study-plans-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-plans-mobile.png', fullPage: true })
  await page.goto('/study-plans/basic/not-in-plan')
  await page.getByText('This lesson is not part of this plan.').waitFor()
  bibleTalk.lesson = async () => {
    throw new Error('Source offline')
  }
  await page.goto('/study-plans/basic/first-lesson')
  await page
    .getByText('This lesson could not be loaded from BibleTalk.tv. Please try again.')
    .waitFor()
  bibleTalk.lesson = async (slug) => studyLesson(slug)
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('heading', { name: 'First lesson', exact: true }).waitFor()
  assert.isEmpty(errors)
})

test('the dashboard reopens the same lesson format and paragraph', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const originals = { plans: bibleTalk.plans, plan: bibleTalk.plan, lesson: bibleTalk.lesson }
  cleanup(() => {
    Object.assign(bibleTalk, originals)
  })
  bibleTalk.plans = async () => [{ slug: 'basic', title: 'Basic', level: 1 }]
  bibleTalk.plan = async () => studyPlan
  bibleTalk.lesson = async (slug) => ({
    ...studyLesson(slug),
    paragraphs: Array.from({ length: 100 }, (_, i) => 'Reading paragraph ' + i),
  })
  const page = await browserContext.visit('/study-plans/basic/first-lesson')
  await page.getByRole('button', { name: 'Read lesson' }).click()
  const paragraph = page.getByText('Reading paragraph 50', { exact: true })
  await paragraph.waitFor()
  await page.evaluate(
    "document.querySelector('.plan-transcript p:nth-child(51)').scrollIntoView({block:'center'})"
  )
  await page.waitForFunction(
    "JSON.parse(localStorage.getItem('bible-study-lesson-v1:first-lesson'))?.paragraph > 0"
  )
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('link', { name: /Continue plan.*First lesson/ }).click()
  await paragraph.waitFor()
  await page.waitForFunction('window.scrollY > 1000')
  const bounds = await paragraph.boundingBox()
  assert.isTrue(!!bounds && bounds.y > 0 && bounds.y < (await page.evaluate<number>('innerHeight')))
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await page.reload()
  await page.locator('audio').waitFor()
})
