import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup'
import { plan, train } from './testdata'

const full = () => {
  const data = train(plan(), 1, 'a', { 'bench-press': { weight: 60, reps: [10, 9, 8] } })
  return makeBackup(data, new Date(2026, 11, 2))
}

/** The file after a change, as text. */
const changed = (change: (backup: ReturnType<typeof full>) => void) => {
  const backup = structuredClone(full())
  change(backup)
  return JSON.stringify(backup)
}

describe('backup', () => {
  it('comes back exactly the same', () => {
    expect(readBackup(JSON.stringify(full()))).toEqual(full())
  })

  it('still reads a backup from step 1, and lets the workouts take turns', () => {
    const old = changed((b) => {
      b.version = 1
      Reflect.deleteProperty(b, 'schedule')
    })
    const backup = readBackup(old)
    if (typeof backup === 'string') throw new Error(backup)
    expect(backup.schedule).toMatchObject({ kind: 'any', cycle: ['a', 'b', null], since: '2026-12-02' })
    expect(backup.sessions).toEqual(full().sessions)
    expect(backup.sets).toEqual(full().sets)
  })

  it('refuses other files', () => {
    for (const file of ['', 'hello', '[]', 'null', '{"app":"other","version":1}']) {
      expect(readBackup(file)).toBe('not-a-backup')
    }
  })

  it('refuses a backup from a newer app', () => {
    expect(readBackup(changed((b) => { b.version = 3 }))).toBe('too-new')
  })

  it('says when a backup is cut off', () => {
    const file = JSON.stringify(full())
    expect(readBackup(file.slice(0, -1))).toBe('damaged')
    expect(readBackup(file.slice(0, 40))).toBe('damaged')
    expect(readBackup(changed((b) => { b.version = 0 }))).toBe('damaged')
  })

  it('refuses a damaged backup', () => {
    const damaged = [
      changed((b) => { b.sets[0]!.reps = -1 }),
      changed((b) => { Object.assign(b.sets[0]!, { weight: '60' }) }),
      changed((b) => { b.sets[1]!.id = b.sets[0]!.id }),
      changed((b) => { b.sessions = [] }),
      changed((b) => { b.exercises = [] }),
      changed((b) => { b.workouts = [] }),
      changed((b) => { Object.assign(b, { sets: undefined }) }),
      changed((b) => { b.sessions[0]!.date = '1 December' }),
      changed((b) => { b.schedule!.week = ['a'] }),
      changed((b) => { b.schedule!.cycle = [] }),
      changed((b) => { b.schedule!.cycle = ['not-there'] }),
      changed((b) => { b.schedule!.cycleStart = '2026-13-01' }),
      changed((b) => { Object.assign(b, { schedule: undefined }) }),
    ]
    for (const file of damaged) expect(readBackup(file)).toBe('damaged')
  })
})
