// v2.1.0 · 构建 8 a5d0f3788da7
// Only the loader that has verified a full release may promote it. Never
// replace the last working page with a partial or mismatched network release.
const shell = new URL('./', self.registration.scope).href
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
async function previous() {
  for (const name of ['xiaoshan-ready', 'xiaoshan-shell']) {
    try {
      const hit = await (await caches.open(name)).match(shell)
      if (hit) return hit
    } catch {}
  }
}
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
      const before = previous()
      const net = fetch(req)
        .then(async (response) => {
          if (response.ok && (await response.clone().text()).includes('window.xsFiles=')) return response
          return (await before) || response
        })
        .catch(async (err) => {
          const saved = await before
          if (saved) return saved
          throw err
        })
      // Let a healthy network response through even if cache storage is slow or
      // unavailable. A manual update asks for the latest version explicitly.
      if (u.searchParams.has('v')) return net
      const fallback = Promise.all([before, new Promise((ok) => setTimeout(ok, 3300))]).then(
        ([hit]) => hit || net,
      )
      return Promise.race([net, fallback])
    })(),
  )
})
