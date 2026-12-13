/* Service worker do Castelo Sombrio.
   Só é registrado em HTTPS fora de localhost, para não atrapalhar o desenvolvimento.
   Ao mudar versões de CSS/JS no index.html, atualize CACHE e CORE. */
const CACHE = 'dellity-shell-v3.70';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './ui.css?v=3.34',
  './cards.css?v=3',
  './account.css?v=2',
  './legendary-weapons.js?v=1',
  './accessory-pack.js?v=1',
  './relic-pack.js?v=1',
  './items.js?v=3.41',
  './cards.js?v=15',
  './skills.js?v=2',
  './i18n.js?v=32',
  './ui.js?v=3.45',
  './auth.js?v=4',
  './firebase-config.js?v=1',
  './ui-logo.png',
  './icons/potions/ruby_red_healing_potion.png',
  './icons/potions/sapphire_blue_mana_potion.png',
  './icons/potions/golden_elixir_of_vitality.png',
  './icons/potions/eternal_potion.png',
  './favicon.png',
  './apple-touch-icon.png',
  './pwa-192.png',
  './pwa-512.png',
  './pwa-maskable-512.png',
  './scenes/orc_alchemist_idle.png',
  './scenes/orc_alchemist_portrait.png',
  './scenes/bloodstone_trader_idle.png',
  './scenes/bloodstone_trader_portrait.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Um asset ausente não pode impedir o restante do shell de ficar offline.
    await Promise.allSettled(CORE.map(async (url) => {
      try { await cache.add(url); }
      catch (err) { console.warn('Falha ao cachear', url, err); }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // A configuração do Firebase não pode ficar presa em cache depois de preenchida.
  if (url.pathname.endsWith('/firebase-config.js')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
