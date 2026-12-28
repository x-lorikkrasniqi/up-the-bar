import { makeBackup, readBackup, type BackupProblem } from '../logic/backup'
import { dayOf } from '../logic/dates'
import { saveSettings } from './actions'
import { db } from './db'
import { readAll, refresh } from './store'

export async function exportBackup() {
  const now = new Date()
  const today = dayOf(now)
  const data = await readAll()
  const backup = makeBackup({ ...data, settings: { ...data.settings, lastExport: today } }, now)
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `up-the-bar-${today}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  await saveSettings({ lastExport: today })
}

/** Replaces everything, or changes nothing. */
export async function importBackup(file: File): Promise<BackupProblem | null> {
  const backup = readBackup(await file.text())
  if (typeof backup === 'string') return backup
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
