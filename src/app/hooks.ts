import { useEffect, useState, useSyncExternalStore } from 'react'
import { dayOf } from '../logic/dates'
import type { Alert, Rest } from '../logic/types'
import { getSnapshot, subscribe } from '../db/store'
import { playAlert, unlockSound, vibrateAlert } from './sound'

export const useData = () => useSyncExternalStore(subscribe, getSnapshot)

function onHashChange(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

export const useHash = () => useSyncExternalStore(onHashChange, () => window.location.hash)

/** The time, kept fresh while something is counting. */
export function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [running])
  return now
}

function onNewDay(callback: () => void) {
  const timer = setInterval(callback, 30_000)
  document.addEventListener('visibilitychange', callback)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', callback)
  }
}

export const useToday = () => useSyncExternalStore(onNewDay, () => dayOf(Date.now()))

/** Rings when the rest ends. Stays quiet when the app comes back long after that. */
export function useRestAlert(rest: Rest | null, alert: Alert) {
  const endsAt = rest?.endsAt
  useEffect(() => {
    if (endsAt === undefined || alert === 'off') return
    const left = endsAt - Date.now()
    if (left <= 0) return
    const timer = setTimeout(() => {
      if (document.visibilityState !== 'visible' || Date.now() - endsAt > 2000) return
      if (alert === 'sound') playAlert()
      else vibrateAlert()
    }, left)
    return () => clearTimeout(timer)
  }, [endsAt, alert])
}

/** Keeps the screen on, and allows the sound, while a workout is open. */
export function useWorkoutMode(open: boolean) {
  useEffect(() => {
    if (!open) return
    let lock: WakeLockSentinel | null = null
    let over = false
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const fresh = await navigator.wakeLock?.request('screen')
        if (over) void fresh?.release()
        else lock = fresh ?? null
      } catch {
        // For example in battery saver mode. The app works without it.
      }
    }
    const tapped = () => {
      unlockSound()
      void ask()
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    window.addEventListener('click', tapped, true)
    return () => {
      over = true
      void lock?.release()
      document.removeEventListener('visibilitychange', ask)
      window.removeEventListener('click', tapped, true)
    }
  }, [open])
}
