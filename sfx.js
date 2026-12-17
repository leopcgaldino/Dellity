'use strict';

/* =========================================================================
   EFEITOS SONOROS — PUNCH90 SFX Library (Nancy Sadkov)
   Impactos, whooshes, magias, chefes, eventos de cenário e itens.
   Toca no mesmo frame em que o dano é aplicado; usa Web Audio para latência
   baixa, com pré-carga, variação de tom/volume, pan pelo eixo X e limite de
   vozes para não estourar em ondas cheias.
   ========================================================================= */
(function () {
  // S(names) usa a nomenclatura plana copiada para sfx/ (…_01.ogg, …_02.ogg).
  const S = (prefix, base, count) => Array.from({ length: count }, (_, i) =>
    `sfx/${prefix}${base}_${String(i + 1).padStart(2, '0')}.ogg`);

  const LIB = {
    // Combate corpo a corpo
    hitLight: S('combat_', 'punch_light', 2),
    hitHeavy: S('combat_', 'punch_heavy', 2),
    hitBlade: S('combat_', 'sword_flesh', 2),
    hitKatana: S('combat_', 'katana_cut', 2),
    hitAxe: S('combat_', 'axe_hit', 2),
    hitMace: S('combat_', 'mace_hit', 2),
    hitSpear: S('combat_', 'spear_hit', 2),
    hitArrow: S('combat_', 'arrow_flesh', 2),
    hitStaff: S('combat_', 'staff_hit', 2),
    block: S('combat_', 'shield_block', 2),
    whooshLight: S('combat_', 'fist_whoosh', 2),
    whooshBlade: S('combat_', 'sword_whoosh', 2),
    whooshHeavy: S('combat_', 'warhammer_whoosh', 2),
    whooshStaff: S('combat_', 'staff_whoosh', 2),
    bowRelease: S('combat_', 'bow_release', 2),
    parry: S('combat_', 'sword_parry', 1),
    stoneHit: S('combat_', 'sword_stone', 2),

    // Magias e habilidades
    castArcane: S('magic_', 'arcane_cast', 2),
    hitArcane: S('magic_', 'arcane_impact', 2),
    castFire: S('magic_', 'fireball_cast', 2),
    hitFire: S('magic_', 'fireball_impact', 2),
    castIce: S('magic_', 'ice_cast', 2),
    hitIce: S('magic_', 'ice_impact', 2),
    castLightning: S('magic_', 'lightning_cast', 2),
    hitLightning: S('magic_', 'lightning_strike', 2),
    castBlood: S('magic_', 'blood_cast', 2),
    hitBlood: S('magic_', 'blood_impact', 2),
    castPoison: S('magic_', 'poison_cast', 2),
    hitPoison: S('magic_', 'poison_impact', 2),
    castNature: S('magic_', 'nature_cast', 2),
    hitNature: S('magic_', 'nature_impact', 2),
    castWind: S('magic_', 'wind_cast', 2),
    hitWind: S('magic_', 'wind_impact', 2),
    castEarth: S('magic_', 'earth_cast', 2),
    hitEarth: S('magic_', 'earth_impact', 2),
    heal: S('magic_', 'heal', 2),
    buff: S('magic_', 'buff', 2),
    curse: S('magic_', 'curse', 2),
    portalOpen: S('magic_', 'portal_open', 1),
    portalClose: S('magic_', 'portal_close', 1),
    summon: S('magic_', 'summon', 2),
    tesla: S('magic_', 'tesla_zap', 2),
    barrier: S('magic_', 'barrier_up', 1),
    rune: S('magic_', 'rune_activate', 1),

    // Explosões e eventos de cenário
    explSmall: S('expl_', 'small', 1),
    explMedium: S('expl_', 'medium', 2),
    explLarge: S('expl_', 'large', 2),
    stomp: S('kaiju_', 'stomp', 2),
    bossRoar: S('kaiju_', 'classic_roar', 1),
    demonRoar: S('creature_', 'demon_roar', 1),
    dragonRoar: S('creature_', 'dragon_roar', 2),
    dragonBreath: S('creature_', 'dragon_breath', 1),
    bossDeath: S('kaiju_', 'classic_death', 1),
    dragonDeath: S('creature_', 'dragon_death', 1),

    // Criaturas: ataques e mortes por família
    slimeAttack: S('creature_', 'slime_attack', 1),
    skeletonAttack: S('creature_', 'skeleton_attack', 1),
    zombieAttack: S('creature_', 'zombie_attack', 1),
    demonAttack: S('creature_', 'demon_attack', 1),
    goblinAttack: S('creature_', 'goblin_attack', 1),
    spiderAttack: S('creature_', 'spider_attack', 1),
    ghostAttack: S('creature_', 'ghost_attack', 1),
    wolfAttack: S('creature_', 'werewolf_attack', 1),
    treantAttack: S('creature_', 'treant_attack', 1),
    ogreAttack: S('creature_', 'ogre_attack', 1),
    giantAttack: S('creature_', 'giant_attack', 1),
    slimeDeath: S('creature_', 'slime_death', 1),
    skeletonDeath: S('creature_', 'skeleton_death', 1),
    zombieDeath: S('creature_', 'zombie_death', 1),
    demonDeath: S('creature_', 'demon_death', 1),
    goblinDeath: S('creature_', 'goblin_death', 1),
    spiderDeath: S('creature_', 'spider_death', 1),
    ghostDeath: S('creature_', 'ghost_death', 1),
    wolfDeath: S('creature_', 'werewolf_death', 1),
    treantDeath: S('creature_', 'treant_death', 1),
    ogreDeath: S('creature_', 'ogre_death', 1),

    // Itens e interface
    coin: S('item_', 'coin_pickup', 1),
    itemDrop: S('item_', 'drop', 1),
    potion: S('item_', 'potion_drink', 1),
    equip: S('item_', 'equip_weapon', 1),
    card: S('item_', 'page_turn', 1)
  };

  // Heróis: arma do golpe básico + elemento para magias/habilidades.
  const HERO = {
    crimson: { whoosh: 'whooshBlade', hit: 'hitBlade', element: 'blood' },
    huntress: { whoosh: 'whooshBlade', hit: 'hitBlade', element: 'arcane' },
    cyber: { whoosh: 'whooshBlade', hit: 'hitBlade', element: 'void' },
    santuario: { whoosh: 'whooshStaff', hit: 'hitStaff', element: 'holy' },
    orc: { whoosh: 'whooshHeavy', hit: 'hitAxe', element: 'earth' },
    inquisidor: { whoosh: 'whooshHeavy', hit: 'hitMace', element: 'holy' },
    magister: { whoosh: 'whooshStaff', hit: 'hitStaff', element: 'lightning' },
    hierofante: { whoosh: 'whooshStaff', hit: 'hitStaff', element: 'void' },
    guardiao: { whoosh: 'whooshStaff', hit: 'hitStaff', element: 'earth' },
    necromante: { whoosh: 'whooshStaff', hit: 'hitStaff', element: 'void' },
    samurai: { whoosh: 'whooshBlade', hit: 'hitKatana', element: 'blood' },
    relampago: { whoosh: 'whooshBlade', hit: 'hitKatana', element: 'lightning' },
    sombrio: { whoosh: 'whooshBlade', hit: 'hitKatana', element: 'blood' },
    walker: { whoosh: 'whooshHeavy', hit: 'hitMace', element: 'tesla' },
    drone: { whoosh: 'whooshLight', hit: 'hitLight', element: 'tesla' },
    glacierbreaker: { whoosh: 'whooshHeavy', hit: 'hitAxe', element: 'ice' },
    silverstorm: { whoosh: 'whooshHeavy', hit: 'hitAxe', element: 'ice' },
    chieftain: { whoosh: 'whooshHeavy', hit: 'hitAxe', element: 'ice' },
    elvenbow: { whoosh: 'bowRelease', hit: 'hitArrow', element: 'nature' },
    silverveil: { whoosh: 'bowRelease', hit: 'hitArrow', element: 'ice' },
    __default: { whoosh: 'whooshLight', hit: 'hitLight', element: 'physical' }
  };

  const ELEMENTS = {
    fire: { cast: 'castFire', hit: 'hitFire' },
    ice: { cast: 'castIce', hit: 'hitIce' },
    lightning: { cast: 'castLightning', hit: 'hitLightning' },
    blood: { cast: 'castBlood', hit: 'hitBlood' },
    poison: { cast: 'castPoison', hit: 'hitPoison' },
    nature: { cast: 'castNature', hit: 'hitNature' },
    wind: { cast: 'castWind', hit: 'hitWind' },
    earth: { cast: 'castEarth', hit: 'hitEarth' },
    void: { cast: 'castArcane', hit: 'hitArcane' },
    arcane: { cast: 'castArcane', hit: 'hitArcane' },
    tesla: { cast: 'tesla', hit: 'hitLightning' },
    holy: { cast: 'heal', hit: 'hitArcane' },
    arrow: { cast: 'bowRelease', hit: 'hitArrow' },
    physical: { cast: 'whooshHeavy', hit: 'hitHeavy' }
  };

  const BOSS_ELEMENT = {
    0: 'poison', 1: 'void', 2: 'blood', 3: 'blood',
    4: 'poison', 5: 'earth', 6: 'blood', 7: 'ice', 8: 'earth',
    9: 'earth', 10: 'poison'
  };

  const FAMILY_ATTACK = {
    slime: 'slimeAttack', skeleton: 'skeletonAttack', zombie: 'zombieAttack',
    demon: 'demonAttack', goblin: 'goblinAttack', spider: 'spiderAttack',
    ghost: 'ghostAttack', wolf: 'wolfAttack', treant: 'treantAttack',
    ogre: 'ogreAttack', giant: 'giantAttack'
  };
  const FAMILY_DEATH = {
    slime: 'slimeDeath', skeleton: 'skeletonDeath', zombie: 'zombieDeath',
    demon: 'demonDeath', goblin: 'goblinDeath', spider: 'spiderDeath',
    ghost: 'ghostDeath', wolf: 'wolfDeath', treant: 'treantDeath',
    ogre: 'ogreDeath'
  };

  // Impactos e whooshes mais usados ficam prontos primeiro.
  const CORE_KEYS = new Set([
    'hitLight', 'hitHeavy', 'hitBlade', 'hitKatana', 'hitAxe', 'hitMace',
    'hitStaff', 'hitArrow', 'whooshLight', 'whooshBlade', 'whooshHeavy',
    'whooshStaff', 'bowRelease', 'castArcane', 'hitArcane', 'castFire',
    'hitFire', 'castIce', 'hitIce', 'castLightning', 'hitLightning',
    'castBlood', 'hitBlood', 'castPoison', 'hitPoison', 'castNature',
    'hitNature', 'castEarth', 'hitEarth', 'stomp', 'explMedium', 'heal',
    'buff', 'block'
  ]);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function hero(id) { return HERO[id] || HERO.__default; }

  function familyOf(m) {
    const key = String((m && (m.key || (m.def && m.def.key))) || '').toLowerCase();
    // Horror e treant vêm antes de "fungal": fungal_horror é árvore, não cogumelo.
    if (/treant|horror/.test(key)) return 'treant';
    if (/fungal|mawcap|bloodstalker|deathcap|lanterncap|ironcap|spore/.test(key)) return 'slime';
    if (/skeleton|bones|crypt_guard|crypt_sentinel/.test(key)) return 'skeleton';
    if (/demon|void/.test(key)) return 'demon';
    if (/boar/.test(key)) return 'wolf';
    if (/bear|ogre|stonehide/.test(key)) return 'ogre';
    if (/wolf/.test(key)) return 'wolf';
    if (/sacred|corrupted/.test(key)) return 'wolf';
    if (/zombie|corpse|crypt/.test(key)) return 'zombie';
    if (/ghost|wraith/.test(key)) return 'ghost';
    if (/goblin/.test(key)) return 'goblin';
    if (/spider/.test(key)) return 'spider';
    if (/giant/.test(key)) return 'giant';
    return 'slime';
  }

  function detectElement(text, fallback = 'physical') {
    const s = String(text || '').toLowerCase();
    if (/flecha|arrow|perfurante|disparo|tiro/.test(s)) return 'arrow';
    if (/veneno|poison|acid|acido|ácido|ácida|acida|toxin|tóxic|toxic|corrosiv|névoa|nevoa|esporo|escorpi|gosma/.test(s)) return 'poison';
    // \bice\b evita casar "foice" e "vórtice" com gelo.
    if (/gelo|geada|geleira|glacial|frost|\bice\b|cryo|zero|nevasca|blizzard|inverno/.test(s)) return 'ice';
    // Sangue antes de tempestade/lightning: "Tempestade de Sangue" toca sangue.
    if (/sangue|blood|sanguin|sangr|hemo|bleed|gore|sacrific|sacrifício|gotej|mordida|bite/.test(s)) return 'blood';
    if (/raio|relampago|relâmpago|trovao|trovão|lightning|thunder|storm|tempestade|eletric|elétric|volt|descarga/.test(s)) return 'lightning';
    if (/fogo|fire|chama|flame|igne|magma|meteoro|meteor|inferno|burn|pyro|ember/.test(s)) return 'fire';
    if (/natureza|nature|folha|leaf|vinha|vine|espinho|thorn|raiz|lobo|wolf|juramento|oath|fera|beast|casulo|pegajos/.test(s)) return 'nature';
    if (/vento|wind|vortice|vórtice|redemoinho|whirl|passo|dash/.test(s)) return 'wind';
    if (/sagrado|holy|santo|santa|cura|heal|regen|bencao|bênção|divino|barreira|barrier|guarda|egide|égide|halo|zelo|santuario|santuário/.test(s)) return 'holy';
    if (/terra|earth|pedra|stone|cristal|crystal|estaca|rocha|quake|terremoto|pilar|sismic|sísmica|sismica|martel|pisao|pisão|pisada/.test(s)) return 'earth';
    if (/vazio|void|abismo|abyss|arcano|arcane|sombra|shadow|trevas|dark|necro|alma|soul|maldicao|maldição|maldit|curse|portal|invoca|summon|rift|fenda|hierofante|necromante/.test(s)) return 'void';
    if (/corte|slash|lamina|lâmina|espada|sword|katana|machado|axe|martelo|hammer|mace|lanca|lança|spear|cajado|staff|punho|punhada|punch|chute|kick/.test(s)) return 'physical';
    return fallback;
  }

  function abilityText(ab) {
    if (!ab) return '';
    const eff = ab.eff || {};
    return [ab.nome, ab.name, ab.sub, ab.info, ab.tag, ab.fx, eff.label].filter(Boolean).join(' ');
  }

  // Elemento das habilidades de chefe. Usa o nome e, se o texto não bastar,
  // o efeito da habilidade (sangramento, queimadura, veneno etc.).
  function skillElement(id) {
    const sk = typeof SKILL_DEFS !== 'undefined' ? SKILL_DEFS[id] : null;
    // O efeito (ex.: bleed, burn) fica só como fallback para não sobrepor o nome.
    const el = detectElement(`${id} ${sk ? sk.name : ''}`, '');
    if (el) return el;
    const eff = sk && sk.eff;
    if (eff === 'bleed') return 'blood';
    if (eff === 'burn') return 'fire';
    if (eff === 'poison') return 'poison';
    if (eff === 'slow') return 'ice';
    if (eff === 'weak') return 'void';
    return 'void';
  }

  const SFX = {
    ctx: null,
    master: null,
    comp: null,
    buffers: new Map(),
    pending: new Map(),
    failed: new Set(),
    enabled: true,
    unlocked: false,
    preloadStarted: false,
    voices: 0,
    last: new Map(),
    log: [],
    _noise: null,

    init() {
      this.enabled = typeof OPTIONS !== 'undefined' ? OPTIONS.sfx !== false : true;
      const unlock = () => this.unlock();
      document.addEventListener('pointerdown', unlock, { once: true, passive: true });
      document.addEventListener('keydown', unlock, { once: true });
      document.addEventListener('touchstart', unlock, { once: true, passive: true });
    },

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); }
      catch (e) { try { this.ctx = new AC(); } catch (e2) { return; } }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.62 : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 8;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.comp = comp;
      this.unlocked = true;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.enabled) this.preload();
    },

    setEnabled(on) {
      this.enabled = on !== false;
      if (this.master) this.master.gain.value = this.enabled ? 0.62 : 0;
      if (!this.enabled) return;
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.unlocked) this.preload();
    },

    preload() {
      if (!this.unlocked || !this.enabled || !this.ctx || this.preloadStarted) return;
      this.preloadStarted = true;
      const core = [];
      const rest = [];
      const seen = new Set();
      for (const [key, list] of Object.entries(LIB)) {
        for (const url of list) {
          if (seen.has(url)) continue;
          seen.add(url);
          (CORE_KEYS.has(key) ? core : rest).push(url);
        }
      }
      const urls = core.concat(rest);
      let next = 0;
      const worker = async () => {
        while (next < urls.length) {
          const url = urls[next++];
          await this.load(url);
        }
      };
      for (let i = 0; i < 4; i++) worker();
    },

    async load(url) {
      if (!this.ctx || this.buffers.has(url) || this.failed.has(url)) return;
      if (this.pending.has(url)) return this.pending.get(url);
      const job = (async () => {
        try {
          const res = await fetch(url, { cache: 'force-cache' });
          if (!res.ok) throw new Error(String(res.status));
          const data = await res.arrayBuffer();
          const buffer = await new Promise((resolve, reject) => {
            const maybe = this.ctx.decodeAudioData(data, resolve, reject);
            if (maybe && maybe.then) maybe.then(resolve, reject);
          });
          if (buffer) this.buffers.set(url, buffer);
        } catch (e) {
          this.failed.add(url);
        } finally {
          this.pending.delete(url);
        }
      })();
      this.pending.set(url, job);
      return job;
    },

    panFor(x) {
      if (x === undefined || x === null) return 0;
      const w = typeof W !== 'undefined' && W ? W : 320;
      return clamp((x / w * 2 - 1) * 0.7, -1, 1);
    },

    play(key, opts = {}) {
      if (!this.enabled || !this.unlocked || !this.ctx) return false;
      const lib = LIB[key];
      if (!lib || !lib.length) return false;
      const t = nowMs();
      const throttle = opts.throttle === undefined ? 28 : opts.throttle;
      const last = this.last.get(key) || 0;
      if (throttle > 0 && t - last < throttle) return false;
      const maxVoices = opts.maxVoices === undefined ? 18 : opts.maxVoices;
      if (this.voices >= maxVoices) return false;
      this.last.set(key, t);
      const url = lib[(Math.random() * lib.length) | 0];
      if (this.log.length > 90) this.log.shift();
      this.log.push({ key, url, t: Math.round(t) });
      const buffer = this.buffers.get(url);
      if (!buffer) {
        this.load(url);
        if (opts.fallback !== false) this.fallback(key, opts);
        return false;
      }
      this.startBuffer(buffer, opts);
      return true;
    },

    startBuffer(buffer, opts = {}) {
      const ctx = this.ctx;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = (opts.rate === undefined ? 1 : opts.rate) * (0.97 + Math.random() * 0.06);
      const gain = ctx.createGain();
      const base = opts.volume === undefined ? 0.5 : opts.volume;
      gain.gain.value = Math.max(0, base * (0.9 + Math.random() * 0.2));
      let tail = gain;
      if (ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = opts.pan === undefined ? this.panFor(opts.x) : clamp(opts.pan, -1, 1);
        gain.connect(pan);
        tail = pan;
      }
      src.connect(gain);
      tail.connect(this.master);
      this.voices++;
      src.onended = () => {
        this.voices = Math.max(0, this.voices - 1);
        try { src.disconnect(); gain.disconnect(); if (tail !== gain) tail.disconnect(); } catch (e) { /* já desconectado */ }
      };
      try { src.start(0); } catch (e) { this.voices = Math.max(0, this.voices - 1); }
    },

    noiseBuffer() {
      if (this._noise) return this._noise;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * 0.28));
      const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      this._noise = b;
      return b;
    },

    // Reserva procedural: se um OGG ainda não decodificou, o golpe não fica mudo.
    fallback(key, opts = {}) {
      if (!this.ctx || !this.master) return;
      const k = String(key).toLowerCase();
      const magic = /cast|magic|fire|ice|light|blood|poison|nature|wind|earth|heal|buff|curse|arcane|tesla|rune|portal|summon|barrier/.test(k);
      const heavy = /heavy|stomp|expl|boss|giant|dragon|death/.test(k);
      const t = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      const vol = (opts.volume === undefined ? 0.2 : Math.min(0.25, opts.volume * 0.45));
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (heavy ? 0.32 : 0.18));
      gain.connect(this.master);
      const osc = this.ctx.createOscillator();
      osc.type = magic ? 'sawtooth' : 'triangle';
      const f0 = magic ? 520 : heavy ? 130 : 190;
      const f1 = magic ? 120 : heavy ? 42 : 85;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + (heavy ? 0.3 : 0.16));
      if (!magic) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer();
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = heavy ? 220 : 420;
        bp.Q.value = 0.8;
        const ng = this.ctx.createGain();
        ng.gain.value = heavy ? 0.5 : 0.32;
        noise.connect(bp); bp.connect(ng); ng.connect(gain);
        try { noise.start(0); } catch (e) { /* sem áudio */ }
      }
      osc.connect(gain);
      try { osc.start(0); osc.stop(t + (heavy ? 0.34 : 0.2)); } catch (e) { /* sem áudio */ }
    },

    // ---------- golpes básicos ----------
    basicSwing(heroId, type) {
      const h = hero(heroId);
      const heavy = type === 'air' || type === 'up';
      this.play(h.whoosh, { volume: heavy ? 0.4 : 0.3, rate: heavy ? 0.9 : 1, throttle: 20 });
    },

    heroImpact(heroId, ab, x, opts = {}) {
      if (ab) {
        this.abilityImpact(ab, heroId, x, opts);
        return;
      }
      const h = hero(heroId);
      this.play(h.hit, {
        x,
        volume: opts.heavy ? 0.68 : 0.55,
        rate: opts.heavy ? 0.9 : 1,
        throttle: 0,
        priority: 4
      });
      if (opts.heavy) this.play('hitHeavy', { x, volume: 0.22, throttle: 50 });
    },

    abilityImpact(ab, heroId, x, opts = {}) {
      const el = detectElement(abilityText(ab), hero(heroId).element);
      const hit = (ELEMENTS[el] || ELEMENTS.physical).hit;
      const heavy = !!(ab && ab.dice && ab.dice[0] * (ab.dice[1] + 1) >= 24);
      this.play(hit, { x, volume: heavy ? 0.68 : 0.55, rate: heavy ? 0.94 : 1, throttle: 0, priority: 4 });
      if (heavy) this.play('hitHeavy', { x, volume: 0.18, throttle: 50 });
    },

    abilityCast(ab, heroId) {
      if (!ab) return;
      const text = abilityText(ab);
      const el = detectElement(text, hero(heroId).element);
      const damaging = !!(ab.dice && ab.dice[0] > 0);
      const eff = ab.eff || {};
      if (!damaging && (eff.heal || eff.regen)) {
        this.play('heal', { volume: 0.42, throttle: 120 });
        return;
      }
      if (/portal|invoca|summon|lobo|wolf/.test(text.toLowerCase())) {
        this.play('summon', { volume: 0.4, throttle: 120 });
        this.play('portalOpen', { volume: 0.2, throttle: 200 });
        return;
      }
      if (/barreira|barrier|guarda|egide|égide/.test(text.toLowerCase())) {
        this.play('barrier', { volume: 0.38, throttle: 120 });
        return;
      }
      if (!damaging && (eff.dmg || eff.def || eff.agi || eff.essence || eff.cdCut || ab.taunt)) {
        this.play('buff', { volume: 0.4, throttle: 120 });
        this.play((ELEMENTS[el] || ELEMENTS.physical).cast, { volume: 0.15, throttle: 120 });
        return;
      }
      const castKey = el === 'holy' && damaging ? 'castArcane' : (ELEMENTS[el] || ELEMENTS.physical).cast;
      this.play(castKey, { volume: 0.42, rate: 0.98, priority: 3 });
      if (el === 'void' || el === 'blood') this.play('curse', { volume: 0.1, throttle: 100 });
      if (damaging && (eff.heal || eff.regen)) this.play('heal', { volume: 0.15, throttle: 100 });
    },

    // ---------- dano na equipe e nos monstros ----------
    teamHurt(amount) {
      const max = typeof TEAM_HP_MAX !== 'undefined' && TEAM_HP_MAX > 0 ? TEAM_HP_MAX : 1000;
      const v = 0.14 + Math.min(0.18, (Number(amount) || 1) / max * 1.8);
      this.play('hitHeavy', { volume: v, rate: 0.88, throttle: 110, priority: 1, maxVoices: 12 });
    },

    block(x) {
      this.play('block', { x, volume: 0.32, throttle: 80, priority: 3 });
    },

    enemyStrike(m, x) {
      const key = FAMILY_ATTACK[familyOf(m)] || 'hitHeavy';
      this.play(key, { x, volume: 0.16, rate: 1.03, throttle: 120, priority: 2, maxVoices: 12 });
    },

    enemyCharge(m) {
      const fam = familyOf(m);
      const heavy = fam === 'wolf' || fam === 'ogre' || fam === 'slime';
      this.play(heavy ? 'whooshHeavy' : 'whooshLight', {
        x: m ? m.x : undefined, volume: 0.34, rate: heavy ? 1.1 : 1.2, throttle: 60, priority: 3
      });
    },

    enemyExplode(m) {
      this.play('explMedium', {
        x: m ? m.x : undefined, volume: 0.36, rate: 1.04, throttle: 90, priority: 4
      });
    },

    monsterDeath(m) {
      if (!m) return;
      if (m.boss) {
        this.play(m.sheet === 7 ? 'dragonDeath' : 'bossDeath', {
          x: m.x, volume: 0.62, throttle: 120, priority: 5
        });
        return;
      }
      const key = FAMILY_DEATH[familyOf(m)] || 'slimeDeath';
      this.play(key, { x: m.x, volume: 0.22, throttle: 70, priority: 2, maxVoices: 12 });
    },

    // ---------- chefes ----------
    bossBasic(m, x) {
      const el = BOSS_ELEMENT[m.sheet] || 'physical';
      this.play((ELEMENTS[el] || ELEMENTS.physical).hit, {
        x, volume: 0.58, rate: 0.9, priority: 5
      });
      if (m.sheet === 5 || m.sheet === 7 || m.sheet === 8 || m.sheet === 9) {
        this.play('stomp', { x, volume: 0.24, rate: 0.9, throttle: 70 });
      }
    },

    bossRoar(m) {
      const dragon = m && (m.sheet === 2 || m.sheet === 7);
      const demon = m && (m.sheet === 3 || m.sheet === 4 || m.sheet === 10);
      this.play(dragon ? 'dragonRoar' : demon ? 'demonRoar' : 'bossRoar', {
        x: m ? m.x : undefined, volume: 0.46, throttle: 200, priority: 4
      });
    },

    skillText(id) {
      const sk = typeof SKILL_DEFS !== 'undefined' ? SKILL_DEFS[id] : null;
      return `${id} ${sk ? sk.name : ''} ${sk ? sk.eff : ''}`;
    },

    bossSkillCast(m, id) {
      const el = skillElement(id);
      this.play((ELEMENTS[el] || ELEMENTS.void).cast, {
        x: m ? m.x : undefined, volume: 0.42, rate: 0.96, throttle: 80, priority: 4
      });
      if (el === 'void' || el === 'poison' || el === 'blood') {
        this.play('curse', { volume: 0.1, throttle: 160 });
      }
    },

    bossSkillImpact(id, x) {
      const el = skillElement(id);
      this.play((ELEMENTS[el] || ELEMENTS.void).hit, {
        x, volume: 0.64, rate: 0.96, priority: 5
      });
      if (el === 'fire' || el === 'ice' || el === 'earth' || el === 'lightning') {
        this.play('explMedium', { x, volume: 0.16, throttle: 100 });
      }
    },

    bossAoeWarn(kind) {
      this.play(kind === 'medusa' ? 'castPoison' : 'castArcane', { volume: 0.4, throttle: 200 });
      this.play('bossRoar', { volume: 0.22, rate: 0.9, throttle: 300 });
    },

    bossAoeImpact(kind, x) {
      const el = kind === 'medusa' ? 'poison' : 'void';
      this.play((ELEMENTS[el] || ELEMENTS.void).hit, { x, volume: 0.66, priority: 5 });
      this.play('explMedium', { x, volume: 0.2, throttle: 80 });
    },

    // ---------- eventos de cenário ----------
    eventWarn(kind) {
      if (kind === 'dragon') {
        this.play('dragonRoar', { volume: 0.58, throttle: 300, priority: 5 });
        return;
      }
      if (kind === 'foot' || kind === 'fist') {
        this.play('bossRoar', { volume: 0.26, rate: 0.85, throttle: 300 });
        this.play('stomp', { volume: 0.18, rate: 0.8, throttle: 300 });
        return;
      }
      const map = { spike: 'castEarth', sword: 'castBlood', lightning: 'castLightning', eye: 'castArcane' };
      this.play(map[kind] || 'curse', { volume: 0.4, throttle: 200 });
    },

    eventImpact(kind, x, opts = {}) {
      const step = Math.max(1, Number(opts.step) || 1);
      const total = Math.max(step, Number(opts.total) || step);
      const ratio = total > 1 ? step / total : 1;
      const impact = opts.damage && opts.maxHp
        ? clamp(0.55 + (Number(opts.damage) / Number(opts.maxHp)) * 1.6, 0.55, 1.15)
        : 1;
      const map = {
        foot: 'stomp', fist: 'hitHeavy', spike: 'hitEarth', sword: 'hitBlade',
        lightning: 'hitLightning', eye: 'hitArcane', dragon: 'dragonBreath'
      };
      const volume = Math.min(0.96, (total === 1 ? 0.8 : 0.55 + ratio * 0.24) * impact);
      const rate = total === 1 ? 0.92 : 1.02 - ratio * 0.12;
      this.play(map[kind] || 'hitHeavy', { x, volume, rate, throttle: 15, priority: 5 });
      if (kind === 'foot' || kind === 'fist') {
        this.play('stomp', {
          x,
          volume: Math.min(0.5, (total === 1 ? 0.36 : 0.18 + ratio * 0.15) * impact),
          rate: 0.9,
          throttle: 30,
          priority: 5
        });
      }
      if (kind === 'eye' || kind === 'lightning') {
        this.play('explSmall', { x, volume: Math.min(0.25, (total === 1 ? 0.1 : 0.05 + ratio * 0.1) * impact), throttle: 40 });
      }
      if (kind === 'spike' || kind === 'sword') {
        this.play('hitHeavy', { x, volume: 0.12 + ratio * 0.08, throttle: 40 });
      }
      if (step >= total && total > 1) {
        this.play('explMedium', { x, volume: Math.min(0.32, 0.24 * impact), rate: 0.9, throttle: 80, priority: 4 });
        if (kind === 'dragon') this.play('explLarge', { x, volume: Math.min(0.24, 0.16 * impact), rate: 0.85, throttle: 100 });
      }
    },

    hazardImpact(kind, x) {
      const map = { meteor: 'hitFire', lightning: 'hitLightning', earth: 'hitEarth', rune: 'rune', fire: 'hitFire' };
      this.play(map[kind] || 'hitArcane', { x, volume: 0.5, throttle: 15, priority: 4 });
      if (kind === 'meteor' || kind === 'fire') this.play('explSmall', { x, volume: 0.22, throttle: 100 });
    },

    enemyShot(m) {
      this.play('castArcane', {
        x: m ? m.x : undefined, volume: 0.2, rate: 1.12, throttle: 140, priority: 2
      });
    },

    projectileHit(x) {
      this.play('hitArcane', { x, volume: 0.32, rate: 1.05, throttle: 60, priority: 3 });
    },

    // ---------- itens / progressão ----------
    coin() { this.play('coin', { volume: 0.16, throttle: 90, priority: 1 }); },
    item() { this.play('itemDrop', { volume: 0.2, throttle: 90, priority: 1 }); },
    potion() { this.play('potion', { volume: 0.24, throttle: 150, priority: 2 }); },
    equip() { this.play('equip', { volume: 0.26, throttle: 120, priority: 2 }); },
    card() { this.play('card', { volume: 0.26, throttle: 120, priority: 2 }); },
    levelUp() { this.play('buff', { volume: 0.35, throttle: 200, priority: 2 }); },

    stats() {
      return {
        buffers: this.buffers.size,
        pending: this.pending.size,
        failed: this.failed.size,
        voices: this.voices,
        unlocked: this.unlocked,
        context: this.ctx ? this.ctx.state : 'none'
      };
    }
  };

  window.SFX = SFX;
  SFX.init();
})();
