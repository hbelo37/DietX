// Keep the Android/desktop install event across route changes. Safari on iOS
// does not expose that event, so present its home-screen instructions instead.
export function createInstallController(win, nav) {
  const standalone = win.matchMedia('(display-mode: standalone)')
  const ua = nav.userAgent || ''
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(nav.platform || '') && nav.maxTouchPoints > 1)
  const android = /Android/i.test(ua)
  const listeners = new Set()
  let pending = null, installed = false, started = false
  const emit = () => listeners.forEach(fn => fn())

  const mode = () => {
    if (installed || standalone.matches || nav.standalone === true) return 'installed'
    if (pending) return 'prompt'
    if (ios) return 'ios'
    if (android) return 'android'
    return null
  }
  return {
    mode,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start() {
      if (started) return
      started = true
      win.addEventListener('beforeinstallprompt', event => {
        event.preventDefault()
        pending = event
        emit()
      })
      win.addEventListener('appinstalled', () => {
        pending = null
        installed = true
        emit()
      })
      standalone.addEventListener?.('change', emit)
    },
    async prompt() {
      if (!pending) return 'manual'
      const event = pending
      try {
        await event.prompt()
        const { outcome } = await event.userChoice
        if (outcome === 'accepted') installed = true
        return outcome
      } catch {
        return 'manual'
      } finally {
        if (pending === event) pending = null
        emit()
      }
    },
  }
}

const controller = typeof window !== 'undefined' ? createInstallController(window, navigator) : null
export const getInstallMode = () => controller?.mode() ?? null
export const subscribeInstall = listener => controller?.subscribe(listener) ?? (() => {})
export const requestInstall = () => controller?.prompt() ?? Promise.resolve('manual')

export function startPwa() {
  controller?.start()
  // Never install a service worker during Vite development/HMR.
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(err => {
    // Installation should never prevent the existing website from working.
    console.warn('DietX offline support could not be enabled:', err)
  })
}
