/**
 * Открывает планер без интернета. Хранит только саму программу и шрифты:
 * записи лежат в браузере и в Supabase, запросы к серверам этот файл не трогает.
 * VERSION и FILES подставляет vite.config.ts при сборке.
 */
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const APP = `planner-app-${VERSION}`;
const FONTS = 'planner-fonts';
const WAIT = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('planner-app-') && k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** Свежая страница с сайта. Без сети, при сбое сервера или слишком медленной связи та, что сохранена. */
async function page(request) {
  const saved = await caches.match('/', { cacheName: APP });
  const fresh = fetch(request);
  if (!saved) return fresh;
  const slow = new Promise((done) => { setTimeout(done, WAIT, saved); });
  return Promise.race([fresh.then((r) => (r.status >= 500 ? saved : r), () => saved), slow]);
}

async function kept(request, name) {
  const saved = await caches.match(request, { cacheName: name });
  if (saved) return saved;
  const fresh = await fetch(request);
  if (fresh.ok && fresh.type !== 'opaque') { const copy = fresh.clone(); caches.open(name).then((c) => c.put(request, copy)).catch(() => {}); }
  return fresh;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(kept(request, FONTS));
  else if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  else if (request.mode === 'navigate') { if (url.pathname === '/') e.respondWith(page(request)); }
  else if (url.pathname.startsWith('/assets/') || FILES.includes(url.pathname)) e.respondWith(kept(request, APP));
});
