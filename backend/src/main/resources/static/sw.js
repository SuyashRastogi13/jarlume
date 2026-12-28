/* Lets Jarlume open without internet. It keeps a copy of the website's own files, and nothing
   of anybody's figures: those are kept by js/site.js, and requests under /api are never touched.
   With a connection the newest files are always used. */
const SHELL = 'jarlume-shell-1', FONTS = 'jarlume-fonts-1';
const FILES = [
  '/',
  '/css/site.css',
  '/js/words.js',
  '/js/site.js',
  '/js/scene.js',
  '/vendor/three/three.module.js',
  '/vendor/three/three.core.js',
  '/vendor/three/RoundedBoxGeometry.js',
  '/favicon.svg',
  '/manifest.json',
  '/icons/icon-192.png',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const PATIENCE = 6000;          // a page that takes longer than this opens from the copy
let fromCopy = false;           // the page came from the copy, so its files have to match it

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('jarlume-') && name !== SHELL && name !== FONTS) await caches.delete(name);
  await self.clients.claim();
})()));

const copyOf = async (path) => (await caches.open(SHELL)).match(path);
/** The newest file, and a copy of it for later unless keep() says otherwise. */
async function fresh(e, path, keep = () => true) {
  const reply = await fetch(e.request);
  if (reply.status === 200 && reply.type === 'basic' && !reply.redirected && keep()) {
    const again = reply.clone();
    e.waitUntil(caches.open(SHELL).then((c) => c.put(path, again)).catch(() => { /* no room left */ }));
  }
  return reply;
}
async function openPage(e) {
  const copy = await copyOf('/'); let waited = false;
  try {
    const getting = fresh(e, '/', () => !waited);
    const reply = await (copy ? Promise.race([getting, new Promise((_, no) => { setTimeout(() => { waited = true; no(new Error('slow')); }, PATIENCE); })]) : getting);
    if (reply.status >= 500 && copy) throw new Error('down');
    fromCopy = false; return reply;
  } catch (error) {
    if (!copy) throw error;
    fromCopy = true; return copy;
  }
}
async function openFile(e, path) {
  const copy = await copyOf(path);
  if (fromCopy && copy) return copy;
  try { const reply = await fresh(e, path); return reply.status >= 500 && copy ? copy : reply; } catch (error) { if (copy) return copy; throw error; }
}
/** Fonts hardly ever change: the copy first, and a new one for next time. */
async function openFont(url) {
  const fonts = await caches.open(FONTS), copy = await fonts.match(url);
  if (copy && url.includes('gstatic')) return copy;
  const getting = fetch(url, { mode: 'cors', credentials: 'omit' }).then(async (reply) => { if (reply.ok) await fonts.put(url, reply.clone()).catch(() => {}); return reply; });
  if (!copy) return getting;
  getting.catch(() => {}); return copy;
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (FONT_HOSTS.includes(url.host)) return e.respondWith(openFont(request.url));
  if (url.origin !== location.origin) return;
  if (request.mode === 'navigate') { if (url.pathname === '/') e.respondWith(openPage(e)); return; }
  if (FILES.includes(url.pathname) && url.pathname !== '/') e.respondWith(openFile(e, url.pathname));
});
// The first visit loads its fonts before this script is there, so the page names them
self.addEventListener('message', (e) => {
  const urls = (e.data?.fonts || []).filter((u) => { try { return FONT_HOSTS.includes(new URL(u).host); } catch { return false; } });
  e.waitUntil(caches.open(FONTS).then((c) => Promise.all(urls.slice(0, 40).map(async (u) => { if (!await c.match(u)) await openFont(u).catch(() => {}); }))));
});
