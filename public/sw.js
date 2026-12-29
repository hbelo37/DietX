// Only cache the public, generic offline notice. Never cache personal meal
// plans, auth responses, API traffic, or the application HTML / JS bundles.
const CACHE = 'dietx-offline-v1'
const FALLBACK = '/offline.html'

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.add(new Request(FALLBACK, { cache: 'reload' }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('dietx-offline-') && key !== CACHE).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return
  // Always serve the current deployed page when online. No app-shell caching
  // means deployments cannot pin users to an old JS bundle or old diet logic.
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE)
    return await cache.match(FALLBACK) || new Response('DietX is offline. Reconnect and try again.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }))
})
