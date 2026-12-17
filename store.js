'use strict';

/* =========================================================================
   CASTELO STORE — PONTE DE COMPRAS NO APP (GOOGLE PLAY BILLING)
   - App nativo: capacitor-plugin-cdv-purchase (vendor/capacitor-purchase.js).
   - Navegador: sem cobrança real; ?storetest=1 simula compras aprovadas para
     testar a entrega de entitlements e consumíveis.
   - A entrega é feita por CasteloStore.onDelivered(productId, tx), definido em
     meta.js, que registra o txId no save para evitar entrega duplicada.
   ========================================================================= */
(function () {
  const cfg = Object.assign({ enabled: true, forceWebTest: false, products: [] }, window.STORE_CONFIG || {});
  const productMap = new Map((cfg.products || []).map((p) => [p.id, p]));
  const state = {
    initialized: false,
    initPromise: null,
    busy: false,
    nativeStore: null,
    prices: {},
    owned: {}
  };
  const changeListeners = [];

  function nativePlatform() {
    try {
      const cap = window.Capacitor;
      return !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    } catch (e) { return false; }
  }
  function pluginBundle() {
    try { return window.CasteloPurchasePlugin || null; } catch (e) { return null; }
  }
  function nativeAvailable() {
    if (cfg.enabled === false) return false;
    if (!nativePlatform()) return false;
    const bundle = pluginBundle();
    if (!bundle || !bundle.store) return false;
    try {
      const cap = window.Capacitor;
      if (cap && typeof cap.isPluginAvailable === 'function' && cap.isPluginAvailable('PurchasePlugin') === false) return false;
    } catch (e) { /* segue */ }
    return true;
  }
  function testSimulation() {
    // Nunca simula compras dentro do app nativo (mesmo sem o plugin disponível).
    if (nativePlatform() || nativeAvailable()) return false;
    try {
      return /[?&]storetest=1\b/.test(location.search) || cfg.forceWebTest === true;
    } catch (e) { return false; }
  }
  function hasStoreSupport() {
    if (cfg.enabled === false) return false;
    return nativeAvailable() || testSimulation();
  }
  function getProduct(id) {
    const def = productMap.get(id) || { id, type: 'consumable', title: id, desc: '', priceLabel: '', icon: 'rune' };
    return Object.assign({}, def, { price: state.prices[id] || def.priceLabel || '' });
  }
  function listProducts() {
    return (cfg.products || []).map((p) => getProduct(p.id));
  }
  function notifyChange() {
    for (const fn of changeListeners) {
      try { fn(); } catch (e) { /* listener opcional */ }
    }
  }
  function deliver(productId, tx) {
    const api = window.CasteloStore;
    if (api && typeof api.onDelivered === 'function') {
      try { return api.onDelivered(productId, tx || {}); } catch (e) { console.warn('Store: falha ao entregar compra', e); }
    }
    return false;
  }
  function productIdsFromTransaction(transaction) {
    const ids = [];
    if (!transaction) return ids;
    if (Array.isArray(transaction.products)) {
      for (const p of transaction.products) {
        if (typeof p === 'string') ids.push(p);
        else if (p && typeof p.id === 'string') ids.push(p.id);
      }
    }
    if (transaction.productId) ids.push(transaction.productId);
    if (transaction.productIdentifier) ids.push(transaction.productIdentifier);
    return Array.from(new Set(ids));
  }
  function refreshOwned() {
    const store = state.nativeStore;
    if (!store) return;
    for (const p of (cfg.products || [])) {
      if (p.type !== 'non_consumable') continue;
      try {
        let owned = false;
        if (typeof store.owned === 'function') owned = !!store.owned(p.id);
        if (!owned && typeof store.get === 'function') {
          const prod = store.get(p.id);
          if (prod && prod.owned) owned = true;
        }
        if (owned) state.owned[p.id] = true;
      } catch (e) { /* produto pode não estar carregado ainda */ }
    }
    const api = window.CasteloStore;
    if (api && typeof api.onOwnedSync === 'function') {
      try { api.onOwnedSync(Object.assign({}, state.owned)); } catch (e) { /* opcional */ }
    }
  }
  async function initNative() {
    if (!nativeAvailable()) return false;
    if (state.initialized) return true;
    if (state.initPromise) return state.initPromise;
    state.initPromise = (async () => {
      const P = pluginBundle();
      const store = P.store;
      state.nativeStore = store;
      const registerList = (cfg.products || []).map((p) => ({
        id: p.id,
        type: p.type === 'non_consumable' ? P.ProductType.NON_CONSUMABLE : P.ProductType.CONSUMABLE,
        platform: P.Platform.GOOGLE_PLAY
      }));
      try { store.register(registerList); } catch (e) { console.warn('Store: register falhou', e); }
      try {
        store.when()
          .productUpdated((product) => {
            if (!product) return;
            let price = '';
            try {
              if (product.pricing && product.pricing.price) price = product.pricing.price;
              else {
                const offer = Array.isArray(product.offers) ? product.offers[0] : null;
                const phase = offer && Array.isArray(offer.pricingPhases) ? offer.pricingPhases[0] : null;
                if (phase && phase.price) price = phase.price;
              }
            } catch (e) { /* preço opcional */ }
            if (price) state.prices[product.id] = String(price);
            refreshOwned();
            notifyChange();
          })
          .approved((transaction) => {
            try {
              if (transaction && transaction.isAcknowledged) {
                // Já entregue/confirmado em uma sessão anterior (ex.: não consumível restaurado).
                try { if (typeof transaction.finish === 'function') transaction.finish(); } catch (e) { /* ignora */ }
                refreshOwned();
                return;
              }
              const ids = productIdsFromTransaction(transaction);
              const txId = String((transaction && (transaction.transactionId || transaction.purchaseId)) || '');
              for (const id of ids) {
                if (!productMap.has(id)) continue;
                deliver(id, { txId, productId: id, at: Date.now() });
              }
            } finally {
              try { if (transaction && typeof transaction.finish === 'function') transaction.finish(); } catch (e) { console.warn('Store: finish falhou', e); }
              refreshOwned();
              notifyChange();
            }
          });
      } catch (e) { console.warn('Store: eventos falharam', e); }
      try {
        const initResult = await store.initialize([P.Platform.GOOGLE_PLAY]);
        if (initResult) {
          const errs = Array.isArray(initResult) ? initResult.filter(Boolean) : [];
          if (errs.length) console.warn('Store: initialize retornou erros', errs);
        }
      } catch (e) {
        console.warn('Store: initialize falhou', e);
        return false;
      }
      state.initialized = true;
      refreshOwned();
      notifyChange();
      return true;
    })();
    try {
      return await state.initPromise;
    } finally {
      state.initPromise = null;
    }
  }
  async function init() {
    if (testSimulation()) return true;
    if (!nativeAvailable()) return false;
    return initNative();
  }
  async function purchase(productId) {
    const def = productMap.get(productId);
    if (!def) return { ok: false, reason: 'unknown-product' };
    if (cfg.enabled === false) return { ok: false, reason: 'disabled' };
    if (state.busy) return { ok: false, reason: 'busy' };
    if (testSimulation()) {
      state.busy = true;
      try {
        await new Promise((r) => setTimeout(r, 120));
        const txId = 'test_' + productId + '_' + Date.now();
        deliver(productId, { txId, productId, test: true, at: Date.now() });
        return { ok: true, productId, test: true };
      } finally {
        state.busy = false;
        notifyChange();
      }
    }
    if (!nativeAvailable()) return { ok: false, reason: 'unsupported' };
    state.busy = true;
    try {
      const ready = await initNative();
      if (!ready) return { ok: false, reason: 'not-ready' };
      const P = pluginBundle();
      const store = state.nativeStore;
      let product = null;
      try { product = typeof store.get === 'function' ? store.get(productId, P.Platform.GOOGLE_PLAY) : null; } catch (e) { product = null; }
      const offer = product && typeof product.getOffer === 'function' ? product.getOffer() : null;
      if (!offer || typeof offer.order !== 'function') return { ok: false, reason: 'offer-unavailable' };
      const err = await offer.order();
      if (err) {
        const cancelled = P.ErrorCode && err.code === P.ErrorCode.PAYMENT_CANCELLED;
        return { ok: false, reason: cancelled ? 'cancelled' : 'error', code: err.code, message: err.message || '' };
      }
      return { ok: true, productId };
    } catch (e) {
      return { ok: false, reason: 'error', message: String((e && e.message) || e) };
    } finally {
      state.busy = false;
      refreshOwned();
      notifyChange();
    }
  }
  async function restore() {
    if (testSimulation()) {
      const owned = {};
      for (const p of (cfg.products || [])) if (p.type === 'non_consumable') owned[p.id] = true;
      const api = window.CasteloStore;
      if (api && typeof api.onOwnedSync === 'function') api.onOwnedSync(owned);
      return { ok: true, test: true };
    }
    if (!nativeAvailable()) return { ok: false, reason: 'unsupported' };
    try {
      const ready = await initNative();
      if (!ready) return { ok: false, reason: 'not-ready' };
      const err = await state.nativeStore.restorePurchases();
      refreshOwned();
      if (err) return { ok: false, reason: 'error', message: err.message || '' };
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: 'error', message: String((e && e.message) || e) };
    }
  }
  function onChange(fn) { if (typeof fn === 'function') changeListeners.push(fn); }
  function isBusy() { return state.busy; }

  window.CasteloStore = {
    config: cfg,
    hasStoreSupport,
    isNative: nativeAvailable,
    isTestSimulation: testSimulation,
    isBusy,
    init,
    purchase,
    restore,
    getProduct,
    listProducts,
    onChange,
    getState: () => ({ initialized: state.initialized, busy: state.busy, native: nativeAvailable(), test: testSimulation(), prices: Object.assign({}, state.prices), owned: Object.assign({}, state.owned) })
  };
  if (nativeAvailable()) {
    // Inicializa cedo para receber compras pendentes/restauradas; falhas não bloqueiam o jogo.
    setTimeout(() => { initNative().catch(() => {}); }, 900);
  }
})();
