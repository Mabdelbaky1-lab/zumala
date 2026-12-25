// Lets the page work without the internet. At the first visit it keeps the files of the page, and nothing else ever.
// A new version is fetched in the background and is there at the next visit, so nobody loses work because of it.
declare const FILES: string[], VERSION: string // written in front by tools/build.mjs
type Until = Event & { waitUntil(done: Promise<unknown>): void }
type Asked = Event & { request: Request; respondWith(answer: Promise<Response>): void }
declare const self: {
  addEventListener(type: 'install' | 'activate', act: (event: Until) => void): void
  addEventListener(type: 'fetch', act: (event: Asked) => void): void
  skipWaiting(): Promise<void>
  clients: { claim(): Promise<void> }
}

const OURS = 'zumala-', NOW = OURS + VERSION // other projects of the same owner live at the same address, so every name begins with ours
const PAGE = './', ANY = { ignoreVary: true } // there is one of each file, whatever the server says

self.addEventListener('install', event => event.waitUntil((async () => {
  const files = FILES.map(name => new Request(name === 'index.html' ? PAGE : name, { cache: 'no-cache' }))
  await (await caches.open(NOW)).addAll(files)
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  const old = (await caches.keys()).filter(name => name.startsWith(OURS) && name !== NOW)
  // The last one stays: a page that is still open may want another file of it.
  await Promise.all(old.slice(0, -1).map(name => caches.delete(name)))
  await self.clients.claim()
})()))

self.addEventListener('fetch', event => {
  const { method, url } = event.request, { origin, pathname } = new URL(url)
  if (method === 'GET' && origin === location.origin) event.respondWith(answer(event.request, /\/(index\.html)?$/.test(pathname)))
})

async function answer(request: Request, isPage: boolean): Promise<Response> {
  const wanted = isPage ? PAGE : request
  return await caches.match(wanted, { ...ANY, cacheName: NOW }) ?? await caches.match(wanted, ANY) ?? fetch(request)
}
