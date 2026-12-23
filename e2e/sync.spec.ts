import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import { checkScreen, START, openAt } from './helpers'

const emailFor = (info: TestInfo) => `${info.project.name}-${info.testId}-${info.repeatEachIndex}-${info.retry}@example.com`
const status = (page: Page) => page.getByRole('region', { name: 'Sync' }).getByRole('status')

async function device(browser: Browser, info: TestInfo) {
  const { viewport, isMobile, hasTouch, userAgent } = info.project.use
  const context = await browser.newContext({ viewport, isMobile, hasTouch, userAgent, baseURL: 'http://localhost:4173' })
  const page = await context.newPage()
  await openAt(page, START)
  return page
}
async function signIn(page: Page, email: string, password = 'test-password') {
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('a full workout in airplane mode appears once on the computer after reconnecting', async ({ browser }, info) => {
  const phone = await device(browser, info)
  await signIn(phone, emailFor(info))
  await expect(status(phone)).toHaveText('Everything is synced.')
  await phone.evaluate(async () => { await navigator.serviceWorker.ready })
  await phone.context().setOffline(true)
  await phone.reload()
  await phone.getByRole('link', { name: 'Today' }).click()
  await phone.getByRole('button', { name: 'Start workout' }).click()
  for (let lift = 0; lift < 6; lift++) {
    await phone.getByRole('button', { name: 'Log set 1 of 2' }).click()
    await phone.getByRole('button', { name: 'Log set 2 of 2' }).click()
    await phone.getByRole('button', { name: /^Next:/ }).click()
  }
  await phone.getByRole('button', { name: 'Finish', exact: true }).click()
  await phone.getByRole('dialog').getByRole('button', { name: 'Finish workout' }).click()
  await phone.getByRole('link', { name: 'Settings' }).click()
  await phone.getByRole('button', { name: 'Sync now' }).click()
  await expect(status(phone)).toContainText('Offline. Your workouts are saved here')
  await expect(phone.getByText('19 changes waiting to upload.')).toBeVisible() // workout + 6 lifts + 12 sets
  await checkScreen(phone, info, 'y-offline')
  await phone.context().setOffline(false)
  await expect(status(phone)).toHaveText('Everything is synced.')

  const computer = await device(browser, info)
  await signIn(computer, emailFor(info))
  await expect(status(computer)).toHaveText('Everything is synced.')
  await checkScreen(computer, info, 'y-synced')
  await computer.getByRole('link', { name: 'Today' }).click()
  await expect(computer.locator('.week-count')).toHaveText('1 of 5 workouts done this week')
  await computer.getByRole('link', { name: 'View or edit workout' }).first().click()
  for (let lift = 0; lift < 6; lift++) {
    await computer.locator('.steps button').nth(lift).click()
    await expect(computer.locator('.set-row')).toHaveCount(2)
  }
  await computer.getByRole('button', { name: 'Options' }).click()
  await expect(computer.getByText('12 of 12 sets logged')).toBeVisible()
})

test('a set logged on the phone shows up while the computer is open', async ({ browser }, info) => {
  const phone = await device(browser, info)
  const computer = await device(browser, info)
  for (const d of [phone, computer]) {
    await signIn(d, emailFor(info))
    await expect(status(d)).toHaveText('Everything is synced.')
    await d.getByRole('link', { name: 'Today' }).click()
  }
  await phone.getByRole('button', { name: 'Start workout' }).click()
  await phone.getByRole('button', { name: 'Log set 1 of 2' }).click()
  await expect(phone.locator('.set-row')).toHaveCount(1)
  await phone.clock.runFor(2000) // uploads by itself a moment after saving
  await phone.waitForTimeout(500)
  await computer.clock.runFor(61_000)
  await computer.getByRole('link', { name: /Resume/ }).click()
  await expect(computer.locator('.set-row')).toContainText('25 lb × 14')
})

test('workouts logged before signing in are kept and uploaded', async ({ browser }, info) => {
  const phone = await device(browser, info)
  await phone.getByRole('button', { name: 'Start workout' }).click()
  await phone.getByRole('button', { name: 'Log set 1 of 2' }).click()
  await expect(phone.locator('.set-row')).toHaveCount(1)
  await phone.getByRole('link', { name: 'Back to Today' }).click()
  await signIn(phone, emailFor(info))
  await expect(status(phone)).toHaveText('Everything is synced.')
  const computer = await device(browser, info)
  await signIn(computer, emailFor(info))
  await computer.getByRole('link', { name: 'Today' }).click()
  await expect(computer.getByRole('link', { name: /Resume/ })).toBeVisible()
})

test('sign-in problems are explained, and another account can’t mix with mine', async ({ browser }, info) => {
  const page = await device(browser, info)
  await signIn(page, emailFor(info), 'wrong')
  await expect(page.getByRole('alert')).toHaveText('That email or password isn’t right.')
  await checkScreen(page, info, 'y-sign-in')
  await page.context().setOffline(true)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('Can’t reach the server')
  await page.context().setOffline(false)
  await page.getByLabel('Password').fill('test-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(status(page)).toHaveText('Everything is synced.')
  await page.reload()
  await expect(status(page)).toHaveText('Everything is synced.') // stays signed in
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByText('You’re signed out, so nothing is syncing.')).toBeVisible()
  await signIn(page, `other-${emailFor(info)}`)
  await expect(page.getByRole('alert')).toContainText('already holds another account’s workouts')
  await expect(page.getByLabel('Password')).toBeVisible()
})

test('opening the app with no signal and an expired login still counts as signed in', async ({ browser }, info) => {
  const page = await device(browser, info)
  await signIn(page, emailFor(info))
  await expect(status(page)).toHaveText('Everything is synced.')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    const saved = JSON.parse(localStorage.getItem('sync-session')!)
    localStorage.setItem('sync-session', JSON.stringify({ ...saved, expires_at: Math.floor(Date.now() / 1000) - 60 }))
  })
  await page.context().setOffline(true)
  await page.reload()
  await expect(status(page)).toBeVisible()
  await page.clock.runFor(40_000)
  await expect(status(page)).toContainText('Offline. Your workouts are saved here')
  await expect(page.getByText('You’re signed out')).toHaveCount(0)
  await page.context().setOffline(false)
  await page.clock.runFor(125_000)
  await expect(status(page)).toHaveText('Everything is synced.')
})
