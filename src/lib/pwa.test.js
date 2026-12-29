import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createInstallController } from './pwa.js'

const fixtures = (nav = {}) => {
  const listeners = {}
  const media = { matches: false, addEventListener: (event, cb) => { listeners['media:' + event] = cb } }
  const win = { matchMedia: () => media, addEventListener: (event, cb) => { listeners[event] = cb } }
  const controller = createInstallController(win, nav)
  controller.start()
  return { controller, listeners, media }
}

test('manifest declares standalone root launch with real home-screen and maskable PNG sizes', () => {
  const dir = new URL('../../public/', import.meta.url)
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', dir), 'utf8'))
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.id, '/')
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'any'))
  assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'))
  assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'))
  for (const { src, sizes } of [...manifest.icons, { src: '/icons/dietx-180.png', sizes: '180x180' }]) {
    const image = readFileSync(new URL(src.slice(1), dir))
    assert.equal(image.subarray(1, 4).toString(), 'PNG')
    assert.equal(image.readUInt32BE(16) + 'x' + image.readUInt32BE(20), sizes)
  }
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  assert.match(html, /rel="manifest" href="\/manifest.webmanifest"/)
  assert.match(html, /rel="apple-touch-icon" sizes="180x180"/)
})

test('iPhone and desktop-mode iPad get manual Safari instructions, standalone hides install', () => {
  const phone = fixtures({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)' })
  assert.equal(phone.controller.mode(), 'ios')
  phone.media.matches = true
  assert.equal(phone.controller.mode(), 'installed')
  assert.equal(fixtures({ platform: 'MacIntel', maxTouchPoints: 5 }).controller.mode(), 'ios')
  assert.equal(fixtures({ userAgent: 'iPhone', standalone: true }).controller.mode(), 'installed')
  assert.equal(fixtures({ platform: 'MacIntel', maxTouchPoints: 0 }).controller.mode(), null)
})

test('native install prompt is retained across subscribers and only called on explicit interaction', async () => {
  const { controller, listeners } = fixtures({ userAgent: 'Android' })
  assert.equal(controller.mode(), 'android')
  let prompted = 0, prevented = false, notified = 0
  const unsubscribe = controller.subscribe(() => notified++)
  listeners.beforeinstallprompt({
    preventDefault: () => { prevented = true },
    prompt: async () => { prompted++ },
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  })
  assert.equal(prevented, true)
  assert.equal(controller.mode(), 'prompt')
  assert.equal(prompted, 0)
  unsubscribe()
  assert.equal(await controller.prompt(), 'accepted')
  assert.equal(prompted, 1)
  assert.equal(controller.mode(), 'installed')
  assert.equal(notified, 1)
})

test('a dismissed prompt falls back to Android browser instructions and never prompts again automatically', async () => {
  const { controller, listeners } = fixtures({ userAgent: 'Android' })
  listeners.beforeinstallprompt({ preventDefault() {}, prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) })
  assert.equal(await controller.prompt(), 'dismissed')
  assert.equal(controller.mode(), 'android')
  assert.equal(await controller.prompt(), 'manual')
  listeners.appinstalled()
  assert.equal(controller.mode(), 'installed')
})

test('browser prompt failure falls back to manual installation instructions', async () => {
  const { controller, listeners } = fixtures()
  listeners.beforeinstallprompt({ preventDefault() {}, prompt: async () => { throw new Error('Unavailable') } })
  assert.equal(await controller.prompt(), 'manual')
  assert.equal(controller.mode(), null)
})

function worker() {
  const events = {}, added = [], deleted = [], fetched = []
  const fallback = new Response("You're offline")
  let offline = false, cached = true, skipped = false, claimed = false
  const cache = { add: async req => { added.push(req) }, match: async path => cached && path === '/offline.html' ? fallback.clone() : undefined }
  runInNewContext(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8'), {
    self: { location: { origin: 'https://dietx.test' }, addEventListener: (event, cb) => { events[event] = cb }, skipWaiting: async () => { skipped = true }, clients: { claim: async () => { claimed = true } } },
    caches: { open: async () => cache, keys: async () => ['dietx-offline-v0', 'dietx-offline-v1', 'other-app'], delete: async name => { deleted.push(name) } },
    Request: class { constructor(path, options) { this.url = path; this.options = options } },
    Response, URL,
    fetch: async req => { fetched.push(req); if (offline) throw new Error('Offline'); return new Response('Live website') },
  })
  const call = (type, request) => {
    let result
    events[type]({ request, respondWith: p => { result = p }, waitUntil: p => { result = p } })
    return result
  }
  return { call, added, deleted, fetched, state: () => ({ skipped, claimed }), goOffline: () => { offline = true }, evict: () => { cached = false } }
}
const navRequest = (url, options = {}) => ({ url, method: 'GET', mode: 'navigate', ...options })

test('worker caches only the public offline document and clears only previous DietX offline caches', async () => {
  const sw = worker()
  await sw.call('install')
  await sw.call('activate')
  assert.deepEqual(sw.added.map(r => r.url), ['/offline.html'])
  assert.equal(sw.added[0].options.cache, 'reload')
  assert.deepEqual(sw.deleted, ['dietx-offline-v0'])
  assert.deepEqual(sw.state(), { skipped: true, claimed: true })
})

test('worker uses network first for app navigation, passes query through, and serves offline notice only on network failure', async () => {
  const sw = worker()
  const req = navRequest('https://dietx.test/dashboard?example=1')
  assert.equal(await (await sw.call('fetch', req)).text(), 'Live website')
  assert.equal(sw.fetched[0], req)
  assert.equal(sw.added.length, 0)
  sw.goOffline()
  assert.equal(await (await sw.call('fetch', req)).text(), "You're offline")
  sw.evict()
  assert.equal((await sw.call('fetch', req)).status, 503)
})

test('worker never intercepts AI requests, cross-origin Supabase calls, assets, or non-GET requests', () => {
  const sw = worker()
  for (const req of [
    navRequest('https://dietx.test/api/pantry-plan', { method: 'POST', mode: 'cors' }),
    navRequest('https://dietx.test/api/generate-plan'),
    navRequest('https://dietx.test/api'),
    navRequest('https://supabase.test/rest/v1/saved_meal_plans', { mode: 'cors' }),
    navRequest('https://dietx.test/assets/index-123.js', { mode: 'cors' }),
    navRequest('https://dietx.test/login', { method: 'POST' }),
  ]) assert.equal(sw.call('fetch', req), undefined)
  assert.equal(sw.fetched.length, 0)
  assert.equal(sw.added.length, 0)
})
