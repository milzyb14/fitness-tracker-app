import { expect, type Page, type TestInfo } from '@playwright/test'

export const START = new Date(2026, 11, 28, 18, 0)
export const dayOf = (week: number, weekday: number) => new Date(2026, 11, 28 + (week - 1) * 7 + weekday, 18, 0)

export async function openAt(page: Page, time: Date) {
  await page.clock.install({ time })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

export async function start(page: Page, time: Date) {
  await openAt(page, time)
  await page.getByRole('button', { name: 'Start workout' }).click()
  await expect(page.getByRole('button', { name: 'Finish', exact: true })).toBeVisible()
}

/** Saves a screenshot, then fails on sideways scrolling or tap targets under 44 px. */
export async function checkScreen(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: `test-results/screens/${info.project.name}-${name}.png` })
  const problems = await page.evaluate(() => {
    const out: string[] = []
    const root = document.documentElement
    if (root.scrollWidth > root.clientWidth) out.push(`page is ${root.scrollWidth - root.clientWidth}px too wide`)
    const scope = document.querySelector('dialog[open]') ?? document
    for (const el of scope.querySelectorAll<HTMLElement>('button, a, input, textarea, summary')) {
      const r = el.getBoundingClientRect()
      if (!r.width) continue
      const label = el.getAttribute('aria-label') ?? el.textContent
      if (r.height < 43.5) out.push(`"${label}" is only ${r.height}px tall`)
      if (r.left < -0.5 || r.right > root.clientWidth + 0.5) out.push(`"${label}" runs off the side`)
      if (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1) out.push(`"${label}" text is cut off`)
    }
    return out
  })
  expect(problems, name).toEqual([])
}
