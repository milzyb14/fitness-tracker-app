import { expect, test, type Page } from '@playwright/test'
import { getExercise } from '../src/program/exercises'
import { SEED_DAYS, SEED_EXERCISES } from '../src/program/seed'
import { checkScreen, dayOf, openAt, start } from './helpers'

const MADE = [['Goblet squat', 4], ['One-arm dumbbell row', 1], ['Flat dumbbell press', 0]] as const
const pose = (page: Page, scope = 'main') => page.locator(`${scope} .figure svg`).first().innerHTML()

for (const [name, weekday] of MADE) {
  test(`${name}: loops on the workout screen, and scrubs through 12 different frames`, async ({ page }, info) => {
    await start(page, dayOf(1, weekday))
    await page.getByRole('button', { name, exact: true }).click()
    await page.clock.runFor(600)
    const before = await pose(page)
    await page.clock.runFor(500)
    expect(await pose(page)).not.toBe(before)
    await checkScreen(page, info, `b-${name}`)

    await page.getByRole('button', { name: `Open form guide for ${name}` }).click()
    const slider = page.getByLabel('Move through the rep')
    const seen = new Set<string>()
    for (let i = 0; i < 12; i++) {
      await slider.fill(String(Math.round(100 + i * 73)))
      seen.add(await pose(page, 'dialog'))
      await page.locator('dialog .figure-stage').screenshot({ path: `test-results/app-frames/${info.project.name}-${name}-${String(i + 1).padStart(2, '0')}.png` })
    }
    expect(seen.size).toBeGreaterThanOrEqual(10) // the pause at the turnaround repeats a pose
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
    const svg = (await page.locator('dialog .figure svg').first().boundingBox())!
    const label = (await page.locator('dialog .figure-label').boundingBox())!
    expect(label.y).toBeGreaterThanOrEqual(svg.y + svg.height - 1) // never covers the feet
    await checkScreen(page, info, `c-${name}`)
  })
}

// Every exercise in the program, in the real app: the guide opens, moves, fits, and nothing is cut off.
for (const day of SEED_DAYS.filter((d) => d.kind !== 'rest')) {
  test(`every form guide on the ${day.title} day`, async ({ page }, info) => {
    await start(page, dayOf(1, day.weekday))
    for (const { exerciseId } of SEED_EXERCISES.filter((e) => e.dayId === day.id)) {
      const { name } = getExercise(exerciseId)
      if (day.kind === 'conditioning') await page.locator('.circuit').getByRole('button', { name }).click()
      else {
        await page.getByRole('button', { name, exact: true }).click()
        await page.getByRole('button', { name: `Open form guide for ${name}` }).click()
      }
      const figure = page.locator('dialog .figure')
      await expect(figure.getByRole('img', { name: `Animated demonstration of ${name}` })).toBeVisible()
      const slider = page.getByLabel('Move through the rep')
      const angles = figure.locator('svg')
      await expect(angles, name).toHaveCount(2)
      const seen = [new Set<string>(), new Set<string>()]
      for (const at of ['0', '250', '500']) {
        await slider.fill(at)
        for (const i of [0, 1]) seen[i].add(await angles.nth(i).innerHTML())
      }
      expect(seen.map((s) => s.size), name).toEqual([3, 3])
      await expect(page.getByRole('dialog')).not.toContainText(/helped by\s*$|undefined|NaN/m)
      await figure.scrollIntoViewIfNeeded()
      await checkScreen(page, info, `g-${exerciseId}`)
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
}

test('the from-above view never covers the head', async ({ page }) => {
  await start(page, dayOf(1, 2))
  await page.locator('.circuit').getByRole('button', { name: 'Push-up' }).click()
  await page.getByLabel('Move through the rep').fill('0')
  const inset = (await page.locator('dialog .figure-inset').boundingBox())!
  const svg = (await page.locator('dialog .figure svg').first().boundingBox())!
  expect(inset.x + inset.width).toBeLessThan(svg.x + svg.width * 0.6) // the head is on the right
  await page.locator('dialog .figure').screenshot({ path: 'test-results/screens/push-up-top.png' })
})

test('half speed takes twice as long, and pause holds still', async ({ page }) => {
  await start(page, dayOf(1, 4))
  await page.getByRole('button', { name: /Open form guide/ }).click()
  const slider = page.getByLabel('Move through the rep')
  const travel = async () => {
    await slider.fill('100')
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await page.clock.runFor(1000)
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    return Number(await slider.inputValue()) - 100
  }
  const full = await travel()
  await page.getByRole('button', { name: 'Half speed' }).click()
  const half = await travel()
  expect(half / full).toBeGreaterThan(0.4)
  expect(half / full).toBeLessThan(0.65)
  const held = await pose(page, 'dialog')
  await page.clock.runFor(500)
  expect(await pose(page, 'dialog')).toBe(held)
})

test('starts paused when the phone asks for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page, dayOf(1, 4))
  const before = await pose(page)
  await page.clock.runFor(1500)
  expect(await pose(page)).toBe(before)
  await page.getByRole('button', { name: /Open form guide/ }).click()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
})

test('animations play in airplane mode', async ({ page, context }) => {
  await openAt(page, dayOf(1, 4))
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await expect(page.locator('main .figure svg path').first()).toBeAttached()
  const before = await pose(page)
  await page.clock.runFor(1200)
  expect(await pose(page)).not.toBe(before)
})

for (const [width, height] of [[375, 667], [375, 812], [573, 711], [1280, 720]]) {
  test(`the whole figure is visible above the buttons at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await start(page, dayOf(1, 0))
    const figure = (await page.locator('main .figure').boundingBox())!
    const dock = (await page.locator('.dock').boundingBox())!
    expect(figure.y + figure.height).toBeLessThanOrEqual(dock.y)
    await expect(page.locator('.dock .try')).toBeInViewport({ ratio: 1 }) // the reason is always on screen
    await page.screenshot({ path: `test-results/screens/fit-${width}x${height}.png` })
  })
}

test('flat press marks 45° at the bottom, from the side and from above', async ({ page }, info) => {
  await start(page, dayOf(1, 0))
  await page.clock.runFor(3000)
  await page.screenshot({ path: `test-results/screens/${info.project.name}-f-inset.png` })
  await page.getByRole('button', { name: /Open form guide/ }).click()
  const marks = page.locator('dialog .angle text')
  const slider = page.getByLabel('Move through the rep')
  await slider.fill('0')
  await expect(marks).toHaveCount(0)
  await slider.fill('690')
  await expect(page.locator('dialog .figure-inset .angle text')).toHaveText(['45°', '45°'])
  await checkScreen(page, info, 'd-angle-side')
  await page.getByRole('button', { name: 'From above' }).click()
  await expect(page.locator('dialog .figure-inset')).toHaveCount(0)
  await expect(marks).toHaveText(['45°', '45°'])
  await checkScreen(page, info, 'e-angle-above')
})
