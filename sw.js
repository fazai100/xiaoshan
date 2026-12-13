// v1.1.0 · 构建 3 f471c73bc4a7
// Scope is this game only. Never cache a room request, credential, or version response.
// The app keeps its own immutable chunks, verified against the matching page.
const cacheName = 'xiaoshan-shell'
const root = self.registration.scope
const shell = new URL('./', root).href
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const r = await fetch(shell, { cache: 'no-cache' })
      if (r.ok && (await r.clone().text()).includes('window.xsFiles='))
        await (await caches.open(cacheName)).put(shell, r)
      await self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url)
  if (
    req.method !== 'GET' ||
    req.mode !== 'navigate' ||
    ![shell, shell + 'index.html'].includes(u.origin + u.pathname)
  )
    return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      const stored = await cache.match(shell)
      // A manual version refresh explicitly requests the newest entry point.
      const load = async () => {
        const response = await fetch(req)
        if (response.ok && (await response.clone().text()).includes('window.xsFiles=')) {
          await cache.put(shell, response.clone())
          return response
        }
        return stored || response
      }
      const net = load()
      if (!stored) return net
      if (u.searchParams.has('v')) return net.catch(() => stored)
      return await Promise.race([
        net.catch(() => stored),
        new Promise((ok) => setTimeout(() => ok(stored), 3300)),
      ])
    })(),
  )
})
