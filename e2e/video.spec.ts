import { expect, test, type Page } from '@playwright/test'
import { VIDEOS } from '../src/program/videos'
import { checkScreen, dayOf, openAt } from './helpers'

// Once the offline worker is running, Safari sends requests around the fake and reaches the real YouTube.
test.use({ serviceWorkers: 'block' })

/** Stands in for YouTube: records what the app asks for, and lets a test move the clock or raise an error. */
const FAKE = `window.YT = { Player: class {
  constructor(el, o) {
    this.o = o; this.time = o.playerVars.start; this.calls = []
    const f = document.createElement('iframe'); el.replaceWith(f); this.f = f
    window.player = this; setTimeout(() => o.events.onReady(), 0)
  }
  seekTo(s) { this.calls.push(s); this.time = s }
  playVideo() {}
  getCurrentTime() { return this.time }
  destroy() { this.f.remove(); window.destroyed = true }
} }; window.onYouTubeIframeAPIReady()`
type W = { player: { o: { videoId: string; host: string; playerVars: Record<string, unknown>; events: { onError(): void; onStateChange(e: { data: number }): void } }; time: number; calls: number[] }; destroyed?: boolean }

async function openGuide(page: Page, id: string) {
  const requests: string[] = []
  page.on('request', (r) => { if (/youtube|ytimg|google/.test(r.url())) requests.push(r.url()) })
  await page.route(/youtube\.com|youtube-nocookie\.com/, (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE }))
  await openAt(page, dayOf(1, 0))
  await page.goto(`/#/library/${id}`)
  await expect(page.getByRole('button', { name: 'Play form video' })).toBeVisible()
  return requests
}
const asked = (page: Page) => page.evaluate(() => { const { o } = (window as unknown as W).player; return { id: o.videoId, host: o.host, ...o.playerVars } })
const calls = (page: Page) => page.evaluate(() => (window as unknown as W).player.calls)

test('plays the approved video muted, from the demonstration, and loops it', async ({ page }, info) => {
  const requests = await openGuide(page, 'push-up')
  expect(requests).toEqual([]) // nothing contacts YouTube until I tap play
  await page.getByRole('button', { name: 'Play form video' }).click()
  await expect(page.locator('.video-box iframe')).toBeVisible()
  const { id, start } = VIDEOS['push-up']
  expect(await asked(page)).toMatchObject({ id, host: 'https://www.youtube-nocookie.com', mute: 1, autoplay: 1, playsinline: 1, start })
  await page.evaluate(() => (window as unknown as W).player.o.events.onStateChange({ data: 0 }))
  expect(await calls(page)).toEqual([start])
  await page.locator('.video').scrollIntoViewIfNeeded()
  await checkScreen(page, info, 'v-player')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as W).destroyed)).toBe(true)
})

test('my own link and loop times replace the approved ones, and can be undone', async ({ page }, info) => {
  await openGuide(page, 'plank')
  await page.getByLabel('My cues').fill('Squeeze')
  await page.getByRole('button', { name: 'Change video or loop times' }).click()
  const link = page.getByLabel('YouTube link')
  const save = page.getByRole('button', { name: 'Save video' })
  await link.fill('https://example.com/watch?v=aaaaaaaaaaa')
  await save.click()
  await expect(page.getByRole('alert')).toHaveText('Paste a link to a YouTube video.')
  await link.fill('https://www.youtube.com/watch?v=aaaaaaaaaaa')
  await page.getByLabel('Loop from').fill('0:20')
  await page.getByLabel('Loop to').fill('0:10')
  await save.click()
  await expect(page.getByRole('alert')).toHaveText('The end has to be after the start.')
  await page.locator('.video').scrollIntoViewIfNeeded()
  await checkScreen(page, info, 'v-edit')
  await page.getByLabel('Loop to').fill('0:31')
  await save.click()
  await expect(link).toHaveCount(0)

  await page.reload()
  await page.getByRole('button', { name: 'Play form video' }).click()
  await expect(page.locator('.video-box iframe')).toBeVisible()
  expect(await asked(page)).toMatchObject({ id: 'aaaaaaaaaaa', start: 20 })
  await page.clock.runFor(1000)
  expect(await calls(page)).toEqual([])
  await page.evaluate(() => { (window as unknown as W).player.time = 31.1 })
  await page.clock.runFor(1000)
  expect(await calls(page)).toEqual([20])

  await page.getByRole('button', { name: 'Go back to the original video' }).click()
  await page.getByRole('button', { name: 'Play form video' }).click()
  await expect.poll(async () => (await asked(page)).id).toBe(VIDEOS.plank.id)
  await expect(page.getByLabel('My cues')).toHaveValue('Squeeze')
})

test('a video that YouTube refuses is replaced by the search button', async ({ page }, info) => {
  await openGuide(page, 'band-row')
  await page.getByRole('button', { name: 'Play form video' }).click()
  await expect(page.locator('.video-box iframe')).toBeVisible()
  await page.evaluate(() => (window as unknown as W).player.o.events.onError())
  await expect(page.locator('.video-box')).toHaveCount(0)
  await expect(page.getByText('This video won’t load')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Search YouTube for form videos' })).toHaveAttribute('href', /Seated%20band%20row%20proper%20form$/)
  await page.locator('.video').scrollIntoViewIfNeeded()
  await checkScreen(page, info, 'v-failed')
})

test('with no connection the video gives way to the search button', async ({ page }) => {
  await openGuide(page, 'plank')
  await page.unrouteAll()
  await page.route(/youtube/, (r) => r.abort())
  await page.getByRole('button', { name: 'Play form video' }).click()
  await expect(page.getByText('This video won’t load')).toBeVisible()
})
