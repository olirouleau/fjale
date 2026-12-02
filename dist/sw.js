const VERSION = "bb24c3761f06df54";
const FILES = ["assets/index-DYdQSNXZ.css","assets/index-nHdXI_CD.js","icon-192.png","icon-512.png","icon.svg","index.html","manifest.webmanifest"];
const scope = self.registration.scope
const prefix = `fjale:${scope}:`
const cacheName = prefix + VERSION
const shell = new URL('index.html', scope).href
const urls = FILES.map((file) => new URL(file, scope).href)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  const base = new URL(scope)
  const isShell = request.mode === 'navigate' &&
    (url.pathname === base.pathname || url.pathname === new URL(shell).pathname)
  if (!isShell && !urls.includes(request.url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    // Only build-listed static files are cached. Their bytes are independent of request headers.
    return (await cache.match(isShell ? shell : request.url, { ignoreVary: true })) ?? fetch(request)
  })())
})
