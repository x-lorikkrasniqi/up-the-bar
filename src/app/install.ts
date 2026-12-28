/** Chrome's own install question. It is not in TypeScript's list of events yet. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

let waiting: InstallEvent | null = null
const listeners = new Set<() => void>()

const set = (event: InstallEvent | null) => {
  waiting = event
  listeners.forEach((call) => call())
}

/** Must run before the page is drawn, because the browser sends this only once. */
export function catchInstallQuestion() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    set(event as InstallEvent)
  })
  window.addEventListener('appinstalled', () => set(null))
}

export function onInstallChange(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const canInstall = () => waiting !== null

export async function askToInstall() {
  const event = waiting
  // The browser allows each question only once.
  set(null)
  await event?.prompt()
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)

export const isAndroid = () => /android/i.test(navigator.userAgent)
