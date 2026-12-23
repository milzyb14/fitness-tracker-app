import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { saveVideo } from '../db/actions'
import { db } from '../db/db'
import { getExercise } from '../program/exercises'
import { formatTime, parseTime, videoId, VIDEOS, type Video } from '../program/videos'
import { loadYouTube, type Player } from './youtube'

export function FormVideo({ exerciseId }: { exerciseId: string }) {
  const mine = useLiveQuery(async () => (await db.guides.get(exerciseId))?.video ?? null, [exerciseId], undefined)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [failed, setFailed] = useState(false)
  if (mine === undefined) return null
  const approved = VIDEOS[exerciseId]
  const video = mine ?? approved
  const { name } = getExercise(exerciseId)
  const reset = () => { setOpen(false); setEditing(false); setFailed(false) }

  return (
    <section className="video" aria-label="Form video">
      {failed && <p className="muted" role="status">This video won’t load. Check your connection, or search for another one.</p>}
      {video && !failed && (open
        ? <Embed key={`${video.id}-${video.start}-${video.end}`} video={video} title={name} onFail={() => setFailed(true)} />
        : <button className="wide" onClick={() => setOpen(true)}>Play form video</button>)}
      {failed && <button className="wide" onClick={() => { setFailed(false); setOpen(true) }}>Try the video again</button>}
      <a className="button wide" target="_blank" rel="noopener noreferrer"
        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`}>Search YouTube for form videos</a>
      {editing
        ? <Edit video={video} onCancel={() => setEditing(false)} onSave={async (v) => { await saveVideo(exerciseId, v); reset() }} />
        : <button className="wide" onClick={() => setEditing(true)}>Change video or loop times</button>}
      {mine && approved && !editing && (
        <button className="wide" onClick={async () => { await saveVideo(exerciseId, null); reset() }}>Go back to the original video</button>
      )}
    </section>
  )
}

const ENDED = 0

function Embed({ video, title, onFail }: { video: Video; title: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    let player: Player | undefined
    let ready = false
    let closed = false
    const giveUp = () => { if (!closed) fail.current() }
    // YouTube swaps this element for its own iframe, so React must not own it.
    const spot = document.createElement('div')
    box.current!.append(spot)
    const again = () => { player!.seekTo(video.start, true); player!.playVideo() }

    loadYouTube().then((YT) => {
      if (closed) return
      player = new YT.Player(spot, {
        host: 'https://www.youtube-nocookie.com', videoId: video.id, width: '100%', height: '100%',
        playerVars: { autoplay: 1, mute: 1, playsinline: 1, rel: 0, start: video.start, origin: window.location.origin },
        events: {
          onReady: () => { ready = true; box.current?.querySelector('iframe')?.setAttribute('title', `Form video: ${title}`) },
          onError: giveUp,
          onStateChange: (e) => { if (e.data === ENDED) again() },
        },
      })
    }).catch(giveUp)

    const timeout = setTimeout(() => { if (!ready) giveUp() }, 12_000)
    // The player has no "loop this part" option, so check the time and jump back.
    const loop = setInterval(() => {
      if (ready && video.end !== null && player!.getCurrentTime() >= video.end) again()
    }, 250)
    return () => {
      closed = true
      clearTimeout(timeout)
      clearInterval(loop)
      player?.destroy()
      spot.remove()
    }
  }, [video.id, video.start, video.end, title])

  return <div className="video-box" ref={box} />
}

function Edit({ video, onSave, onCancel }: { video?: Video; onSave: (v: Video) => Promise<void>; onCancel: () => void }) {
  const [link, setLink] = useState(video ? `https://youtu.be/${video.id}` : '')
  const [start, setStart] = useState(formatTime(video?.start ?? 0))
  const [end, setEnd] = useState(video?.end ? formatTime(video.end) : '')
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const id = videoId(link)
    const from = parseTime(start || '0')
    const to = end.trim() ? parseTime(end) : null
    if (!id) return setError('Paste a link to a YouTube video.')
    if (from === null || (end.trim() && to === null)) return setError('Write times like 0:12.')
    if (to !== null && to <= from) return setError('The end has to be after the start.')
    void onSave({ id, start: from, end: to })
  }
  return (
    <form className="video-edit" onSubmit={submit}>
      <label className="field">YouTube link
        <input type="url" inputMode="url" value={link} onFocus={(e) => e.target.select()} onChange={(e) => setLink(e.target.value)} />
      </label>
      <div className="row">
        <label className="field">Loop from<input value={start} placeholder="0:00" onChange={(e) => setStart(e.target.value)} /></label>
        <label className="field">Loop to<input value={end} placeholder="The end" onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      {error && <p className="banner error" role="alert">{error}</p>}
      <div className="row"><button type="button" onClick={onCancel}>Cancel</button><button type="submit">Save video</button></div>
    </form>
  )
}
