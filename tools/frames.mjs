// Renders 12 evenly spaced frames of each animation to one image for checking by eye.
// Usage: npm run frames -- goblet-squat one-arm-row   (no names = all)
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const FRAMES = 12
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const load = (p) => server.ssrLoadModule(p)
const [{ ANIMATIONS }, { drawFrame, viewBox }, { cycleSeconds, phaseAt }, { getExercise }] = await Promise.all(
  ['/src/figure/animations.ts', '/src/figure/draw.ts', '/src/figure/motion.ts', '/src/program/exercises.ts'].map(load))
const wanted = process.argv.slice(2)
await mkdir('test-results/frames', { recursive: true })
const browser = await chromium.launch()
await Promise.all((wanted.length ? wanted : Object.keys(ANIMATIONS)).map(async (id) => {
  const a = ANIMATIONS[id]
  const cells = Array.from({ length: FRAMES }, (_, i) => {
    const t = (i / FRAMES) * cycleSeconds(a)
    const paths = drawFrame(a, t, getExercise(id).muscles).map((s) => `<path d="${s.d}" fill="${s.fill}" stroke="${s.muscle ? 'none' : '#1f2428'}" stroke-width=".9" stroke-linejoin="round"/>`).join('')
    const { p, phase } = phaseAt(a, t)
    return `<div><svg viewBox="${viewBox(a)}">${paths}</svg>${i + 1} · ${phase} ${p.toFixed(2)}</div>`
  }).join('')
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  await page.setContent(`<style>body{margin:0;background:#1f2428;color:#aaa;font:14px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}svg{width:100%;display:block;background:#1f2428}</style>${cells}`)
  await page.screenshot({ path: `test-results/frames/${id}.png`, fullPage: true })
}))
await browser.close()
await server.close()
