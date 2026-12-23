let audio: AudioContext | undefined

/** Phones only allow sound after a tap, so this runs when a set is logged. */
export function unlockSound(): void {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch { /* no audio on this device */ }
}

export function alertRestOver(): void {
  navigator.vibrate?.([200, 100, 200])
  if (audio?.state !== 'running') return
  for (const [i, freq] of [660, 880].entries()) {
    const at = audio.currentTime + i * 0.22
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.frequency.value = freq
    gain.gain.setValueAtTime(0.35, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2)
    tone.connect(gain).connect(audio.destination)
    tone.start(at)
    tone.stop(at + 0.2)
  }
}
