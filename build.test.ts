import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'

/** Words that are only in the code for the test date. */
const WORDS = ['up-the-bar-test-date', 'Test date: ']

it('leaves the test date out of the production build', { timeout: 60_000 }, async () => {
  const source = await readFile(join(import.meta.dirname, 'src/dev/testDate.ts'), 'utf8')
  for (const word of WORDS) expect(source).toContain(word)

  const folder = await mkdtemp(join(tmpdir(), 'up-the-bar-'))
  try {
    const vite = join(import.meta.dirname, 'node_modules/vite/bin/vite.js')
    // Vitest sets NODE_ENV to "test", and then Vite would keep the development code.
    await promisify(execFile)(process.execPath, [vite, 'build', '--outDir', folder, '--emptyOutDir'], {
      cwd: import.meta.dirname, env: { ...process.env, NODE_ENV: 'production' },
    })
    const files = (await readdir(folder, { recursive: true })).filter((file) => /\.(js|html|css|map)$/.test(file))
    const all = (await Promise.all(files.map((file) => readFile(join(folder, file), 'utf8')))).join('\n')
    // The app itself is in there.
    expect(all).toContain('Continue workout')
    for (const word of WORDS) expect(all).not.toContain(word)
    expect(files.filter((file) => file.includes('testDate'))).toEqual([])
  } finally {
    await rm(folder, { recursive: true })
  }
})
