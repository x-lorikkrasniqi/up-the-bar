import { makeBackup, readBackup, type BackupProblem } from '../logic/backup'
import { dayOf } from '../logic/dates'
import type { Data } from '../logic/types'
import { keepStorage, saveSettings } from './actions'
import { db } from './db'
import { refresh } from './store'

/**
 * Opens the share sheet on a phone, and downloads the file everywhere else.
 * Returns false when the share sheet was closed without saving.
 */
export async function exportBackup(data: Data): Promise<boolean> {
  const now = new Date()
  const today = dayOf(now)
  const text = JSON.stringify(makeBackup({ ...data, settings: { ...data.settings, lastExport: today } }, now))
  const file = new File([text], `up-the-bar-${today}.json`, { type: 'application/json' })
  // Nothing may be awaited before this. Phones open the share sheet only right after a tap.
  const shared = await share(file)
  if (shared === 'closed') return false
  if (shared === 'impossible') download(file)
  await saveSettings({ lastExport: today })
  return true
}

async function share(file: File): Promise<'shared' | 'closed' | 'impossible'> {
  const isPhone = window.matchMedia('(pointer: coarse)').matches
  if (!isPhone || !navigator.canShare?.({ files: [file] })) return 'impossible'
  try {
    await navigator.share({ files: [file] })
    return 'shared'
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'closed' : 'impossible'
  }
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Replaces everything, or changes nothing. */
export async function importBackup(file: File): Promise<BackupProblem | null> {
  const backup = readBackup(await file.text())
  if (typeof backup === 'string') return backup
  keepStorage()
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    await saveSettings(backup.settings)
    await db.exercises.bulkAdd(backup.exercises)
    await db.workouts.bulkAdd(backup.workouts)
    await db.workoutExercises.bulkAdd(backup.workoutExercises)
    if (backup.schedule) await db.schedule.add(backup.schedule)
    await db.sessions.bulkAdd(backup.sessions)
    await db.sets.bulkAdd(backup.sets)
    await db.easyWeeks.bulkAdd(backup.easyWeeks)
  })
  await refresh()
  return null
}
