// Renders 12 evenly spaced frames of each animation to test-results/frames for checking by eye.
// Usage: npm run frames -- goblet-squat one-arm-row   (no names = all)
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const FRAMES = 12
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const load = (p) => server.ssrLoadModule(p)
const [{ ANIMATIONS }, { drawAngles, drawFrame, viewBox }, { cycleSeconds, phaseAt }, { getExercise }] = await Promise.all(
  ['/src/figure/animations.ts', '/src/figure/draw.ts', '/src/figure/motion.ts', '/src/program/exercises.ts'].map(load))
const wanted = process.argv.slice(2)
await mkdir('test-results/frames', { recursive: true })

const sheet = (id, a, view) => Array.from({ length: FRAMES }, (_, i) => {
  const t = (i / FRAMES) * cycleSeconds(a)
  const shapes = drawFrame(a, t, getExercise(id).muscles, view)
  const paths = (scenery) => shapes.filter((s) => !!s.scenery === scenery).map((s) => `<path d="${s.d}" fill="${s.fill}" stroke="${s.plain ? 'none' : '#1f2428'}" stroke-width=".9" stroke-linejoin="round"/>`).join('')
  const marks = (behind) => drawAngles(a, t, view).filter((m) => !!m.behind === behind).map((m) => `<g opacity="${m.opacity}"><path d="${m.wedge}" fill="#ffd23f66"/><path d="${m.lines}" fill="none" stroke="#ffd23f" stroke-width="1.6"/><text x="${m.at[0]}" y="${m.at[1]}" dy=".35em" text-anchor="middle" font-size="10" font-weight="800" fill="#ffd23f" stroke="#15181b" stroke-width="3" paint-order="stroke">${m.text}</text></g>`).join('')
  const { p, phase } = phaseAt(a, t)
  return `<div><svg viewBox="${viewBox(view)}">${paths(true)}${marks(true)}${paths(false)}${marks(false)}</svg>${id} ${i + 1} · ${phase} ${p.toFixed(2)}</div>`
}).join('')

const jobs = (wanted.length ? wanted : Object.keys(ANIMATIONS)).flatMap((id) => {
  const a = ANIMATIONS[id]
  return [[id, a, a.view], ...(a.above ? [[`${id}-above`, a, a.above, id]] : [])]
})
const browser = await chromium.launch()
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1800, height: 450 } })
  for (let job; (job = jobs.shift());) {
    const [name, a, view, id = name] = job
    await page.setContent(`<style>body{margin:0;background:#1f2428;color:#aaa;font:13px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:3px}svg{width:100%;display:block}</style>${sheet(id, a, view)}`)
    await page.screenshot({ path: `test-results/frames/${name}.png`, fullPage: true })
  }
}))
await browser.close()
await server.close()
