/* Service worker do Castelo Sombrio.
   Só é registrado em HTTPS fora de localhost, para não atrapalhar o desenvolvimento.
   Ao mudar versões de CSS/JS no index.html, atualize CACHE e CORE. */
const CACHE = 'dellity-shell-v4.09';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './sprite-bounds.js?v=3.03',
  './ui-skull.svg',
  './ui.css?v=3.48',
  './meta.css?v=2',
  './cards.css?v=6',
  './cards/flip/verso.webp',
  './account.css?v=3',
  './legendary-weapons.js?v=1',
  './accessory-pack.js?v=1',
  './relic-pack.js?v=1',
  './items.js?v=3.54',
  './cards.js?v=22',
  './skills.js?v=9',
  './sfx.js?v=8',
  './i18n.js?v=56',
  './admob-config.js?v=2',
  './store-config.js?v=2',
  './vendor/capacitor-admob.js?v=1',
  './vendor/capacitor-purchase.js?v=1',
  './vendor/capacitor-notifications.js?v=1',
  './ads.js?v=2',
  './store.js?v=1',
  './notifications.js?v=1',
  './ui.js?v=3.68',
  './meta.js?v=3',
  './auth.js?v=6',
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
  './scenes/bloodstone_trader_portrait.png',
  './cards/pos_02_bau_tesouro.png',
  './icons/legendary/aegis.png',
  './icons/legendary/excalibur.png',
  './icons/accessories/03_gilded_half_cape.png',
  './icons/relics/03_golden_chalice.png',
  './icons/relics/08_illuminated_gospel.png',
  './icons/relics/10_vow_scroll.png',
  './icons/relics/12_purification_bell.png',
  './icons/relics/13_sun_medallion.png',
  './icons/material_gem_blue.png?v=2.55',
  './sul_guardiao.png',
  './scenes/market_street_0.jpg',
  './scenes/caravan_idle.png',
  './scenes/seraph_idle.png',
  './scenes/goat_idle.png',
  './scenes/orc_alchemist_idle.png',
  './scenes/bloodstone_trader_idle.png',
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

// Só guarda respostas boas: um 404/500/206 nunca pode virar JS ou CSS em cache.
function cacheIfOk(req, res) {
  if (!res || !res.ok || res.status === 206) return;
  const copy = res.clone();
  caches.open(CACHE)
    .then((cache) => cache.put(req, copy))
    .catch(() => { /* quota cheia: segue sem cache */ });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Áudio e requisições parciais (Range) não entram no cache: são pesados e
  // o cache-first quebraria o seek do <audio>.
  if (req.headers.get('range') || req.destination === 'audio' || url.pathname.includes('/audio/')) {
    event.respondWith(fetch(req).catch(() => caches.match(req).then((hit) => hit || Response.error())));
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          cacheIfOk(req, res);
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
          cacheIfOk(req, res);
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req).then((res) => {
        cacheIfOk(req, res);
        return res;
      }).catch(() => hit);
      return hit || network;
    })
  );
});
