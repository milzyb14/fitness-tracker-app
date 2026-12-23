import type { Exercise } from './types'

/** What a photo shows differently from this program, so it doesn't mislead. */
const NOTES: Record<string, string> = {
  'incline-curl': 'The photos curl one arm at a time. You can lift both together, as in the animation.',
  'ball-twist': 'The photos use a weight plate and hook the feet. Use a medicine ball and follow the animation.',
  'split-squat': 'The photos use dumbbells. Start with bodyweight.',
}

/**
 * Reference photos in the order of the rep, matching the animation: start, then the far end.
 * They come from free-exercise-db (public domain). Four exercises have no accurate photo, so they show none.
 */
export function photosFor(e: Exercise): { items: { src: string; caption: string }[]; note?: string } {
  if (!e.imageId) return { items: [] }
  const src = (n: number) => `/photos/${e.id}-${n}.webp`
  if (e.id === 'plank') return { items: [{ src: src(1), caption: 'Hold this position' }] }
  return { items: [{ src: src(1), caption: 'Start' }, { src: src(2), caption: 'End of the movement' }], note: NOTES[e.id] }
}
