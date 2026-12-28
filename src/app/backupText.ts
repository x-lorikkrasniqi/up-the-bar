import { importBackup } from '../db/backup'
import type { BackupProblem } from '../logic/backup'

const PROBLEMS: Record<BackupProblem | 'failed', string> = {
  'not-a-backup': 'This file isn’t an Up the Bar backup. Nothing was changed.',
  'too-new': 'This backup is from a newer version of the app. Update the app first. Nothing was changed.',
  damaged: 'This backup is damaged. Nothing was changed.',
  failed: 'That didn’t work. Nothing was changed.',
}

/** Returns what went wrong, or null. */
export async function tryImport(file: File): Promise<string | null> {
  const problem = await importBackup(file).catch(() => 'failed' as const)
  return problem && PROBLEMS[problem]
}
