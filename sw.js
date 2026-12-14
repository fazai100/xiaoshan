// v2.1.1 · 构建 9 628e60c8682f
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
// Only the ready entry is written after every asset was verified. Build 8
// introduced the current board and is the oldest compatible offline shell.
function savedBuild(response) {
  const n = Number(response?.headers.get('X-XS-Build'))
  return Number.isSafeInteger(n) && n >= 8 ? n : 0
}
self.addEventListener('message', (event) => {
  const port = event.ports[0]
  if (event.data !== 'ready-build' || !port) return
  event.waitUntil(previous().then((old) => port.postMessage(savedBuild(old))))
})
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
      const cached = Number(u.searchParams.get('saved'))
      if (!u.searchParams.has('v') && Number.isSafeInteger(cached) && cached >= 8) {
        const stored = await before
        if (savedBuild(stored) === cached) return stored
      }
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
      const grace = u.searchParams.has('v') ? 9000 : 3300
      const fallback = Promise.all([before, new Promise((ok) => setTimeout(ok, grace))]).then(([hit]) =>
        u.searchParams.has('v') && !savedBuild(hit) ? net : hit || net,
      )
      return Promise.race([net, fallback])
    })(),
  )
})
