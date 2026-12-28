let audio: AudioContext | null = null

/** Phones only allow sound after a tap, so call this from one. */
export function unlockSound() {
  if (!('AudioContext' in window)) return
  audio ??= new AudioContext()
  if (audio.state !== 'running') void audio.resume().catch(() => undefined)
}

/** Three short beeps, the last one higher. */
export function playAlert() {
  if (!audio) return
  void audio.resume().catch(() => undefined)
  const start = audio.currentTime + 0.05
  ;[660, 660, 990].forEach((pitch, i) => {
    const at = start + i * 0.25
    const tone = audio!.createOscillator()
    const volume = audio!.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.5, at + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.001, at + (i === 2 ? 0.45 : 0.18))
    tone.connect(volume).connect(audio!.destination)
    tone.start(at)
    tone.stop(at + 0.5)
  })
}

export const canVibrate = () => 'vibrate' in navigator

export const vibrateAlert = () => canVibrate() && navigator.vibrate([200, 100, 200, 100, 400])
