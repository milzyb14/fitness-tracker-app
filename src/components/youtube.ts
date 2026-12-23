/** The few parts of YouTube's official player API this app uses. */
export interface Player {
  seekTo(seconds: number, allowSeekAhead: boolean): void
  playVideo(): void
  getCurrentTime(): number
  destroy(): void
}
interface Api {
  Player: new (el: HTMLElement, options: {
    host: string; videoId: string; width: string; height: string
    playerVars: Record<string, string | number>
    events: { onReady: () => void; onError: () => void; onStateChange: (e: { data: number }) => void }
  }) => Player
}
declare global {
  interface Window { YT?: Api; onYouTubeIframeAPIReady?: () => void }
}

let loading: Promise<Api> | null = null

/** Fetches YouTube's player script the first time a video is played, so nothing contacts YouTube before that. */
export function loadYouTube(): Promise<Api> {
  loading ??= new Promise<Api>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => { script.remove(); loading = null; reject(new Error('YouTube did not load')) }
    document.head.append(script)
  })
  return loading
}
