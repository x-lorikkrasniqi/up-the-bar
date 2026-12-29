import './site.css'

// Only scroll effects. The page is complete without this file, and they stay off with "reduce motion".

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
const root = document.documentElement
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]

const bar = document.querySelector<HTMLElement>('.bar')!
const weeks = all('.bar-steps li')
const number = document.querySelector<HTMLElement>('.bar-number span')!
const steps = all('.story-step')
// On a wide screen a step itself has no box, only its text has.
const texts = all('.story-step > div:last-child')
const moving = all('[data-move]')
const rolling = all('[data-roll]')
const chart = document.querySelector<SVGElement>('.line svg')!
const line = document.querySelector<SVGPathElement>('.line-now')!

const between = (value: number) => Math.max(0, Math.min(1, value))
/** How far the page must scroll before the next week shows, and which one the plain page shows. */
const PLAIN_WEEK = 2

let motion = false

function show(week: number) {
  const { kg = '' } = weeks[week]!.dataset
  if (bar.dataset.kg !== kg) {
    bar.dataset.kg = kg
    number.textContent = kg
  }
  weeks.forEach((one, i) => one.classList.toggle('on', i === week))
}

function draw() {
  if (!motion) return
  const height = window.innerHeight
  const wide = window.innerWidth > 900

  // First measure everything, then change it, so the browser works out the page only once.
  const top = bar.getBoundingClientRect()
  const week = Math.min(3, Math.floor(between((height * 0.25 - top.top) / Math.max(1, top.height - height * 0.75)) * 4))
  const step = texts.reduce((now, one, i) => (one.getBoundingClientRect().top < height * 0.45 ? i : now), 0)
  const shifts = moving.map((one) => {
    if (!wide) return ''
    const box = one.parentElement!.getBoundingClientRect()
    const away = Math.max(-height, Math.min(height, box.top + box.height / 2 - height / 2))
    return `translateY(${(away * Number(one.dataset.move)).toFixed(1)}px)`
  })
  const drawn = between((height * 0.92 - chart.getBoundingClientRect().top) / (height * 0.7))

  show(week)
  steps.forEach((one, i) => {
    one.classList.toggle('on', i === step)
    one.classList.toggle('before', i < step)
  })
  moving.forEach((one, i) => (one.style.transform = shifts[i]!))
  rolling.forEach((one) => (one.style.transform = `rotate(${(window.scrollY * Number(one.dataset.roll)).toFixed(1)}deg)`))
  line.style.strokeDashoffset = String(1 - drawn)
}

let waiting = 0
const later = () => {
  waiting ||= requestAnimationFrame(() => {
    waiting = 0
    draw()
  })
}

/** Starts or stops the effects, also when the phone's setting changes while the page is open. */
function fit() {
  motion = !calm.matches && window.innerHeight < 1700
  root.classList.toggle('motion', motion)
  if (motion) {
    draw()
    return
  }
  show(PLAIN_WEEK)
  for (const one of [...moving, ...rolling]) one.style.transform = ''
  line.style.strokeDashoffset = ''
}

// The effects make the page longer. A link to a part of the page still has to end up there.
function backToLink() {
  const id = window.location.hash.slice(1)
  if (motion && id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
}

window.addEventListener('scroll', later, { passive: true })
window.addEventListener('resize', fit)
calm.addEventListener('change', fit)
fit()
backToLink()
