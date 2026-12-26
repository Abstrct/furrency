/* Generated sw.js gets only the built-in page, chunks, fonts and artwork.
 * Never store a response to a user's request. The sole write is this
 * anonymous, integrity-checked static download during installation. */
const edition = __STATIC_EDITION__;
const files = __STATIC_FILES__;
const root = self.registration.scope;
const prefix = 'furrency.static:' + root + '|';
const cacheName = prefix + edition;
const shell = new URL('index.html', root).href;
const assets = new Map(files.map(([file, digest]) => [new URL(file, root).href, digest]));

async function install() {
  const cache = await caches.open(cacheName);
  try {
    await cache.addAll(Array.from(assets, ([url, integrity]) => new Request(url, {
      cache: 'reload', credentials: 'omit', redirect: 'error', mode: 'same-origin', integrity,
    })));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}
self.addEventListener('install', e => e.waitUntil(install()));

// Do not interrupt an open game. A new edition takes over only once all
// clients of the old worker are gone. Other sites at this origin keep their caches.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k))))
));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('authorization') || r.headers.has('range')) return;
  const path = r.url.split('#', 1)[0];
  const url = path === root ? shell : path;
  // Exact URL including origin and query. Hash routes all navigate to the
  // same document. Exclude programmatic reads, data, sign-in and the relay.
  if (!assets.has(url) || !r.destination || (url === shell && r.mode !== 'navigate')) return;
  e.respondWith(caches.match(url, { cacheName }).then(hit => hit || fetch(r), () => fetch(r)));
});
