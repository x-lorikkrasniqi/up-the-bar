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

  it('refuses other files', () => {
    for (const file of ['', 'hello', '[]', 'null', '{"app":"other","version":1}']) {
      expect(readBackup(file)).toBe('not-a-backup')
    }
  })

  it('refuses a backup from a newer app', () => {
    expect(readBackup(changed((b) => { b.version = 2 }))).toBe('too-new')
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
    ]
    for (const file of damaged) expect(readBackup(file)).toBe('damaged')
  })
})
