import { expect, test } from '@playwright/test'
import { checkScreen, dayOf, openAt, start } from './helpers'

const photosLoaded = (imgs: HTMLImageElement[]) => imgs.map((i) => i.complete && i.naturalWidth > 0)

test('finds an exercise, shows its full guide, and the back button closes it', async ({ page }, info) => {
  await openAt(page, dayOf(1, 0))
  await page.getByRole('link', { name: 'Exercises' }).click()
  await expect(page.locator('.options button')).toHaveCount(29)
  await checkScreen(page, info, 'l-library')
  await page.getByLabel('Search exercises').fill('hamstrings')
  await expect(page.locator('.options button')).toHaveCount(2)
  await page.getByRole('button', { name: /Romanian deadlift/ }).click()
  const guide = page.getByRole('dialog')
  await expect(guide.locator('.photos img')).toHaveCount(2)
  await expect.poll(() => guide.locator('.photos img').evaluateAll(photosLoaded)).toEqual([true, true])
  await expect(guide.getByRole('link', { name: 'Search YouTube for form videos' }))
    .toHaveAttribute('href', 'https://www.youtube.com/results?search_query=Dumbbell%20Romanian%20deadlift%20proper%20form')
  await guide.locator('.photos').scrollIntoViewIfNeeded()
  await checkScreen(page, info, 'l-guide')
  await page.goBack()
  await expect(guide).toHaveCount(0)
  await expect(page.getByLabel('Search exercises')).toHaveValue('hamstrings')
})

test('my cues are saved per exercise and show up in the workout', async ({ page }) => {
  await openAt(page, dayOf(1, 0))
  await page.goto('/#/library/flat-press')
  await page.getByLabel('My cues').fill('Drive feet into the floor')
  await page.reload()
  await expect(page.getByLabel('My cues')).toHaveValue('Drive feet into the floor')
  await page.goto('/#/library/incline-press')
  await expect(page.getByLabel('My cues')).toHaveValue('')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('link', { name: 'Today' }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Open form guide for Flat dumbbell press' }).click()
  await expect(page.getByLabel('My cues')).toHaveValue('Drive feet into the floor')
})

test('a swapped-in exercise brings its own guide', async ({ page }) => {
  await start(page, dayOf(1, 0))
  await page.getByRole('button', { name: 'Swap exercise' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Push-up/ }).click()
  await page.getByRole('button', { name: 'Open form guide for Push-up' }).click()
  await expect(page.locator('dialog .photos img').first()).toHaveAttribute('src', '/photos/push-up-1.webp')
})

test('photos work in airplane mode', async ({ page, context }) => {
  await openAt(page, dayOf(1, 0))
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.goto('/#/library/plank')
  await page.reload()
  await expect.poll(() => page.locator('dialog .photos img').evaluateAll(photosLoaded)).toEqual([true])
  await page.goto('/#/library/band-row')
  await expect(page.getByRole('dialog', { name: 'Seated band row' })).toBeVisible()
  await expect(page.locator('dialog .photos')).toHaveCount(0)
})
