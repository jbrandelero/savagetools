// Minimal service worker: its fetch handler makes the app installable as a PWA.
// Pages and code go straight to the network. Pictures that books link to on
// other sites are kept, so they still show at a table without internet.
const IMAGES = 'images-v1'
const MAX_IMAGES = 1500

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  const remote = url.protocol === 'https:' && url.origin !== self.location.origin
  if (e.request.destination === 'image' && remote) e.respondWith(image(e))
})

async function image(e) {
  const cache = await caches.open(IMAGES)
  const hit = await cache.match(e.request.url)
  if (hit) return hit
  try {
    // Only readable answers are kept: opaque ones may be errors and fill the disk.
    const answer = await fetch(e.request.url, { mode: 'cors', credentials: 'omit' })
    if (answer.ok) {
      e.waitUntil(keep(cache, e.request.url, answer.clone()))
      return answer
    }
  } catch {
    // The site does not allow it: load the picture the ordinary way.
  }
  return fetch(e.request)
}

async function keep(cache, url, answer) {
  try {
    await cache.put(url, answer)
    const kept = await cache.keys()
    // The oldest go first.
    await Promise.all(kept.slice(0, Math.max(0, kept.length - MAX_IMAGES)).map((k) => cache.delete(k)))
  } catch {
    // No room left: the picture was shown all the same.
  }
}
