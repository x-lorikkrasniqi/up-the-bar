// Takes the app pictures for the website, and the share picture, from the real app with example data. It needs Chrome.
// Run with: npm run screens
import { mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { createServer } from 'vite'

const OUT = 'src/site/screens'
/** The space for the clock at the top of a phone, like in the design. */
const PHONE = ':root { --safe-top: 48px !important; --safe-bottom: 30px !important }'

const cacheDir = join(tmpdir(), 'up-the-bar-screens')
const server = await createServer({ cacheDir, server: { port: 5190, strictPort: true, hmr: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
await mkdir(OUT, { recursive: true })

/** A phone with its own empty storage, on a day in 2026. */
async function phone(date) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  await page.clock.install({ time: date })
  const open = async (hash) => {
    await page.goto('about:blank')
    await page.goto(`http://localhost:5190/app/${hash}`)
    await page.addStyleTag({ content: PHONE })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(600)
  }
  await open('#/today')
  return {
    page,
    open,
    tap: async (name) => {
      await page.getByRole('button', { name }).first().click()
      await page.waitForTimeout(500)
    },
    reps: async (count) => {
      await page.locator(`.rep-row button[data-reps="${count}"]`).click()
      await page.waitForTimeout(500)
    },
    pass: async (seconds) => {
      await page.clock.fastForward(seconds * 1000)
      await page.waitForTimeout(400)
    },
    shoot: async (name) => {
      await page.evaluate(() => document.activeElement?.blur())
      await page.waitForTimeout(200)
      const picture = await page.screenshot()
      for (const width of [390, 780]) {
        await sharp(picture).resize(width).webp({ quality: 82, effort: 6 }).toFile(`${OUT}/${name}-${width}.webp`)
      }
    },
  }
}

/** Fills the phone. `done` has a line for each old workout: [day of December, workout, { exercise: [weight, reps] }]. */
const fill = (page, example) =>
  page.evaluate(async ({ workouts, week, since, done, notes }) => {
    const load = (path) => import(/* @vite-ignore */ path)
    const { db } = await load('/src/db/db.ts')
    const { LIBRARY } = await load('/src/logic/library.ts')
    const { makeSchedule } = await load('/src/logic/schedule.ts')
    const exercises = LIBRARY.map(({ exercise }) => ({ ...exercise, note: notes?.[exercise.id] ?? '' }))
    const rows = workouts.flatMap(({ id, exercises: ids }) =>
      ids.map((exerciseId, order) => ({
        id: `${id}:${exerciseId}`, workoutId: id, exerciseId, order, low: null, high: null,
        sets: exercises.find((one) => one.id === exerciseId).equipment === 'cardio' ? 1 : 3,
      })),
    )
    const sessions = []
    const sets = []
    for (const [day, workoutId, log] of done) {
      const at = new Date(2026, 11, day, 18).getTime()
      const id = `s${day}`
      const items = Object.entries(log).map(([exerciseId]) => {
        const { low, high } = exercises.find((one) => one.id === exerciseId)
        const count = rows.find((row) => row.exerciseId === exerciseId).sets
        return { id: `${id}-${exerciseId}`, exerciseId, low, high, base: count, sets: count, weight: null, unit: 'kg', stayed: false, warm: [] }
      })
      sessions.push({
        id, workoutId, name: workouts.find((one) => one.id === workoutId).name, date: `2026-12-${String(day).padStart(2, '0')}`,
        startedAt: at, finishedAt: at + 3_000_000, easy: false, items, current: items[0].id, rest: null,
      })
      for (const item of items) {
        const [weight, reps] = log[item.exerciseId]
        reps.forEach((count, index) => sets.push({
          id: `${item.id}:${index}`, sessionId: id, itemId: item.id, exerciseId: item.exerciseId, index, weight, unit: 'kg', reps: count, at: at + sets.length,
        }))
      }
    }
    const schedule = makeSchedule({ kind: 'fixed', days: [0], workoutIds: [workouts[0].id], today: since })
    await db.transaction('rw', db.tables, async () => {
      for (const table of db.tables) await table.clear()
      await db.exercises.bulkAdd(exercises)
      await db.workouts.bulkAdd(workouts.map(({ id, name }, order) => ({ id, name, order })))
      await db.workoutExercises.bulkAdd(rows)
      await db.schedule.add({ ...schedule, week })
      await db.sessions.bulkAdd(sessions)
      await db.sets.bulkAdd(sets)
    })
  }, example)

const FULL_BODY = {
  workouts: [
    { id: 'a', name: 'Full body A', exercises: ['bench-press', 'squat', 'deadlift', 'pull-ups'] },
    { id: 'b', name: 'Full body B', exercises: ['overhead-press', 'barbell-row', 'lunge'] },
  ],
  week: ['a', null, null, 'a', null, 'b', null],
  since: '2026-12-03',
  notes: { 'bench-press': 'Rack on 5, feet flat' },
}
const a = (reps) => ({ 'bench-press': [60, reps], squat: [80, [8, 7, 7]], deadlift: [100, [7, 6, 6]], 'pull-ups': [0, [8, 7, 6]] })
const b = { 'overhead-press': [37.5, [8, 7, 7]], 'barbell-row': [52.5, [10, 9, 9]], lunge: [20, [10, 9, 9]] }
const fullBody = {
  ...FULL_BODY,
  done: [
    [3, 'a', a([8, 8, 8])], [5, 'b', b], [7, 'a', a([9, 8, 8])], [10, 'a', a([9, 9, 8])], [14, 'a', a([10, 8, 8])],
    [17, 'a', a([9, 9, 8])], [19, 'b', b], [21, 'a', a([9, 8, 8])], [24, 'a', a([10, 9, 8])], [26, 'b', b],
  ],
}
const monday = new Date(2026, 11, 28, 18)

// Log, undo, rest, new record
{
  const { page, open, tap, reps, pass, shoot } = await phone(monday)
  await fill(page, fullBody)
  await open('#/plan')
  await shoot('plan')
  await open('#/today')
  await tap(/^Start bench/)
  await reps(11)
  await pass(3)
  await shoot('undo')
  await pass(44)
  await shoot('log')
  await tap(/show the timer full screen/)
  await pass(5)
  await shoot('rest')
  await tap('Close')
  await page.locator('.rep-row button[data-reps="12"]').click()
  await page.waitForTimeout(700)
  await shoot('record')
}

// Pull-ups
{
  const { page, open, tap, reps, pass, shoot } = await phone(monday)
  await fill(page, fullBody)
  await open('#/today')
  await tap(/^Pull-ups/)
  await reps(9)
  await pass(40)
  await shoot('pull-ups')
}

// A missed day
{
  const { page, open, shoot } = await phone(new Date(2026, 11, 29, 18))
  const push = { 'bench-press': [60, [10, 9, 8]], 'overhead-press': [37.5, [8, 7, 7]], 'triceps-pushdown': [25, [12, 11, 10]] }
  const pull = { deadlift: [100, [7, 6, 6]], 'pull-ups': [0, [8, 7, 6]], 'cable-row': [50, [10, 9, 8]], 'biceps-curl': [12, [12, 11, 10]] }
  const legs = { squat: [80, [8, 7, 7]], 'leg-press': [120, [12, 11, 10]], 'leg-curl': [40, [12, 11, 10]] }
  await fill(page, {
    workouts: [
      { id: 'push', name: 'Push', exercises: Object.keys(push) },
      { id: 'pull', name: 'Pull', exercises: Object.keys(pull) },
      { id: 'legs', name: 'Legs', exercises: Object.keys(legs) },
    ],
    week: ['push', 'pull', 'legs', 'push', 'pull', 'legs', null],
    since: '2026-12-21',
    done: [[21, 'push', push], [22, 'pull', pull], [23, 'legs', legs], [24, 'push', push], [25, 'pull', pull], [26, 'legs', legs]],
  })
  await open('#/today')
  await shoot('missed')
}

// Dumbbells, a plank and the treadmill
{
  const { page, open, tap, reps, pass, shoot } = await phone(monday)
  const log = (plank, minutes) => ({ 'dumbbell-press': [22.5, [10, 9, 8]], plank: [0, plank], treadmill: [9, [minutes * 60]] })
  await fill(page, {
    workouts: [{ id: 'mix', name: 'Push', exercises: ['dumbbell-press', 'plank', 'treadmill'] }],
    week: ['mix', null, null, 'mix', null, null, null],
    since: '2026-12-14',
    done: [[17, 'mix', log([46, 38, 33], 20.25)], [21, 'mix', log([44, 39, 34], 19)], [24, 'mix', log([45, 40, 35], 20)]],
  })
  await open('#/today')
  await tap(/^Start dumbbell/)
  await reps(11)
  await pass(40)
  await shoot('dumbbells')
  await open('#/today')
  await page.locator('.today-card').getByText('Continue workout').click()
  await tap(/show all/)
  await page.locator('.exercise-list button').nth(1).click()
  await page.waitForTimeout(400)
  await tap(/^Start set 1/)
  await pass(3)
  await pass(50)
  await shoot('plank')
  await page.locator('.holding').click()
  await page.waitForTimeout(400)
  await tap(/show all/)
  await page.locator('.exercise-list button').nth(2).click()
  await page.waitForTimeout(400)
  await tap(/^Start$/)
  await pass(884)
  await shoot('cardio')
}

// The picture for links that people share
{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  await page.goto('http://localhost:5190/')
  await page.evaluate(async () => {
    const phone = document.querySelector('.hero-phone')
    const logo = document.querySelector('.logo')
    phone.style.cssText = 'position:absolute;right:120px;top:36px;transform:scale(1.12);transform-origin:top center'
    logo.style.cssText = 'position:absolute;left:72px;top:56px;font-size:30px'
    const words = document.createElement('div')
    words.style.cssText = 'position:absolute;left:72px;top:190px;width:640px'
    words.innerHTML =
      '<h1 style="font-size:128px;line-height:1">Up the kilos.</h1>' +
      '<p style="margin-top:32px;font-size:30px;color:var(--muted-on-panel)">A free workout app</p>'
    document.body.replaceChildren(logo, phone, words)
    document.body.style.cssText = 'position:relative;width:1200px;height:630px;overflow:hidden'
    await document.fonts.ready
    await phone.querySelector('img').decode()
  })
  await page.waitForTimeout(300)
  await sharp(await page.screenshot()).png({ palette: true, quality: 90, effort: 10 }).toFile('public/share.png')
}

await browser.close()
await server.close()
await rm(cacheDir, { recursive: true, force: true })
