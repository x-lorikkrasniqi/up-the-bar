import { makeBackup, readBackup, type BackupProblem } from '../logic/backup'
import { dayOf } from '../logic/dates'
import type { Data } from '../logic/types'
import { keepStorage, saveSettings } from './actions'
import { db } from './db'
import { saveFile } from './saveFile'
import { refresh } from './store'

/** Returns false when the share sheet was closed without saving. */
export async function exportBackup(data: Data): Promise<boolean> {
  const now = new Date()
  const today = dayOf(now)
  const text = JSON.stringify(makeBackup({ ...data, settings: { ...data.settings, lastExport: today } }, now))
  const saved = await saveFile(new File([text], `up-the-bar-${today}.json`, { type: 'application/json' }))
  if (saved) await saveSettings({ lastExport: today })
  return saved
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
    await db.supplements.bulkAdd(backup.supplements)
    await db.supplementTicks.bulkAdd(backup.supplementTicks)
  })
  await refresh()
  return null
}
