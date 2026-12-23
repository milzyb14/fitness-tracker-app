/** A YouTube video and the part of it to loop, in seconds. No end means play to the finish. */
export interface Video { id: string; start: number; end: number | null }

const v = (id: string, start = 0, end: number | null = null): Video => ({ id, start, end })

/** The approved form demos, by exercise id. The times loop the demonstration and skip intros and end cards. */
export const VIDEOS: Record<string, Video> = {
  'flat-press': v('SidmT09GXz8', 29, 41),
  'incline-press': v('oZVCBM9f8Eo', 4, 14),
  'incline-flye': v('xqvQ2_RzW04', 0, 11),
  'close-grip-press': v('cefsgoFQNNA', 17, 33),
  'overhead-extension': v('7h3lG2WnLXg', 0, 8),
  'single-leg-calf-raise': v('u1Yc75YdiJA', 5, 25),
  'one-arm-row': v('PgpQ4-jHiq4', 28, 46),
  'chest-supported-row': v('0-DXJiceG-0', 0, 11),
  pullover: v('Wxz45jTsGpU', 3, 35),
  'band-row': v('R1Bm2Tn7FxA', 20, 26),
  'standing-curl': v('c4PUKsaVzhA', 5, 21),
  'incline-curl': v('V8H4k8lquiU', 8, 22),
  'ball-crunch': v('8NGXHJ2bEzE', 101, 112),
  'squat-to-press': v('1KYPZ-Jzo3w', 29, 40),
  'push-up': v('zF0jbubK_jU', 72, 203),
  'bent-over-row': v('--gDUDFKx6Q', 24, 42),
  'step-back-lunge': v('Q2k3kYbtOcI', 0, 8),
  'ball-twist': v('2_MsoqTpIJ8', 22, 33),
  'seated-press': v('8kwDkC8JhdY', 12, 23),
  'lateral-raise': v('ghKODAhoKsg', 4, 15),
  'rear-delt-raise': v('DEeUsQ9rCso', 18, 36),
  shrug: v('sWeYG_I5HA4', 4, 14),
  'seated-calf-raise': v('wtBKmESLI98', 4, 26),
  'goblet-squat': v('2LnkzQ7paAc', 10, 26),
  'split-squat': v('4-qkLYDckys', 13, 30),
  'romanian-deadlift': v('xAL7lHwj30E', 4, 15),
  'ball-leg-curl': v('q_bmZBgP2VM', 36, 53),
  'reverse-crunch': v('tuTC6pE2l9c', 14, 54),
  plank: v('3QZlgJ40LfU', 12, 23),
}

/** Reads the 11-character video id out of any usual YouTube link. Null if it isn't one. */
export function videoId(link: string): string | null {
  let url: URL
  try { url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`) } catch { return null }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const [, first, second] = url.pathname.split('/')
  const id = host === 'youtu.be' ? first
    : host !== 'youtube.com' && host !== 'youtube-nocookie.com' ? null
    : first === 'watch' ? url.searchParams.get('v')
    : ['shorts', 'embed', 'live'].includes(first) ? second : null
  return id && /^[\w-]{11}$/.test(id) ? id : null
}

/** "1:05" or "65" to seconds. Null if it isn't a time. */
export function parseTime(text: string): number | null {
  const m = /^(?:(\d+):([0-5]?\d)|(\d+))$/.exec(text.trim())
  if (!m) return null
  return m[3] !== undefined ? Number(m[3]) : Number(m[1]) * 60 + Number(m[2])
}

export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
