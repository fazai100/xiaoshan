// v2.6.0 · 构建 14 2af8fd3e6322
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
// Build 8 introduced complete cached releases. Old tables can still open
// with a saved client. The 40-tile board needs build 10 and dishes need 11.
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
      const wanted = Number(u.searchParams.get('v'))
      const minimum = wanted >= 14 ? 14 : wanted >= 11 ? 11 : wanted >= 10 ? 10 : 0
      const recover = async (response) => {
        const hit = await before
        if (hit && savedBuild(hit) >= minimum) return hit
        if (!minimum && response) return response
        return new Response(
          '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>萧山大富翁 · 等网络</title><body style="background:#412846;color:#fff4c2;text-align:center;padding:20vh 7vw;font:17px/1.65 sans-serif"><h2>萧山大富翁</h2><p>这次没能下载游戏。检查网络后重试，房间邀请会保留。</p><button style="padding:12px 34px;background:#ffc554;border-radius:6px;font-size:18px" onclick="location.reload()">重新加载</button></body></html>',
          {
            status: 503,
            headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' },
          },
        )
      }
      const net = fetch(req)
        .then(async (response) => {
          if (response.ok && (await response.clone().text()).includes('window.xsFiles=')) return response
          return recover(response)
        })
        .catch(() => recover())
      // Let a healthy network response through even if cache storage is slow or
      // unavailable. A manual update asks for the latest version explicitly.
      const grace = u.searchParams.has('v') ? 9000 : 3300
      const fallback = Promise.all([before, new Promise((ok) => setTimeout(ok, grace))]).then(([hit]) =>
        u.searchParams.has('v') && savedBuild(hit) < minimum ? net : hit || net,
      )
      return Promise.race([net, fallback])
    })(),
  )
})
