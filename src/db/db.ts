import Dexie, { type EntityTable } from 'dexie'

export interface Setting {
  key: string
  value: unknown
}

/**
 * Everything the app saves on the phone. Later steps add their tables with a
 * new `version(n)`. Never change a version that people already have.
 */
export const db = new Dexie('up-the-bar') as Dexie & {
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({ settings: 'key' })
