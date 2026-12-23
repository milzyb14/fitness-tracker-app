import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { saveCues, saveVideo } from '../src/db/actions'
import { db } from '../src/db/db'
import { EXERCISES } from '../src/program/exercises'
import { formatTime, parseTime, videoId, VIDEOS } from '../src/program/videos'

it('every exercise has one approved video with sensible loop times', () => {
  expect(Object.keys(VIDEOS).sort()).toEqual([...EXERCISES.keys()].sort())
  expect(new Set(Object.values(VIDEOS).map((v) => v.id)).size).toBe(29)
  for (const [name, { id, start, end }] of Object.entries(VIDEOS)) {
    expect(videoId(`https://youtu.be/${id}`), name).toBe(id)
    expect(start, name).toBeGreaterThanOrEqual(0)
    if (end !== null) expect(end, name).toBeGreaterThan(start + 3)
  }
})

it.each([
  'https://www.youtube.com/watch?v=--gDUDFKx6Q&t=12s', 'https://youtu.be/--gDUDFKx6Q?si=abc', 'youtube.com/shorts/--gDUDFKx6Q',
  ' https://m.youtube.com/watch?app=desktop&v=--gDUDFKx6Q ', 'https://www.youtube.com/embed/--gDUDFKx6Q',
])('reads the video out of %s', (link) => expect(videoId(link)).toBe('--gDUDFKx6Q'))

it.each(['', 'hello', 'https://vimeo.com/12345678901', 'https://youtube.com.evil.com/watch?v=--gDUDFKx6Q', 'https://youtu.be/short', 'https://www.youtube.com/@OPEX'])(
  'refuses "%s"', (link) => expect(videoId(link)).toBeNull())

it('reads and writes times', () => {
  expect(['65', '1:05', '0:7', ' 12 '].map(parseTime)).toEqual([65, 65, 7, 12])
  expect(['', '1:75', 'abc', '-3', '1:2:3'].map(parseTime)).toEqual([null, null, null, null, null])
  expect([0, 7, 65].map(formatTime)).toEqual(['0:00', '0:07', '1:05'])
})

it('cues and videos are saved side by side', async () => {
  await saveCues('plank', 'Squeeze')
  await saveVideo('plank', { id: '3QZlgJ40LfU', start: 5, end: 10 })
  await saveCues('plank', 'Squeeze hard')
  expect(await db.guides.get('plank')).toMatchObject({ cues: 'Squeeze hard', video: { start: 5, end: 10 } })
  await saveVideo('plank', null)
  expect(await db.guides.get('plank')).toMatchObject({ cues: 'Squeeze hard', video: null })
})
