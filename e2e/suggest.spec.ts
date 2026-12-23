import { expect, test, type Page } from '@playwright/test'
import { checkScreen, dayOf, start } from './helpers'

const tryLine = (page: Page) => page.locator('.dock .try')
async function finish(page: Page) {
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Finish workout' }).click()
  await expect(page.locator('.week-count')).toContainText('1 of 5')
}

test('an easy week leads to a heavier suggestion with a reason, which I can override', async ({ page }, info) => {
  await start(page, dayOf(3, 4))
  await expect(tryLine(page)).toHaveText('Try 35 lb × 14. First time: your program’s starting point.')
  for (let i = 1; i <= 4; i++) {
    await page.getByLabel('Reps', { exact: true }).fill('15')
    await page.getByRole('button', { name: '4+', exact: true }).click()
    await page.getByRole('button', { name: `Log set ${i} of 4` }).click()
    await expect(page.locator('.set-row')).toHaveCount(i)
  }
  await finish(page)

  await start(page, dayOf(4, 4))
  await expect(tryLine(page)).toHaveText('Try 40 lb × 10. Up from 35 lb: your best set was 35 × 15 with 4 left.')
  await checkScreen(page, info, 's-up')
  await page.getByRole('button', { name: 'Less lb, one dumbbell' }).click()
  await page.getByRole('button', { name: 'Log set 1 of 4' }).click()
  await expect(page.locator('.set-row')).toContainText('35 lb × 10')
  await expect(page.getByLabel('lb, one dumbbell', { exact: true })).toHaveValue('35') // my choice carries to the next set
})

test('a painful exercise stops progressing, warns me and offers a swap, until it no longer hurts', async ({ page }, info) => {
  await start(page, dayOf(3, 4))
  for (let i = 1; i <= 4; i++) {
    await page.getByLabel('Reps', { exact: true }).fill('15')
    await page.getByRole('button', { name: '4+', exact: true }).click()
    await page.getByRole('button', { name: `Log set ${i} of 4` }).click()
    await expect(page.locator('.set-row')).toHaveCount(i)
  }
  await page.getByRole('button', { name: 'This is painful' }).click()
  await finish(page)

  await start(page, dayOf(4, 4))
  await expect(tryLine(page)).toContainText('Try 35 lb × 10. No increase while this is marked as painful.')
  await expect(page.getByText('Stop if the pain is sharp or continues.')).toBeVisible()
  await expect(page.locator('.pain')).toBeInViewport({ ratio: 1 })
  await checkScreen(page, info, 's-pain')
  await page.locator('.pain').getByRole('button', { name: 'Swap exercise' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Bulgarian split squat/ }).click()
  await expect(page.locator('.pain')).toHaveCount(0)
  await page.getByRole('button', { name: 'Swap exercise' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Goblet squat/ }).click()
  await page.getByRole('button', { name: 'No longer hurts' }).click()
  await expect(tryLine(page)).toContainText('40 lb')
})

test('a drop set starts at this cycle’s week 1 weight', async ({ page }) => {
  await start(page, dayOf(3, 1))
  await page.getByRole('button', { name: 'Standing dumbbell curl', exact: true }).click()
  await page.getByRole('button', { name: 'Log set 1 of 4' }).click()
  await expect(page.locator('.set-row')).toHaveCount(1)
  await finish(page)
  await start(page, dayOf(5, 1))
  await page.getByRole('button', { name: 'Standing dumbbell curl', exact: true }).click()
  await page.getByLabel('lb each', { exact: true }).fill('25')
  for (let i = 1; i <= 4; i++) {
    await page.getByRole('button', { name: `Log set ${i} of 4` }).click()
    await expect(page.locator('.set-row')).toHaveCount(i)
  }
  await page.getByRole('button', { name: /Add drop set/ }).click()
  await expect(page.getByLabel('lb each', { exact: true })).toHaveValue('15')
})

test('the circuit explains its suggestion and can be marked painful', async ({ page }, info) => {
  await start(page, dayOf(1, 2))
  await page.locator('.circuit').getByRole('button', { name: /Push-up/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Try bodyweight × 13. First time')).toBeVisible()
  await checkScreen(page, info, 's-circuit')
  await sheet.getByRole('button', { name: 'This is painful' }).click()
  await expect(sheet.getByText('Marked as painful.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Swap exercise' }).click()
  await expect(page.getByLabel('Search exercises')).toBeVisible()
})
