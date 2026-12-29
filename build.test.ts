import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

/** Words that are only in the code for the test date. */
const WORDS = ['up-the-bar-test-date', 'Test date: ']
const SITE = 'https://upthebar.app'

let folder = ''
let files: string[] = []
const read = (file: string) => readFile(join(folder, file), 'utf8')

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'up-the-bar-'))
  const vite = join(import.meta.dirname, 'node_modules/vite/bin/vite.js')
  // Vitest sets NODE_ENV to "test", and then Vite would keep the development code.
  await promisify(execFile)(process.execPath, [vite, 'build', '--outDir', folder, '--emptyOutDir'], {
    cwd: import.meta.dirname, env: { ...process.env, NODE_ENV: 'production' },
  })
  files = await readdir(folder, { recursive: true })
}, 60_000)

afterAll(() => rm(folder, { recursive: true }))

it('leaves the test date out of the production build', async () => {
  const source = await readFile(join(import.meta.dirname, 'src/dev/testDate.ts'), 'utf8')
  for (const word of WORDS) expect(source).toContain(word)
  const code = files.filter((file) => /\.(js|html|css|map)$/.test(file))
  const all = (await Promise.all(code.map(read))).join('\n')
  // The app itself is in there.
  expect(all).toContain('Continue workout')
  for (const word of WORDS) expect(all).not.toContain(word)
  expect(files.filter((file) => file.includes('testDate'))).toEqual([])
})

describe('the website', () => {
  it('has all its text and links without JavaScript', async () => {
    const page = await read('index.html')
    for (const text of [
      'Up the kilos.', 'Add reps first. Then add weight.', 'You’ve reached the top.', 'Miss a day. Keep the plan.',
      'Works offline', 'Choose “Add to Home Screen”.', 'Choose “Add to Home screen” or “Install app”.', 'mailto:hello@upthebar.app',
    ]) expect(page).toContain(text)
    expect(page.match(/href="\/app\/"/g)!.length).toBeGreaterThanOrEqual(5)
    expect(page).not.toMatch(/YOUR EMAIL|style="/)
  })

  it('uses the real address for sharing and searching', async () => {
    const page = await read('index.html')
    expect(page).toContain(`<link rel="canonical" href="${SITE}/" />`)
    expect(page).toContain(`content="${SITE}/share.png"`)
    expect(files).toContain('share.png')
    expect(await read('sitemap.xml')).toContain(`<loc>${SITE}/</loc>`)
    expect(await read('robots.txt')).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  })

  it('loads nothing from another website', async () => {
    const page = await read('index.html')
    const styles = files.filter((file) => /site-.*\.css$/.test(file))
    const loaded = [page.replace(/<(?:link rel="canonical"|meta)[^>]*>/g, ''), ...(await Promise.all(styles.map(read)))].join('\n')
    expect(loaded).not.toMatch(/(?:https?:)?\/\/[a-z]/i)
    expect(await read('_headers')).toContain("default-src 'none'; script-src 'self'")
  })

  it('stays small, and every file it names is there', async () => {
    const page = await read('index.html')
    const named = [...page.matchAll(/\/(?:assets|icons)\/[\w.-]+/g)].map(([file]) => file.slice(1))
    expect(new Set(named).size).toBeGreaterThan(20)
    for (const file of named) expect((await stat(join(folder, file))).size).toBeGreaterThan(0)
    const code = named.filter((file) => /site-.*\.(js|css)$/.test(file))
    const sizes = await Promise.all([page, ...(await Promise.all(code.map(read)))].map((text) => gzipSync(text).length))
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(15_000)
  })
})

describe('the app next to the website', () => {
  it('keeps the website out of the offline files', async () => {
    const worker = await read('app/sw.js')
    const saved = [...worker.matchAll(/url:"([^"]+)"/g)].map(([, url]) => url!)
    expect(saved).toEqual(expect.arrayContaining(['/app/index.html', '/app/manifest.webmanifest']))
    expect(saved.some((url) => /^\/assets\/app-.*\.js$/.test(url))).toBe(true)
    expect(saved.filter((url) => /site|webp|share|^\/index|404/.test(url))).toEqual([])
    // Everything the app page asks for is saved.
    const page = await read('app/index.html')
    for (const [, file] of page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) expect(saved).toContain(file)
    expect(page).not.toContain('site-')
  })

  it('runs only its own scripts, so Cloudflare cannot add one', async () => {
    expect(await read('_headers')).toMatch(/^\/\*\n {2}Content-Security-Policy: script-src 'self'$/m)
    // The rule also blocks scripts inside a page, so no page may need one.
    for (const file of ['index.html', 'app/index.html', '404.html']) {
      expect(await read(file)).not.toMatch(/<script(?![^>]*\ssrc="\/assets\/)|\son\w+="/)
    }
  })

  it('never lets a phone keep an old file, or remember a missing one', async () => {
    const rules = await read('_headers')
    expect(rules.match(/^\/\S*/gm)).toEqual(['/*', '/'])
    expect(rules).not.toMatch(/^\s+Cache-Control/im)
  })
})

it('keeps the domain and the workers.dev address at every deploy', async () => {
  const text = await readFile(join(import.meta.dirname, 'wrangler.jsonc'), 'utf8')
  const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>
  expect(config).toMatchObject({
    name: 'up-the-bar', workers_dev: true, previews: {}, routes: [{ pattern: 'upthebar.app', custom_domain: true }],
    assets: { directory: './dist', not_found_handling: '404-page' },
  })
})
