// Torre da Clareira: guarda o jogo no aparelho para abrir sem internet.
// Com internet, a página vem sempre da rede (versão mais nova) e a cópia guardada é renovada.
const CACHE = 'torre-da-clareira-v1';
const PAGE = './';
const FILES = [PAGE, 'manifest.json', 'apple-touch-icon.png', 'icon-512.png'];
const WAIT = 5000; // internet muito lenta: depois disso abre a cópia guardada

const urlOf = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(urlOf(f), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('torre-da-clareira-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const clean = url.origin + url.pathname;
  const key = clean === urlOf('index.html') ? urlOf(PAGE) : clean;
  if (!FILES.some((f) => urlOf(f) === key)) return;

  const fromNetwork = (async () => {
    const res = await fetch(key, { cache: 'no-cache' });
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      const cache = await caches.open(CACHE);
      await cache.put(key, copy).catch(() => {}); // sem espaço: segue com a cópia antiga
    }
    return res;
  })();
  e.waitUntil(fromNetwork.catch(() => {}));

  e.respondWith((async () => {
    const saved = await caches.match(key, { cacheName: CACHE });
    if (!saved) return fromNetwork;
    const slow = new Promise((ok) => setTimeout(() => ok(saved), WAIT));
    const net = fromNetwork.then((res) => (res.ok ? res : saved), () => saved);
    return Promise.race([net, slow]);
  })());
});
