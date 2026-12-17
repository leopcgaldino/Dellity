'use strict';

/* =========================================================================
   CASTELO ADS — PONTE DE ANÚNCIOS RECOMPENSADOS
   - App nativo (Play Store): AdMob via @capacitor-community/admob
     (vendor/capacitor-admob.js) ou admob-plus-cordova (window.admob).
   - Navegador: sem SDK nativo. O jogo não bloqueia a tentativa grátis.
     Para testar o fluxo no navegador use ?adtest=1 (anúncio simulado).
   - O prêmio só é concedido depois do evento/promessa de recompensa do SDK
     (ou do botão de conclusão no simulador de teste).
   ========================================================================= */
(function () {
  const cfg = Object.assign({
    enabled: true,
    testMode: true,
    androidAppId: '',
    iosAppId: '',
    rewardedAdUnitId: {},
    interstitialAdUnitId: {},
    forceWebTest: false,
    npa: false
  }, window.ADMOB_CONFIG || {});

  const state = {
    initialized: false,
    initPromise: null,
    loading: false,
    prepared: false,
    showing: false,
    interstitialLoading: false,
    interstitialPrepared: false,
    showingInterstitial: false,
    testOverlay: null
  };

  function queryTestFlag() {
    try { return /[?&]adtest=1\b/.test(location.search); } catch (e) { return false; }
  }
  function capacitorNative() {
    try {
      const cap = window.Capacitor;
      if (!cap) return false;
      if (typeof cap.isNativePlatform === 'function') return !!cap.isNativePlatform();
      if (typeof cap.getPlatform === 'function') return cap.getPlatform() !== 'web';
      return !!cap.platform && cap.platform !== 'web';
    } catch (e) { return false; }
  }
  function capacitorPlugin() {
    try {
      if (window.CasteloAdMobPlugin && typeof window.CasteloAdMobPlugin === 'object') return window.CasteloAdMobPlugin;
      const cap = window.Capacitor;
      const plugin = cap && cap.Plugins && cap.Plugins.AdMob;
      return plugin && typeof plugin === 'object' ? plugin : null;
    } catch (e) { return null; }
  }
  function cordovaAdmob() {
    try { return window.admob && typeof window.admob === 'object' ? window.admob : null; } catch (e) { return null; }
  }
  function nativeCapacitorAdmobAvailable() {
    if (!capacitorNative() || !capacitorPlugin()) return false;
    try {
      // No app nativo, isPluginAvailable só retorna true se o plugin AdMob
      // estiver registrado no projeto Android (evita tela de morte travada
      // quando o app foi gerado sem o plugin nativo).
      const cap = window.Capacitor;
      if (cap && typeof cap.isPluginAvailable === 'function' && cap.isPluginAvailable('AdMob') === false) return false;
    } catch (e) { /* segue com a detecção básica */ }
    return true;
  }
  function nativeKind() {
    if (nativeCapacitorAdmobAvailable()) return 'capacitor';
    if (cordovaAdmob() && typeof cordovaAdmob().start === 'function') return 'cordova';
    return null;
  }
  // Simulação de anúncio só no navegador (nunca substitui o SDK no app nativo,
  // mesmo que o plugin nativo esteja ausente por engano).
  function webTestSimulation() {
    if (capacitorNative() || nativeKind()) return false;
    return queryTestFlag() || cfg.forceWebTest === true;
  }
  function hasRewardedSupport() {
    if (cfg.enabled === false) return false;
    if (nativeKind()) return true;
    return webTestSimulation();
  }
  function hasInterstitialSupport() {
    if (cfg.enabled === false) return false;
    if (nativeKind()) return true;
    return webTestSimulation();
  }
  function adUnitId(kind = 'rewarded') {
    const ids = (kind === 'interstitial' ? cfg.interstitialAdUnitId : cfg.rewardedAdUnitId) || {};
    let platform = 'android';
    try {
      const cap = window.Capacitor;
      const p = cap && typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
      if (p === 'ios') platform = 'ios';
      else if (p === 'android') platform = 'android';
      else if (/iPhone|iPad|iPod/i.test(navigator.userAgent || '')) platform = 'ios';
    } catch (e) { /* android por padrão */ }
    return ids[platform] || ids.android || '';
  }

  async function doInit() {
    const kind = nativeKind();
    if (kind === 'capacitor') {
      const plugin = capacitorPlugin();
      if (typeof plugin.initialize !== 'function') return false;
      // Consentimento (UMP) quando disponível no plugin.
      try {
        if (typeof plugin.requestConsentInfo === 'function') {
          let info = await plugin.requestConsentInfo();
          if (info && info.isConsentFormAvailable && info.status === 'REQUIRED' && typeof plugin.showConsentForm === 'function') {
            info = await plugin.showConsentForm();
          }
          if (info && info.canRequestAds === false) return false;
        }
      } catch (e) {
        console.warn('AdMob: consentimento (UMP) indisponível:', e);
      }
      try {
        await plugin.initialize(cfg.testMode ? { initializeForTesting: true } : undefined);
        state.initialized = true;
        return true;
      } catch (e) {
        console.warn('AdMob: falha ao inicializar:', e);
        return false;
      }
    }
    if (kind === 'cordova') {
      const admob = cordovaAdmob();
      try {
        await admob.start();
        state.initialized = true;
        return true;
      } catch (e) {
        console.warn('AdMob (Cordova): falha ao iniciar:', e);
        return false;
      }
    }
    return false;
  }
  async function init() {
    if (!hasRewardedSupport()) return false;
    if (webTestSimulation()) return true;
    if (state.initialized) return true;
    if (state.initPromise) return state.initPromise;
    state.initPromise = doInit();
    try {
      return await state.initPromise;
    } finally {
      state.initPromise = null;
    }
  }

  async function preloadRewarded(force = false) {
    if (webTestSimulation()) return true;
    if (!hasRewardedSupport() || nativeKind() !== 'capacitor') return false;
    if (state.loading || state.showing || state.showingInterstitial) return state.prepared;
    if (!state.initialized) {
      const ok = await init();
      if (!ok) return false;
    }
    if (state.prepared && !force) return true;
    const plugin = capacitorPlugin();
    const adId = adUnitId('rewarded');
    if (!plugin || !adId || typeof plugin.prepareRewardVideoAd !== 'function') return false;
    state.loading = true;
    try {
      const opts = { adId };
      if (cfg.testMode) opts.isTesting = true;
      if (cfg.npa === true) opts.npa = true;
      await plugin.prepareRewardVideoAd(opts);
      state.prepared = true;
      return true;
    } catch (e) {
      state.prepared = false;
      console.warn('AdMob: falha ao carregar anúncio recompensado:', e);
      return false;
    } finally {
      state.loading = false;
    }
  }

  async function showCapacitorRewarded() {
    const plugin = capacitorPlugin();
    if (!plugin || typeof plugin.showRewardVideoAd !== 'function') {
      return { rewarded: false, reason: 'unsupported' };
    }
    const listeners = [];
    let rewardSeen = false;
    let done = false;
    let dismissTimer = 0;
    let finish = () => {};
    const cleanup = () => {
      clearTimeout(dismissTimer);
      for (const handle of listeners) {
        try { if (handle && typeof handle.remove === 'function') handle.remove(); } catch (e) { /* ignora */ }
      }
    };
    const outcome = new Promise((resolve) => {
      finish = (rewarded, reason) => {
        if (done) return;
        done = true;
        cleanup();
        state.showing = false;
        state.prepared = false;
        resolve({ rewarded: !!rewarded, reason: reason || (rewarded ? 'reward' : 'cancelled') });
      };
    });
    const onReward = () => {
      if (rewardSeen) return;
      rewardSeen = true;
      // Fallback para versões antigas do plugin em que Dismissed pode não chegar.
      clearTimeout(dismissTimer);
      dismissTimer = setTimeout(() => finish(true, 'reward'), 4000);
    };
    const bind = async (event, cb) => {
      if (!plugin || typeof plugin.addListener !== 'function') return;
      try {
        const handle = await plugin.addListener(event, cb);
        if (handle) listeners.push(handle);
      } catch (e) { /* evento não suportado nesta versão */ }
    };
    await Promise.all([
      bind('onRewardedVideoAdReward', onReward),
      bind('onRewardedVideoAdDismissed', () => finish(rewardSeen, rewardSeen ? 'reward' : 'cancelled')),
      bind('onRewardedVideoAdFailedToShow', () => finish(false, 'failed'))
    ]);
    if (done) return outcome;
    if (!state.prepared) {
      const ok = await preloadRewarded(true);
      if (!ok) return { rewarded: false, reason: 'not-loaded' };
    }
    state.showing = true;
    Promise.resolve()
      .then(() => plugin.showRewardVideoAd())
      .then((reward) => {
        // v8/v9 resolvem com o prêmio quando ele é ganho; versões antigas podem
        // resolver undefined ao apenas abrir o anúncio (aí valem os eventos).
        if (reward && typeof reward === 'object' && (reward.amount !== undefined || reward.type !== undefined)) onReward();
      })
      .catch((err) => {
        const code = String((err && (err.code || err.message)) || err || '');
        if (/CANCEL/i.test(code)) finish(rewardSeen, rewardSeen ? 'reward' : 'cancelled');
        else finish(false, 'failed');
      });
    return outcome;
  }

  async function showCordovaRewarded() {
    const admob = cordovaAdmob();
    if (!admob || typeof admob.start !== 'function' || typeof admob.RewardedAd !== 'function') {
      return { rewarded: false, reason: 'unsupported' };
    }
    const adId = adUnitId('rewarded');
    if (!adId) return { rewarded: false, reason: 'not-loaded' };
    try {
      if (!state.initialized) {
        await admob.start();
        state.initialized = true;
      }
      const ad = new admob.RewardedAd({ id: adId, isTesting: !!cfg.testMode });
      return await new Promise((resolve) => {
        let reward = false;
        let done = false;
        const finish = (rewarded, reason) => {
          if (done) return;
          done = true;
          resolve({ rewarded: !!rewarded, reason: reason || (rewarded ? 'reward' : 'cancelled') });
        };
        ad.on('reward', () => { reward = true; });
        ad.on('dismiss', () => finish(reward, reward ? 'reward' : 'cancelled'));
        ad.on('loadfail', () => finish(false, 'not-loaded'));
        ad.on('showfail', () => finish(false, 'failed'));
        Promise.resolve()
          .then(() => ad.load())
          .then(() => ad.show())
          .catch(() => finish(false, 'failed'));
      });
    } catch (e) {
      console.warn('AdMob (Cordova): falha ao exibir anúncio:', e);
      return { rewarded: false, reason: 'failed' };
    }
  }

  function showTestAd() {
    return new Promise((resolve) => {
      state.showing = true;
      const overlay = document.createElement('div');
      overlay.className = 'ad-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Anúncio recompensado de teste');
      overlay.innerHTML = '<div class="ad-test-card">' +
        '<div class="ad-test-kicker">ANÚNCIO RECOMPENSADO · TESTE</div>' +
        '<div class="ad-test-title">AdMob simulado</div>' +
        '<p class="ad-test-sub">Este é um anúncio de teste do navegador. No app publicado na Play Store, o anúncio real do AdMob aparece aqui.</p>' +
        '<div class="ad-test-count" aria-live="polite">Aguarde 5s...</div>' +
        '<div class="ad-test-actions">' +
          '<button type="button" class="btn small primary" data-ad-claim disabled>CONTINUAR E GANHAR TENTATIVA</button>' +
          '<button type="button" class="btn small ghost" data-ad-cancel>FECHAR SEM PRÊMIO</button>' +
        '</div>' +
      '</div>';
      document.body.appendChild(overlay);
      state.testOverlay = overlay;
      const count = overlay.querySelector('.ad-test-count');
      const claim = overlay.querySelector('[data-ad-claim]');
      let left = 5;
      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          if (count) count.textContent = 'Anúncio concluído.';
          if (claim) claim.disabled = false;
        } else if (count) {
          count.textContent = 'Aguarde ' + left + 's...';
        }
      }, 1000);
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      };
      const finish = (rewarded) => {
        clearInterval(timer);
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        state.testOverlay = null;
        state.showing = false;
        resolve({ rewarded: !!rewarded, reason: rewarded ? 'test-reward' : 'cancelled' });
      };
      document.addEventListener('keydown', onKey);
      if (claim) claim.addEventListener('click', () => { if (!claim.disabled) finish(true); });
      const cancel = overlay.querySelector('[data-ad-cancel]');
      if (cancel) cancel.addEventListener('click', () => finish(false));
      overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(false); });
    });
  }

  async function showRewarded(opts = {}) {
    if (state.showing || state.showingInterstitial) return { rewarded: false, reason: 'busy' };
    if (cfg.enabled === false) return { rewarded: false, reason: 'disabled' };
    if (webTestSimulation()) return showTestAd(opts);
    const kind = nativeKind();
    if (!kind) return { rewarded: false, reason: 'unsupported' };
    try {
      if (!state.initialized) {
        const ok = await init();
        if (!ok) return { rewarded: false, reason: 'not-loaded' };
      }
      if (kind === 'cordova') {
        state.showing = true;
        try { return await showCordovaRewarded(); } finally { state.showing = false; }
      }
      if (!state.prepared) {
        const ok = await preloadRewarded(true);
        if (!ok) return { rewarded: false, reason: 'not-loaded' };
      }
      const result = await showCapacitorRewarded();
      // Deixa o próximo anúncio pré-carregado para a próxima morte.
      setTimeout(() => { preloadRewarded(true).catch(() => {}); }, 400);
      return result;
    } catch (e) {
      console.warn('AdMob: falha ao exibir anúncio:', e);
      state.showing = false;
      return { rewarded: false, reason: 'failed' };
    }
  }

  async function preloadInterstitial(force = false) {
    if (webTestSimulation()) return true;
    if (!hasInterstitialSupport() || nativeKind() !== 'capacitor') return false;
    if (state.interstitialLoading || state.showing || state.showingInterstitial) return state.interstitialPrepared;
    if (!state.initialized) {
      const ok = await init();
      if (!ok) return false;
    }
    if (state.interstitialPrepared && !force) return true;
    const plugin = capacitorPlugin();
    const adId = adUnitId('interstitial');
    if (!plugin || !adId || typeof plugin.prepareInterstitial !== 'function') return false;
    state.interstitialLoading = true;
    try {
      const opts = { adId };
      if (cfg.testMode) opts.isTesting = true;
      if (cfg.npa === true) opts.npa = true;
      await plugin.prepareInterstitial(opts);
      state.interstitialPrepared = true;
      return true;
    } catch (e) {
      state.interstitialPrepared = false;
      console.warn('AdMob: falha ao carregar interstitial:', e);
      return false;
    } finally {
      state.interstitialLoading = false;
    }
  }

  function showTestInterstitial() {
    return new Promise((resolve) => {
      state.showingInterstitial = true;
      const overlay = document.createElement('div');
      overlay.className = 'ad-overlay ad-interstitial';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Anúncio interstitial de teste');
      overlay.innerHTML = '<div class="ad-test-card">' +
        '<div class="ad-test-kicker">INTERSTITIAL · TESTE</div>' +
        '<div class="ad-test-title">Anúncio em tela cheia</div>' +
        '<p class="ad-test-sub">Simulação do anúncio interstitial do AdMob entre estágios. No app da Play Store o anúncio real aparece aqui.</p>' +
        '<div class="ad-test-count" aria-live="polite">Aguarde 2s...</div>' +
        '<div class="ad-test-actions">' +
          '<button type="button" class="btn small primary" data-ad-close disabled>FECHAR</button>' +
        '</div>' +
      '</div>';
      document.body.appendChild(overlay);
      state.testOverlay = overlay;
      const count = overlay.querySelector('.ad-test-count');
      const close = overlay.querySelector('[data-ad-close]');
      let left = 2;
      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          if (count) count.textContent = 'Anúncio encerrado.';
          if (close) close.disabled = false;
        } else if (count) count.textContent = 'Aguarde ' + left + 's...';
      }, 1000);
      const finish = () => {
        clearInterval(timer);
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        state.testOverlay = null;
        state.showingInterstitial = false;
        resolve({ shown: true, reason: 'test-interstitial' });
      };
      const onKey = (e) => { if (e.key === 'Escape' && close && !close.disabled) { e.preventDefault(); finish(); } };
      document.addEventListener('keydown', onKey);
      if (close) close.addEventListener('click', () => { if (!close.disabled) finish(); });
      overlay.addEventListener('click', (e) => { if (e.target === overlay && close && !close.disabled) finish(); });
    });
  }

  async function showCapacitorInterstitial() {
    const plugin = capacitorPlugin();
    if (!plugin || typeof plugin.showInterstitial !== 'function') return { shown: false, reason: 'unsupported' };
    if (!state.interstitialPrepared) {
      const ok = await preloadInterstitial(true);
      if (!ok) return { shown: false, reason: 'not-loaded' };
    }
    const listeners = [];
    let done = false;
    let finish = () => {};
    const cleanup = () => {
      clearTimeout(fallback);
      for (const handle of listeners) {
        try { if (handle && typeof handle.remove === 'function') handle.remove(); } catch (e) { /* ignora */ }
      }
    };
    let fallback = 0;
    const outcome = new Promise((resolve) => {
      finish = (shown, reason) => {
        if (done) return;
        done = true;
        cleanup();
        state.showingInterstitial = false;
        state.interstitialPrepared = false;
        resolve({ shown: !!shown, reason: reason || '' });
      };
    });
    const bind = async (event, cb) => {
      if (!plugin || typeof plugin.addListener !== 'function') return;
      try {
        const handle = await plugin.addListener(event, cb);
        if (handle) listeners.push(handle);
      } catch (e) { /* evento não suportado */ }
    };
    await Promise.all([
      bind('interstitialAdDismissed', () => finish(true, 'dismissed')),
      bind('interstitialAdFailedToShow', () => finish(false, 'failed'))
    ]);
    if (done) return outcome;
    state.showingInterstitial = true;
    // Alguns aparelhos/versões podem não emitir Dismissed; libera com segurança.
    fallback = setTimeout(() => finish(true, 'timeout'), 90000);
    Promise.resolve()
      .then(() => plugin.showInterstitial())
      .then(() => { /* mostra; dismiss resolve */ })
      .catch((err) => finish(false, 'failed:' + String((err && err.code) || '')));
    return outcome;
  }

  async function showInterstitial(opts = {}) {
    if (state.showing || state.showingInterstitial) return { shown: false, reason: 'busy' };
    if (cfg.enabled === false) return { shown: false, reason: 'disabled' };
    if (webTestSimulation()) return showTestInterstitial();
    if (!hasInterstitialSupport()) return { shown: false, reason: 'unsupported' };
    const kind = nativeKind();
    if (kind !== 'capacitor') return { shown: false, reason: 'unsupported' };
    try {
      if (!state.initialized) {
        const ok = await init();
        if (!ok) return { shown: false, reason: 'not-loaded' };
      }
      const result = await showCapacitorInterstitial();
      setTimeout(() => { preloadInterstitial(true).catch(() => {}); }, 400);
      return result;
    } catch (e) {
      console.warn('AdMob: falha ao exibir interstitial:', e);
      state.showingInterstitial = false;
      return { shown: false, reason: 'failed' };
    }
  }

  window.CasteloAds = {
    config: cfg,
    hasRewardedSupport,
    hasInterstitialSupport,
    isShowing: () => state.showing || state.showingInterstitial,
    isNative: () => !!nativeKind(),
    isTestSimulation: () => webTestSimulation(),
    init,
    preloadRewarded,
    preloadInterstitial,
    showRewarded,
    showInterstitial,
    getState: () => ({
      initialized: state.initialized,
      prepared: state.prepared,
      interstitialPrepared: state.interstitialPrepared,
      showing: state.showing,
      showingInterstitial: state.showingInterstitial,
      native: nativeKind(),
      testSimulation: webTestSimulation()
    })
  };
})();
