// Offline support. index.html is network-first (so a deploy is picked up),
// everything else is cache-first: Vite content-hashes asset names.
// ponytail: superseded hashed assets are never evicted; prune on activate if the cache grows.
const CACHE = 'room-layout'

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const html = await (await fetch('/', { cache: 'no-cache' })).text()
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1])
    await cache.addAll(['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', ...assets])
    self.skipWaiting()
  })())
})

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request)
        cache.put('/', response.clone())
        return response
      } catch {
        return (await cache.match('/')) ?? Response.error()
      }
    }
    const cached = await cache.match(request)
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  })())
})
