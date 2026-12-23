import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { SignedOutBanner } from './components/SyncCard'
import { RestBar } from './components/RestBar'
import { useRoute } from './lib/hooks'
import { startSync } from './sync/client'
import { Library } from './screens/Library'
import { SettingsScreen } from './screens/SettingsScreen'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'

export function App() {
  const [screen, id] = useRoute()
  const [error, setError] = useState('')
  const { needRefresh: [updateReady], updateServiceWorker } = useRegisterSW()

  useEffect(startSync, [])
  useEffect(() => {
    // Ask the browser not to clear our data when the phone runs low on space.
    void navigator.storage?.persist?.()
    const onError = (e: PromiseRejectionEvent) => setError(`That didn’t save: ${e.reason?.message ?? 'unknown error'}`)
    window.addEventListener('unhandledrejection', onError)
    return () => window.removeEventListener('unhandledrejection', onError)
  }, [])

  const inWorkout = screen === 'workout' && id
  return (
    <div className={inWorkout ? 'app in-workout' : 'app'}>
      {error && <div className="banner error" role="alert">{error}<button onClick={() => setError('')}>Dismiss</button></div>}
      {updateReady && !inWorkout && (
        <div className="banner">A new version is ready.<button onClick={() => void updateServiceWorker(true)}>Update</button></div>
      )}
      {!inWorkout && <SignedOutBanner />}
      {inWorkout ? <Workout key={id} id={id} /> : screen === 'settings' ? <SettingsScreen /> : screen === 'library' ? <Library openId={id} /> : <Today />}
      {!inWorkout && (
        <div className="bottom">
          <RestBar />
          <nav aria-label="Main">
            <a href="#/today" aria-current={screen !== 'settings' && screen !== 'library' ? 'page' : undefined}>Today</a>
            <a href="#/library" aria-current={screen === 'library' ? 'page' : undefined}>Exercises</a>
            <a href="#/settings" aria-current={screen === 'settings' ? 'page' : undefined}>Settings</a>
          </nav>
        </div>
      )}
    </div>
  )
}
