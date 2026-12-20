/* PistonKontrol service worker
 * - Yalnız bu sitenin kendi dosyalarını önbelleğe alır (aynı köken, GET).
 * - Kamera/mikrofon verisine dokunmaz; hiçbir şeyi sunucuya göndermez.
 * - Her yayında VERSION'ı artırın: eski önbellekler activate'te silinir.
 * - Kurulum başarısız olursa yeni önbellek silinir, eski SW (ya da hiç SW)
 *   çalışmaya devam eder; sayfa normal ağdan açılır.
 */
'use strict';

const VERSION = '2026-12-20.4';
const PREFIX = 'pistonkontrol-';
const CACHE = PREFIX + VERSION;

// Çevrimdışı çalışma için şart olan dosyalar: biri bile gelmezse kurulum iptal.
const CORE = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'engine.js',
  'opencv.js',
  'fixture.js',
  'seat.js',
  'rings.js',
  'sequence.js',
  'context.js',
  'yuz.js',
  'yuz-modeli.onnx'
];

// Olmasa da uygulama çalışır: gelmezse kurulum yine sürer.
const OPTIONAL = [
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png'
];

const NETWORK_TIMEOUT_MS = 4000;
const RUNTIME_EXT = /\.(?:html|css|js|mjs|json|webmanifest|png|svg|ico|wasm|mp3|wav|ogg)$/i;

const scopeUrl = new URL(self.registration.scope);
const abs = (p) => new URL(p, scopeUrl).href;
const INDEX_URL = abs('index.html');
const ROOT_URL = abs('./');

async function precache(cache, path) {
  const res = await fetch(new Request(abs(path), { cache: 'reload', credentials: 'same-origin' }));
  if (!res.ok || res.type !== 'basic') throw new Error('precache ' + path + ' ' + res.status);
  await cache.put(abs(path), res);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await Promise.all(CORE.map((p) => precache(cache, p)));
      await Promise.allSettled(OPTIONAL.map((p) => precache(cache, p)));
    } catch (err) {
      // Yarım önbellek bırakma; eski sürüm (varsa) olduğu gibi kalır.
      await caches.delete(CACHE);
      throw err;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'SW_VERSION', version: VERSION });
});

function isOwn(url) {
  return url.origin === scopeUrl.origin && url.href.startsWith(scopeUrl.href);
}

function cacheKey(url) {
  // Sorgu dizgisini at: ?v=… ya da ?source=pwa aynı dosyadır.
  const u = new URL(url.href);
  u.search = '';
  u.hash = '';
  return u.href === ROOT_URL ? ROOT_URL : u.href;
}

async function putSafe(key, res) {
  if (!res || !res.ok || res.type !== 'basic') return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(key, res);
  } catch (_) { /* kota dolu vb.: sessizce geç */ }
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (r) => { clearTimeout(timer); resolve(r); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

// Sayfa: önce ağ (güncel sürüm), ağ yok/yavaşsa önbellekteki index.html.
async function handleNavigation(event) {
  try {
    const res = await fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS);
    if (res.ok) event.waitUntil(putSafe(INDEX_URL, res.clone()));
    return res;
  } catch (_) {
    const cached = (await caches.match(INDEX_URL, { cacheName: CACHE }))
      || (await caches.match(ROOT_URL, { cacheName: CACHE }));
    if (cached) return cached;
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>PistonKontrol</title><body style="font-family:system-ui;background:#0c2434;color:#fff;padding:2rem">' +
      '<h1>Bağlantı yok</h1><p>Uygulama henüz bu cihaza indirilmedi. İnternete bağlanıp sayfayı yenileyin.</p></body>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

// opencv.js (~11 MB): önce önbellek; yoksa ağdan al ve sakla.
async function handleCacheFirst(event, key) {
  const cached = await caches.match(key, { cacheName: CACHE });
  if (cached) return cached;
  const res = await fetch(event.request);
  event.waitUntil(putSafe(key, res.clone()));
  return res;
}

// Diğer kendi dosyalarımız: önce ağ, olmazsa önbellek.
async function handleNetworkFirst(event, key) {
  try {
    const res = await fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS);
    event.waitUntil(putSafe(key, res.clone()));
    return res;
  } catch (err) {
    const cached = await caches.match(key, { cacheName: CACHE });
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;            // POST vb. hiç ellenmez
  if (req.headers.has('range')) return;        // parça istekleri tarayıcıya kalsın
  const url = new URL(req.url);
  if (!isOwn(url)) return;                     // başka kökenler: dokunma, saklama

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
    return;
  }

  const key = cacheKey(url);
  if (url.pathname.endsWith('/sw.js')) return;  // SW kendini önbelleğe almaz
  if (url.pathname.endsWith('/opencv.js')) {
    event.respondWith(handleCacheFirst(event, key));
    return;
  }
  if (RUNTIME_EXT.test(url.pathname)) {
    event.respondWith(handleNetworkFirst(event, key));
  }
});
