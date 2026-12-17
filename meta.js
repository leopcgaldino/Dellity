'use strict';

/* =========================================================================
   CASTELO META — FASES 1, 2 E 3
   Fase 1: baú diário (grátis + até 3 extras por anúncio), dobrar ouro do
   estágio por anúncio, bênção de 10 min (+50% ouro), trocar cartas por anúncio,
   interstitial com limite em pausas naturais (sem banners).
   Fase 2: loja Google Play Billing (remover anúncios, pacote inicial,
   consumíveis, recrutamento, aparências e Passe do Viajante de 30 dias).
   Fase 3: login diário com sequência, missões diárias automáticas, baú de
   ausência, eventos rotativos, recompensas de coleção e notificações locais.
   ========================================================================= */
(function () {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const CHEST_MAX_ADS_PER_DAY = 3;
  const BLESSING_DURATION_MS = 10 * 60 * 1000;
  const BLESSING_MULT = 1.5;
  const BLESSING_MAX_ADS_PER_DAY = 3;
  const STAGE_OFFER_MS = 7000;
  const OFFLINE_MIN_MS = 60 * 60 * 1000;
  const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;
  const PASS_DAYS = 30;
  const AD_COOLDOWN_MS = 3000;
  const SESSION_START = Date.now();

  const LOGIN_REWARDS = [
    { day: 1, gold: 200, label: '200 de ouro' },
    { day: 2, gold: 300, label: '300 de ouro' },
    { day: 3, star: 1, label: '1 Estrela de Aprimoramento' },
    { day: 4, gold: 500, label: '500 de ouro' },
    { day: 5, core: 1, label: '1 Núcleo de Forja' },
    { day: 6, elixir: 1, label: '1 Elixir do Rei Caído' },
    { day: 7, amber: 1, label: '1 Âmbar da Segunda Chama' }
  ];

  const QUESTS = [
    { key: 'kills', title: 'Caçador da Noite', desc: 'Derrote 100 monstros', target: 100, reward: { gold: 300 }, rewardLabel: '300 de ouro' },
    { key: 'stages', title: 'Peregrino', desc: 'Conclua 3 estágios', target: 3, reward: { star: 1 }, rewardLabel: '1 Estrela de Aprimoramento' },
    { key: 'market', title: 'Cliente Fiel', desc: 'Visite o Mercado Noturno', target: 1, reward: { gold: 150 }, rewardLabel: '150 de ouro' }
  ];

  const COLLECTION_MILESTONES = [
    { count: 5, reward: { gold: 300 }, label: '300 de ouro' },
    { count: 10, reward: { star: 1 }, label: '1 Estrela de Aprimoramento' },
    { count: 20, reward: { gold: 600 }, label: '600 de ouro' },
    { count: 40, reward: { star: 2, core: 1 }, label: '2 Estrelas + 1 Núcleo' },
    { count: 80, reward: { gold: 1500 }, label: '1.500 de ouro' },
    { count: 150, reward: { star: 3, core: 2 }, label: '3 Estrelas + 2 Núcleos' }
  ];

  const THEMES = [
    { id: 'default', label: 'Sombrio (padrão)', desc: 'Visual original do castelo.' },
    { id: 'crimson', label: 'Carmesim', desc: 'Brilhos e detalhes em vermelho-sangue.' },
    { id: 'glacial', label: 'Glacial', desc: 'Acentos em azul gelo.' },
    { id: 'golden', label: 'Dourado', desc: 'Acentos em ouro antigo.' }
  ];

  const EVENTS = {
    gold: { id: 'gold', label: 'Maré de Ouro', desc: '+25% de ouro em todas as fontes', goldMul: 1.25 },
    dmg: { id: 'dmg', label: 'Fúria dos Heróis', desc: '+15% de dano dos heróis', dmgMul: 1.15 },
    drop: { id: 'drop', label: 'Sexta do Loot', desc: '+25% de chance de itens', dropMul: 1.25 },
    weekend: { id: 'weekend', label: 'Fim de Semana Dourado', desc: '2× ouro em todas as fontes', goldMul: 2 }
  };

  // Arte do próprio jogo usada nos ícones de recompensas e da loja.
  const META_ART = {
    chest: 'cards/pos_02_bau_tesouro.png',
    gold: 'icons/relics/03_golden_chalice.png',
    star: 'star',
    core: 'icons/material_gem_blue.png?v=2.55',
    amber: 'icons/potions/eternal_potion.png',
    elixir: 'icons/potions/golden_elixir_of_vitality.png',
    sword: 'icons/legendary/excalibur.png',
    shield: 'icons/legendary/aegis.png',
    cape: 'icons/accessories/03_gilded_half_cape.png',
    book: 'icons/relics/08_illuminated_gospel.png',
    scroll: 'icons/relics/10_vow_scroll.png',
    sun: 'icons/relics/13_sun_medallion.png',
    bell: 'icons/relics/12_purification_bell.png'
  };
  const TAB_ART = { rewards: META_ART.chest, shop: META_ART.gold, cosmetics: META_ART.cape, quests: META_ART.scroll, pass: META_ART.sun };
  const EVENT_ART = { gold: META_ART.gold, dmg: META_ART.sword, drop: META_ART.chest, weekend: META_ART.sun };
  function loginRewardIcon(r) {
    if (!r) return META_ART.sun;
    if (r.gold) return META_ART.gold;
    if (r.star) return META_ART.star;
    if (r.core) return META_ART.core;
    if (r.elixir) return META_ART.elixir;
    if (r.amber) return META_ART.amber;
    return META_ART.sun;
  }
  function questRewardIcon(reward) {
    if (!reward) return META_ART.sun;
    if (reward.gold) return META_ART.gold;
    if (reward.star) return META_ART.star;
    if (reward.core) return META_ART.core;
    if (reward.elixir) return META_ART.elixir;
    if (reward.amber) return META_ART.amber;
    return META_ART.sun;
  }
  const META_PRELOAD_IMGS = [];
  function warmMetaImages() {
    const seen = new Set();
    const sources = [];
    const add = (src) => {
      if (typeof src !== 'string' || !/\.(png|webp|jpe?g)(\?|$)/i.test(src) || seen.has(src)) return;
      seen.add(src); sources.push(src);
    };
    for (const key in META_ART) add(META_ART[key]);
    if (typeof STORE_CONFIG !== 'undefined' && STORE_CONFIG.products) {
      for (const p of STORE_CONFIG.products) { add(p.icon); add(p.extraIcon); }
    }
    if (typeof CHARS !== 'undefined') {
      for (const c of CHARS) {
        if (!c.sul) continue;
        if (typeof sulImg === 'function') add(sulImg(c.sul).src);
        else add(c.sul);
      }
    }
    for (const src of sources) {
      queueIdle(() => {
        try {
          const im = new Image();
          im.decoding = 'async';
          try { im.fetchPriority = 'low'; } catch (e) { /* opcional */ }
          im.src = src;
          META_PRELOAD_IMGS.push(im);
          const dec = () => { if (im.decode) im.decode().catch(() => {}); };
          if (im.complete && im.naturalWidth) queueIdle(dec);
          else im.addEventListener('load', () => queueIdle(dec), { once: true });
        } catch (e) { /* opcional */ }
      });
    }
  }

  let metaOpen = false;
  let metaTab = 'rewards';
  let metaReturnGame = false;
  let lastChestResult = null;
  let lastTickAt = 0;
  let lastBlessingActive = null;
  let notifBusy = false;
  let interstitialBusy = false;
  const elCache = {};
  const lastTheme = { value: '' };

  /* ---------- utilidades ---------- */
  function dateKey(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  let cachedDayKey = '', cachedDayAt = 0;
  function todayKey() {
    const now = Date.now();
    if (cachedDayKey && now - cachedDayAt < 30000) return cachedDayKey;
    cachedDayKey = dateKey(new Date(now));
    cachedDayAt = now;
    return cachedDayKey;
  }
  function prevDateKey() { const d = new Date(); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)); }
  function fmtTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
  }
  function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function byId(id) {
    if (!elCache[id]) elCache[id] = document.getElementById(id);
    return elCache[id];
  }
  function ensureFresh() {
    const today = todayKey();
    let changed = false;
    if (!META.dailyChest || META.dailyChest.date !== today) {
      META.dailyChest = { date: today, freeClaims: 0, adClaims: 0 };
      changed = true;
    }
    if (!META.blessing || META.blessing.date !== today) {
      META.blessing = Object.assign({ until: 0, passDate: '' }, META.blessing || {}, { date: today, adsToday: 0 });
      changed = true;
    }
    if (!META.ads || META.ads.date !== today) {
      META.ads = Object.assign({ lastRewardedAt: 0, lastInterstitialAt: 0, stagesSinceInterstitial: 0, lastAdAt: 0 }, META.ads || {}, { date: today, rewardedToday: 0 });
      changed = true;
    }
    if (!META.quests || META.quests.date !== today) {
      META.quests = { date: today, kills: 0, stages: 0, market: 0, claimed: { kills: false, stages: false, market: false } };
      changed = true;
    }
    if (META.login && META.login.pending && META.login.pending.date !== today) {
      META.login.pending = null;
      changed = true;
    }
    return changed;
  }

  /* ---------- tema / eventos / bênção ---------- */
  function currentEvent() {
    const day = new Date().getDay();
    if (day === 1 || day === 2) return EVENTS.gold;
    if (day === 3 || day === 4) return EVENTS.dmg;
    if (day === 5) return EVENTS.drop;
    return EVENTS.weekend;
  }
  function currentEventLabel() { const e = currentEvent(); return e ? e.label : '—'; }
  function damageMultiplier() { const e = currentEvent(); return e && e.dmgMul ? e.dmgMul : 1; }
  function dropMultiplier() { const e = currentEvent(); return e && e.dropMul ? e.dropMul : 1; }
  function blessingActive() { return !!(META.blessing && Number(META.blessing.until) > Date.now()); }
  function blessingRemainingSec() { return Math.max(0, Math.ceil((Number(META.blessing.until || 0) - Date.now()) / 1000)); }
  function goldMultiplier() {
    const e = currentEvent();
    let mul = e && e.goldMul ? e.goldMul : 1;
    if (blessingActive()) mul *= BLESSING_MULT;
    return mul;
  }
  function activeGoldLabels() {
    const parts = [];
    const e = currentEvent();
    if (e && e.goldMul) parts.push(e.label);
    if (blessingActive()) parts.push('Bênção +50%');
    return parts;
  }
  function applyTheme() {
    const theme = (META.cosmetics && META.cosmetics.theme) || 'default';
    document.documentElement.setAttribute('data-castelo-theme', theme);
    lastTheme.value = theme;
  }
  function themeUnlocked(id) {
    return id === 'default' || !!(META.entitlements && META.entitlements.cosmeticsPack);
  }
  function selectTheme(id) {
    if (!themeUnlocked(id)) {
      showToast('Aparência bloqueada', 'Compre o Pacote de Aparências na Loja.', 'wing', 'rare');
      return;
    }
    META.cosmetics.theme = id;
    applyTheme();
    saveGame();
    const t = THEMES.find((x) => x.id === id);
    showToast('Aparência aplicada', t ? t.label : id, 'star');
  }

  /* ---------- entitlements / passe ---------- */
  function hasPass() { return !!(META.entitlements && Number(META.entitlements.passUntil) > Date.now()); }
  function passDaysLeft() { return hasPass() ? Math.max(1, Math.ceil((Number(META.entitlements.passUntil) - Date.now()) / DAY_MS)) : 0; }
  function ownsNonConsumable(id) {
    if (id === 'remove_ads') return !!META.entitlements.removeAds;
    if (id === 'starter_pack') return !!META.entitlements.starterPack;
    if (id === 'cosmetics_pack') return !!META.entitlements.cosmeticsPack;
    return false;
  }
  function freeChestLimit() { return hasPass() ? 2 : 1; }

  /* ---------- recompensas / itens / ouro ---------- */
  function grantGoldRaw(amount) {
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (n <= 0) return 0;
    if (typeof logGold === 'function') logGold(n, { skipMultiplier: true });
    else if (typeof GOLD !== 'undefined') GOLD += n;
    return n;
  }
  function grantItem(item, qty = 1) {
    if (!item) return false;
    const amount = Math.max(1, Math.floor(Number(qty) || 1));
    const got = addToBag(item, amount);
    if (!got) return false;
    try {
      addLootLog({ kind: 'item', item, name: item.name, icon: item.icon, rarity: item.rarity || 'common', qty: amount, status: 'bag' });
    } catch (e) { /* log opcional */ }
    if (item.type === 'equipment') {
      BAG_NEW = true;
      try {
        PENDING_AUTO_EQUIP.push(item);
        if (typeof autoEquipPendingLoot === 'function') autoEquipPendingLoot();
      } catch (e) { /* auto-equip opcional */ }
    }
    markSave();
    return true;
  }
  function grantRewardSpec(spec) {
    if (!spec) return;
    if (spec.gold) grantGoldRaw(spec.gold);
    if (spec.star) grantItem(makeMaterial('upgrade_star'), spec.star);
    if (spec.core) grantItem(makeMaterial('forge_core'), spec.core);
    if (spec.elixir) grantItem(makePotion('elixir'), spec.elixir);
    if (spec.amber) grantItem(makePotion('revive'), spec.amber);
  }
  function grantStarterPackContents() {
    grantGoldRaw(5000);
    grantItem(makePotion('revive'), 2);
    try {
      const ci = (typeof TEAM !== 'undefined' && TEAM.length) ? TEAM[0] : 0;
      const base = typeof starterWeaponBaseFor === 'function' ? starterWeaponBaseFor(ci) : BASES[0];
      const lvl = Math.max(1, Math.floor(Number(WAVE_MAX) || 1));
      grantItem(makeItem(base, 'legendary', lvl), 1);
    } catch (e) { console.warn('Pacote Inicial: falha ao gerar arma', e); }
  }

  /* ---------- anúncios (todos em tela cheia; recompensas usam rewarded, pausas usam interstitial) ---------- */
  function hasRewarded() {
    return typeof CasteloAds !== 'undefined' && CasteloAds.hasRewardedSupport && CasteloAds.hasRewardedSupport();
  }
  function notifyAdFailure(res, purpose) {
    const reason = res && res.reason;
    if (reason === 'busy' || reason === 'cooldown') {
      if (reason === 'cooldown') showToast('Aguarde um instante', 'O anúncio anterior está sendo preparado.', 'hourglass', 'rare');
      return;
    }
    if (reason === 'cancelled') {
      showToast('Anúncio não concluído', 'Assista ao anúncio até o fim ' + (purpose || 'para ganhar a recompensa') + '.', 'hourglass', 'rare');
      return;
    }
    if (reason === 'unsupported') {
      showToast('Anúncio indisponível', 'Os anúncios ficam disponíveis no app Android (Play Store).', 'skull');
      return;
    }
    showToast('Anúncio indisponível', 'Não foi possível carregar o anúncio agora. Tente novamente.', 'skull');
  }
  async function requestRewarded(placement) {
    if (typeof AD_RETRY !== 'undefined' && AD_RETRY.busy) return { rewarded: false, reason: 'busy' };
    if (!hasRewarded()) return { rewarded: false, reason: 'unsupported' };
    ensureFresh();
    const now = Date.now();
    if (now - (Number(META.ads.lastAdAt) || 0) < AD_COOLDOWN_MS) return { rewarded: false, reason: 'cooldown' };
    if (typeof AD_RETRY !== 'undefined') AD_RETRY.busy = true;
    META.ads.lastAdAt = now;
    refreshMeta();
    if (typeof updateHUD === 'function' && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) updateHUD(performance.now(), true);
    let res = null;
    try {
      res = await CasteloAds.showRewarded({ placement });
    } catch (e) {
      res = { rewarded: false, reason: 'error' };
    }
    if (typeof AD_RETRY !== 'undefined') AD_RETRY.busy = false;
    if (res && res.rewarded) {
      const doneAt = Date.now();
      META.ads.lastRewardedAt = doneAt;
      META.ads.rewardedToday = Math.min(1000, (Number(META.ads.rewardedToday) || 0) + 1);
    }
    saveGame();
    refreshMeta();
    if (typeof updateHUD === 'function' && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) updateHUD(performance.now(), true);
    return res || { rewarded: false, reason: 'error' };
  }

  /* ---------- baú diário ---------- */
  function chestLimits() {
    ensureFresh();
    const dc = META.dailyChest;
    const maxFree = freeChestLimit();
    return {
      maxFree, maxAds: CHEST_MAX_ADS_PER_DAY,
      freeClaims: dc.freeClaims, adClaims: dc.adClaims,
      freeLeft: Math.max(0, maxFree - dc.freeClaims),
      adLeft: Math.max(0, CHEST_MAX_ADS_PER_DAY - dc.adClaims)
    };
  }
  function rollChestReward() {
    const wave = Math.max(1, Math.floor(Number(WAVE_MAX) || 1));
    const roll = Math.random();
    if (roll < 0.30) {
      const gold = 180 + wave * 22 + randInt(0, 120);
      return { kind: 'gold', title: 'Ouro', text: '+' + gold + ' de ouro', icon: META_ART.gold, rarity: 'common', apply: () => { grantGoldRaw(gold); return '+' + gold + ' de ouro'; } };
    }
    if (roll < 0.52) {
      const pool = ['bone', 'gem', 'ore', 'herb', 'essence'];
      const rareRoll = Math.random();
      let item;
      let qty;
      if (rareRoll < 0.12) { item = makeMaterial('forge_core'); qty = 1; }
      else if (rareRoll < 0.22) { item = makeMaterial('upgrade_star'); qty = 1; }
      else { item = makeMaterial(pool[Math.floor(Math.random() * pool.length)]); qty = randInt(2, 4); }
      return { kind: 'material', title: item.name, text: '+' + qty + '× ' + item.name, icon: item.icon, rarity: item.rarity || 'common', apply: () => { grantItem(item, qty); return '+' + qty + '× ' + item.name; } };
    }
    if (roll < 0.74) {
      const r = Math.random();
      const kind = r < 0.5 ? 'health' : r < 0.8 ? 'essence' : r < 0.94 ? 'elixir' : 'revive';
      const qty = (kind === 'health' || kind === 'essence') ? (Math.random() < 0.45 ? 2 : 1) : 1;
      const item = makePotion(kind);
      return { kind: 'potion', title: item.name, text: '+' + qty + '× ' + item.name, icon: item.icon, rarity: item.rarity, apply: () => { grantItem(item, qty); return '+' + qty + '× ' + item.name; } };
    }
    const rarRoll = Math.random();
    let rarity = 'common';
    if (rarRoll > 0.985) rarity = 'mythic';
    else if (rarRoll > 0.92) rarity = 'legendary';
    else if (rarRoll > 0.75) rarity = 'rare';
    else if (rarRoll > 0.45) rarity = 'magic';
    const base = BASES[Math.floor(Math.random() * BASES.length)];
    const item = makeItem(base, rarity, wave);
    return { kind: 'equipment', title: item.name, text: (RARITY_LABEL[rarity] || rarity) + ' · ' + slotLabel(item.slot), icon: item.icon, rarity, apply: () => { grantItem(item, 1); return itemName(item); } };
  }
  function openChest(kind) {
    ensureFresh();
    const lim = chestLimits();
    if (kind === 'free' && lim.freeLeft <= 0) { showToast('Baú grátis já aberto', 'Volte amanhã para outro baú grátis.', 'hourglass'); return false; }
    if (kind === 'ad' && lim.adLeft <= 0) { showToast('Limite de baús', 'Você já abriu os 3 baús extras de hoje.', 'hourglass', 'rare'); return false; }
    const claim = rollChestReward();
    let summary = claim.text;
    try { summary = claim.apply(); } catch (e) { console.warn('Baú: falha ao entregar', e); }
    if (kind === 'free') META.dailyChest.freeClaims++;
    else META.dailyChest.adClaims++;
    lastChestResult = { kind: claim.kind, title: claim.title, text: claim.text, icon: claim.icon, rarity: claim.rarity, summary, free: kind === 'free' };
    showToast('Baú aberto', summary, claim.icon, claim.rarity);
    saveGame();
    return true;
  }
  async function openAdChest() {
    ensureFresh();
    const lim = chestLimits();
    if (lim.adLeft <= 0) { showToast('Limite de baús', 'Você já abriu os 3 baús extras de hoje.', 'hourglass', 'rare'); return; }
    const res = await requestRewarded('daily_chest');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para abrir o baú'); return; }
    const after = chestLimits();
    if (after.adLeft <= 0) return;
    openChest('ad');
  }

  /* ---------- bênção de 10 minutos ---------- */
  async function activateBlessingWithAd() {
    ensureFresh();
    if (blessingActive()) { showToast('Bênção ativa', 'Aguarde terminar para ativar outra.', 'hourglass'); return; }
    if (META.blessing.adsToday >= BLESSING_MAX_ADS_PER_DAY) { showToast('Limite da bênção', 'Você já usou os 3 anúncios da bênção hoje.', 'hourglass', 'rare'); return; }
    const res = await requestRewarded('gold_blessing');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para ativar a bênção'); return; }
    META.blessing.adsToday = Math.min(BLESSING_MAX_ADS_PER_DAY, (Number(META.blessing.adsToday) || 0) + 1);
    META.blessing.until = Date.now() + BLESSING_DURATION_MS;
    showToast('Bênção do Ourives', '+50% de ouro por 10 minutos.', 'heart', 'rare');
    saveGame();
  }
  function activateBlessingWithPass() {
    ensureFresh();
    if (!hasPass()) { showToast('Passe inativo', 'O Passe do Viajante libera uma bênção grátis por dia.', 'star'); return; }
    if (blessingActive()) { showToast('Bênção ativa', 'Aguarde terminar para ativar outra.', 'hourglass'); return; }
    if (META.blessing.passDate === todayKey()) { showToast('Bônus diário já usado', 'A bênção grátis do passe já foi usada hoje.', 'hourglass'); return; }
    META.blessing.passDate = todayKey();
    META.blessing.until = Date.now() + BLESSING_DURATION_MS;
    showToast('Bênção do Passe', '+50% de ouro por 10 minutos.', 'heart', 'rare');
    saveGame();
  }

  /* ---------- login diário ---------- */
  function loginInfo() {
    ensureFresh();
    const lg = META.login;
    const today = todayKey();
    const yest = prevDateKey();
    const claimedToday = lg.lastClaimDate === today;
    let nextDay = 1;
    if (claimedToday) nextDay = lg.streak || 1;
    else if (lg.lastClaimDate === yest) nextDay = ((Number(lg.streak) || 0) >= 7 ? 0 : (Number(lg.streak) || 0)) + 1;
    else nextDay = 1;
    const pending = lg.pending && lg.pending.date === today && !lg.pending.doubled ? lg.pending : null;
    return { claimedToday, nextDay, streak: Number(lg.streak) || 0, pending };
  }
  function grantLoginReward(day) {
    const def = LOGIN_REWARDS[Math.max(0, Math.min(LOGIN_REWARDS.length - 1, day - 1))];
    if (!def) return '';
    if (def.gold) grantGoldRaw(def.gold);
    if (def.star) grantItem(makeMaterial('upgrade_star'), def.star);
    if (def.core) grantItem(makeMaterial('forge_core'), def.core);
    if (def.elixir) grantItem(makePotion('elixir'), def.elixir);
    if (def.amber) grantItem(makePotion('revive'), def.amber);
    return def.label;
  }
  function claimDailyLogin() {
    ensureFresh();
    const info = loginInfo();
    if (info.claimedToday) { showToast('Já resgatado', 'Volte amanhã para a próxima recompensa.', 'hourglass'); return; }
    const day = info.nextDay;
    META.login.lastClaimDate = todayKey();
    META.login.streak = day;
    const label = grantLoginReward(day);
    if (hasPass()) {
      grantLoginReward(day);
      META.login.pending = { date: todayKey(), day, doubled: true };
      showToast('Recompensa diária (Passe)', 'Dia ' + day + ' · ' + label + ' em dobro!', 'star', 'rare');
    } else {
      META.login.pending = { date: todayKey(), day, doubled: false };
      showToast('Recompensa diária', 'Dia ' + day + ': ' + label, 'star', 'rare');
    }
    saveGame();
  }
  async function doubleDailyLogin() {
    ensureFresh();
    const p = META.login.pending;
    if (!p || p.date !== todayKey() || p.doubled) return;
    const res = await requestRewarded('login_double');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para dobrar a recompensa diária'); return; }
    const label = grantLoginReward(p.day);
    p.doubled = true;
    showToast('Recompensa dobrada', 'Você recebeu ' + label + ' em dobro!', 'star', 'rare');
    saveGame();
  }

  /* ---------- missões diárias ---------- */
  function checkQuests() {
    ensureFresh();
    let changed = false;
    for (const q of QUESTS) {
      if (META.quests.claimed[q.key]) continue;
      const value = Number(META.quests[q.key]) || 0;
      if (value >= q.target) {
        META.quests.claimed[q.key] = true;
        grantRewardSpec(q.reward);
        showToast('Missão diária concluída', q.title + ': ' + q.rewardLabel, 'star', 'rare');
        changed = true;
      }
    }
    return changed;
  }
  function onMonsterKilled() {
    if (typeof TEST_ARENA !== 'undefined' && TEST_ARENA) return;
    ensureFresh();
    if (META.quests.claimed.kills) return;
    META.quests.kills = Math.min(1e6, (Number(META.quests.kills) || 0) + 1);
    const changed = checkQuests();
    if (changed) saveGame();
    else markSave();
  }
  function onMarketVisit() {
    ensureFresh();
    if (META.quests.claimed.market) return;
    META.quests.market = Math.min(1000, (Number(META.quests.market) || 0) + 1);
    if (checkQuests()) saveGame();
    else markSave();
  }

  /* ---------- baú de ausência ---------- */
  function computeOfflineOnLoad() {
    ensureFresh();
    const now = Date.now();
    const of = META.offline;
    const last = Number(of.lastSeenAt) || 0;
    if (last > 0 && now > last) {
      const elapsed = Math.min(OFFLINE_CAP_MS, now - last);
      if (elapsed >= OFFLINE_MIN_MS) {
        const hours = Math.max(1, Math.floor(elapsed / (60 * 60 * 1000)));
        const wave = Math.max(1, Math.floor(Number(WAVE_MAX) || 1));
        const gold = Math.round(Math.min(8, hours) * (160 + wave * 28));
        of.pendingGold = Math.max(Number(of.pendingGold) || 0, gold);
        of.pendingHours = Math.max(Number(of.pendingHours) || 0, Math.min(8, hours));
      }
    }
    of.lastSeenAt = now;
    saveGame();
  }
  function claimOfflineChest(doubled = false) {
    const of = META.offline;
    const amount = Math.max(0, Math.floor(Number(of.pendingGold) || 0));
    if (amount <= 0) { showToast('Sem baú de ausência', 'Volte depois de 1 hora longe do jogo.', 'hourglass'); return false; }
    const total = doubled ? amount * 2 : amount;
    grantGoldRaw(total);
    of.pendingGold = 0;
    of.pendingHours = 0;
    of.claimedDate = todayKey();
    showToast(doubled ? 'Baú de ausência dobrado' : 'Baú de ausência', '+' + total + ' de ouro coletado.', 'coin', doubled ? 'rare' : 'common');
    saveGame();
    return true;
  }
  async function claimOfflineWithAd() {
    const of = META.offline;
    const amount = Math.max(0, Math.floor(Number(of.pendingGold) || 0));
    if (amount <= 0) { showToast('Sem baú de ausência', 'Volte depois de 1 hora longe do jogo.', 'hourglass'); return; }
    const res = await requestRewarded('offline_double');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para dobrar o baú de ausência'); return; }
    claimOfflineChest(true);
  }

  /* ---------- coleção ---------- */
  function collectionFoundCount() {
    try { return catalogEntries().filter((e) => catalogEntryFound(e)).length; } catch (e) { return 0; }
  }
  function claimCollectionMilestone(count) {
    const m = COLLECTION_MILESTONES.find((x) => x.count === count);
    if (!m || META.collectionClaimed.includes(count)) return;
    const found = collectionFoundCount();
    if (found < count) { showToast('Coleção incompleta', 'Faltam ' + (count - found) + ' descobertas para este prêmio.', 'hourglass'); return; }
    META.collectionClaimed.push(count);
    grantRewardSpec(m.reward);
    showToast('Prêmio de coleção', m.count + ' descobertas: ' + m.label, 'star', 'rare');
    saveGame();
  }

  /* ---------- estágio: dobrar ouro ---------- */
  function onStageReward(wave, gold) {
    ensureFresh();
    const now = Date.now();
    const adReady = hasRewarded();
    META.stageReward = {
      nonce: String(wave) + ':' + now, wave: Number(wave) || 1,
      waveGold: Math.max(0, Math.round(Number(gold) || 0)), at: now,
      doubled: false, decided: !(adReady && gold > 0)
    };
    META.quests.stages = Math.min(1e6, (Number(META.quests.stages) || 0) + 1);
    META.ads.stagesSinceInterstitial = Math.min(100000, (Number(META.ads.stagesSinceInterstitial) || 0) + 1);
    if (checkQuests()) saveGame();
    else saveGame(); // persiste o estágio/oferta para sobreviver a reload
  }
  function stageRewardBlocks() {
    const r = META.stageReward;
    if (!r || r.decided) return false;
    if ((typeof AD_RETRY !== 'undefined' && AD_RETRY.busy) || (typeof CasteloAds !== 'undefined' && CasteloAds.isShowing && CasteloAds.isShowing())) return true;
    if (Date.now() - Number(r.at) >= STAGE_OFFER_MS) {
      r.decided = true;
      saveGame();
      return false;
    }
    return true;
  }
  function stageOfferUi() {
    const r = META.stageReward;
    if (!r || r.decided) return null;
    const adReady = hasRewarded();
    if (!adReady) return null;
    const elapsed = Date.now() - Number(r.at);
    return {
      wave: r.wave, gold: r.waveGold, doubled: !!r.doubled,
      left: Math.max(0, Math.ceil((STAGE_OFFER_MS - elapsed) / 1000)),
      busy: !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy),
      adReady
    };
  }
  async function watchStageDoubleAd() {
    const r = META.stageReward;
    if (!r || r.decided || r.doubled) return;
    if (!hasRewarded()) { showToast('Anúncio indisponível', 'Os anúncios ficam disponíveis no app Android (Play Store).', 'skull'); return; }
    const res = await requestRewarded('stage_double');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para dobrar o ouro do estágio'); return; }
    const cur = META.stageReward;
    if (!cur || cur.nonce !== r.nonce) return;
    const extra = Math.max(0, Math.round(Number(cur.waveGold) || 0));
    cur.doubled = true;
    cur.decided = true;
    if (extra > 0 && typeof logGold === 'function') logGold(extra, { skipMultiplier: true });
    showToast('Recompensa dobrada', '+' + extra + ' de ouro extra!', 'coin', 'rare');
    saveGame();
    if (typeof updateHUD === 'function' && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) updateHUD(performance.now(), true);
    refreshMeta();
  }
  function continueAfterStageOffer() {
    const r = META.stageReward;
    if (!r || r.decided) return;
    r.decided = true;
    saveGame();
    if (typeof updateHUD === 'function' && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) updateHUD(performance.now(), true);
    refreshMeta();
  }

  /* ---------- trocar cartas (anúncio) ---------- */
  function canRerollCards() {
    if (!hasRewarded()) return false;
    return !(typeof CARD_PICK !== 'undefined' && CARD_PICK && CARD_PICK.rerolled);
  }
  async function watchCardRerollAd() {
    const res = await requestRewarded('card_reroll');
    if (!res || !res.rewarded) { notifyAdFailure(res, 'para trocar as cartas'); return { rewarded: false }; }
    return res;
  }

  /* ---------- interstitial com limite ---------- */
  function interstitialCfg() {
    const raw = (typeof CasteloAds !== 'undefined' && CasteloAds.config && CasteloAds.config.interstitial) || {};
    return {
      minStages: Number.isFinite(Number(raw.minStagesBetween)) ? Number(raw.minStagesBetween) : 3,
      minSeconds: Number.isFinite(Number(raw.minSecondsBetween)) ? Number(raw.minSecondsBetween) : 180,
      minSession: Number.isFinite(Number(raw.minSessionSeconds)) ? Number(raw.minSessionSeconds) : 120,
      skipAfterRewarded: Number.isFinite(Number(raw.skipAfterRewardedSeconds)) ? Number(raw.skipAfterRewardedSeconds) : 45
    };
  }
  function interstitialAllowed() {
    ensureFresh();
    if (typeof CasteloAds === 'undefined' || !CasteloAds.hasInterstitialSupport || !CasteloAds.hasInterstitialSupport()) return false;
    if (META.entitlements.removeAds || hasPass()) return false;
    const cfg = interstitialCfg();
    const now = Date.now();
    if (now - SESSION_START < cfg.minSession * 1000) return false;
    if (now - (Number(META.ads.lastRewardedAt) || 0) < cfg.skipAfterRewarded * 1000) return false;
    if (now - (Number(META.ads.lastInterstitialAt) || 0) < cfg.minSeconds * 1000) return false;
    if ((Number(META.ads.stagesSinceInterstitial) || 0) < cfg.minStages) return false;
    return true;
  }
  async function maybeShowInterstitial(placement = 'stage_clear') {
    if (interstitialBusy) return { shown: false, reason: 'busy' };
    if (!interstitialAllowed()) return { shown: false, reason: 'not-eligible' };
    interstitialBusy = true;
    if (typeof AD_RETRY !== 'undefined') AD_RETRY.busy = true;
    let res = null;
    try { res = await CasteloAds.showInterstitial({ placement }); } catch (e) { res = null; }
    if (typeof AD_RETRY !== 'undefined') AD_RETRY.busy = false;
    interstitialBusy = false;
    if (res && res.shown) {
      META.ads.lastInterstitialAt = Date.now();
      META.ads.stagesSinceInterstitial = 0;
      saveGame();
    }
    refreshMeta();
    if (typeof updateHUD === 'function' && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) updateHUD(performance.now(), true);
    return res || { shown: false, reason: 'error' };
  }
  function onCardPickClosed() {
    setTimeout(() => { maybeShowInterstitial('stage_clear').catch(() => {}); }, 350);
  }
  function preloadInterstitial() {
    if (typeof CasteloAds === 'undefined' || !CasteloAds.hasInterstitialSupport || !CasteloAds.hasInterstitialSupport()) return;
    if (!CasteloAds.isNative || !CasteloAds.isNative()) return;
    try { CasteloAds.preloadInterstitial(); } catch (e) { /* opcional */ }
  }

  /* ---------- loja (fase 2) ---------- */
  function recordPurchase(productId, tx) {
    const txId = tx && tx.txId ? String(tx.txId).slice(0, 128) : '';
    if (txId && META.purchases.some((p) => p.productId === productId && p.txId === txId)) return false;
    if (txId) {
      META.purchases.unshift({ productId, txId, at: Date.now() });
      if (META.purchases.length > 100) META.purchases.length = 100;
    }
    return true;
  }
  function deliverProduct(productId, tx) {
    if (!recordPurchase(productId, tx)) return false;
    let granted = false;
    if (productId === 'remove_ads') {
      if (!META.entitlements.removeAds) { META.entitlements.removeAds = true; granted = true; showToast('Anúncios removidos', 'Os interstitials entre estágios foram desativados.', 'shield', 'rare'); }
    } else if (productId === 'starter_pack') {
      if (!META.entitlements.starterPack) {
        META.entitlements.starterPack = true;
        grantStarterPackContents();
        granted = true;
        showToast('Pacote Inicial recebido', 'Arma lendária, 5.000 de ouro e 2 Âmbares.', 'star', 'rare');
      }
    } else if (productId === 'cosmetics_pack') {
      if (!META.entitlements.cosmeticsPack) { META.entitlements.cosmeticsPack = true; granted = true; showToast('Aparências desbloqueadas', 'Temas Carmesim, Glacial e Dourado liberados.', 'wing', 'rare'); }
    } else if (productId === 'gold_pouch') {
      grantGoldRaw(5000);
      granted = true;
      showToast('Bolsa de Ouro', '+5.000 de ouro.', 'coin', 'rare');
    } else if (productId === 'amber_pack') {
      grantItem(makePotion('revive'), 1);
      granted = true;
      showToast('Âmbar recebido', '+1 Âmbar da Segunda Chama.', 'flame', 'rare');
    } else if (productId === 'upgrade_pack') {
      grantItem(makeMaterial('upgrade_star'), 3);
      grantItem(makeMaterial('forge_core'), 2);
      granted = true;
      showToast('Kit de Forja', '+3 Estrelas de Aprimoramento e +2 Núcleos.', 'hourglass', 'rare');
    } else if (productId === 'recruit_pack') {
      META.recruitTokens = Math.min(100, (Number(META.recruitTokens) || 0) + 1);
      granted = true;
      showToast('Carta de Recrutamento', 'Use na Loja para desbloquear um herói.', 'scroll', 'rare');
    } else if (productId === 'pass_30d') {
      const base = Math.max(Date.now(), Number(META.entitlements.passUntil) || 0);
      META.entitlements.passUntil = base + PASS_DAYS * DAY_MS;
      granted = true;
      showToast('Passe do Viajante ativado', 'Aproveite os bônus por ' + passDaysLeft() + ' dias.', 'star', 'rare');
    }
    if (granted || productId) saveGame();
    applyTheme();
    refreshMeta();
    return granted;
  }
  function onOwnedSync(owned) {
    if (!owned || typeof owned !== 'object') return;
    let changed = false;
    if (owned.remove_ads && !META.entitlements.removeAds) { META.entitlements.removeAds = true; changed = true; }
    if (owned.cosmetics_pack && !META.entitlements.cosmeticsPack) { META.entitlements.cosmeticsPack = true; changed = true; }
    if (owned.starter_pack && !META.entitlements.starterPack) {
      META.entitlements.starterPack = true;
      grantStarterPackContents();
      changed = true;
      showToast('Pacote Inicial restaurado', 'Seus itens do Pacote Inicial foram entregues.', 'star', 'rare');
    }
    if (changed) { saveGame(); refreshMeta(); }
  }
  async function handleBuy(productId) {
    if (typeof CasteloStore === 'undefined') { showToast('Loja indisponível', 'Disponível no app Android (Play Store).', 'skull'); return; }
    const res = await CasteloStore.purchase(productId);
    if (!res || !res.ok) {
      const reason = res && res.reason;
      if (reason === 'cancelled') showToast('Compra cancelada', '', 'hourglass');
      else if (reason === 'unsupported' || reason === 'disabled') showToast('Loja indisponível', 'As compras ficam disponíveis no app Android (Play Store).', 'skull');
      else if (reason === 'busy') return;
      else if (reason === 'offer-unavailable') showToast('Produto indisponível', 'Verifique se o produto foi criado e está ativo na Play Console.', 'skull');
      else showToast('Compra não concluída', 'Tente novamente em instantes.', 'skull');
      return;
    }
    if (res.test) showToast('Compra simulada', 'Entrega de teste aplicada (?storetest=1).', 'star', 'rare');
    refreshMeta();
  }
  async function handleRestore() {
    if (typeof CasteloStore === 'undefined' || !CasteloStore.hasStoreSupport()) {
      showToast('Loja indisponível', 'As compras ficam disponíveis no app Android (Play Store).', 'skull');
      return;
    }
    const res = await CasteloStore.restore();
    if (res && res.ok) showToast('Compras restauradas', 'Seus produtos não consumíveis foram verificados.', 'star');
    else if (res && res.reason === 'unsupported') showToast('Loja indisponível', 'Disponível no app Android (Play Store).', 'skull');
    else showToast('Não foi possível restaurar', 'Tente novamente em instantes.', 'skull');
    refreshMeta();
  }
  function unlockHeroWithToken(heroId) {
    if ((Number(META.recruitTokens) || 0) <= 0) { showToast('Sem cartas', 'Compre uma Carta de Recrutamento na Loja.', 'scroll'); return; }
    const c = CHARS.find((ch) => ch.id === heroId);
    if (!c || charOwned(c.id)) return;
    OWNED_CHARS = Array.from(new Set(OWNED_CHARS.concat(c.id)));
    META.recruitTokens = Math.max(0, (Number(META.recruitTokens) || 0) - 1);
    showToast('Herói recrutado', c.name + ' agora está disponível na seleção de equipe.', 'star', 'rare');
    saveGame();
  }

  /* ---------- notificações locais ---------- */
  async function toggleNotifications() {
    if (notifBusy) return;
    if (typeof CasteloNotify === 'undefined' || !CasteloNotify.isSupported()) {
      showToast('Notificações locais', 'Disponível apenas no app Android (Play Store).', 'hourglass');
      return;
    }
    notifBusy = true;
    const next = !(META.notifications && META.notifications.enabled);
    const res = await CasteloNotify.setEnabled(next);
    if (res && res.ok) {
      META.notifications = { enabled: next };
      showToast(next ? 'Notificações ativadas' : 'Notificações desativadas', next ? 'Você será lembrado às 20h e quando o baú de ausência encher.' : '', 'star');
      saveGame();
    } else if (res && res.reason === 'permission') {
      showToast('Permissão negada', 'Autorize as notificações nas configurações do aparelho.', 'skull');
    } else {
      showToast('Notificações indisponíveis', 'Não foi possível configurar agora.', 'skull');
    }
    notifBusy = false;
  }

  /* ---------- UI ---------- */
  function btn(label, action, extra = '', cls = 'btn small primary', disabled = false) {
    return '<button type="button" class="' + cls + '" data-meta-action="' + esc(action) + '" ' + extra + (disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  }
  function tabButton(id, label) {
    const active = metaTab === id ? ' active' : '';
    return '<button type="button" class="meta-tab' + active + '" data-meta-tab="' + esc(id) + '">' +
      '<span class="meta-tab-icon">' + iconMarkup(TAB_ART[id] || 'star') + '</span>' +
      '<span class="meta-tab-label">' + esc(label) + '</span>' +
    '</button>';
  }

  function renderRewardsTab() {
    const lim = chestLimits();
    const adReady = hasRewarded();
    const event = currentEvent();
    const login = loginInfo();
    const pass = hasPass();
    const of = META.offline;
    const goldMul = goldMultiplier();
    let html = '<div class="meta-grid meta-grid-rewards">';

    // Evento do dia
    html += '<div class="meta-card meta-event meta-span-all">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(EVENT_ART[event.id] || META_ART.sun) + '</span><div>' +
        '<div class="meta-card-title">EVENTO DO DIA: ' + esc(event.label) + '</div>' +
        '<div class="meta-card-desc">' + esc(event.desc) + '</div>' +
        '<div class="meta-card-desc">Multiplicador atual de ouro: <b>×' + (Math.round(goldMul * 100) / 100).toFixed(2) + '</b>' + (activeGoldLabels().length ? ' (' + esc(activeGoldLabels().join(' + ')) + ')' : '') + '</div>' +
      '</div></div>' +
    '</div>';

    // Baú diário
    html += '<div class="meta-card" id="meta-chest-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon meta-card-art">' + iconMarkup(META_ART.chest) + '</span><div><div class="meta-card-title">BAÚ DIÁRIO</div><div class="meta-card-desc">Abra um baú grátis por dia e até 3 baús extras assistindo a anúncios em tela cheia. Pode vir item de raridade aleatória, poções, ouro ou materiais.</div></div></div>' +
      '<div class="meta-pills"><span class="meta-pill">Grátis: ' + (lim.freeLeft > 0 ? lim.freeLeft + ' disponível' : 'resgatado') + '</span><span class="meta-pill">Baús por anúncio hoje: ' + lim.adClaims + '/' + lim.maxAds + '</span></div>' +
      '<div class="meta-btn-row">' +
        (lim.freeLeft > 0 ? btn('ABRIR BAÚ GRÁTIS', 'chest-free') : '<span class="meta-tag ok">Baú grátis de hoje já aberto</span>') +
        (lim.adLeft > 0
          ? (adReady ? btn('ASSISTIR ANÚNCIO · ABRIR BAÚ (' + lim.adLeft + ')', 'chest-ad', '', 'btn small primary', !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy)) : '<span class="meta-tag">Anúncio disponível no app Android</span>')
          : '<span class="meta-tag warn">Limite de anúncios do baú atingido (3/3 hoje)</span>') +
      '</div>' +
      (lastChestResult ? '<div class="meta-chest-result rarity-' + esc(lastChestResult.rarity) + '"><span class="meta-result-icon">' + iconMarkup(lastChestResult.icon) + '</span><div><div class="meta-result-title">' + esc(lastChestResult.title) + '</div><div class="meta-result-sub">' + esc(lastChestResult.summary) + '</div></div></div>' : '') +
    '</div>';

    // Login diário
    const daysHtml = LOGIN_REWARDS.map((r) => {
      const done = login.claimedToday ? r.day <= login.streak : r.day < login.nextDay;
      const cur = !login.claimedToday && r.day === login.nextDay;
      return '<div class="meta-day' + (done ? ' done' : '') + (cur ? ' current' : '') + '">' +
        '<span class="meta-day-icon">' + iconMarkup(loginRewardIcon(r)) + '</span>' +
        '<b>Dia ' + r.day + '</b><span class="meta-day-label">' + esc(r.label) + '</span></div>';
    }).join('');
    html += '<div class="meta-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.sun) + '</span><div><div class="meta-card-title">RECOMPENSA DIÁRIA</div><div class="meta-card-desc">Volte todos os dias para avançar na sequência de 7 dias. O passe ativo já entrega a recompensa em dobro.</div></div></div>' +
      '<div class="meta-days">' + daysHtml + '</div>' +
      '<div class="meta-btn-row">' +
        (!login.claimedToday
          ? btn('RESGATAR DIA ' + login.nextDay + ' · ' + LOGIN_REWARDS[login.nextDay - 1].label, 'login-claim')
          : (login.pending
            ? (adReady ? btn('ASSISTIR ANÚNCIO · DOBRAR RECOMPENSA', 'login-double', '', 'btn small primary', !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy)) : '<span class="meta-tag">Anúncio disponível no app Android para dobrar</span>')
            : '<span class="meta-tag ok">Recompensa de hoje já resgatada' + (pass ? ' e dobrada pelo passe' : '') + '</span>')) +
      '</div>' +
    '</div>';

    // Baú de ausência
    html += '<div class="meta-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.gold) + '</span><div><div class="meta-card-title">BAÚ DE AUSÊNCIA</div><div class="meta-card-desc">Fique 1 hora longe (até 8 horas acumuladas) e volte para receber ouro. Pode dobrar assistindo a um anúncio.</div></div></div>' +
      ((Number(of.pendingGold) || 0) > 0
        ? '<div class="meta-pills"><span class="meta-pill">Disponível: +' + of.pendingGold + ' de ouro (' + of.pendingHours + 'h)</span></div><div class="meta-btn-row">' +
            btn('COLETAR +' + of.pendingGold + ' OURO', 'offline-claim', '', 'btn small primary') +
            (adReady ? btn('ASSISTIR ANÚNCIO · 2× OURO (+' + (of.pendingGold * 2) + ')', 'offline-double', '', 'btn small primary', !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy)) : '<span class="meta-tag">Anúncio disponível no app Android para dobrar</span>') +
          '</div>'
        : '<span class="meta-tag">Nenhum baú acumulado. Volte após 1 hora.</span>') +
    '</div>';

    // Bênção
    const blessActive = blessingActive();
    const passBlessAvailable = pass && META.blessing.passDate !== todayKey() && !blessActive;
    html += '<div class="meta-card" id="meta-blessing-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.elixir) + '</span><div><div class="meta-card-title">BÊNÇÃO DO OURIVES</div><div class="meta-card-desc">+50% de ouro em todas as fontes por 10 minutos. Limite de ' + BLESSING_MAX_ADS_PER_DAY + ' anúncios por dia.</div></div></div>' +
      '<div class="meta-pills"><span class="meta-pill">Status: <b data-meta-blessing-timer>' + (blessActive ? fmtTime(blessingRemainingSec()) : 'Inativa') + '</b></span><span class="meta-pill">Anúncios hoje: ' + (Number(META.blessing.adsToday) || 0) + '/' + BLESSING_MAX_ADS_PER_DAY + '</span></div>' +
      '<div class="meta-btn-row">' +
        (blessActive
          ? '<span class="meta-tag ok">Bênção ativa — aproveite o ouro extra!</span>'
          : (passBlessAvailable
            ? btn('ATIVAR BÊNÇÃO GRÁTIS (PASSE)', 'blessing-pass', '', 'btn small primary') + (adReady && (Number(META.blessing.adsToday)||0) < BLESSING_MAX_ADS_PER_DAY ? btn('OU ASSISTIR ANÚNCIO', 'blessing-ad', '', 'btn small ghost', !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy)) : '')
            : ((Number(META.blessing.adsToday) || 0) < BLESSING_MAX_ADS_PER_DAY
              ? (adReady ? btn('ASSISTIR ANÚNCIO · BÊNÇÃO 10 MIN', 'blessing-ad', '', 'btn small primary', !!(typeof AD_RETRY !== 'undefined' && AD_RETRY.busy)) : '<span class="meta-tag">Anúncio disponível no app Android</span>')
              : '<span class="meta-tag warn">Limite de bênçãos por anúncio atingido hoje</span>'))) +
      '</div>' +
    '</div>';

    // Coleção
    const found = collectionFoundCount();
    const collHtml = COLLECTION_MILESTONES.map((m) => {
      const claimed = META.collectionClaimed.includes(m.count);
      const reached = found >= m.count;
      return '<div class="meta-milestone' + (claimed ? ' claimed' : reached ? ' ready' : '') + '"><span><b>' + m.count + ' descobertas</b> · ' + esc(m.label) + '</span>' +
        (claimed ? '<span class="meta-tag ok">RESGATADO</span>' : reached ? btn('RESGATAR', 'collection-claim', 'data-count="' + m.count + '"') : '<span class="meta-tag">' + found + '/' + m.count + '</span>') + '</div>';
    }).join('');
    html += '<div class="meta-card meta-span-all">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.book) + '</span><div><div class="meta-card-title">COLEÇÃO — ' + found + ' DESCOBERTAS</div><div class="meta-card-desc">Receba prêmios ao descobrir novas entradas na Enciclopédia.</div></div></div>' +
      '<div class="meta-milestones">' + collHtml + '</div>' +
    '</div>';
    return html + '</div>';
  }

  function renderShopTab() {
    const storeReady = typeof CasteloStore !== 'undefined' && CasteloStore.hasStoreSupport();
    const testMode = typeof CasteloStore !== 'undefined' && CasteloStore.isTestSimulation && CasteloStore.isTestSimulation();
    const busy = typeof CasteloStore !== 'undefined' && CasteloStore.isBusy && CasteloStore.isBusy();
    let html = '';
    if (!storeReady) {
      html += '<div class="meta-card meta-notice"><div class="meta-card-title">COMPRAS NO APP ANDROID</div><div class="meta-card-desc">As compras com dinheiro real usam o Google Play Billing e ficam disponíveis no app publicado na Play Store. No navegador de teste, abra com <b>?storetest=1</b> para simular compras aprovadas.</div></div>';
    } else if (testMode) {
      html += '<div class="meta-card meta-notice"><div class="meta-card-title">MODO DE TESTE DE COMPRAS</div><div class="meta-card-desc">?storetest=1 ativo: as compras são simuladas e nenhuma cobrança é feita.</div></div>';
    }
    html += '<div class="meta-products">';
    if (typeof CasteloStore !== 'undefined') {
      for (const p of CasteloStore.listProducts()) {
        const owned = p.type === 'non_consumable' && ownsNonConsumable(p.id);
        const isPass = p.id === 'pass_30d';
        const passActive = isPass && hasPass();
        const label = owned ? 'ADQUIRIDO' : isPass && passActive ? 'ADICIONAR +30 DIAS' : 'COMPRAR';
        const canBuy = storeReady && !owned && !busy;
        html += '<div class="meta-product' + (owned ? ' owned' : '') + '" data-product="' + esc(p.id) + '">' +
          '<span class="meta-product-icon' + (p.id === 'recruit_pack' ? ' meta-product-icon-hero' : '') + '">' + iconMarkup(p.icon || 'rune') +
            (p.extraIcon ? '<span class="meta-icon-extra">' + iconMarkup(p.extraIcon) + '</span>' : '') +
          '</span>' +
          '<div class="meta-product-info"><div class="meta-product-title">' + esc(p.title) + (owned ? ' <span class="meta-tag ok">ADQUIRIDO</span>' : '') + '</div><div class="meta-product-desc">' + esc(p.desc) + '</div>' +
          (isPass && passActive ? '<div class="meta-product-desc"><b>Passe ativo: ' + passDaysLeft() + ' dias restantes</b></div>' : '') +
          '</div>' +
          '<div class="meta-product-buy"><div class="meta-price">' + esc(p.price || '') + '</div>' +
          '<button type="button" class="btn small primary" data-meta-action="buy" data-product="' + esc(p.id) + '"' + (canBuy ? '' : ' disabled') + '>' + esc(label) + '</button></div>' +
        '</div>';
      }
    }
    html += '</div>';
    html += '<div class="meta-btn-row meta-shop-tools">' +
      '<button type="button" class="btn small ghost" data-meta-action="restore"' + (storeReady ? '' : ' disabled') + '>RESTAURAR COMPRAS</button>' +
    '</div>';

    // Recrutamento com cartas
    const locked = CHARS.filter((c) => !charOwned(c.id));
    html += '<div class="meta-card meta-recruit-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.scroll) + '</span><div><div class="meta-card-title">RECRUTAMENTO — ' + (Number(META.recruitTokens) || 0) + ' CARTA(S)</div><div class="meta-card-desc">Cada Carta de Recrutamento desbloqueia um herói bloqueado. Heróis também podem ser recrutados com ouro na Vaskra, no Mercado Noturno.</div></div></div>' +
      (locked.length
        ? '<div class="meta-hero-list">' + locked.map((c) => '<div class="meta-hero-row"><span class="meta-hero-id"><img class="meta-hero-pic" src="' + esc(typeof sulImg === 'function' ? sulImg(c.sul).src : c.sul) + '" alt="" loading="lazy" draggable="false"><span class="meta-hero-name">' + esc(c.name) + ' <small>' + esc(c.classe || '') + '</small></span></span>' +
            ((Number(META.recruitTokens) || 0) > 0 ? btn('USAR CARTA', 'unlock-hero', 'data-hero="' + esc(c.id) + '"') : '<span class="meta-tag">Sem cartas</span>') + '</div>').join('') + '</div>'
        : '<span class="meta-tag ok">Todos os heróis já foram recrutados!</span>') +
    '</div>';
    return html;
  }

  function renderCosmeticsTab() {
    const unlocked = !!(META.entitlements && META.entitlements.cosmeticsPack);
    const current = (META.cosmetics && META.cosmetics.theme) || 'default';
    let html = '<div class="meta-card"><div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.cape) + '</span><div><div class="meta-card-title">APARÊNCIAS</div><div class="meta-card-desc">Temas visuais não alteram o equilíbrio do jogo. O Pacote de Aparências desbloqueia Carmesim, Glacial e Dourado.</div></div></div></div>';
    html += '<div class="meta-theme-grid">';
    for (const t of THEMES) {
      const canUse = themeUnlocked(t.id);
      const active = current === t.id;
      html += '<div class="meta-theme-card theme-preview-' + esc(t.id) + (active ? ' active' : '') + (canUse ? '' : ' locked') + '">' +
        '<div class="meta-theme-swatch"></div>' +
        '<div class="meta-theme-name">' + esc(t.label) + (active ? ' <span class="meta-tag ok">EM USO</span>' : '') + '</div>' +
        '<div class="meta-theme-desc">' + esc(t.desc) + '</div>' +
        (canUse
          ? (active ? '<span class="meta-tag">Selecionado</span>' : btn('APLICAR', 'theme', 'data-theme="' + esc(t.id) + '"'))
          : '<span class="meta-tag warn">Pacote de Aparências</span>') +
      '</div>';
    }
    html += '</div>';
    if (!unlocked) html += '<div class="meta-btn-row">' + btn('COMPRAR PACOTE DE APARÊNCIAS', 'buy', 'data-product="cosmetics_pack"', 'btn small primary', typeof CasteloStore === 'undefined' || !CasteloStore.hasStoreSupport()) + '</div>';
    return html;
  }

  function renderQuestsTab() {
    const notifOn = !!(META.notifications && META.notifications.enabled);
    const notifSupported = typeof CasteloNotify !== 'undefined' && CasteloNotify.isSupported();
    let html = '<div class="meta-card"><div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.scroll) + '</span><div><div class="meta-card-title">MISSÕES DIÁRIAS</div><div class="meta-card-desc">As missões são concluídas sozinhas enquanto você joga; a recompensa é entregue automaticamente. Reiniciam todo dia.</div></div></div></div>';
    html += '<div class="meta-quest-list">';
    for (const q of QUESTS) {
      const value = Math.min(q.target, Math.max(0, Number(META.quests[q.key]) || 0));
      const claimed = !!META.quests.claimed[q.key];
      const pct = Math.min(100, Math.round(value / q.target * 100));
      html += '<div class="meta-quest' + (claimed ? ' done' : '') + '">' +
        '<div class="meta-quest-head"><b>' + esc(q.title) + '</b><span class="meta-quest-reward"><span class="meta-quest-reward-icon">' + iconMarkup(questRewardIcon(q.reward)) + '</span><span class="meta-tag' + (claimed ? ' ok' : '') + '">' + (claimed ? 'CONCLUÍDA' : esc(q.rewardLabel)) + '</span></span></div>' +
        '<div class="meta-quest-desc">' + esc(q.desc) + '</div>' +
        '<div class="meta-progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="meta-quest-progress">' + value + ' / ' + q.target + '</div>' +
      '</div>';
    }
    html += '</div>';
    html += '<div class="meta-card"><div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.bell) + '</span><div><div class="meta-card-title">NOTIFICAÇÕES LOCAIS</div><div class="meta-card-desc">Receba um lembrete diário às 20h e um aviso quando o baú de ausência encher. ' + (notifSupported ? 'Permissão e agendamento ficam no aparelho.' : 'Disponível apenas no app Android (Play Store).') + '</div></div></div>' +
      '<div class="meta-btn-row">' +
        '<button type="button" class="btn small ' + (notifOn ? 'primary' : 'ghost') + '" data-meta-action="notif-toggle"' + (notifBusy ? ' disabled' : '') + '>' + (notifOn ? 'NOTIFICAÇÕES: LIGADAS' : 'NOTIFICAÇÕES: DESLIGADAS') + '</button>' +
      '</div>' +
    '</div>';
    return html;
  }

  function renderPassTab() {
    const active = hasPass();
    const storeReady = typeof CasteloStore !== 'undefined' && CasteloStore.hasStoreSupport();
    const removeAds = !!(META.entitlements && META.entitlements.removeAds);
    let html = '<div class="meta-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.sun) + '</span><div>' +
        '<div class="meta-card-title">PASSE DO VIAJANTE (30 DIAS)</div>' +
        '<div class="meta-card-desc">Compra única de 30 dias (não renova sozinha). Pode ser comprado novamente para adicionar mais 30 dias.</div>' +
      '</div></div>' +
      '<div class="meta-pills"><span class="meta-pill">' + (active ? 'Ativo · ' + passDaysLeft() + ' dias restantes' : 'Inativo') + '</span>' + (removeAds ? '<span class="meta-pill">Remover Anúncios: adquirido</span>' : '') + '</div>' +
      '<ul class="meta-benefits">' +
        '<li><span class="meta-benefit-icon">' + iconMarkup(META_ART.shield) + '</span>Sem anúncios interstitial entre estágios</li>' +
        '<li><span class="meta-benefit-icon">' + iconMarkup(META_ART.sun) + '</span>Recompensa diária de login dobrada automaticamente</li>' +
        '<li><span class="meta-benefit-icon">' + iconMarkup(META_ART.chest) + '</span>+1 baú grátis por dia (2 grátis no total)</li>' +
        '<li><span class="meta-benefit-icon">' + iconMarkup(META_ART.elixir) + '</span>1 Bênção do Ourives grátis por dia</li>' +
      '</ul>' +
      '<div class="meta-btn-row"><button type="button" class="btn small primary" data-meta-action="pass-buy"' + (storeReady ? '' : ' disabled') + '>' + (active ? 'ADICIONAR +30 DIAS' : 'COMPRAR PASSE · 30 DIAS') + '</button></div>' +
    '</div>';
    html += '<div class="meta-card">' +
      '<div class="meta-card-head"><span class="meta-card-icon">' + iconMarkup(META_ART.shield) + '</span><div>' +
        '<div class="meta-card-title">REMOVER ANÚNCIOS</div>' +
        '<div class="meta-card-desc">Remove os anúncios interstitial entre estágios. Os anúncios recompensados (baús extras, dobrar ouro, bênção, tentativa grátis) continuam opcionais.</div>' +
      '</div></div>' +
      '<div class="meta-btn-row">' + (removeAds ? '<span class="meta-tag ok">Já adquirido</span>' : '<button type="button" class="btn small primary" data-meta-action="buy" data-product="remove_ads"' + (storeReady ? '' : ' disabled') + '>COMPRAR REMOVER ANÚNCIOS</button>') + '</div>' +
    '</div>';
    return html;
  }

  function renderMeta() {
    const modal = document.getElementById('modal-meta');
    if (!modal) return;
    const body = document.getElementById('meta-body');
    const tabs = document.getElementById('meta-tabs');
    if (tabs) tabs.innerHTML = tabButton('rewards', 'RECOMPENSAS') + tabButton('shop', 'LOJA') + tabButton('cosmetics', 'APARÊNCIAS') + tabButton('quests', 'MISSÕES') + tabButton('pass', 'PASSE');
    if (!body) return;
    let html = '';
    if (metaTab === 'shop') html = renderShopTab();
    else if (metaTab === 'cosmetics') html = renderCosmeticsTab();
    else if (metaTab === 'quests') html = renderQuestsTab();
    else if (metaTab === 'pass') html = renderPassTab();
    else html = renderRewardsTab();
    body.innerHTML = '<div class="meta-page meta-page-' + esc(metaTab) + '">' + html + '</div>';
  }
  function refreshMeta() {
    if (metaOpen) renderMeta();
    updateBadge();
  }
  function updateBadge() {
    const badge = byId('rewards-badge');
    if (!badge) return;
    try {
      ensureFresh();
      const lim = chestLimits();
      const loginReady = META.login.lastClaimDate !== todayKey();
      const show = lim.freeLeft > 0 || loginReady || Number(META.offline.pendingGold) > 0;
      badge.classList.toggle('hidden', !show);
    } catch (e) { /* ignora */ }
  }
  function openMeta(tab) {
    if (typeof CARD_PICK !== 'undefined' && CARD_PICK) return;
    if (metaOpen) {
      if (tab) { metaTab = tab; renderMeta(); }
      return;
    }
    if (typeof UI_PANEL !== 'undefined' && UI_PANEL && typeof closePanel === 'function') {
      try { closePanel(); } catch (e) { /* ignora */ }
    }
    const modal = document.getElementById('modal-meta');
    if (!modal) return;
    ensureFresh();
    metaOpen = true;
    const inGame = typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE && typeof UI_SCREEN !== 'undefined' && UI_SCREEN === 'game';
    metaReturnGame = inGame;
    if (inGame) {
      try { if (typeof mode !== 'undefined') mode = 'menu'; } catch (e) { /* ignora */ }
      if (typeof clearPressed === 'function') clearPressed();
      if (typeof clearManualAbilityBuffer === 'function') clearManualAbilityBuffer();
    }
    metaTab = tab || metaTab || 'rewards';
    modal.classList.remove('hidden');
    document.body.classList.add('panel-open');
    renderMeta();
    const closeBtn = document.getElementById('meta-close');
    if (closeBtn) {
      requestAnimationFrame(() => {
        if (!metaOpen) return;
        try { closeBtn.focus({ preventScroll: true }); } catch (e) { try { closeBtn.focus(); } catch (e2) { /* ignora */ } }
      });
    }
    if (typeof CasteloStore !== 'undefined' && CasteloStore.init) {
      CasteloStore.init().then(() => { if (metaOpen) renderMeta(); }).catch(() => {});
    }
  }
  function closeMeta() {
    if (!metaOpen) return;
    metaOpen = false;
    const modal = document.getElementById('modal-meta');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('panel-open');
    const ret = metaReturnGame;
    metaReturnGame = false;
    if (ret && typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE) {
      if (typeof resumeGame === 'function') resumeGame();
    }
    updateBadge();
  }

  async function handleMetaClick(e) {
    const tabBtn = e.target.closest('[data-meta-tab]');
    if (tabBtn) {
      metaTab = tabBtn.dataset.metaTab || 'rewards';
      renderMeta();
      const bodyEl = byId('meta-body');
      if (bodyEl) bodyEl.scrollTop = 0;
      return;
    }
    const el = e.target.closest('[data-meta-action]');
    if (!el) return;
    const action = el.dataset.metaAction;
    if (action === 'close') { closeMeta(); return; }
    try {
      if (action === 'chest-free') { openChest('free'); renderMeta(); }
      else if (action === 'chest-ad') { await openAdChest(); renderMeta(); }
      else if (action === 'login-claim') { claimDailyLogin(); renderMeta(); }
      else if (action === 'login-double') { await doubleDailyLogin(); renderMeta(); }
      else if (action === 'blessing-ad') { await activateBlessingWithAd(); renderMeta(); }
      else if (action === 'blessing-pass') { activateBlessingWithPass(); renderMeta(); }
      else if (action === 'offline-claim') { claimOfflineChest(false); renderMeta(); }
      else if (action === 'offline-double') { await claimOfflineWithAd(); renderMeta(); }
      else if (action === 'collection-claim') { claimCollectionMilestone(Number(el.dataset.count)); renderMeta(); }
      else if (action === 'buy') { await handleBuy(el.dataset.product); renderMeta(); }
      else if (action === 'restore') { await handleRestore(); renderMeta(); }
      else if (action === 'theme') { selectTheme(el.dataset.theme); renderMeta(); }
      else if (action === 'unlock-hero') { unlockHeroWithToken(el.dataset.hero); renderMeta(); }
      else if (action === 'notif-toggle') { await toggleNotifications(); renderMeta(); }
      else if (action === 'pass-buy') { await handleBuy('pass_30d'); renderMeta(); }
    } catch (err) {
      console.warn('Meta: falha na ação', action, err);
      renderMeta();
    }
  }

  /* ---------- tick / badges / HUD ---------- */
  function tick(now) {
    if (now - lastTickAt < 500) return;
    lastTickAt = now;
    try {
      ensureFresh();
      const b = byId('side-blessing');
      if (b) {
        const active = blessingActive();
        const txt = active ? fmtTime(blessingRemainingSec()) : '—';
        if (b.textContent !== txt) b.textContent = txt;
      }
      const ev = byId('side-event');
      if (ev) {
        const label = currentEventLabel();
        if (ev.textContent !== label) ev.textContent = label;
      }
      if (lastTheme.value !== (META.cosmetics && META.cosmetics.theme)) applyTheme();
      const bless = blessingActive();
      if (lastBlessingActive === null) lastBlessingActive = bless;
      if (metaOpen && bless !== lastBlessingActive) { lastBlessingActive = bless; renderMeta(); }
      else if (metaOpen) {
        const timer = document.querySelector('[data-meta-blessing-timer]');
        if (timer) {
          const txt = bless ? fmtTime(blessingRemainingSec()) : 'Inativa';
          if (timer.textContent !== txt) timer.textContent = txt;
        }
      }
      updateBadge();
    } catch (e) { /* tick nunca deve quebrar o jogo */ }
  }

  function onRunStart() {
    try {
      ensureFresh();
      applyTheme();
      const today = todayKey();
      if (META.eventNotifiedDate !== today) {
        META.eventNotifiedDate = today;
        const ev = currentEvent();
        if (ev) setTimeout(() => { try { showToast('Evento do dia: ' + ev.label, ev.desc, 'star', 'rare'); } catch (e) {} }, 1900);
        saveGame();
      }
      preloadInterstitial();
      updateBadge();
    } catch (e) { /* ignora */ }
  }

  /* ---------- init ---------- */
  function initMeta() {
    ensureFresh();
    applyTheme();
    // Oferta de estágio antiga (ex.: reload durante a pausa) não pode travar o jogo.
    if (META.stageReward && !META.stageReward.decided && Date.now() - Number(META.stageReward.at) > STAGE_OFFER_MS) {
      META.stageReward.decided = true;
    }
    computeOfflineOnLoad();
    if (typeof CasteloStore !== 'undefined') {
      CasteloStore.onDelivered = (productId, tx) => deliverProduct(productId, tx);
      CasteloStore.onOwnedSync = (owned) => onOwnedSync(owned);
      if (typeof CasteloStore.onChange === 'function') CasteloStore.onChange(() => { if (metaOpen) renderMeta(); });
    }
    const modal = document.getElementById('modal-meta');
    if (modal) modal.addEventListener('click', handleMetaClick);
    const menuBtn = document.getElementById('menu-rewards');
    if (menuBtn) menuBtn.addEventListener('click', () => openMeta('rewards'));
    const topBtn = document.getElementById('btn-rewards');
    if (topBtn) topBtn.addEventListener('click', () => openMeta('rewards'));
    const close1 = document.getElementById('meta-close');
    const close2 = document.getElementById('meta-close-2');
    if (close1) close1.addEventListener('click', closeMeta);
    if (close2) close2.addEventListener('click', closeMeta);
    document.addEventListener('keydown', (e) => {
      if (!metaOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMeta();
      }
    }, true);
    document.addEventListener('click', (e) => {
      const dbl = e.target.closest('[data-meta-stage-double]');
      if (dbl) { watchStageDoubleAd(); return; }
      const cont = e.target.closest('[data-meta-stage-continue]');
      if (cont) { continueAfterStageOffer(); return; }
    });
    document.addEventListener('visibilitychange', () => {
      if (!META.notifications || !META.notifications.enabled) return;
      if (typeof CasteloNotify === 'undefined' || !CasteloNotify.isSupported()) return;
      if (document.hidden) CasteloNotify.scheduleOfflineReminder().catch(() => {});
      else CasteloNotify.cancelOfflineReminder().catch(() => {});
    });
    if (META.notifications.enabled && typeof CasteloNotify !== 'undefined' && CasteloNotify.isSupported()) {
      setTimeout(() => { CasteloNotify.setEnabled(true).catch(() => {}); }, 1200);
    }
    setTimeout(preloadInterstitial, 1500);
    setTimeout(warmMetaImages, 360);
    updateBadge();
    // Atualiza o HUD lateral imediatamente (evento/bênção).
    tick(performance.now() + 500);
  }

  window.CasteloMeta = {
    open: openMeta,
    close: closeMeta,
    refresh: refreshMeta,
    tick,
    goldMultiplier,
    damageMultiplier,
    dropMultiplier,
    currentEventLabel,
    hasPass,
    passDaysLeft,
    stageRewardBlocks,
    stageOfferUi,
    onStageReward,
    onMonsterKilled,
    onMarketVisit,
    onRunStart,
    onCardPickClosed,
    canRerollCards,
    watchCardRerollAd,
    maybeShowInterstitial,
    interstitialAllowed,
    getState: () => ({
      metaOpen, metaTab,
      chest: chestLimits(),
      blessingActive: blessingActive(),
      blessingLeft: blessingRemainingSec(),
      hasPass: hasPass(),
      found: collectionFoundCount(),
      lockedHeroes: CHARS.filter((c) => !charOwned(c.id)).length,
      storeSupport: typeof CasteloStore !== 'undefined' && CasteloStore.hasStoreSupport(),
      adsSupport: hasRewarded(),
      event: currentEventLabel()
    })
  };
  initMeta();
})();
