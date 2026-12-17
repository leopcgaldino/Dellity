'use strict';

/* =========================================================================
   INTERFACE DOM, TELAS, HUD, HABILIDADES, LOOT E LOOP PRINCIPAL
   ========================================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* utilidades de desenho que o código da cena ainda usa */
function rectPx(x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function borderPx(x, y, w, h, col) {
  rectPx(x, y, w, 1, col); rectPx(x, y + h - 1, w, 1, col);
  rectPx(x, y, 1, h, col); rectPx(x + w - 1, y, 1, h, col);
}
function wrapText(text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function releaseAll() { for (const k in keys) keys[k] = false; }
function clearPressed() {
  releaseAll();
  for (const k in pressed) delete pressed[k];
}

/* ---------- elementos ---------- */
const els = {
  topbar: $('#topbar'), gameLayout: $('#game-layout'), screenMenu: $('#screen-menu'), screenSelect: $('#screen-select'), screenMarket: $('#screen-market'),
  hudWave: $('#hud-wave'), hudWaveSub: $('#hud-wave-sub'), hudGold: $('#hud-gold'), bagBadge: $('#bag-badge'),
  btnMenu: $('#btn-menu'), btnCharacter: $('#btn-character'), btnBag: $('#btn-bag'), btnMarket: $('#btn-market'), btnCatalog: $('#btn-catalog'),
  btnStages: $('#btn-stages'), btnStagesSide: $('#btn-stages-side'), rightTime: $('#right-time'),
  partyList: $('#party-list'), sideGold: $('#side-gold'), sideWave: $('#side-wave'), sideEnemies: $('#side-enemies'),
  lifeLiquid: $('#life-liquid'), lifeText: $('#life-text'), essenceLiquid: $('#essence-liquid'), essenceText: $('#essence-text'),
  xpFill: $('#xp-fill'), xpText: $('#xp-text'), actionBar: $('#action-bar'),
  rightWave: $('#right-wave'), rightRemaining: $('#right-remaining'), rightRemainingLabel: $('#right-remaining-label'), waveProgress: $('#wave-progress-fill'),
  bossBars: $('#boss-bars'), stageNotice: $('#stage-notice'), quickBag: $('#quick-bag'), btnSpeed: $('#btn-speed'),
  lootChatList: $('#loot-chat-list'), lootChatDetail: $('#loot-chat-detail'), lootChatCount: $('#loot-chat-count'),
  menuContinue: $('#menu-continue'), menuPlay: $('#menu-play'), menuBosses: $('#menu-bosses'), menuEvents: $('#menu-events'), menuCatalog: $('#menu-catalog'), menuOptions: $('#menu-options'), menuCredits: $('#menu-credits'),
  marketCanvas: $('#market-canvas'), marketBack: $('#market-back'), marketGold: $('#market-gold'), marketShopGold: $('#market-shop-gold'),
  marketShop: $('#market-shop'), marketShopIcon: $('#market-shop-icon'),
  marketShopName: $('#market-shop-name'), marketShopRole: $('#market-shop-role'),
  marketShopLine: $('#market-shop-line'), marketShopList: $('#market-shop-list'),
  marketShopClose: $('#market-shop-close'),
  selectCanvas: $('#select-canvas'), selectName: $('#select-name'), selectClass: $('#select-class'), selectInfo: $('#select-info'),
  selectRoster: $('#select-roster'), teamCount: $('#team-count'), teamSlots: $('#team-slots'), selectAdd: $('#select-add'),
  selectStart: $('#select-start'), selectSheet: $('#select-sheet'), selectBack: $('#select-back'),
  panelCharacter: $('#panel-character'), panelBag: $('#panel-bag'), panelSkills: $('#panel-skills'), panelStages: $('#panel-stages'), panelCatalog: $('#panel-catalog'),
  stageList: $('#stage-list'), stageRecord: $('#stage-record'), stageNote: $('#stage-note'),
  catalogGrid: $('#catalog-grid'), catalogDetail: $('#catalog-detail'), catalogSearch: $('#catalog-search'), catalogFilters: $('#catalog-filters'),
  catalogFoundOnly: $('#catalog-found-only'), catalogProgress: $('#catalog-progress'), catalogProgressPct: $('#catalog-progress-pct'),
  catalogProgressFill: $('#catalog-progress-fill'), catalogEmpty: $('#catalog-empty'),
  modalOptions: $('#modal-options'), modalCredits: $('#modal-credits'), modalBosses: $('#modal-bosses'), modalEvents: $('#modal-events'), eventTestList: $('#event-test-list'),
  charPanelSub: $('#char-panel-sub'), charRoster: $('#char-roster'), dollLeft: $('#doll-left'), dollRight: $('#doll-right'), charAccessories: $('#char-accessories'),
  charPreview: $('#char-preview'), charName: $('#char-name'), charClass: $('#char-class'), charLevel: $('#char-level'),
  charXp: $('#char-xp'), charStats: $('#char-stats'), charAbilities: $('#char-abilities'), charLore: $('#char-lore'),
  charBagGrid: $('#char-bag-grid'),
  charAutoEquip: $('#char-auto-equip'), charAutoEquipAll: $('#char-auto-equip-all'),
  bagCap: $('#bag-cap'), bagGold: $('#bag-gold'), bagGold2: $('#bag-gold-2'), bagGrid: $('#bag-grid'), bagDetail: $('#bag-detail'),
  bagBody: $('.bag-body'), bagScrollHint: $('#bag-scroll-hint'),
  bagFilters: $('#bag-filters'), bagSort: $('#bag-sort'),
  bossPicker: $('#boss-picker'), bossClear: $('#boss-clear'),
  skillPoints: $('#skill-points'), skillRoster: $('#skill-roster'), skillTree: $('#skill-tree'), skillDetail: $('#skill-detail'),
  optionsList: $('#options-list'), tooltip: $('#tooltip'), toasts: $('#toasts'), btnOpenBag: $('#btn-open-bag')
};

/* ---------- estado da interface ---------- */
let UI_SCREEN = 'menu';       // menu | select | market | game
let UI_PANEL = null;          // character | bag | skills | stages | catalog | options | credits
let PAUSE_RETURN = 'menu';
let SELECT_RETURN = 'menu';
let SELECT_TEAM_BACKUP = null;   // equipe da jornada em andamento, para descartar edições feitas só na tela de seleção
let RUN_ACTIVE = false;
let BAG_FILTER = 'all';
let BAG_SELECTED = -1;
let CATALOG_FILTER = 'all';
let CATALOG_FOUND_ONLY = false;
let CATALOG_QUERY = '';
let CATALOG_SELECTED = null;
let CHAR_TAB = 'equipment';
let SKILL_SELECTED = null;
let SELECTED_SLOT = -1;   // vaga de equipe associada à ficha aberta (para heróis duplicados)
let LOOT_CHAT_SELECTED = null;
let LOOT_CHAT_SCROLL = 0;
let LOOT_CHAT_FRESH = 0;
let DRAG = null;
let LAST_TOAST_TIME = 0;
let ESSENCE_WARN_AT = 0;
const AD_RETRY = { busy: false, lastPreloadAt: 0 };
let actionBarChar = '';
let lastPartyAt = 0, lastQuickAt = 0, lastBossAt = 0, lastHudAt = 0, lastNoticeAt = 0;
let lastBossHtml = '', lastNoticeHtml = '';
const previewBoxes = new Map();
const TOASTS = [];
/* ---------- trilha sonora ---------- */
// Menu: funeral march · Castelo: batalha · Floresta/pântano: caçada · Chefes: valsa macabra.
const COMBAT_MUSIC_ORDER = ['auto', 'combat', 'forest', 'boss'];
const COMBAT_MUSIC_LABELS = { auto: 'AUTOMÁTICA', combat: 'BATALHA', forest: 'CAÇADA', boss: 'VALSA MACABRA' };
const COMBAT_MUSIC_DESCRIPTIONS = {
  auto: 'Escolhe pelo cenário e pelo chefe',
  combat: 'Tema principal de batalha',
  forest: 'Caçada, floresta e pântano',
  boss: 'Valsa macabra para chefes'
};
function trText(text) { return typeof window.tr === 'function' ? window.tr(text) : text; }
function combatMusicLabelFor(key) { return trText(COMBAT_MUSIC_LABELS[key] || COMBAT_MUSIC_LABELS.auto); }
function combatMusicLabel() {
  return combatMusicLabelFor(OPTIONS.combatMusic);
}
function musicVolumePct() {
  const value = Number(OPTIONS.musicVolume);
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 100;
}
function desiredMusic() {
  if (!RUN_ACTIVE || UI_SCREEN === 'menu' || UI_SCREEN === 'select' || UI_SCREEN === 'market' || TEAM_DOWN) return 'menu';
  const escolha = OPTIONS.combatMusic;
  // Escolha manual vale para qualquer combate, inclusive chefes.
  if (escolha === 'combat' || escolha === 'forest' || escolha === 'boss') return escolha;
  // Automática: chefes têm tema próprio e as ondas alternam batalha/caçada.
  if (MONSTERS.some((m) => m.boss && !m.dead)) return 'boss';
  // Pântano e vila puxam caçada; o castelo alterna batalha/caçada por onda.
  if (SCENE === 'ghost' || SCENE === 'village') return 'forest';
  return WAVE % 2 === 0 ? 'forest' : 'combat';
}
const Music = {
  baseVolume: 0.45,
  fadeDur: 1500,
  players: [],
  active: 1,
  currentKey: null,
  desiredKey: 'menu',
  previewKey: null,
  enabled: true,
  unlocked: false,
  fade: null,
  ext: 'mp3',
  init() {
    const probe = document.createElement('audio');
    this.ext = probe.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    for (let i = 0; i < 2; i++) {
      const a = new Audio();
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      this.players.push(a);
    }
    this.players[0].src = this.url('menu');
    this.players[0].load();
    // Combate e pre-carregado so depois do menu, fora do caminho da primeira pintura.
    setTimeout(() => this.preload('combat'), 3000);
    const unlock = () => this.unlock();
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('keydown', unlock, { once: true });
    setInterval(() => this.tick(), 100);
  },
  volumeLevel() {
    return this.baseVolume * (musicVolumePct() / 100);
  },
  preload(key) {
    if (!this.unlocked) return;
    const idx = this.active === 0 ? 1 : 0;
    const p = this.players[idx];
    const url = this.url(key);
    if (p.getAttribute('src') !== url) { p.src = url; p.load(); }
  },
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    setTimeout(() => this.preload('combat'), 400);
    this.tick();
  },
  url(key) { return 'audio/' + key + '.' + this.ext; },
  // Prévia explícita das faixas de combate nas Opções. Ela ignora a pausa do
  // menu e o volume reduzido dos painéis, mas usa o mesmo slider de volume.
  preview(key) {
    if (!['combat', 'forest', 'boss'].includes(key)) return false;
    this.unlock();
    this.previewKey = key;
    this.startTrack(key);
    this.tick();
    return true;
  },
  stopPreview() {
    if (!this.previewKey) return false;
    this.previewKey = null;
    this.tick();
    return true;
  },
  startTrack(key) {
    const previewing = !!this.previewKey;
    if (!this.unlocked || (!this.enabled && !previewing) || this.currentKey === key) return;
    const idx = this.active === 0 ? 1 : 0;
    const next = this.players[idx];
    const prev = this.players[this.active];
    const url = this.url(key);
    if (next.getAttribute('src') !== url) { next.src = url; next.load(); }
    try { next.currentTime = 0; } catch (e) { /* ainda carregando */ }
    next.volume = 0;
    const p = next.play();
    if (p && p.catch) p.catch(() => { /* autoplay bloqueado; tenta no próximo gesto */ });
    // Se já havia um fade em andamento, encerra o player antigo: sem isso ele
    // continuava tocando para sempre quando a faixa mudava duas vezes rápido.
    if (this.fade && this.fade.from && this.fade.from !== prev) {
      this.fade.from.pause();
      try { this.fade.from.currentTime = 0; } catch (e) { /* sem mídia */ }
      this.fade.from.volume = 0;
    }
    this.fade = { from: prev, fromVol: prev.volume, to: next, t: 0 };
    this.active = idx;
    this.currentKey = key;
  },
  tick() {
    this.enabled = !(typeof OPTIONS !== 'undefined' && OPTIONS.music === false);
    this.desiredKey = this.previewKey || desiredMusic();
    if (!this.unlocked) return;
    // Não troca de faixa com a escolha de carta aberta: baixar/decodificar
    // 3–4 MB de áudio no mesmo instante das cartas engasga no celular.
    if (typeof CARD_PICK !== 'undefined' && CARD_PICK && !this.previewKey) return;
    if (!this.enabled && !this.previewKey) {
      for (const p of this.players) {
        p.volume = Math.max(0, p.volume * 0.8);
        if (p.volume < 0.01) p.pause();
      }
      this.currentKey = null;
      this.fade = null;
      return;
    }
    if (this.currentKey !== this.desiredKey) this.startTrack(this.desiredKey);
    const duck = this.previewKey ? 1 : ((UI_SCREEN === 'game' && UI_PANEL) ? 0.35 : 1);
    const target = this.volumeLevel() * duck;
    if (this.fade) {
      this.fade.t += 100 / this.fadeDur;
      const k = Math.min(1, this.fade.t);
      this.fade.to.volume = target * k;
      this.fade.from.volume = this.fade.fromVol * (1 - k);
      if (k >= 1) {
        this.fade.from.pause();
        try { this.fade.from.currentTime = 0; } catch (e) { /* sem mídia */ }
        this.fade.from.volume = 0;
        this.fade = null;
      }
    } else {
      const p = this.players[this.active];
      if (p) p.volume += (target - p.volume) * 0.2;
      // Deixa a outra faixa de combate pronta durante a onda. Sem isso, a troca
      // de música no fim do estágio baixava 3–4 MB e podia engasgar o jogo.
      if (this.currentKey === 'combat' || this.currentKey === 'forest') {
        this.preload(this.currentKey === 'combat' ? 'forest' : 'combat');
      }
    }
  }
};

const DESC = {
  crimson: 'Assassino encapuzado. Cortes rápidos, dança de lâminas e um manto de sangue.',
  huntress: 'Duelista ciborgue com lâmina de plasma. Cortes rápidos de energia.',
  cyber: 'Assassino das ruas. Combo de adaga e quatro técnicas com VFX próprio.',
  santuario: 'Anjo do santuário. Cajado, batida de asas e halos de luz sagrada.',
  orc: 'Comandante orc. Golpe de machado, grito de guerra, presas da conquista, pele de ferro e segundo fôlego.',
  inquisidor: 'Cruzado de armadura pesada. Julga em área, ergue um santuário de ferro e abençoa o zelo da equipe.',
  magister: 'Mago da Academia de Raios. Descargas elétricas, atordoamento e um relé que acelera a recarga de todos.',
  hierofante: 'Hierofante do vazio. Dardos abissais, tríades umbrais e portais que devolvem essência à equipe.',
  guardiao: 'Sentinela de cristal. Cura, barreiras hexagonais, raio azure e feixe do santuário.',
  necromante: 'Arconte necromante do vazio. Lance perfurante, nova umbral, portal que invoca demônios e um eclipse que fortalece a equipe.',
  samurai: 'Anjo samurai caído. Cortes de katana em dash, chuva de sangue, selo vital e uma execução escarlate.',
  walker: 'Máquina de guerra quadrúpede. Pisão hidráulico, impacto sísmico e blindagem reativa.',
  drone: 'Drone de reconhecimento quadrúpede. Pulso óptico, sensores e domínio de vigilância.',
  glacierbreaker: 'Cavaleiro glacial. Ciclone de lâminas, martelo do inverno, bastião de rime e permafrost.',
  silverstorm: 'Defensora da tempestade. Lança de gelo, nevasca, tempestade glacial, cidadela e égide cristalina.',
  chieftain: 'Chefe de guerra boreal. Machado de cristal, decreto do inverno, guarda de ferro, lobo de gelo e a coroa eterna.',
  elvenbow: 'Batedora élfica. Flecha perfurante, passo do vento, vórtice de folhas e visão aguçada.',
  silverveil: 'Flecheira glacial. Flechas gélidas, rajadas, proteção e seiva do inverno.'
};
const DESC_EN = {
  crimson: 'Hooded assassin. Quick cuts, a dance of blades and a mantle of blood.',
  huntress: 'Cyborg duelist with a plasma blade. Fast energy slashes.',
  cyber: 'Street assassin. Dagger combo and four techniques with their own VFX.',
  santuario: 'Sanctuary angel. Staff, wing beat and halos of sacred light.',
  orc: 'Orc commander. Axe strike, war cry, jaws of conquest, ironhide and a second wind for the team.',
  inquisidor: 'Heavily armored crusader. Judges an area, raises an iron sanctuary and blesses the team\'s zeal.',
  magister: 'Mage of the Academy of Lightning. Electric discharges, stuns and a relay that speeds up everyone\'s cooldowns.',
  hierofante: 'Void hierophant. Abyssal darts, umbral triads and portals that return essence to the team.',
  guardiao: 'Crystal sentinel. Healing, hexagonal barriers, azure bolt and sanctuary beam.',
  necromante: 'Void necromancer archon. Piercing lance, umbral nova, a portal that summons demons and an eclipse that empowers the team.',
  samurai: 'Fallen samurai angel. Katana dash cuts, blood rain, a vital seal and a scarlet execution.',
  walker: 'Quadruped war machine. Hydraulic stomp, seismic impact and reactive armor.',
  drone: 'Quadruped recon drone. Optical pulse, sensors and surveillance domain.',
  glacierbreaker: 'Glacial knight. Blade cyclone, winter hammer, rime bastion and permafrost.',
  silverstorm: 'Storm defender. Ice spear, blizzard, glacial storm, citadel and crystal aegis.',
  chieftain: 'Boreal war chief. Crystal axe, winter decree, iron guard, ice wolf and the eternal crown.',
  elvenbow: 'Elven ranger. Piercing arrow, wind step, leaf vortex and keen sight.',
  silverveil: 'Frostbow huntress. Frost arrows, volleys, protection and winter sap.'
};
function charDescription(c) {
  return (window.GAME_LANG === 'en' ? DESC_EN[c.id] : DESC[c.id]) || c.papel;
}

/* ---------- inicialização visual ---------- */
function buildEmbers() {
  const host = $('#embers');
  if (!host) return;
  let html = '';
  for (let i = 0; i < 26; i++) {
    const left = Math.random() * 100;
    const delay = (Math.random() * 14).toFixed(2);
    const dur = (9 + Math.random() * 11).toFixed(2);
    const size = (1 + Math.random() * 2).toFixed(1);
    html += `<i class="ember" style="left:${left.toFixed(2)}%;animation-delay:-${delay}s;animation-duration:${dur}s;width:${size}px;height:${size}px"></i>`;
  }
  host.innerHTML = html;
}

function portraitSrc(c) {
  return (c.sulImg && c.sulImg.src) ? c.sulImg.src : c.sul;
}
function charIndexById(id) { return CHARS.findIndex((c) => c.id === id); }
// Nas fichas de equipamento e habilidades, a equipe ativa aparece primeiro.
function characterPriorityOrder() {
  const order = [];
  const add = (ci) => {
    if (Number.isInteger(ci) && ci >= 0 && ci < CHARS.length && !order.includes(ci)) order.push(ci);
  };
  if (typeof TEAM !== 'undefined') TEAM.forEach(add);
  CHARS.forEach((_, ci) => add(ci));
  return order;
}
function currentCi() { return Math.max(0, CHARS.indexOf(CUR)); }
function slotLabel(slot) {
  const map = window.GAME_LANG === 'en'
    ? { weapon: 'Weapon', offhand: 'Offhand', helm: 'Helmet', chest: 'Chest', gloves: 'Gloves', boots: 'Boots', ring: 'Ring', amulet: 'Amulet', earring: 'Earring', bracelet: 'Bracelet', cloak: 'Cloak', pauldron: 'Pauldron', belt: 'Belt', trinket: 'Trinket', relic: 'Relic', potion: 'Consumable', food: 'Food', material: 'Material' }
    : { weapon: 'Arma', offhand: 'Mão secundária', helm: 'Elmo', chest: 'Peitoral', gloves: 'Luvas', boots: 'Botas', ring: 'Anel', amulet: 'Amuleto', earring: 'Brinco', bracelet: 'Bracelete', cloak: 'Capa', pauldron: 'Ombreira', belt: 'Cinto', trinket: 'Adorno', relic: 'Relíquia', potion: 'Consumível', food: 'Comida', material: 'Material' };
  return map[slot] || slot;
}
function statName(key) {
  const labels = window.GAME_LANG === 'en'
    ? { atk: 'Attack', dmg: 'Damage', def: 'Defense', hp: 'Health', agi: 'Agility', crit: 'Critical', cdr: 'Cooldown', leech: 'Life Steal' }
    : { atk: 'Ataque', dmg: 'Dano', def: 'Defesa', hp: 'Vida', agi: 'Agilidade', crit: 'Crítico', cdr: 'Recarga', leech: 'Roubo de Vida' };
  return labels[key] || key;
}
function abilityIcon(ab) { return ab.icon || ({ a: 'sword', s: 'bolt', d: 'shield', f: 'star' }[ab.key] || 'rune'); }
function abilitySeconds(ticks) {
  const value = String(Math.round((ticks || 0) / 6) / 10);
  return window.GAME_LANG === 'en' ? value : value.replace('.', ',');
}
function abilityPercent(frac) {
  const value = String(Math.round((frac || 0) * 1000) / 10);
  return window.GAME_LANG === 'en' ? value : value.replace('.', ',');
}
// Traduz os números da habilidade em uma frase simples para a ficha do personagem.
function abilityDescription(ab, ci = currentCi()) {
  if (!ab) return '';
  if (window.GAME_LANG === 'en') return abilityDescriptionEn(ab, ci);
  const eff = (typeof scaledAbilityEffect === 'function' ? scaledAbilityEffect(ab, ci) : ab.eff) || {};
  const team = eff.who === 'team';
  const parts = [];
  if (ab.dice) parts.push(`causa de ${ab.dice[0]} a ${ab.dice[0] * ab.dice[1]} de dano`);
  if (ab.stun) parts.push(`atordoa por ${abilitySeconds(ab.stun)}s`);
  if (eff.heal) parts.push(team ? `cura ${abilityPercent(eff.heal)}% da vida da equipe` : `cura ${abilityPercent(eff.heal)}% da sua vida`);
  if (eff.regen) {
    const dur = eff.ticks ? ` durante ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team
      ? `regenera ${abilityPercent(eff.regen)}% da vida da equipe por segundo${dur}`
      : `regenera ${abilityPercent(eff.regen)}% da sua vida por segundo${dur}`);
  }
  if (eff.dmg) {
    const dur = eff.ticks ? ` por ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team
      ? `aumenta o dano da equipe em ${abilityPercent(eff.dmg - 1)}%${dur}`
      : `aumenta seu dano em ${abilityPercent(eff.dmg - 1)}%${dur}`);
  }
  if (eff.def) {
    const dur = eff.ticks ? ` por ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team
      ? `reduz o dano recebido pela equipe em ${abilityPercent(1 - eff.def)}%${dur}`
      : `reduz o dano que você recebe em ${abilityPercent(1 - eff.def)}%${dur}`);
  }
  if (eff.agi) {
    const dur = eff.ticks ? ` por ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team
      ? `aumenta a agilidade da equipe em ${abilityPercent(eff.agi - 1)}%${dur}`
      : `aumenta sua agilidade em ${abilityPercent(eff.agi - 1)}%${dur}`);
  }
  if (eff.essence) parts.push(team ? `restaura ${eff.essence} de essência para a equipe` : `restaura ${eff.essence} de essência`);
  if (eff.cdCut) parts.push(team ? `reduz as recargas da equipe em ${abilitySeconds(eff.cdCut)}s` : `reduz suas recargas em ${abilitySeconds(eff.cdCut)}s`);
  if (!parts.length) return ab.info || '';
  let text = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  for (let i = 1; i < parts.length; i++) text += (i === parts.length - 1 ? ' e ' : ', ') + parts[i];
  return text + '.';
}
function abilityDescriptionEn(ab, ci = currentCi()) {
  const eff = (typeof scaledAbilityEffect === 'function' ? scaledAbilityEffect(ab, ci) : ab.eff) || {};
  const team = eff.who === 'team';
  const parts = [];
  if (ab.dice) parts.push(`deals ${ab.dice[0]} to ${ab.dice[0] * ab.dice[1]} damage`);
  if (ab.stun) parts.push(`stuns for ${abilitySeconds(ab.stun)}s`);
  if (eff.heal) parts.push(team ? `heals the team for ${abilityPercent(eff.heal)}% health` : `heals you for ${abilityPercent(eff.heal)}% health`);
  if (eff.regen) {
    const dur = eff.ticks ? ` for ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team
      ? `regenerates ${abilityPercent(eff.regen)}% team health per second${dur}`
      : `regenerates ${abilityPercent(eff.regen)}% of your health per second${dur}`);
  }
  if (eff.dmg) {
    const dur = eff.ticks ? ` for ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team ? `increases team damage by ${abilityPercent(eff.dmg - 1)}%${dur}` : `increases your damage by ${abilityPercent(eff.dmg - 1)}%${dur}`);
  }
  if (eff.def) {
    const dur = eff.ticks ? ` for ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team ? `reduces team damage taken by ${abilityPercent(1 - eff.def)}%${dur}` : `reduces damage you take by ${abilityPercent(1 - eff.def)}%${dur}`);
  }
  if (eff.agi) {
    const dur = eff.ticks ? ` for ${abilitySeconds(eff.ticks)}s` : '';
    parts.push(team ? `increases team agility by ${abilityPercent(eff.agi - 1)}%${dur}` : `increases your agility by ${abilityPercent(eff.agi - 1)}%${dur}`);
  }
  if (eff.essence) parts.push(team ? `restores ${eff.essence} essence to the team` : `restores ${eff.essence} essence`);
  if (eff.cdCut) parts.push(team ? `reduces team cooldowns by ${abilitySeconds(eff.cdCut)}s` : `reduces your cooldowns by ${abilitySeconds(eff.cdCut)}s`);
  if (!parts.length) return ab.info || '';
  let text = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  for (let i = 1; i < parts.length; i++) text += (i === parts.length - 1 ? ' and ' : ', ') + parts[i];
  return text + '.';
}
function selectedChar() { return CHARS[clamp(SELECTED, 0, CHARS.length - 1)]; }
// Resumo curto de como os atributos alimentam as habilidades do personagem.
function attrScaleNote(ci) {
  const dmg = Math.round(((typeof abilityDamageMul === 'function' ? abilityDamageMul(ci) : 1) - 1) * 100);
  const heal = Math.round(((typeof abilityHealMul === 'function' ? abilityHealMul(ci) : 1) - 1) * 100);
  const cd = Math.round((typeof agilityCdr === 'function' ? agilityCdr(ci) : Math.min(25, 1.5 * Math.max(0, attrOf(ci, 'agi') - 2))));
  const en = window.GAME_LANG === 'en';
  const parts = [];
  if (dmg > 0) parts.push(en ? `FOR +${dmg}% ability damage` : `FOR +${dmg}% dano de habilidade`);
  if (heal > 0) {
    const list = (typeof ABIL !== 'undefined' && CHARS[ci] && ABIL[CHARS[ci].id]) || [];
    const usesVit = list.some((ab) => {
      const ef = ab && ab.eff;
      return !!(ef && (ef.heal || ef.regen || ef.def));
    });
    parts.push(usesVit
      ? (en ? `VIT +${heal}% healing/defense` : `VIT +${heal}% cura/defesa`)
      : (en ? 'VIT increases max health' : 'VIT aumenta a vida máxima'));
  } else {
    parts.push(en ? 'VIT increases max health' : 'VIT aumenta a vida máxima');
  }
  if (cd > 0) parts.push(en ? `AGI -${cd}% cooldowns` : `AGI -${cd}% recarga`);
  return parts.join(' · ');
}

/* ---------- telas ---------- */
function hidePanels() {
  if (typeof Music !== 'undefined') Music.stopPreview();
  for (const el of [els.panelCharacter, els.panelBag, els.panelSkills, els.panelStages, els.panelCatalog, els.modalOptions, els.modalCredits, els.modalBosses, els.modalEvents]) el.classList.add('hidden');
  els.tooltip.classList.add('hidden');
}
function setScreen(name) {
  UI_SCREEN = name;
  UI_PANEL = null;
  document.body.classList.remove('panel-open');
  els.gameLayout.classList.remove('hidden');
  els.screenMenu.classList.toggle('hidden', name !== 'menu');
  els.screenSelect.classList.toggle('hidden', name !== 'select');
  els.screenMarket.classList.toggle('hidden', name !== 'market');
  els.topbar.classList.toggle('hidden', name !== 'game');
  document.body.classList.toggle('mode-menu', name !== 'game');
  if (name !== 'game') hidePanels();
  if (name === 'menu') { mode = 'menu'; renderMenu(); }
  else if (name === 'select') { mode = 'menu'; renderSelect(); }
  else if (name === 'market') { mode = 'menu'; }
  else if (name === 'game') { mode = 'game'; }
}
function renderMenu() {
  const canContinue = RUN_ACTIVE || SAVE_EXISTED;
  els.menuContinue.classList.toggle('hidden', !canContinue);
  els.menuContinue.textContent = RUN_ACTIVE ? 'CONTINUAR' : 'CONTINUAR JORNADA';
  els.menuPlay.textContent = (RUN_ACTIVE || SAVE_EXISTED) ? 'NOVO JOGO' : 'JOGAR';
}
function openMenu() {
  clearPressed();
  if (typeof clearManualAbilityBuffer === 'function') clearManualAbilityBuffer();
  UI_PANEL = null;
  hidePanels();
  setScreen('menu');
}
function resumeGame() {
  if (!RUN_ACTIVE) { startRun(); return; }
  clearPressed();
  UI_PANEL = null;
  hidePanels();
  setScreen('game');
  updateHUD(performance.now(), true);
}
function openSelect() {
  SELECT_RETURN = RUN_ACTIVE ? 'game' : 'menu';
  SELECT_TEAM_BACKUP = RUN_ACTIVE ? TEAM.slice() : null;
  if (RUN_ACTIVE) { clearPressed(); mode = 'menu'; }
  UI_PANEL = null;
  hidePanels();
  setScreen('select');
}

/* ---------- mercado noturno (hub sem combate) ---------- */
const MARKET_BG_COUNT = 14;
const MARKET_BG = Array.from({ length: MARKET_BG_COUNT }, () => { const im = new Image(); im.decoding = 'async'; return im; });
const MARKET_BG_SRCS = Array.from({ length: MARKET_BG_COUNT }, (_, i) => 'scenes/market_street_' + i + '.jpg');
const CARAVAN_SHEET = new Image();
const SERAPH_SHEET = new Image();
const GOAT_SHEET = new Image();
const ORC_ALCHEMIST_SHEET = new Image();
const BLOODSTONE_TRADER_SHEET = new Image();
const MARKET_SHEETS = { caravan: CARAVAN_SHEET, seraph: SERAPH_SHEET, goat: GOAT_SHEET, orc_alchemist: ORC_ALCHEMIST_SHEET, bloodstone_trader: BLOODSTONE_TRADER_SHEET };
const MARKET_SHEET_SRCS = { caravan: 'scenes/caravan_idle.png', seraph: 'scenes/seraph_idle.png', goat: 'scenes/goat_idle.png', orc_alchemist: 'scenes/orc_alchemist_idle.png', bloodstone_trader: 'scenes/bloodstone_trader_idle.png' };
const MARKET_WARM = { core: false };
function marketImgReady(im) { return !!(im && im.complete && im.naturalWidth > 0); }
function marketBgImg(i, priority) {
  const im = MARKET_BG[i];
  if (!im) return null;
  if (!im.src) {
    try { if (priority) im.fetchPriority = priority; } catch (e) { /* opcional */ }
    im.src = MARKET_BG_SRCS[i];
  }
  return im;
}
function marketSheetImg(key) {
  const im = MARKET_SHEETS[key];
  if (im && !im.src) {
    try { im.fetchPriority = 'low'; } catch (e) { /* opcional */ }
    im.src = MARKET_SHEET_SRCS[key];
  }
  return im;
}
function warmDecodeImage(im) {
  if (!im) return;
  const dec = () => { if (im.decode) im.decode().catch(() => {}); };
  if (im.complete && im.naturalWidth) queueIdle(dec);
  else im.addEventListener('load', () => queueIdle(dec), { once: true });
}
// Carrega primeiro o que aparece na tela do Mercado (1 fundo + 5 mercadores).
function warmMarketCore() {
  if (MARKET_WARM.core) return;
  MARKET_WARM.core = true;
  warmDecodeImage(marketBgImg(0, 'low'));
  for (const key in MARKET_SHEETS) warmDecodeImage(marketSheetImg(key));
}
function loadMarketBg() {
  warmMarketCore();
  for (let i = 1; i < MARKET_BG_COUNT; i++) marketBgImg(i, 'auto');
}
const MARKET_NPCS = [
  {
    name: 'Serafim, o Forjador', short: 'Serafim', role: 'Forja de relíquias · armas supremas',
    x: 420, y: 812, sheet: 'seraph', fw: 256, fh: 256, frames: 16, fps: 8,
    ax: 125, ay: 182, scale: 1.4, portrait: 'scenes/seraph_portrait.png',
    lines: [
      'Cinco matérias, cinco relíquias. Traga o que a noite enterrou.',
      'Osso, gema, ferro, erva e essência. Nada disso vira arma sozinho.',
      'A melhor lâmina do reino ainda está dormindo na bigorna.',
      'Fogo, martelo e paciência. O resto é material.',
      'A forja não pergunta de onde vem o metal. Só o que ele aguenta.'
    ],
    reacts: {
      craft: ['{item} saiu da bigorna. Poucas armas verão outra noite.', 'A relíquia está pronta. Que o aço reconheça o seu dono.', 'Forjada com as cinco matérias. Agora ela pertence a você.'],
      missing: ['Faltam {n} de {material}. A bigorna não inventa metal.', 'Traga mais {material}. Relíquias não nascem do nada.'],
      poor: ['Ouro insuficiente. Até relíquias têm preço.', 'Volte quando a bolsa pesar mais que a consciência.'],
      full: ['Sua bolsa transborda. Nem uma relíquia caberia aí.']
    },
    actions: CRAFT_RECIPES.map((r) => ({ label: r.name, act: 'craft', key: r.key, cost: r.gold }))
  },
  {
    name: 'Bode Viajante', short: 'Bode', role: 'Mantimentos da estrada',
    x: 690, y: 812, sheet: 'goat', fw: 168, fh: 168, frames: 20, fps: 8,
    ax: 83, ay: 143, scale: 1.3, portrait: 'scenes/goat_portrait.png',
    lines: [
      'Pão de centeio, queijo curado, vinho élfico. A estrada agradece.',
      'O bode carrega o que a estrada permite. Escolha bem.',
      'Nada melhor que um queijo depois de uma batalha. Experimente.',
      'Vinho élfico? Só uma garrafa por viajante. Ele sobe à cabeça.',
      'Pão quentinho, direto do forno da caravana. Dez moedas.',
      'Mantimentos honestos, sem encantamento. E sem reclamação.'
    ],
    reacts: {
      buy: ['{item} é seu. Coma com calma.', 'Leve. A estrada é longa e o estômago, curto.', 'Cuidado para não derramar.'],
      poor: ['Sem ouro, sem pão. Até o bode entende.', 'Volte com moedas. Fiado só para parentes.'],
      full: ['A bolsa já está cheia. Nem um pãozinho cabe.']
    },
    actions: [{ label: 'Pão de centeio · 10', act: 'food', key: 'pao', cost: 10 }, { label: 'Queijo curado · 14', act: 'food', key: 'queijo', cost: 14 }, { label: 'Vinho élfico · 28', act: 'food', key: 'vinho', cost: 28 }]
  },
  {
    name: 'Mestre da Caravana', short: 'Caravana', role: 'Reforço de equipamentos',
    x: 1040, y: 812, sheet: 'caravan', fw: 256, fh: 256, frames: 24, fps: 10,
    ax: 154.5, ay: 187, scale: 1.6, portrait: 'scenes/caravan_portrait.png',
    lines: [
      'Osso, ferro, erva, gema e essência? Só caem dos monstros agora.',
      'A caravana não vende mais matérias-primas. A estrada as enterrou.',
      'Núcleo de Forja sobe armas. Estrela de Aprimoramento alimenta o que você já tem.',
      'Quer forjar? Faça os monstros cuspirem o que a bigorna precisa.',
      'Minério? Osso? Nada disso está à venda. Só o campo entrega.',
      'A forja do Serafim vive de drops, não de moedas.',
      'Traga o que a noite deixar cair.'
    ],
    reacts: {
      upgrade: ['{item} subiu de nível. O aço reconhece o investimento.', 'Reforçado. Agora aguenta mais uma noite.', 'Pronto. O núcleo fez o trabalho.'],
      upgradeXp: ['A estrela alimentou {item}. Ainda há chama ali.', 'XP entregue. O equipamento está mais perto do limite.', 'Cada estrela conta. {item} agradece.'],
      cap: ['{item} já está no nível máximo da raridade. Traga algo melhor.', 'O limite é a raridade, não o núcleo. Este item não sobe mais.'],
      missing: ['Falta material. A caravana não empresta núcleo nem estrela.', 'Traga mais {material}. O reforço não nasce do nada.'],
      poor: ['Ouro insuficiente. Reforço também tem preço.', 'Volte quando a bolsa pesar mais.'],
      full: ['Sua bolsa transborda. Nem um núcleo caberia aí.']
    },
    actions: [
      { act: 'upgrade' },
      { label: 'Núcleo de Forja · 900', act: 'material', key: 'forge_core', cost: 900 },
      { label: 'Estrela de Aprimoramento · 1000', act: 'material', key: 'upgrade_star', cost: 1000 }
    ]
  },
  {
    name: 'Ugor, o Alquimista', short: 'Ugor', role: 'Poções e elixires',
    x: 180, y: 812, sheet: 'orc_alchemist', fw: 256, fh: 256, frames: 20, fps: 8,
    ax: 130, ay: 186, scale: 1.6, labelLift: 205, portrait: 'scenes/orc_alchemist_portrait.png',
    lines: [
      'Elixires fresquinhos! O javali carrega, eu preparo, você bebe.',
      'Poção de vida? Sangue engarrafado, mas de qualidade.',
      'O Rei Caiu, mas o elixir dele ainda levanta qualquer um.',
      'Âmbar da Segunda Chama? Caro como uma alma. Só uma por morte.',
      'Erva sombria? Nem eu vendo mais. Só cai em cova fresca.',
      'Cuidado com o javali. Ele morde mais que a conta.'
    ],
    reacts: {
      buy: ['{item} é seu. Não beba tudo de uma vez.', 'Boa escolha. O javali aprova.', 'Fresquinho. Direto do alambique.'],
      poor: ['Ouro insuficiente. Nem o javali trabalha de graça.', 'Volte com moedas. Alquimia não cresce em árvore.'],
      full: ['Sua bolsa está cheia. Nem uma poção cabe aí.'],
      limit: ['O Âmbar da Segunda Chama é raro. Três por mês, nem um dedo a mais.', 'Já foram três âmbares este mês. Volte no próximo.']
    },
    actions: [
      { label: 'Âmbar da Segunda Chama · 3500', act: 'potion', key: 'revive', cost: 3500 },
      { label: 'Poção de Vida · 40', act: 'potion', key: 'health', cost: 40 },
      { label: 'Elixir de Essência · 60', act: 'potion', key: 'essence', cost: 60 },
      { label: 'Elixir do Rei Caído · 160', act: 'potion', key: 'elixir', cost: 160 }
    ]
  },
  {
    name: 'Vaskra, a Mercadora de Sangue', short: 'Vaskra', role: 'Heróis e relíquias de sangue',
    x: 860, y: 812, sheet: 'bloodstone_trader', fw: 256, fh: 256, frames: 16, fps: 8,
    ax: 124.5, ay: 189, scale: 1.5, labelLift: 205, portrait: 'scenes/bloodstone_trader_portrait.png',
    lines: [
      'Heróis? Tenho. Almas? Também. O preço é que decide.',
      'Só os quatro primeiros vieram de graça. Os outros custam.',
      'Cada lâmina tem um preço. Cada nome também.',
      'Traga ouro. Heróis não brotam do chão.',
      'A morte tem preço. O Âmbar da Segunda Chama também.',
      'Escolha bem. Um herói comprado carrega a dívida no olhar.'
    ],
    reacts: {
      buy: ['{item} é seu. O sangue reconhece o valor.', 'Fechado. Que o âmbar arda quando precisar.', 'Pagou o preço. Agora pertence a você.'],
      character: ['{item} agora luta por você. Que não se arrependa.', 'Recrutado. O sangue reconhece o novo dono.', 'Pagou o preço. O nome dele é seu.'],
      poor: ['Ouro insuficiente. Heróis e relíquias custam caro.', 'Volte quando puder comprar uma vida.'],
      full: ['Sua bolsa está cheia. Nem uma alma cabe.'],
      limit: ['Três âmbares por mês. Nem o sangue compra mais que isso.', 'O limite do mês acabou. Volte quando a lua virar.']
    },
    actions: [
      { label: 'Âmbar da Segunda Chama · 4000', act: 'potion', key: 'revive', cost: 4000 },
      ...CHAR_SHOP_IDS.map((id) => {
        const c = CHARS.find((ch) => ch.id === id);
        return { label: c ? `Recrutar ${c.name}` : id, act: 'character', key: id, cost: charPrice(id) };
      })
    ]
  }
].map((npc, i) => ({ ...npc, phase: i * 1.7 }));
const MARKET = { raf: 0, startedAt: 0, lastDraw: 0, hover: null, selected: null, upgradeSel: null, returnTo: 'menu', npcs: MARKET_NPCS };

function marketPickLine(npc, key, fallback) {
  const arr = (npc && npc[key]) || [];
  if (!arr.length) return typeof window.tr === 'function' ? window.tr(fallback || '') : (fallback || '');
  let i = Math.floor(Math.random() * arr.length);
  if (arr.length > 1 && i === npc[key + 'Last']) i = (i + 1) % arr.length;
  npc[key + 'Last'] = i;
  const line = arr[i];
  return typeof window.tr === 'function' ? window.tr(line) : line;
}
function marketReaction(kind, item, vars) {
  const npc = MARKET.selected;
  const arr = (npc && npc.reacts && npc.reacts[kind]) || [];
  let line = arr.length ? arr[Math.floor(Math.random() * arr.length)] : '';
  if (!line) line = kind === 'poor' ? 'Ouro insuficiente.' : kind === 'full' ? 'Sua bolsa está cheia.' : kind === 'limit' ? 'Limite mensal do Âmbar atingido. Volte no próximo mês.' : kind === 'missing' ? 'Faltam materiais para a forja.' : '{item} comprado.';
  if (typeof window.tr === 'function') line = window.tr(line);
  let out = line.replace('{item}', item || (typeof window.tr === 'function' ? window.tr('O item') : 'O item'));
  for (const [key, value] of Object.entries(vars || {})) out = out.split('{' + key + '}').join(String(value));
  return out;
}

function marketNpcAt(x, y) {
  for (const npc of MARKET.npcs) {
    const s = npc.scale || 1;
    const hw = Math.max(52, (npc.fw || 168) * s * 0.22);
    const top = npc.y - (npc.ay || 178) * s - 10;
    if (Math.abs(x - npc.x) <= hw && y >= top && y <= npc.y + 12) return npc;
  }
  return null;
}
function updateMarketGold() {
  if (els.marketGold) els.marketGold.textContent = GOLD;
  if (els.marketShopGold) els.marketShopGold.textContent = GOLD;
}
function openMarket() {
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.onMarketVisit === 'function') {
    try { window.CasteloMeta.onMarketVisit(); } catch (e) { /* meta opcional */ }
  }
  loadMarketBg();
  MARKET.returnTo = (UI_SCREEN === 'game' || (UI_SCREEN === 'menu' && RUN_ACTIVE)) ? 'game' : 'menu';
  MARKET.startedAt = performance.now();
  MARKET.hover = null;
  MARKET.npcs.forEach((npc, i) => {
    npc.bubbleText = '';
    npc.bubbleUntil = 0;
    npc.bubbleNext = MARKET.startedAt + 3800 + i * 3200 + Math.random() * 1600;
  });
  hideMarketShop();
  updateMarketGold();
  setScreen('market');
  if (MARKET.raf) cancelAnimationFrame(MARKET.raf);
  MARKET.raf = requestAnimationFrame(marketLoop);
}
function closeMarket() {
  if (MARKET.raf) cancelAnimationFrame(MARKET.raf);
  MARKET.raf = 0;
  hideMarketShop();
  if (MARKET.returnTo === 'game' && RUN_ACTIVE) resumeGame();
  else setScreen('menu');
}
function hideMarketShop() {
  MARKET.selected = null;
  if (els.marketShop) els.marketShop.classList.add('hidden');
}
function marketSay(text) { if (els.marketShopLine) els.marketShopLine.textContent = typeof window.tr === 'function' ? window.tr(text) : text; }
function marketActionItem(a) {
  if (!a) return null;
  if (a.act === 'potion') return makePotion(a.key);
  if (a.act === 'food') return makeFood(a.key);
  if (a.act === 'material') return makeMaterial(a.key);
  return null;
}
function bagQtyOf(key) {
  return BAG.reduce((n, slot) => n + (slot && slot.item && slot.item.key === key ? (slot.qty || 1) : 0), 0);
}
function marketCharacterRow(a) {
  const c = CHARS.find((ch) => ch.id === a.key);
  if (!c) return '';
  const owned = charOwned(c.id);
  const tr = window.tr || ((s) => s);
  return `<div class="shop-item shop-character ${owned ? 'owned' : ''}">
    <span class="shop-item-icon shop-char-icon"><img src="${c.sul}" alt="" draggable="false"></span>
    <div class="shop-item-info">
      <div class="shop-item-name">${esc(c.name)}</div>
      <div class="shop-item-sub">${esc(tr(c.classe))} · ${owned ? tr('RECRUTADO') : tr('BLOQUEADO')}</div>
      <div class="shop-item-effect">${esc(tr(c.papel || ''))}</div>
    </div>
    <div class="shop-item-buy">
      <div class="shop-item-price"><span class="coin"></span><b>${a.cost || 0}</b></div>
      <button class="btn small primary" data-market-action="character" data-market-key="${esc(c.id)}" data-market-cost="${a.cost || 0}" ${owned ? 'disabled' : ''}>${owned ? tr('RECRUTADO') : tr('RECRUTAR')}</button>
    </div>
  </div>`;
}
function marketCraftRow(a) {
  const r = CRAFT_RECIPES.find((x) => x.key === a.key);
  if (!r) return '';
  const mat = makeMaterial(r.material);
  const have = bagQtyOf(mat.key);
  const stats = craftWeaponStats(r);
  const level = craftWeaponLevel();
  const matOk = have >= r.qty;
  const goldOk = GOLD >= r.gold;
  const ok = matOk && goldOk;
  const statLine = Object.entries(stats)
    .filter(([, value]) => value)
    .map(([key, value]) => itemStatLabel(key, value))
    .join(' · ');
  const tr = window.tr || ((s) => s);
  const classUse = classesForWeaponFamily(r.family).map((name) => tr(name)).join(' · ');
  return `<div class="shop-item shop-craft ${ok ? 'ready' : ''}">
    <span class="shop-item-icon">${iconMarkup(r.icon)}</span>
    <div class="shop-item-info">
      <div class="shop-item-name rarity-mythic">${esc(itemName(r))}</div>
      <div class="shop-item-sub">${esc(tr('Mítico'))} · ${esc(tr('Arma forjada'))} · ${esc(tr('Nível'))} ${level}/${GEAR_LEVEL_CAP.mythic}</div>
      <div class="shop-craft-stats">${statLine}</div>
      ${classUse ? `<div class="shop-item-effect">${esc(tr('USO'))}: ${esc(classUse)}</div>` : ''}
      <div class="shop-craft-req">
        <span class="mat ${matOk ? 'ok' : 'lack'}">${iconMarkup(mat.icon)} ${esc(itemName(mat))} ${have}/${r.qty}</span>
        <span class="${goldOk ? 'ok' : 'lack'}"><span class="coin"></span> ${r.gold} ${esc(tr('ouro'))}</span>
      </div>
      <div class="shop-item-flavor">${esc(tr(r.flavor))}</div>
    </div>
    <div class="shop-item-buy">
      <button class="btn small primary" data-market-action="craft" data-market-key="${r.key}" ${ok ? '' : 'disabled'}>${tr('FORJAR')}</button>
    </div>
  </div>`;
}
function marketUpgradeTargets() {
  const out = [];
  const seen = new Set();
  const add = (target, item, extra) => {
    if (!item || item.type !== 'equipment' || seen.has(target)) return;
    seen.add(target);
    out.push(Object.assign({ target, item }, extra));
  };
  for (const ci of TEAM) {
    const c = CHARS[ci];
    if (!c || !charOwned(c.id)) continue;
    const eq = EQUIP[c.id];
    if (!eq) continue;
    for (const slot of Object.keys(eq)) {
      const item = eq[slot];
      if (item && item.type === 'equipment') add('eq:' + c.id + ':' + slot, item, { equipped: true, ci, char: c, slot });
    }
  }
  BAG.forEach((slot, idx) => {
    if (slot && slot.item && slot.item.type === 'equipment') {
      if (!slot.item.uid) slot.item.uid = uidItem('item');
      add('bag:' + slot.item.uid, slot.item, { equipped: false, bagIdx: idx, qty: slot.qty });
    }
  });
  return out;
}
function marketUpgradeRow() {
  const tr = window.tr || ((s) => s);
  const escTr = (s) => esc(tr(s));
  const lvTag = window.GAME_LANG === 'en' ? 'Lv' : 'Nv';
  const targets = marketUpgradeTargets();
  if (!targets.length) {
    return `<div class="shop-upgrade"><div class="shop-upgrade-title">${escTr('REFORÇO DE EQUIPAMENTO')}</div><div class="shop-upgrade-empty">${escTr('Coloque um equipamento na bolsa ou na equipe ativa para reforçar.')}</div></div>`;
  }
  let current = targets.find((t) => t.target === MARKET.upgradeSel);
  if (!current) current = targets[0];
  MARKET.upgradeSel = current.target;
  const item = current.item;
  const cap = gearLevelCap(item);
  const level = Math.max(1, Math.floor(Number(item.ilvl) || 1));
  const atCap = level >= cap;
  const core = makeMaterial('forge_core');
  const star = makeMaterial('upgrade_star');
  const coreHave = bagQtyOf(core.key);
  const starHave = bagQtyOf(star.key);
  const coreCost = gearUpgradeCoreCost(item);
  const goldCost = gearUpgradeGoldCost(item);
  const isWeapon = item.slot === 'weapon';
  const coreOk = coreHave >= coreCost;
  const goldOk = GOLD >= goldCost;
  const canLevel = isWeapon && !atCap && coreOk && goldOk;
  const canXp = !atCap && starHave > 0;
  const need = gearXpNeed(level);
  const xp = Math.max(0, Math.min(need, Math.floor(Number(item.xp) || 0)));
  const xpPct = atCap ? 100 : Math.max(0, Math.min(100, Math.round((xp / need) * 100)));
  const stats = Object.entries(item.stats || {})
    .filter(([, value]) => value)
    .map(([key, value]) => `<span>${esc(itemStatLabel(key, value))}</span>`)
    .join('');
  const where = current.equipped
    ? `${tr('EQUIPADO')} · ${current.char.name} · ${slotLabel(current.slot)}`
    : `${tr('BOLSA')}${current.qty > 1 ? ' x' + current.qty : ''}`;
  const eqTargets = targets.filter((t) => t.equipped);
  const bagTargets = targets.filter((t) => !t.equipped);
  const choiceFor = (t) => {
    const tLevel = Math.max(1, Math.floor(Number(t.item.ilvl) || 1));
    const tCap = gearLevelCap(t.item);
    const qty = !t.equipped && t.qty > 1 ? ` x${t.qty}` : '';
    const owner = t.equipped
      ? `${t.char.short || t.char.name} · ${slotLabel(t.slot)}`
      : `${tr('BOLSA')} · ${slotLabel(t.item.slot)}${qty}`;
    const selected = t.target === current.target;
    const title = `${owner} — ${itemName(t.item)} · ${lvTag} ${tLevel}/${tCap}`;
    return `<button type="button" class="shop-upgrade-choice${selected ? ' selected' : ''}" data-market-action="upgrade-select" data-market-target="${esc(t.target)}" data-rarity="${esc(t.item.rarity || 'common')}" role="option" aria-selected="${selected ? 'true' : 'false'}" title="${esc(title)}">
      <span class="shop-upgrade-choice-icon">${iconMarkup(t.item.icon)}</span>
      <span class="shop-upgrade-choice-name rarity-${esc(t.item.rarity || 'common')}">${esc(itemName(t.item))}</span>
      <span class="shop-upgrade-choice-meta">${esc(lvTag)} ${tLevel}/${tCap}</span>
      <span class="shop-upgrade-choice-owner">${esc(owner)}</span>
    </button>`;
  };
  const group = (title, list) => list.length
    ? `<div class="shop-upgrade-group-title">${escTr(title)} · ${list.length}</div>${list.map(choiceFor).join('')}`
    : '';
  const picker = `<div class="shop-upgrade-picker" id="market-upgrade-picker" role="listbox" aria-label="${escTr('ESCOLHER ITEM')}">${group('EQUIPADOS', eqTargets)}${group('BOLSA', bagTargets)}</div>`;
  const coreReq = `<span class="mat ${coreOk ? 'ok' : 'lack'}">${iconMarkup(core.icon)} ${escTr('NÚCLEO')} ${coreHave}/${coreCost}</span>`;
  const goldReq = `<span class="${goldOk ? 'ok' : 'lack'}"><span class="coin"></span> ${goldCost}</span>`;
  const starReq = `<span class="mat ${starHave > 0 ? 'ok' : 'lack'}">${iconMarkup(star.icon)} ${starHave}</span>`;
  const weaponBtn = isWeapon
    ? `<button class="btn small primary" data-market-action="upgrade-level" data-market-target="${esc(current.target)}" ${canLevel ? '' : 'disabled'}>${escTr('REFORÇAR +1')}</button>`
    : `<span class="shop-upgrade-note">${escTr('REFORÇO DIRETO APENAS PARA ARMAS')}</span>`;
  const capMsg = atCap
    ? `<div class="shop-upgrade-cap">${escTr('NÍVEL MÁXIMO PARA ESTA RARIDADE')}</div>`
    : `<div class="shop-upgrade-req">${isWeapon ? coreReq + goldReq : ''}<span class="shop-upgrade-sep">${escTr('ESTRELA')}:</span>${starReq}</div>`;
  return `<div class="shop-upgrade">
    <div class="shop-upgrade-head">
      <span class="shop-item-icon">${iconMarkup(item.icon)}</span>
      <div class="shop-item-info">
        <div class="shop-upgrade-title">${escTr('REFORÇO DE EQUIPAMENTO')}</div>
        <div class="shop-upgrade-where">${esc(where)}</div>
      </div>
    </div>
    <div class="shop-upgrade-label">${escTr('ESCOLHER ITEM')}</div>
    ${picker}
    <div class="shop-upgrade-card">
      <div class="shop-upgrade-name rarity-${item.rarity || 'common'}">${esc(itemName(item))}<span>${lvTag} ${level}/${cap}</span></div>
      <div class="shop-upgrade-stats">${stats}</div>
      <div class="shop-upgrade-xp"><span style="width:${xpPct}%"></span></div>
      <div class="shop-upgrade-xp-text">${atCap ? escTr('NÍVEL MÁXIMO') : `${escTr('XP')} ${xp} / ${need}`}</div>
    </div>
    ${capMsg}
    <div class="shop-upgrade-actions">
      ${weaponBtn}
      <button class="btn small" data-market-action="upgrade-xp" data-market-target="${esc(current.target)}" ${canXp ? '' : 'disabled'}>${escTr('USAR ESTRELA')}${starHave ? ` (${starHave})` : ''}</button>
    </div>
    <div class="shop-upgrade-hint">${escTr('O reforço direto é só para armas. A Estrela de Aprimoramento concede XP a qualquer equipamento.')}</div>
  </div>`;
}
function marketUpgradeLevel(target) {
  const found = resolveGearTarget(target);
  if (!found) { marketSay('Este item não está mais disponível.'); return; }
  const item = found.item;
  if (item.slot !== 'weapon') { marketSay('O reforço direto é só para armas.'); return; }
  if ((item.ilvl || 1) >= gearLevelCap(item)) { marketSay(marketReaction('cap', itemName(item))); return; }
  const core = makeMaterial('forge_core');
  const coreCost = gearUpgradeCoreCost(item);
  const goldCost = gearUpgradeGoldCost(item);
  const have = bagQtyOf(core.key);
  if (have < coreCost) {
    marketSay(marketReaction('missing', null, { n: coreCost - have, material: itemName(core) }));
    return;
  }
  if (GOLD < goldCost) { marketSay(marketReaction('poor')); return; }
  // Retira o item antes de gastar: se ele sumiu, nada é cobrado.
  const taken = takeGearForUpgrade(resolveGearTarget(target));
  if (!taken) { marketSay('Este item não está mais disponível.'); return; }
  removeBagQty(core.key, coreCost);
  GOLD -= goldCost;
  upgradeGearLevel(taken.item, 1);
  MARKET.upgradeSel = returnGearAfterUpgrade(taken);
  markSave();
  updateMarketGold();
  if (typeof renderBag === 'function' && UI_PANEL === 'bag') renderBag();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('upgrade', itemName(taken.item)));
  if (typeof showToast === 'function') {
    showToast('Arma reforçada', `${itemName(taken.item)} · Nível ${taken.item.ilvl}/${gearLevelCap(taken.item)}`, taken.item.icon, taken.item.rarity);
  }
}
function marketUpgradeXp(target) {
  const found = resolveGearTarget(target);
  if (!found) { marketSay('Este item não está mais disponível.'); return; }
  const item = found.item;
  if ((item.ilvl || 1) >= gearLevelCap(item)) { marketSay(marketReaction('cap', itemName(item))); return; }
  const star = makeMaterial('upgrade_star');
  if (bagQtyOf(star.key) < 1) {
    marketSay(marketReaction('missing', null, { n: 1, material: itemName(star) }));
    return;
  }
  const gained = gearXpForStar(item);
  const taken = takeGearForUpgrade(resolveGearTarget(target));
  if (!taken) { marketSay('Este item não está mais disponível.'); return; }
  removeBagQty(star.key, 1);
  addGearXp(taken.item, gained);
  MARKET.upgradeSel = returnGearAfterUpgrade(taken);
  markSave();
  updateMarketGold();
  if (typeof renderBag === 'function' && UI_PANEL === 'bag') renderBag();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('upgradeXp', itemName(taken.item)));
  if (typeof showToast === 'function') {
    showToast('Equipamento aprimorado', `${itemName(taken.item)} · Nível ${taken.item.ilvl}/${gearLevelCap(taken.item)}`, star.icon, star.rarity);
  }
}
function marketShopRow(a) {
  if (a.act === 'character') return marketCharacterRow(a);
  if (a.act === 'craft') return marketCraftRow(a);
  if (a.act === 'upgrade') return marketUpgradeRow(a);
  const tr = window.tr || ((s) => s);
  const item = marketActionItem(a);
  const name = item ? itemName(item) : a.label;
  const effect = item ? itemEffectText(item) : '';
  const owned = item ? bagQtyOf(item.key) : 0;
  const sub = item ? `${RARITY_LABEL[item.rarity] || 'Comum'} · ${slotLabel(item.type)}` : '';
  const isAmber = a.act === 'potion' && a.key === 'revive';
  const amberUsed = isAmber ? amberPurchasesUsed() : 0;
  const amberLeft = isAmber ? amberPurchasesLeft() : 0;
  const limitSub = isAmber ? ` · <span class="shop-item-limit">${esc(tr('COMPRAS NO MÊS'))}: ${amberUsed}/${AMBER_MONTHLY_LIMIT}</span>` : '';
  const buyLabel = isAmber && amberLeft <= 0 ? tr('LIMITE DO MÊS') : tr('COMPRAR');
  return `<div class="shop-item">
    <span class="shop-item-icon">${item ? iconMarkup(item.icon) : ''}</span>
    <div class="shop-item-info">
      <div class="shop-item-name rarity-${item ? (item.rarity || 'common') : 'common'}">${esc(name)}</div>
      <div class="shop-item-sub">${esc(sub)}${owned ? ` · <span class="shop-item-owned">${esc(tr('NA BOLSA'))}: ${owned}</span>` : ''}${limitSub}</div>
      ${effect ? `<div class="shop-item-effect">${esc(effect)}</div>` : ''}
      ${item && item.flavor ? `<div class="shop-item-flavor">${esc(itemFlavor(item))}</div>` : ''}
    </div>
    <div class="shop-item-buy">
      <div class="shop-item-price"><span class="coin"></span><b>${a.cost || 0}</b></div>
      <button class="btn small primary" data-market-action="${a.act}" data-market-key="${a.key || ''}" data-market-cost="${a.cost || 0}" ${isAmber && amberLeft <= 0 ? 'disabled' : ''}>${esc(buyLabel)}</button>
    </div>
  </div>`;
}
function refreshMarketShop() {
  const npc = MARKET.selected;
  if (!npc || !els.marketShopList || !els.marketShop || els.marketShop.classList.contains('hidden')) return;
  const scroll = els.marketShopList.scrollTop;
  const picker = document.getElementById('market-upgrade-picker');
  const pickerScroll = picker ? picker.scrollTop : 0;
  els.marketShopList.innerHTML = (npc.actions || []).map(marketShopRow).join('');
  els.marketShopList.scrollTop = scroll;
  const nextPicker = document.getElementById('market-upgrade-picker');
  if (nextPicker) nextPicker.scrollTop = pickerScroll;
}
function openMarketShop(npc) {
  if (!npc) return;
  const actions = npc.actions || [];
  // NPC sem loja só mostra a fala.
  if (!actions.length) {
    hideMarketShop();
    const line = marketPickLine(npc, 'lines', npc.line);
    npc.bubbleText = line;
    npc.bubbleUntil = performance.now() + 5200;
    if (typeof showToast === 'function') {
      showToast(typeof window.tr === 'function' ? window.tr(npc.name) : npc.name, line, 'coin');
    }
    return;
  }
  MARKET.selected = npc;
  if (els.marketShopIcon) els.marketShopIcon.innerHTML = `<img src="${npc.portrait}" alt="">`;
  if (els.marketShopName) els.marketShopName.textContent = typeof window.tr === 'function' ? window.tr(npc.name) : npc.name;
  if (els.marketShopRole) els.marketShopRole.textContent = typeof window.tr === 'function' ? window.tr(npc.role) : npc.role;
  marketSay(marketPickLine(npc, 'lines', npc.line));
  if (els.marketShopList) els.marketShopList.innerHTML = actions.map(marketShopRow).join('');
  updateMarketGold();
  if (els.marketShop) els.marketShop.classList.remove('hidden');
  if (els.marketShopList) els.marketShopList.scrollTop = 0;
}
function marketBuyPotion(kind, cost) {
  // Limite mensal do Âmbar da Segunda Chama (3 compras por mês, somando Ugor e Vaskra).
  if (kind === 'revive' && amberPurchasesLeft() <= 0) {
    marketSay(marketReaction('limit'));
    return;
  }
  const potion = makePotion(kind);
  if (GOLD < cost) { marketSay(marketReaction('poor')); return; }
  if (!addToBag(potion, 1)) { marketSay(marketReaction('full')); return; }
  if (kind === 'revive' && !recordAmberPurchase()) {
    // Corrida/estado inconsistente: desfaz a compra em vez de passar do limite.
    removeBagQty(potion.key, 1);
    marketSay(marketReaction('limit'));
    return;
  }
  GOLD -= cost; markSave(); updateMarketGold();
  if (typeof renderBag === 'function' && UI_PANEL === 'bag') renderBag();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('buy', itemName(potion)));
}
function marketBuyFood(key, cost) {
  const food = makeFood(key);
  if (GOLD < cost) { marketSay(marketReaction('poor')); return; }
  if (!addToBag(food, 1)) { marketSay(marketReaction('full')); return; }
  GOLD -= cost; markSave(); updateMarketGold();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('buy', itemName(food)));
}
function marketBuyMaterial(key, cost) {
  const mat = makeMaterial(key);
  if (GOLD < cost) { marketSay(marketReaction('poor')); return; }
  if (!addToBag(mat, 1)) { marketSay(marketReaction('full')); return; }
  GOLD -= cost; markSave(); updateMarketGold();
  if (typeof renderBag === 'function' && UI_PANEL === 'bag') renderBag();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('buy', itemName(mat)));
}
function marketCraft(key) {
  const recipe = CRAFT_RECIPES.find((r) => r.key === key);
  if (!recipe) return;
  const mat = makeMaterial(recipe.material);
  const have = bagQtyOf(mat.key);
  if (GOLD < recipe.gold) { marketSay(marketReaction('poor')); return; }
  if (have < recipe.qty) {
    marketSay(marketReaction('missing', null, { n: recipe.qty - have, material: itemName(mat) }));
    return;
  }
  if (!removeBagQty(mat.key, recipe.qty)) {
    marketSay(marketReaction('missing', null, { n: recipe.qty, material: itemName(mat) }));
    return;
  }
  const weapon = makeCraftedWeapon(recipe);
  addToBag(weapon, 1);
  BAG_NEW = true;
  GOLD -= recipe.gold;
  markSave();
  updateMarketGold();
  if (typeof renderBag === 'function' && UI_PANEL === 'bag') renderBag();
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('craft', itemName(weapon)));
  if (typeof showToast === 'function') showToast('Relíquia forjada', `${itemName(weapon)} · ${typeof window.tr === 'function' ? window.tr('Nível') : 'Nível'} ${weapon.ilvl}`, weapon.icon, 'mythic');
}
function marketBuyCharacter(id, cost) {
  const c = CHARS.find((ch) => ch.id === id);
  if (!c) return;
  if (charOwned(id)) { marketSay('Este herói já pertence à sua companhia.'); return; }
  if (GOLD < cost) { marketSay(marketReaction('poor')); return; }
  GOLD -= cost;
  OWNED_CHARS.push(id);
  if (typeof backfillItemDex === 'function') backfillItemDex(true);
  markSave();
  if (typeof saveGame === 'function') saveGame();
  updateMarketGold();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  refreshMarketShop();
  marketSay(marketReaction('character', c.name));
  showToast('Herói recrutado', c.name + ' está disponível na tela de equipe.', c.sul, 'rare');
}
function marketRest(cost) {
  if (!RUN_ACTIVE) { marketSay('A taverna só serve quem está em jornada. Comece uma e volte.'); return; }
  if (TEAM_HP >= TEAM_HP_MAX) { marketSay('A equipe já está com a vida cheia.'); return; }
  if (GOLD < cost) { marketSay('Ouro insuficiente. O descanso não é de graça.'); return; }
  const before = TEAM_HP;
  GOLD -= cost;
  healPool(Math.max(1, Math.round(TEAM_HP_MAX * 0.25)));
  markSave(); updateMarketGold();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
  marketSay('A equipe recuperou ' + Math.round(TEAM_HP - before) + ' de vida.');
}
function marketLoop(now) {
  if (UI_SCREEN !== 'market') { MARKET.raf = 0; return; }
  // A cena do mercado é estática (fundo com fade lento) — 30 fps bastam.
  if (now - MARKET.lastDraw >= 33) {
    MARKET.lastDraw = now;
    drawMarket(now);
  }
  MARKET.raf = requestAnimationFrame(marketLoop);
}
function drawMarket(now) {
  const cv = els.marketCanvas;
  if (!cv) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const uiScale = Math.max(1, W / Math.max(1, cv.clientWidth || W));
  g.clearRect(0, 0, W, H);
  g.imageSmoothingEnabled = true;
  const t = now - MARKET.startedAt;
  const period = 2000, fade = 500;
  const idx = Math.floor(t / period) % MARKET_BG.length;
  const next = (idx + 1) % MARKET_BG.length;
  const phase = t % period;
  const alpha = phase > period - fade ? (phase - (period - fade)) / fade : 0;
  let im = MARKET_BG[idx];
  if (!marketImgReady(im)) {
    // Enquanto um fundo carrega, mantém o último fundo pronto em vez de piscar preto.
    for (let k = 1; k < MARKET_BG.length; k++) {
      const prev = MARKET_BG[(idx - k + MARKET_BG.length) % MARKET_BG.length];
      if (marketImgReady(prev)) { im = prev; break; }
    }
  }
  if (marketImgReady(im)) g.drawImage(im, 0, 0, W, H);
  else {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1e1628'); sky.addColorStop(0.55, '#120d19'); sky.addColorStop(1, '#07060c');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
  }
  const nextIm = MARKET_BG[next];
  if (alpha > 0 && marketImgReady(nextIm) && nextIm !== im) {
    g.globalAlpha = alpha; g.drawImage(nextIm, 0, 0, W, H); g.globalAlpha = 1;
  }
  const grd = g.createLinearGradient(0, H * 0.78, 0, H);
  grd.addColorStop(0, 'rgba(4,3,8,0)'); grd.addColorStop(1, 'rgba(4,3,8,.62)');
  g.fillStyle = grd; g.fillRect(0, H * 0.78, W, H * 0.22);

  g.imageSmoothingEnabled = false;
  for (const npc of MARKET.npcs) {
    let ready = false;
    const bob = Math.sin(now / 900 + npc.phase) * 2;
    const sh = MARKET_SHEETS[npc.sheet];
    if (marketImgReady(sh)) {
      const s = npc.scale || 1;
      const fr = Math.floor(now / (1000 / (npc.fps || 10)) + npc.phase * 4) % npc.frames;
      const shW = Math.max(18, npc.fw * 0.12 * s);
      g.fillStyle = 'rgba(0,0,0,.38)';
      g.beginPath(); g.ellipse(npc.x, npc.y + 1, shW, 7, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(sh, fr * npc.fw, 0, npc.fw, npc.fh,
        npc.x - npc.ax * s, npc.y - npc.ay * s + bob, npc.fw * s, npc.fh * s);
      ready = true;
    }
    if (!ready) continue;

    if (now > npc.bubbleUntil) {
      npc.bubbleText = '';
      if (now >= npc.bubbleNext) {
        npc.bubbleText = marketPickLine(npc, 'lines', npc.line);
        npc.bubbleUntil = now + 5200;
        npc.bubbleNext = now + 13000 + Math.random() * 9000;
      }
    }
    if (MARKET.selected === npc) npc.bubbleText = '';

    g.imageSmoothingEnabled = true;
    const fs = 13 * uiScale;
    const padX = 7 * uiScale;
    const plateH = 20 * uiScale;
    const labelSource = uiScale > 1.8 ? (npc.short || npc.name) : npc.name;
    const label = typeof window.tr === 'function' ? window.tr(labelSource) : labelSource;
    g.font = `700 ${fs}px Cinzel, Georgia, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = g.measureText(label).width;
    const plateLift = npc.labelLift || 176;
    const ly = npc.y - plateLift - (plateH - 20) / 2;
    const hovered = MARKET.hover === npc;
    g.fillStyle = hovered ? 'rgba(60,38,20,.92)' : 'rgba(6,5,9,.78)';
    g.fillRect(npc.x - tw / 2 - padX, ly - plateH / 2, tw + padX * 2, plateH);
    g.strokeStyle = hovered ? 'rgba(255,200,110,.8)' : 'rgba(201,163,92,.28)';
    g.lineWidth = 1; g.strokeRect(npc.x - tw / 2 - padX, ly - plateH / 2, tw + padX * 2, plateH);
    g.fillStyle = hovered ? '#ffe3a8' : '#d9c39a';
    g.fillText(label, npc.x, ly + fs * 0.04);
    if (npc.bubbleText) drawMarketBubble(g, npc, uiScale, W, now);
    g.imageSmoothingEnabled = false;
  }
}

function drawMarketBubble(g, npc, uiScale, stageW, now) {
  const fs = Math.round(14 * uiScale);
  g.font = `italic 500 ${fs}px "Cormorant Garamond", Georgia, serif`;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.imageSmoothingEnabled = true;
  const maxW = 270 * uiScale;
  const lines = [];
  let cur = '';
  for (const w of npc.bubbleText.split(' ')) {
    const test = cur ? cur + ' ' + w : w;
    if (cur && g.measureText(test).width > maxW) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  const lh = fs * 1.28;
  const padX = 12 * uiScale, padY = 8 * uiScale;
  let tw = 0;
  for (const l of lines) tw = Math.max(tw, g.measureText(l).width);
  const bw = tw + padX * 2;
  const bh = lines.length * lh + padY * 2;
  const tail = 7 * uiScale;
  const plateLift = npc.labelLift || 176;
  const plateTop = npc.y - plateLift - 10 * uiScale;
  const by = plateTop - 8 * uiScale - tail - bh;
  const bx = Math.max(8 * uiScale, Math.min(stageW - 8 * uiScale - bw, npc.x - bw / 2));
  const born = npc.bubbleUntil - 5200;
  const alpha = Math.max(0, Math.min(1, (now - born) / 300, (npc.bubbleUntil - now) / 500));
  if (alpha <= 0) return;
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(12,9,12,.92)';
  g.strokeStyle = 'rgba(201,163,92,.55)';
  g.lineWidth = 1;
  g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
  const tx = Math.max(bx + 14 * uiScale, Math.min(bx + bw - 14 * uiScale, npc.x));
  g.beginPath();
  g.moveTo(tx - tail * 0.7, by + bh);
  g.lineTo(tx + tail * 0.7, by + bh);
  g.lineTo(tx, by + bh + tail);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e2d2b4';
  for (let i = 0; i < lines.length; i++) g.fillText(lines[i], bx + padX, by + padY + i * lh);
  g.globalAlpha = 1;
}

function selectBack() {
  if (SELECT_RETURN === 'game' && RUN_ACTIVE) {
    const changed = SELECT_TEAM_BACKUP && (SELECT_TEAM_BACKUP.length !== TEAM.length || SELECT_TEAM_BACKUP.some((ci, i) => ci !== TEAM[i]));
    if (changed) {
      // A jornada em andamento continua com os mesmos lutadores; a nova equipe vale no próximo início.
      TEAM = SELECT_TEAM_BACKUP.slice();
      SELECTED = currentCi();
      markSave();
      showToast('Equipe mantida', 'As mudanças valem ao iniciar uma nova jornada.', 'user');
    }
    SELECT_TEAM_BACKUP = null;
    resumeGame();
    return;
  }
  SELECT_TEAM_BACKUP = null;
  openMenu();
}
function startRun() {
  if (typeof SFX !== 'undefined') SFX.unlock();
  clearPressed();
  TEAM = TEAM.filter((ci) => Number.isInteger(ci) && ci >= 0 && CHARS[ci] && charOwned(CHARS[ci].id)).slice(0, 4);
  if (!TEAM.length) TEAM = defaultTeam();
  SELECTED = TEAM[0];
  SELECTED_SLOT = 0;
  PLAYER_SLOT = 0;
  CUR = CHARS[TEAM[0]];
  TEAM.forEach((ci) => ensureHeroAssets(CHARS[ci], true));
  if (typeof warmTeamAssets === 'function') warmTeamAssets();
  if (typeof warmTeamVfx === 'function') setTimeout(warmTeamVfx, 6000);
  if (typeof warmTeamFrost === 'function') setTimeout(warmTeamFrost, 6000);
  P = makePlayer();
  P.ci = TEAM[0];
  P.maxHp = mhpOf(TEAM[0]);
  TEAM_AI = TEAM.slice(1).map((ci, k) => {
    const f = makeFighter(ci, W - 60 - k * 36, k + 1);
    return f;
  });
  initPool();
  clearCombatFx();
  resetStomp();
  WAVE_MAX = Math.max(1, Number(WAVE_MAX) || 1);
  const minStage = Math.max(1, WAVE_MAX - 3);
  WAVE = Math.max(minStage, Math.min(WAVE_MAX, Number(WAVE) || 1));
  resetCardRun();
  spawnT = 0; autoT = 0;
  WAVE_THEME = 'fungal'; WAVE_MIX = null;
  MONSTERS = [];
  startStage(WAVE, { ageCards: false });
  LOOT = []; LOOT_LOG = []; LOOT_LOG_ID = 1; LOOT_CHAT_SELECTED = null; LOOT_CHAT_SCROLL = 0; LOOT_CHAT_FRESH = 0; DMG_POPS = []; SHOCKS = []; SHAKE = 0;
  BAG_SELECTED = -1; BAG_NEW = false;
  // Só define o padrão; não sobrescreve a escolha salva do jogador.
  if (OPTIONS.auto === undefined) OPTIONS.auto = true;
  applyOptions();
  RUN_ACTIVE = true;
  SAVE_STARTED = true;
  SAVE_EXISTED = true;
  SELECT_TEAM_BACKUP = null;
  setScreen('game');
  actionBarChar = '';
  renderActionBar();
  renderParty();
  renderQuickBag();
  renderLootChat();
  updateHUD(performance.now(), true);
  markSave();
  const teamLabel = TEAM.length > 1 ? 'campeões' : 'campeão';
  showToast(WAVE > 1 ? 'A jornada continua' : 'A jornada começa', `Estágio ${WAVE} · ${TEAM.length} ${teamLabel}`, 'skull');
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.onRunStart === 'function') {
    try { window.CasteloMeta.onRunStart(); } catch (e) { /* meta opcional */ }
  }
}
function continueGame() {
  if (RUN_ACTIVE) resumeGame();
  else if (TEAM.length) startRun();
  else openSelect();
}
function newGame() {
  const hasJourney = RUN_ACTIVE || SAVE_EXISTED;
  if (hasJourney && !confirm('Começar um novo jogo apaga itens, ouro, níveis e habilidades. Heróis recrutados e a Enciclopédia são mantidos. Continuar?')) return;
  if (hasJourney) {
    resetProgress();
    SAVE_EXISTED = false;
  }
  RUN_ACTIVE = false;
  resetRuntime();
  SELECT_RETURN = 'menu';
  setScreen('select');
}
function resetRuntime() {
  RUN_ACTIVE = false;
  UI_PANEL = null;
  TEAM_AI = [];
  MONSTERS = [];
  LOOT = [];
  LOOT_LOG = [];
  LOOT_LOG_ID = 1;
  LOOT_CHAT_SELECTED = null;
  LOOT_CHAT_SCROLL = 0;
  LOOT_CHAT_FRESH = 0;
  DMG_POPS = [];
  SHOCKS = []; SHAKE = 0;
  resetStomp(); WAVE = 1; WAVE_MAX = 1;
  waveSpawned = 0; waveKilled = 0; waveWait = 0; waveEnding = false; waveFailed = false;
  waveTimeLeft = 0;
  resetCardRun();
  spawnT = 0; autoT = 0;
  SELECT_TEAM_BACKUP = null;
  PLAYER_SLOT = 0;
  const first = TEAM[0] !== undefined ? TEAM[0] : 0;
  CUR = CHARS[first];
  P = makePlayer();
  P.ci = first;
  P.maxHp = mhpOf(first);
  initPool();
  clearCombatFx();
  SELECTED = first;
  SELECTED_SLOT = 0;
  BAG_SELECTED = -1; BAG_NEW = false;
  BAG_FILTER = 'all';
  SKILL_SELECTED = null;
  DRAG = null;
  hideTooltip();
  lastBossHtml = ''; lastNoticeHtml = '';
  partySig = ''; quickSig = '';
  lastPartyAt = 0; lastQuickAt = 0; lastBossAt = 0; lastNoticeAt = 0;
  ESSENCE_WARN_AT = 0;
  hidePanels();
}
/* ---------- seleção ---------- */
function renderSelect() {
  SELECTED = clamp(SELECTED, 0, CHARS.length - 1);
  if (!charOwned(CHARS[SELECTED].id)) {
    const teamOwned = TEAM.find((i) => charOwned(CHARS[i].id));
    SELECTED = teamOwned !== undefined ? teamOwned : Math.max(0, CHARS.findIndex((ch) => charOwned(ch.id)));
  }
  const c = selectedChar();
  els.selectName.textContent = c.name;
  els.selectClass.textContent = c.classe;
  const t = statTotals(SELECTED);
  const abilities = abilityList(c).map((ab) => `<div class="ability-row"><span class="ability-icon">${iconMarkup(abilityIcon(ab))}</span><span class="ability-info"><span class="ability-name">${esc(ab.nome)}</span><span class="ability-meta">${esc(ab.key.toUpperCase())} · ${abilityCost(ab)} essência · ${(cooldownOf(SELECTED, ab.tag) / 60).toFixed(1)}s</span></span></div>`).join('');
  els.selectInfo.innerHTML = `<div class="box-title">${esc(c.classe)} · ${esc(c.classRole || c.papel)}</div>
    <div class="stat-grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px">
      <div class="stat-row"><span class="stat-label">Vida</span><span class="stat-value">${mhpOf(SELECTED)}</span></div>
      <div class="stat-row"><span class="stat-label">Dano</span><span class="stat-value">+${forBonus(SELECTED) + t.atk} <small>${t.dmg ? '+' + t.dmg + '%' : ''}</small></span></div>
      <div class="stat-row"><span class="stat-label">Defesa</span><span class="stat-value">${t.def}%</span></div>
      <div class="stat-row"><span class="stat-label">Crítico</span><span class="stat-value">${t.crit}%</span></div>
      <div class="stat-row stat-wide"><span class="stat-label">Atributos</span><span class="stat-value">FOR ${attrOf(SELECTED, 'for')} · VIT ${attrOf(SELECTED, 'vit')} · AGI ${attrOf(SELECTED, 'agi')}</span></div>
      <div class="stat-note stat-wide">${esc(attrScaleNote(SELECTED))}</div>
    </div>
    <div class="char-abilities">${abilities}</div>`;
  els.selectRoster.innerHTML = CHARS.map((ch, i) => {
    const owned = charOwned(ch.id);
    const inTeam = TEAM.filter((x) => x === i).length;
    return `<button class="roster-card ${i === SELECTED ? 'active' : ''} ${owned ? '' : 'locked'}" data-select="${i}" ${owned ? '' : 'data-locked="1"'} title="${owned ? esc(ch.name) : 'Herói bloqueado — recrute na Vaskra, no Mercado Noturno'}">
      <img src="${portraitSrc(ch)}" alt="${esc(ch.name)}">
      <span class="r-name">${esc(ch.short || ch.name)}</span>
      <span class="r-class">${esc(ch.classe)}</span>
      ${owned && inTeam ? `<span class="r-inteam">×${inTeam}</span>` : ''}
      ${owned ? '' : '<span class="r-lock">RECRUTE</span>'}
    </button>`;
  }).join('');
  els.teamCount.textContent = `${TEAM.length}/4`;
  els.teamSlots.innerHTML = Array.from({ length: 4 }, (_, slot) => {
    const ci = TEAM[slot];
    if (ci === undefined) return `<div class="team-slot empty" data-team-slot="${slot}" title="Vaga vazia"><span class="t-empty-plus">+</span><span class="t-empty-label">VAGA</span></div>`;
    const ch = CHARS[ci];
    return `<div class="team-slot removable ${slot === 0 ? 'active' : ''}" data-team-slot="${slot}" data-team-ci="${ci}" data-team-remove="${slot}" title="${esc(ch.name)} · ${slot === 0 ? 'Controlado · ' : ''}clique para remover da equipe">
      <img src="${portraitSrc(ch)}" alt="${esc(ch.name)}">
      <span class="t-info"><span class="t-name">${esc(ch.name)}</span><span class="t-class">${esc(ch.classe)}</span>${slot === 0 ? '<span class="t-active-tag">CONTROLADO</span>' : '<span class="t-control">CLIQUE PARA REMOVER</span>'}</span>
      <button class="t-remove" data-team-remove="${slot}" aria-label="Remover ${esc(ch.name)} da equipe">×</button>
    </div>`;
  }).join('');
  const selectedOwned = charOwned(c.id);
  els.selectAdd.disabled = TEAM.length >= 4 || !selectedOwned;
  els.selectAdd.textContent = TEAM.length >= 4 ? 'EQUIPE CHEIA' : (selectedOwned ? 'ADICIONAR À EQUIPE' : 'HERÓI BLOQUEADO');
  els.selectStart.disabled = TEAM.length === 0;
  els.selectStart.textContent = TEAM.length
    ? `${RUN_ACTIVE ? 'INICIAR NOVA JORNADA' : 'INICIAR JORNADA'} · ${TEAM.length}/4`
    : 'ESCOLHA AO MENOS UM';
  drawCharPreview(els.selectCanvas, SELECTED, performance.now());
}

/* ---------- ficha ---------- */
function renderCharRoster() {
  els.charRoster.innerHTML = characterPriorityOrder().map((i) => {
    const c = CHARS[i];
    const owned = charOwned(c.id);
    const inTeam = TEAM.includes(i);
    return `<button class="char-roster-card ${i === SELECTED ? 'active' : ''} ${owned ? '' : 'locked'}" data-char-roster="${i}" ${owned ? '' : 'data-locked="1"'} title="${owned ? esc(c.name) : 'Herói bloqueado — recrute na Vaskra'}">
      <img src="${portraitSrc(c)}" alt="${esc(c.name)}">
      ${owned && inTeam ? '<span class="cr-inteam">◆</span>' : ''}
      ${owned ? '' : '<span class="cr-lock">BLOQ.</span>'}
    </button>`;
  }).join('');
}
function equipmentItem(slotKey) {
  const eq = EQUIP[CHARS[SELECTED].id];
  return eq ? eq[slotKey] : null;
}
function equipSlotHtml(slot) {
  const item = equipmentItem(slot.key);
  return `<div class="equip-slot ${item ? 'rarity-' + item.rarity : ''}" data-slot="${slot.key}" ${item ? `data-tip="equip:${slot.key}" draggable="true"` : ''}>
    ${item ? `<span class="slot-icon">${iconMarkup(item.icon)}</span>` : `<span class="slot-icon" style="opacity:.22">${iconSvg(slot.icon)}</span>`}
    <span class="slot-label">${esc(slot.label)}</span>
  </div>`;
}
function renderCharacter() {
  hideTooltip();
  SELECTED = clamp(SELECTED, 0, CHARS.length - 1);
  const c = selectedChar();
  const L = LEVELS[SELECTED];
  const t = statTotals(SELECTED);
  const need = xpNeed(L.lvl);
  els.charPanelSub.textContent = 'Ficha completa · ' + c.name;
  els.charName.textContent = c.name;
  els.charClass.textContent = c.classe;
  els.charLevel.innerHTML = `NÍVEL <b>${L.lvl}</b>`;
  els.charXp.innerHTML = `XP <b>${Math.floor(Math.min(1, L.xp / need) * 100)}%</b>`;
  renderCharRoster();
  const left = EQUIP_SLOTS.filter((s) => s.side === 'left').map(equipSlotHtml).join('');
  const right = EQUIP_SLOTS.filter((s) => s.side === 'right').map(equipSlotHtml).join('');
  const extra = EQUIP_SLOTS.filter((s) => s.side === 'extra').map(equipSlotHtml).join('');
  els.dollLeft.innerHTML = left;
  els.dollRight.innerHTML = right;
  if (els.charAccessories) els.charAccessories.innerHTML = extra;
  els.charStats.innerHTML = `
    <div class="stat-row"><span class="stat-label">Vida máxima</span><span class="stat-value">${mhpOf(SELECTED)}</span></div>
    <div class="stat-row"><span class="stat-label">Dano</span><span class="stat-value">+${forBonus(SELECTED) + t.atk} <small>${t.dmg ? '+' + t.dmg + '%' : ''}</small></span></div>
    <div class="stat-row"><span class="stat-label">Defesa</span><span class="stat-value">${t.def}%</span></div>
    <div class="stat-row"><span class="stat-label">Agilidade</span><span class="stat-value">${attrOf(SELECTED, 'agi')} <small>${t.agi ? '+' + t.agi + '%' : ''}</small></span></div>
    <div class="stat-row"><span class="stat-label">Crítico</span><span class="stat-value">${t.crit}%</span></div>
    <div class="stat-row"><span class="stat-label">Recarga</span><span class="stat-value">-${Math.round(totalCdrOf(SELECTED))}%</span></div>
    <div class="stat-row"><span class="stat-label">Roubo de vida</span><span class="stat-value">${t.leech}%</span></div>
    <div class="stat-row stat-wide"><span class="stat-label">Atributos</span><span class="stat-value">FOR ${attrOf(SELECTED, 'for')} · VIT ${attrOf(SELECTED, 'vit')} · AGI ${attrOf(SELECTED, 'agi')}</span></div>
    <div class="stat-note stat-wide">${esc(attrScaleNote(SELECTED))}</div>`;
  els.charAbilities.innerHTML = abilityList(c).map((ab) => `<div class="ability-row"><span class="ability-icon">${iconMarkup(abilityIcon(ab))}</span><span class="ability-info"><span class="ability-name">${esc(ab.nome)}</span><span class="ability-meta">${esc(ab.key.toUpperCase())} · ${abilityCost(ab)} essência · ${(cooldownOf(SELECTED, ab.tag) / 60).toFixed(1)}s</span><span class="ability-desc">${esc(abilityDescription(ab, SELECTED))}</span></span></div>`).join('');
  const role = window.GAME_LANG === 'en' && window.tr ? window.tr(c.classRole || '') : (c.classRole || '');
  els.charLore.innerHTML = `<b>${esc(c.classe)}</b> · ${esc(role)}<br>${esc(charDescription(c))}<br><span style="font-size:12px">Bolsa compartilhada · o equipamento pertence a ${esc(c.name)}.</span>`;
  els.charBagGrid.innerHTML = bagGridHtml(16, true);
  els.charAutoEquip.textContent = 'AUTO-EQUIPAR ' + (c.short || c.name).toUpperCase();
  els.charAutoEquip.title = window.GAME_LANG === 'en'
    ? `Auto-equips the best items in the bag on ${c.name}`
    : 'Equipa automaticamente os melhores itens da bolsa em ' + c.name;
  drawCharPreview(els.charPreview, SELECTED, performance.now());
}
function autoEquipCurrentUi() {
  const result = autoEquipCharacter(SELECTED);
  BAG_SELECTED = -1;
  renderCharacter();
  renderQuickBag();
  updateHUD(performance.now(), true);
  if (result.equipped) {
    const label = result.equipped === 1 ? '1 item equipado' : result.equipped + ' itens equipados';
    showToast('Auto-equipar', label + ' em ' + CHARS[SELECTED].name, 'star', 'rare');
  } else {
    showToast('Auto-equipar', 'Nenhum item melhor na bolsa para ' + CHARS[SELECTED].name, 'bag');
  }
}
function autoEquipAllUi() {
  const result = autoEquipTeamCharacters();
  BAG_SELECTED = -1;
  renderCharacter();
  renderQuickBag();
  updateHUD(performance.now(), true);
  if (result.equipped) {
    const en = window.GAME_LANG === 'en';
    const itemLabel = result.equipped === 1
      ? (en ? '1 item equipped' : '1 item equipado')
      : (en ? result.equipped + ' items equipped' : result.equipped + ' itens equipados');
    const charLabel = result.characters === 1
      ? (en ? '1 team member' : '1 personagem da equipe')
      : (en ? result.characters + ' team members' : result.characters + ' personagens da equipe');
    showToast('Auto-equipar', itemLabel + (en ? ' on ' : ' em ') + charLabel, 'star', 'rare');
  } else {
    showToast('Auto-equipar', 'Nenhum item melhor na bolsa', 'bag');
  }
}
/* ---------- bolsa ---------- */
function bagMatches(item) {
  if (!item) return false;
  if (BAG_FILTER === 'all') return true;
  if (BAG_FILTER === 'equipment') return item.type === 'equipment';
  if (BAG_FILTER === 'consumable') return item.type === 'potion' || item.type === 'food';
  if (BAG_FILTER === 'potion') return item.type === 'potion';
  if (BAG_FILTER === 'material') return item.type === 'material';
  return true;
}
function bagGridHtml(limit = 0, mini = false) {
  const entries = [];
  BAG.forEach((slot, idx) => { if (slot && slot.item && bagMatches(slot.item)) entries.push({ slot, idx }); });
  const list = mini ? BAG.slice(0, limit).map((slot, idx) => slot && slot.item ? { slot, idx } : null) : entries;
  // Sem limite de espaço: mostra todos os itens (e um mínimo de casas vazias para o grid).
  const total = mini ? limit : Math.max(10, entries.length);
  let html = '';
  for (let i = 0; i < total; i++) {
    const e = list[i];
    if (!e) { html += `<div class="bag-slot empty"></div>`; continue; }
    const item = e.slot.item;
    html += `<div class="bag-slot rarity-${item.rarity} ${BAG_SELECTED === e.idx ? 'selected' : ''}" data-idx="${e.idx}" data-tip="bag:${e.idx}" draggable="true">
      <span class="item-icon">${iconMarkup(item.icon)}</span>
      ${e.slot.qty > 1 ? `<span class="stack">${e.slot.qty}x</span>` : ''}
      ${BAG_NEW ? '<span class="new-dot"></span>' : ''}
    </div>`;
  }
  return html;
}
function statDiffHtml(item) {
  if (item.type !== 'equipment') return `<div class="item-stat-line"><span>${item.type === 'potion' ? 'Consumível' : item.type === 'material' ? 'Material' : 'Item'}</span><b>—</b></div>`;
  const eq = equippedFor(item);
  if (!eq) return '<div class="item-stat-line"><span>Nada equipado</span><b>—</b></div>';
  const keys = new Set([...Object.keys(item.stats || {}), ...Object.keys(eq.stats || {})]);
  let html = '';
  for (const k of keys) {
    const a = (eq.stats && eq.stats[k]) || 0, b = (item.stats && item.stats[k]) || 0;
    const d = b - a;
    if (!d) continue;
    const pct = ['dmg', 'def', 'agi', 'crit', 'cdr', 'leech'].includes(k);
    const label = statName(k);
    const vs = window.GAME_LANG === 'en' ? 'vs. equipped' : 'vs. equipado';
    html += `<div class="item-stat-line"><span>${vs} (${label})</span><b class="${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '+' : ''}${d}${pct ? '%' : ''}</b></div>`;
  }
  return html || `<div class="item-stat-line"><span>${window.GAME_LANG === 'en' ? 'vs. equipped' : 'vs. equipado'}</span><b>—</b></div>`;
}
function equippedFor(item) {
  const eq = EQUIP[CHARS[SELECTED].id];
  if (!eq) return null;
  if (item.slot === 'ring') return eq.ring1 || eq.ring2 || null;
  return eq[item.slot] || null;
}
function itemStatsRows(item) {
  const pct = ['dmg', 'def', 'agi', 'crit', 'cdr', 'leech'];
  return Object.entries(item.stats || {}).filter(([, v]) => v).map(([k, v]) => `<div class="item-stat-line"><span>${statName(k)}</span><b>+${v}${pct.includes(k) ? '%' : ''}</b></div>`).join('');
}
function itemEffectText(item) {
  const tr = window.tr || ((s) => s);
  const en = window.GAME_LANG === 'en';
  if (item.type === 'potion') {
    if (item.potion === 'revive') return en ? 'Revives the team with 30% of max health. Use when the team falls.' : 'Revive a equipe com 30% da vida máxima. Use quando a equipe cair.';
    if (item.potion === 'health') return en ? 'Restores 35% of max health.' : 'Recupera 35% da vida máxima.';
    if (item.potion === 'essence') return en ? 'Restores 55 essence.' : 'Recupera 55 de essência.';
    return en ? 'Restores 50% health, 60 essence and grants +20% damage for 15s.' : 'Recupera 50% da vida, 60 de essência e concede +20% de dano por 15s.';
  }
  if (item.type === 'food') {
    const u = item.use || {};
    const def = typeof FOOD_DEFS !== 'undefined' ? FOOD_DEFS.find((f) => f.key === item.food || 'food_' + f.key === item.key) : null;
    const fx = def ? def.fx : u.fx;
    if (!fx) return en ? 'Buff food.' : 'Comida de buff.';
    const label = tr(fx.label || 'reforço temporário');
    return en ? `${label} · lasts 1 stage` : `${label} · dura 1 estágio`;
  }
  if (item.type === 'material') {
    if (item.key === 'mat_forge_core') {
      return en ? 'Weapon reinforcement material. The caravan consumes cores and gold to raise a weapon level.' : 'Material de reforço de armas. A caravana consome núcleos e ouro para subir um nível da arma.';
    }
    if (item.key === 'mat_upgrade_star') {
      return en ? 'Grants 25% of the XP needed for the next level of any weapon, armor or accessory.' : 'Concede 25% do XP necessário para o próximo nível de qualquer arma, armadura ou acessório.';
    }
  }
  return '';
}
function itemClassUseLabel(item) {
  const text = typeof itemClassUseText === 'function' ? itemClassUseText(item) : '';
  if (!text) return '';
  const tr = window.tr || ((s) => s);
  return text.split(' · ').map((name) => tr(name)).join(' · ');
}
function itemTooltipHtml(item) {
  const level = window.tr ? window.tr('Nível') : 'Nível';
  const classUse = itemClassUseLabel(item);
  const capLevel = item.type === 'equipment' ? gearLevelCap(item) : 0;
  const levelText = item.type === 'equipment' ? ` · ${level} ${item.ilvl || 1} / ${capLevel}` : '';
  const xp = item.type === 'equipment'
    ? `<div class="tt-sub">${(item.ilvl || 1) >= capLevel ? (window.tr ? window.tr('NÍVEL MÁXIMO') : 'NÍVEL MÁXIMO') : `XP ${item.xp || 0} / ${gearXpNeed(item.ilvl || 1)}`}</div>`
    : '';
  return `<div class="tt-icon">${iconMarkup(item.icon)}</div><div class="tt-name rarity-${item.rarity || 'common'}">${esc(itemName(item))}</div>
    <div class="tt-sub">${RARITY_LABEL[item.rarity] || 'Comum'} · ${esc(slotLabel(item.slot || item.type))}${levelText}</div>
    ${xp}
    ${classUse ? `<div class="tt-sub">${window.tr ? window.tr('USO') : 'USO'}: ${esc(classUse)}</div>` : ''}
    <div class="tt-rule"></div>
    <div class="tt-stats">${itemStatsRows(item)}</div>
    ${itemEffectText(item) ? `<div class="tt-effect">${esc(itemEffectText(item))}</div>` : ''}
    <div class="tt-compare">${statDiffHtml(item)}</div>
    <div class="tt-flavor">${esc(itemFlavor(item))}</div>
    <div class="tt-value">VALOR: ${item.value} ${window.tr ? window.tr('OURO') : 'OURO'}</div>`;
}
function showItemTooltip(item, target) {
  if (!item || !target) return;
  els.tooltip.innerHTML = itemTooltipHtml(item);
  els.tooltip.classList.remove('hidden');
  const r = target.getBoundingClientRect();
  const tw = Math.min(330, window.innerWidth - 24);
  let left = r.right + 10;
  if (left + tw > window.innerWidth - 10) left = r.left - tw - 10;
  left = clamp(left, 10, window.innerWidth - tw - 10);
  let top = r.top;
  const th = els.tooltip.offsetHeight || 260;
  top = clamp(top, 10, window.innerHeight - th - 10);
  els.tooltip.style.left = left + 'px';
  els.tooltip.style.top = top + 'px';
}
function hideTooltip() { els.tooltip.classList.add('hidden'); }
function itemFromTip(tip) {
  if (!tip) return null;
  const [kind, key] = tip.split(':');
  if (kind === 'bag') return BAG[+key] ? BAG[+key].item : null;
  if (kind === 'equip') return equipmentItem(key);
  return null;
}
function renderBagDetail() {
  if (BAG_SELECTED < 0 || !BAG[BAG_SELECTED]) {
    els.bagDetail.className = 'bag-detail empty';
    els.bagDetail.textContent = 'Selecione um item para ver os detalhes.';
    return;
  }
  const item = BAG[BAG_SELECTED].item;
  els.bagDetail.className = 'bag-detail';
  const canEquip = item.type === 'equipment';
  const classOk = canEquip ? canCharacterUseItem(SELECTED, item) : true;
  const classUse = canEquip ? itemClassUseLabel(item) : '';
  const canUse = (item.type === 'potion' || item.type === 'food') && RUN_ACTIVE && !P.dead;
  els.bagDetail.innerHTML = `<div class="detail-head">
      <div class="detail-icon">${iconMarkup(item.icon)}</div>
      <div class="detail-head-text">
        <div class="detail-title rarity-${item.rarity || 'common'}">${esc(itemName(item))}</div>
        <div class="detail-sub">${RARITY_LABEL[item.rarity] || 'Comum'} · ${esc(slotLabel(item.slot || item.type))}${item.type === 'equipment' ? ` · ${window.tr ? window.tr('Nível') : 'Nível'} ${item.ilvl || 1} / ${gearLevelCap(item)}` : ''}</div>
      </div>
    </div>
    <div class="detail-stats">${itemStatsRows(item)}</div>
    ${item.type === 'equipment' ? `<div class="detail-sub">${(item.ilvl || 1) >= gearLevelCap(item) ? (window.tr ? window.tr('NÍVEL MÁXIMO') : 'NÍVEL MÁXIMO') : `XP ${item.xp || 0} / ${gearXpNeed(item.ilvl || 1)}`}</div>` : ''}
    ${classUse ? `<div class="detail-sub">${window.tr ? window.tr('USO') : 'USO'}: ${esc(classUse)}</div>` : ''}
    ${itemEffectText(item) ? `<div class="detail-effect">${esc(itemEffectText(item))}</div>` : ''}
    <div class="detail-sub">COMPARAÇÃO</div>
    <div class="detail-stats">${canEquip ? statDiffHtml(item) : `<div class="item-stat-line"><span>${esc(slotLabel(item.type))}</span><b>—</b></div>`}</div>
    <div class="detail-flavor">${esc(itemFlavor(item))}</div>
    <div class="bag-actions">
      ${canEquip ? `<button class="btn small primary" data-bag-action="equip" ${classOk ? '' : 'disabled'}>${classOk ? `${window.tr ? window.tr('EQUIPAR EM') : 'EQUIPAR EM'} ${esc(CHARS[SELECTED].short || CHARS[SELECTED].name).toUpperCase()}` : (window.tr ? window.tr('CLASSE INCOMPATÍVEL') : 'CLASSE INCOMPATÍVEL')}</button>` : ''}
      ${canUse ? '<button class="btn small primary" data-bag-action="use">USAR</button>' : ''}
      <button class="btn small ghost" data-bag-action="destroy">DESCARTAR</button>
    </div>`;
}
function renderBag() {
  // A grade é recriada; sem esconder o tooltip ele pode ficar apontando para
  // um item que não existe mais naquele nó.
  hideTooltip();
  const total = bagItemCount();
  els.bagCap.textContent = `${total} ${total === 1 ? 'item' : 'itens'}`;
  els.bagGold.textContent = GOLD;
  els.bagGold2.textContent = GOLD;
  els.bagGrid.innerHTML = bagGridHtml();
  $$('.filter-btn', els.bagFilters).forEach((b) => b.classList.toggle('active', b.dataset.filter === BAG_FILTER));
  renderBagDetail();
  requestAnimationFrame(updateBagScrollHint);
}
function updateBagScrollHint() {
  if (!els.bagScrollHint || !els.bagBody) return;
  const open = els.panelBag && !els.panelBag.classList.contains('hidden');
  const more = open && els.bagBody.scrollHeight - els.bagBody.scrollTop - els.bagBody.clientHeight > 8;
  els.bagScrollHint.classList.toggle('hidden', !more);
}
function revealBagDetail() {
  if (!els.bagBody || !els.bagDetail) return;
  if (!window.matchMedia('(max-width: 760px)').matches) return;
  const body = els.bagBody.getBoundingClientRect();
  const detail = els.bagDetail.getBoundingClientRect();
  if (detail.top < body.top - 2 || detail.top > body.bottom - 40) {
    els.bagBody.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
function ownedCharacterAt(ci) {
  const idx = clamp(ci, 0, CHARS.length - 1);
  if (!charOwned(CHARS[idx].id)) {
    if (typeof showToast === 'function') showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user');
    return -1;
  }
  return idx;
}
function openBag() {
  BAG_NEW = false;
  openPanel('bag');
}
function openCharacter(ci, slot) {
  const idx = ownedCharacterAt(ci === undefined ? SELECTED : ci);
  if (idx < 0) return;
  SELECTED = idx;
  if (ci !== undefined) markSave();
  if (slot !== undefined) SELECTED_SLOT = slot;
  else if (TEAM[PLAYER_SLOT] === SELECTED) SELECTED_SLOT = PLAYER_SLOT;
  else SELECTED_SLOT = -1;
  openPanel('character');
}
function openSkills(ci) {
  const idx = ownedCharacterAt(ci === undefined ? SELECTED : ci);
  if (idx < 0) return;
  SELECTED = idx;
  if (ci !== undefined) markSave();
  openPanel('skills');
}
function sortBag() {
  const entries = BAG.filter(Boolean);
  const typeOrder = { equipment: 0, potion: 1, food: 2, material: 3 };
  const orderOf = (type) => (type in typeOrder ? typeOrder[type] : 9);
  entries.sort((a, b) => {
    const ia = a.item, ib = b.item;
    if (orderOf(ia.type) !== orderOf(ib.type)) return orderOf(ia.type) - orderOf(ib.type);
    if (ia.type === 'equipment') {
      const sa = EQUIP_SLOTS.findIndex((s) => s.type === ia.slot || (s.key === 'ring1' && ia.slot === 'ring'));
      const sb = EQUIP_SLOTS.findIndex((s) => s.type === ib.slot || (s.key === 'ring1' && ib.slot === 'ring'));
      if (sa !== sb) return sa - sb;
      if (RARITY_ORDER[ia.rarity] !== RARITY_ORDER[ib.rarity]) return RARITY_ORDER[ib.rarity] - RARITY_ORDER[ia.rarity];
    }
    return String(ia.name).localeCompare(String(ib.name));
  });
  BAG = entries;
  BAG_SELECTED = -1;
  markSave();
  renderBag();
}
/* ---------- habilidades ---------- */
const SKILL_MAX_RANK = 10;
// Custo do próximo rank: 1, 2, 4, 8... 512.
function skillUpgradeCost(rank) { return Math.pow(2, Math.max(0, rank)); }
function renderSkillRoster() {
  els.skillRoster.innerHTML = characterPriorityOrder().map((i) => {
    const c = CHARS[i];
    const owned = charOwned(c.id);
    return `<button class="char-roster-card ${i === SELECTED ? 'active' : ''} ${owned ? '' : 'locked'}" data-skill-roster="${i}" ${owned ? '' : 'data-locked="1"'} title="${owned ? esc(c.name) : 'Herói bloqueado — recrute na Vaskra'}">
      <img src="${portraitSrc(c)}" alt="${esc(c.name)}">
      <span class="sr-info"><span class="sr-name">${esc(c.short || c.name)}</span><span class="sr-class">${esc(c.classe)}</span></span>
      ${owned ? '' : '<span class="cr-lock">BLOQ.</span>'}
    </button>`;
  }).join('');
}
// Ícones de passiva por classe (prancha 2). A ordem segue a lista PASSIVES.
const PASSIVE_CLASS_ROW = { crimson: 'rogue', huntress: 'warrior', cyber: 'rogue', santuario: 'cleric', orc: 'warrior', inquisidor: 'cleric', magister: 'mage', hierofante: 'necromancer', guardiao: 'cleric', necromante: 'necromancer', samurai: 'warrior', relampago: 'warrior', sombrio: 'warrior', walker: 'warrior', drone: 'rogue', glacierbreaker: 'warrior', silverstorm: 'cleric', chieftain: 'warrior', elvenbow: 'rogue', silverveil: 'rogue' };
const PASSIVE_ICON_ORDER = ['fury', 'vigor', 'swift', 'precision', 'focus', 'bloodthirst'];
const PASSIVE_ICONS = {
  warrior: ['icons/abilities3/warrior_0.png', 'icons/abilities3/warrior_4.png', 'icons/abilities3/warrior_6.png', 'icons/abilities3/warrior_9.png', 'icons/abilities2/warrior_6.png', 'icons/abilities3/warrior_7.png'],
  mage: ['icons/abilities2/mage_1.png', 'icons/abilities2/mage_2.png', 'icons/abilities2/mage_4.png', 'icons/abilities2/mage_7.png', 'icons/abilities2/mage_6.png', 'icons/abilities2/mage_0.png'],
  rogue: ['icons/abilities2/rogue_6.png', 'icons/abilities2/rogue_9.png', 'icons/abilities2/rogue_4.png', 'icons/abilities2/rogue_3.png', 'icons/abilities2/rogue_0.png', 'icons/abilities2/rogue_7.png'],
  cleric: ['icons/abilities2/cleric_0.png', 'icons/abilities2/cleric_6.png', 'icons/abilities2/cleric_7.png', 'icons/abilities2/cleric_8.png', 'icons/abilities2/cleric_4.png', 'icons/abilities3/cleric_9.png'],
  necromancer: ['icons/abilities2/necromancer_9.png', 'icons/abilities2/necromancer_0.png', 'icons/abilities2/necromancer_4.png', 'icons/abilities2/necromancer_2.png', 'icons/abilities2/necromancer_8.png', 'icons/abilities2/necromancer_1.png']
};
const CLASS_CENTER_ICON = { warrior: 'warrior_2', mage: 'mage_8', rogue: 'rogue_2', cleric: 'cleric_9', necromancer: 'necromancer_3' };
function passiveIconPath(c, p) {
  if (p && typeof p.icon === 'string' && isImageIcon(p.icon)) return p.icon;
  const row = PASSIVE_CLASS_ROW[c.id] || 'warrior';
  const i = Math.max(0, PASSIVE_ICON_ORDER.indexOf(p.key));
  const list = PASSIVE_ICONS[row] || PASSIVE_ICONS.warrior;
  return list[i] || list[0];
}
function classCenterIconPath(c) {
  const row = PASSIVE_CLASS_ROW[c.id] || 'warrior';
  return 'icons/abilities2/' + (CLASS_CENTER_ICON[row] || CLASS_CENTER_ICON.warrior) + '.png';
}
function renderSkillTree() {
  const c = selectedChar();
  const abilities = abilityList(c);
  const passives = passivesFor(c);
  const valid = SKILL_SELECTED && (
    (SKILL_SELECTED.startsWith('active:') && abilities.some((a) => 'active:' + a.tag === SKILL_SELECTED)) ||
    (SKILL_SELECTED.startsWith('passive:') && passives.some((p) => 'passive:' + p.key === SKILL_SELECTED))
  );
  if (!valid) SKILL_SELECTED = abilities.length ? 'active:' + abilities[0].tag : 'passive:' + passives[0].key;
  const activePos = { a: [150, 110], s: [350, 62], d: [550, 110], f: [350, 178], g: [80, 190], h: [620, 190] };
  const passivePos = { fury: [110, 380], vigor: [235, 452], precision: [465, 452], focus: [590, 380], swift: [215, 250], bloodthirst: [485, 250] };
  // Posições da teia em retrato: porcentagens dentro da área da árvore.
  const activeMobile = { a: [16, 16], s: [50, 8], d: [84, 16], f: [50, 28], g: [14, 34], h: [86, 34] };
  const passiveMobile = { fury: [15, 58], vigor: [34, 80], precision: [66, 80], focus: [85, 58], swift: [24, 42], bloodthirst: [76, 42] };
  const cx = 350, cy = 300, mx = 50, my = 45;
  let lines = '', mobileLines = '';
  const line = (x, y, strong) => `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="url(#emberLine)" stroke-width="${strong ? 2.6 : 1.5}" opacity="${strong ? .9 : .55}" stroke-linecap="round"/>`;
  const mobileLine = (x, y, strong) => `<line x1="${mx}" y1="${my}" x2="${x}" y2="${y}" stroke="url(#emberLineMobile)" stroke-width="${strong ? 2.4 : 1.4}" opacity="${strong ? .9 : .55}" vector-effect="non-scaling-stroke"/>`;
  abilities.forEach((ab) => {
    const p = activePos[ab.key];
    if (p) lines += line(p[0], p[1], true);
    const m = activeMobile[ab.key];
    if (m) mobileLines += mobileLine(m[0], m[1], true);
  });
  for (const p of passives) {
    const pos = passivePos[p.key];
    if (pos) lines += line(pos[0], pos[1], false);
    const m = passiveMobile[p.key];
    if (m) mobileLines += mobileLine(m[0], m[1], false);
  }
  const posStyle = (desktop, mobile) => `left:${desktop[0]}px;top:${desktop[1]}px;--mx:${mobile[0]}%;--my:${mobile[1]}%`;
  let nodes = `<div class="skill-node center" style="${posStyle([cx, cy], [mx, my])}"><span class="node-frame">${iconMarkup(classCenterIconPath(c))}</span><span class="node-name">${esc(c.classe)}</span></div>`;
  abilities.forEach((ab) => {
    const pos = activePos[ab.key] || [350, 110];
    const m = activeMobile[ab.key] || [50, 20];
    const sel = SKILL_SELECTED === 'active:' + ab.tag ? ' selected' : '';
    const activePips = Array.from({ length: SKILL_MAX_RANK }, () => '<i class="on"></i>').join('');
    nodes += `<button class="skill-node active${sel}" data-skill="active:${ab.tag}" style="${posStyle(pos, m)}">
      <span class="node-frame">${iconMarkup(abilityIcon(ab))}</span><span class="node-name">${esc(ab.nome)}</span>
      <span class="rank-pips">${activePips}</span>
    </button>`;
  });
  const ranks = SKILL_RANKS[c.id] || {};
  for (const p of passives) {
    const pos = passivePos[p.key] || [350, 400];
    const m = passiveMobile[p.key] || [50, 60];
    const rank = ranks[p.key] || 0;
    const cls = rank >= p.max ? 'maxed' : rank > 0 ? 'active' : '';
    const sel = SKILL_SELECTED === 'passive:' + p.key ? ' selected' : '';
    const pips = Array.from({ length: p.max }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('');
    nodes += `<button class="skill-node ${cls}${sel}" data-skill="passive:${p.key}" style="${posStyle(pos, m)}">
      <span class="node-frame">${iconMarkup(passiveIconPath(c, p))}</span><span class="node-name">${esc(passiveName(p))}</span><span class="rank-pips">${pips}</span>
    </button>`;
  }
  els.skillTree.innerHTML = `<svg class="tree-lines desktop-lines" viewBox="0 0 700 540" aria-hidden="true"><defs><linearGradient id="emberLine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb15c"/><stop offset=".55" stop-color="#a3391e"/><stop offset="1" stop-color="#4a1a12"/></linearGradient></defs>${lines}</svg><svg class="tree-lines mobile-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="emberLineMobile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb15c"/><stop offset=".55" stop-color="#a3391e"/><stop offset="1" stop-color="#4a1a12"/></linearGradient></defs>${mobileLines}</svg>${nodes}`;
}
function renderSkillDetail() {
  if (!SKILL_SELECTED) { els.skillDetail.innerHTML = 'Selecione um nó da árvore.'; return; }
  const c = selectedChar();
  const [kind, key] = SKILL_SELECTED.split(':');
  if (kind === 'active') {
    const ab = abilityList(c).find((a) => a.tag === key);
    if (!ab) { els.skillDetail.innerHTML = 'Habilidade não encontrada.'; return; }
    els.skillDetail.innerHTML = `<div class="sd-title">${esc(ab.nome)}</div><div class="sd-sub">habilidade ativa · tecla ${esc(ab.key.toUpperCase())}</div>
      <div class="sd-desc">${esc(abilityDescription(ab, SELECTED))}</div>
      <div class="sd-effect">Custo: <b>${abilityCost(ab)} essência</b><br>Recarga: <b>${(cooldownOf(SELECTED, ab.tag) / 60).toFixed(1)}s</b></div>
      <div class="skill-points">HABILIDADE DESBLOQUEADA</div>`;
    return;
  }
  const p = passivesFor(c).find((x) => x.key === key);
  if (!p) { els.skillDetail.innerHTML = 'Nó não encontrado.'; return; }
  const rank = (SKILL_RANKS[c.id] || {})[p.key] || 0;
  const points = SKILL_POINTS[SELECTED] || 0;
  const cost = skillUpgradeCost(rank);
  const can = rank < p.max && points >= cost;
  const invested = rank > 0 ? Math.pow(2, rank) - 1 : 0;
  const costLine = rank < p.max ? `<br>Custo do próximo: <b>${cost} ponto${cost > 1 ? 's' : ''}</b>` : '';
  const buttonText = rank >= p.max
    ? 'RANK MÁXIMO'
    : can ? `APRIMORAR · ${cost} PONTO${cost > 1 ? 'S' : ''}` : `FALTAM ${cost - points} PONTO${cost - points > 1 ? 'S' : ''}`;
  els.skillDetail.innerHTML = `<div class="sd-title">${esc(passiveName(p))}</div><div class="sd-sub">passiva · rank ${rank}/${p.max}</div>
    <div class="sd-desc">${esc(passiveDesc(p))}</div>
    <div class="sd-effect">Atual: <b>${rank ? esc(passiveEffect(p, rank)) : '—'}</b><br>Próximo: <b>${rank < p.max ? esc(passiveEffect(p, rank + 1)) : 'máximo'}</b>${costLine}<br>Total investido: <b>${invested} ponto${invested === 1 ? '' : 's'}</b></div>
    <button class="btn small ${can ? 'primary' : ''}" data-spend="${p.key}" ${can ? '' : 'disabled'}>${buttonText}</button>`;
}
function renderSkills() {
  hideTooltip();
  SELECTED = clamp(SELECTED, 0, CHARS.length - 1);
  renderSkillRoster();
  renderSkillTree();
  renderSkillDetail();
  els.skillPoints.innerHTML = `PONTOS <b>${SKILL_POINTS[SELECTED] || 0}</b>`;
}
function spendSkillPoint(key) {
  const c = selectedChar();
  const p = passivesFor(c).find((x) => x.key === key);
  if (!p) return;
  const ranks = SKILL_RANKS[c.id] || (SKILL_RANKS[c.id] = {});
  const rank = ranks[key] || 0;
  if (rank >= p.max) { showToast('Rank máximo', 'Este nó já está completo.', 'star'); return; }
  const cost = skillUpgradeCost(rank);
  const points = SKILL_POINTS[SELECTED] || 0;
  if (points < cost) {
    showToast('Pontos insuficientes', `Precisa de ${cost} pontos; você tem ${points}.`, 'star');
    return;
  }
  SKILL_POINTS[SELECTED] = points - cost;
  ranks[key] = rank + 1;
  refreshStats(SELECTED);
  markSave();
  renderSkills();
  updateHUD(performance.now(), true);
  const en = window.GAME_LANG === 'en';
  const costLabel = en ? (cost > 1 ? 'points' : 'point') : (cost > 1 ? 'pontos' : 'ponto');
  showToast(passiveName(p), `${passiveEffect(p, rank + 1)} · -${cost} ${costLabel}`, p.icon, 'rare');
}

/* ---------- opções ---------- */
// Velocidade de combate aceita 1x, 2x ou 3x; saves antigos/valores inválidos caem em 1x.
function normalizeSpeedValue(value) {
  const n = Number(value);
  return n === 3 ? 3 : n === 2 ? 2 : 1;
}
function nextSpeedValue(value) {
  const n = normalizeSpeedValue(value);
  return n === 1 ? 2 : n === 2 ? 3 : 1;
}
function updateSpeedButton() {
  if (!els.btnSpeed) return;
  const speed = normalizeSpeedValue(SPEED);
  els.btnSpeed.textContent = speed + 'x';
  els.btnSpeed.classList.toggle('active', speed > 1);
  const title = speed === 1
    ? 'Ativar velocidade 2x'
    : speed === 2
      ? 'Velocidade 2x ativa — clique para 3x'
      : 'Velocidade 3x ativa — clique para 1x';
  const aria = speed === 1
    ? 'Ativar velocidade 2x'
    : speed === 2
      ? 'Velocidade 2x ativa. Clique para ativar 3x'
      : 'Velocidade 3x ativa. Clique para voltar a 1x';
  els.btnSpeed.title = title;
  els.btnSpeed.setAttribute('aria-label', aria);
}
function toggleSpeed() {
  OPTIONS.speed = nextSpeedValue(OPTIONS.speed);
  applyOptions();
  markSave();
  const label = OPTIONS.speed === 3 ? 'Agora em 3x' : OPTIONS.speed === 2 ? 'Agora em 2x' : 'De volta a 1x';
  showToast('Velocidade da batalha', label, 'hourglass');
}
function applyOptions() {
  const nextFight = !!OPTIONS.auto;
  if (FIGHT !== nextFight && typeof clearManualAbilityBuffer === 'function') clearManualAbilityBuffer();
  FIGHT = nextFight;
  OPTIONS.speed = normalizeSpeedValue(OPTIONS.speed);
  SPEED = OPTIONS.speed;
  SCENE = SCENES[OPTIONS.scene] ? OPTIONS.scene : 'eyes';
  ANTI_LOCK = true;
  if (typeof SFX !== 'undefined') SFX.setEnabled(OPTIONS.sfx !== false);
  if (![1, 1.5, 2].includes(OPTIONS.renderScale)) OPTIONS.renderScale = 1.5;
  if (!COMBAT_MUSIC_ORDER.includes(OPTIONS.combatMusic)) OPTIONS.combatMusic = 'auto';
  OPTIONS.musicVolume = musicVolumePct();
  if (typeof setRenderScale === 'function') setRenderScale(OPTIONS.renderScale);
  updateSpeedButton();
}
// Miniatura dos cenários gerados por código; os de arte importada usam a própria imagem.
const SCENE_THUMBS = {};
function sceneThumb(id) {
  if (SCENE_THUMBS[id]) return SCENE_THUMBS[id];
  const sc = SCENES[id];
  if (!sc) return '';
  const bg = sc.bgCanvas;
  if (!bg) return '';
  const c = document.createElement('canvas');
  c.width = 160; c.height = 90;
  const g = c.getContext('2d');
  // recorta a faixa jogável (16:9) para a miniatura não distorcer
  const bandH = bg.height * (H / (H + SKY_EXTRA));
  const bandY = bg.height - bandH;
  g.drawImage(bg, 0, bandY, bg.width, bandH, 0, 0, 160, 90);
  SCENE_THUMBS[id] = c.toDataURL('image/png');
  return SCENE_THUMBS[id];
}
function setScene(id) {
  if (!SCENES[id]) return;
  OPTIONS.scene = id;
  applyOptions();
  markSave();
  renderOptions();
  showToast('Cenário', SCENES[id].label, 'star');
}
function renderOptions() {
  const row = (label, value, key, on) => `<div class="opt-row"><span class="opt-label">${label}</span><div class="opt-value"><button class="toggle ${on ? 'on' : ''}" data-opt="${key}">${value}</button></div></div>`;
  const perfil = OPTIONS.autoUseProfile || 'equilibrado';
  const renderLabel = OPTIONS.renderScale === 1 ? 'BAIXA (1x)' : OPTIONS.renderScale === 2 ? 'ALTA (2x)' : 'MÉDIA (1.5x)';
  const card = (id, s) => `<button class="scene-card ${OPTIONS.scene === id ? 'active' : ''}" data-scene="${id}" title="${esc(s.label)}">
      <img src="${s.thumb || sceneThumb(id)}" alt="" loading="lazy">
      <span>${esc(s.label)}</span>
    </button>`;
  const principais = Object.entries(SCENES).filter(([, s]) => !s.pack).map(([id, s]) => card(id, s)).join('');
  const pacote = Object.entries(SCENES).filter(([, s]) => s.pack).map(([id, s]) => card(id, s)).join('');
  const blocoPacote = pacote
    ? `<div class="opt-label" style="margin:12px 0 6px">PACOTE NOITE ETERNA <span class="muted" style="font-size:9px">${Object.values(SCENES).filter((s) => s.pack).length} cenários</span></div><div class="scene-picker">${pacote}</div>`
    : '';
  const previewKey = Music.previewKey;
  const previewActive = !!(previewKey && previewKey === OPTIONS.combatMusic);
  const previewPossible = OPTIONS.combatMusic !== 'auto';
  const musicCards = COMBAT_MUSIC_ORDER.map((key) => {
    const active = OPTIONS.combatMusic === key;
    const playing = previewKey === key;
    return `<button type="button" class="music-card ${active ? 'active' : ''} ${playing ? 'playing' : ''}" data-combat-music="${key}" aria-pressed="${active}" title="${esc(combatMusicLabelFor(key))}">
      <span class="music-card-name">${esc(combatMusicLabelFor(key))}</span>
      <span class="music-card-desc">${esc(trText(COMBAT_MUSIC_DESCRIPTIONS[key]))}</span>
      ${key === 'auto' ? '' : `<span class="music-card-play" aria-hidden="true">${playing ? '■' : '▶'}</span>`}
    </button>`;
  }).join('');
  const previewState = previewActive
    ? `${trText('TOCANDO')}: ${esc(combatMusicLabelFor(OPTIONS.combatMusic))}`
    : OPTIONS.combatMusic === 'auto'
      ? esc(trText('A automática usa o tema do cenário e do chefe.'))
      : esc(trText('Clique em ouvir prévia para testar.'));
  const volume = musicVolumePct();
  const optionsScroll = els.optionsList.closest('.modal-window');
  const keepScroll = (typeof UI_PANEL !== 'undefined' && UI_PANEL === 'options' && optionsScroll) ? optionsScroll.scrollTop : 0;
  els.optionsList.innerHTML = `<div class="opt-label" style="margin-bottom:6px">CENÁRIO</div>
    <div class="scene-picker">${principais}</div>${blocoPacote}` +
    row('Combate automático', OPTIONS.auto ? 'LIGADO' : 'DESLIGADO', 'auto', OPTIONS.auto) +
    row('Velocidade da batalha', 'x' + normalizeSpeedValue(OPTIONS.speed), 'speed', normalizeSpeedValue(OPTIONS.speed) > 1) +
    row('Qualidade gráfica', renderLabel, 'renderScale', OPTIONS.renderScale !== 1) +
    row('Consumo automático', OPTIONS.autoUse ? 'LIGADO' : 'DESLIGADO', 'autoUse', !!OPTIONS.autoUse) +
    row('Perfil de consumo', perfil.toUpperCase(), 'autoUseProfile', perfil !== 'conservador') +
    row('Música', OPTIONS.music === false ? 'DESLIGADA' : 'LIGADA', 'music', OPTIONS.music !== false) +
    `<div class="opt-row opt-row-volume"><span class="opt-label">${esc(trText('Volume da música'))}</span><div class="opt-value"><input type="range" class="opt-range" min="0" max="100" step="5" value="${volume}" data-music-volume aria-label="${esc(trText('Volume da música'))}"><b class="opt-range-value" id="music-volume-value">${volume}%</b></div></div>` +
    `<div class="opt-block"><div class="opt-label">${esc(trText('MÚSICA DE COMBATE'))}</div><div class="music-picker">${musicCards}</div><div class="music-preview-bar"><button type="button" class="btn small ${previewActive ? 'primary' : 'ghost'} music-preview-btn" data-music-preview ${previewPossible ? '' : 'disabled'}>${esc(trText(previewActive ? 'PARAR PRÉVIA' : 'OUVIR PRÉVIA'))}</button><span class="music-preview-state">${previewState}</span></div></div>` +
    row('Efeitos sonoros', OPTIONS.sfx === false ? 'DESLIGADOS' : 'LIGADOS', 'sfx', OPTIONS.sfx !== false) +
    row('Idioma', OPTIONS.language === 'en' ? 'ENGLISH' : 'PORTUGUÊS', 'language', OPTIONS.language === 'en') +
    `<div class="credits-note" style="margin-top:12px;font-size:12px;line-height:1.5">
      <b style="color:var(--gold-2);font-family:var(--font-title);font-size:10px;letter-spacing:.12em">CONTROLES</b><br>
      ← → andar · ↑ golpe para cima · Espaço pular · Z atacar · X bloquear · C essência<br>
      A/S/D/F/G/H habilidades · Q poção de vida · I bolsa · P personagem · K habilidades · Esc menu/pausa<br>
      R reinicia o personagem · B troca cenário · N dragão do portal · 1-9 monstros · , . ' / ; \ = - chefes
    </div>`;
  if (optionsScroll) optionsScroll.scrollTop = keepScroll;
}
function setCombatMusic(key, doPreview = true) {
  if (!COMBAT_MUSIC_ORDER.includes(key)) return;
  OPTIONS.combatMusic = key;
  if (key === 'auto') {
    if (typeof Music !== 'undefined') Music.stopPreview();
  } else if (doPreview && typeof Music !== 'undefined') {
    Music.preview(key);
  }
  markSave();
  renderOptions();
  updateHUD(performance.now(), true);
}
function toggleMusicPreview() {
  const key = OPTIONS.combatMusic;
  if (!['combat', 'forest', 'boss'].includes(key)) return;
  if (typeof Music === 'undefined') return;
  if (Music.previewKey === key) Music.stopPreview();
  else Music.preview(key);
  renderOptions();
}
function toggleOption(key) {
  if (key === 'language') {
    OPTIONS.language = OPTIONS.language === 'en' ? 'pt' : 'en';
    markSave();
    if (typeof saveGame === 'function') saveGame();
    location.reload();
    return;
  }
  if (key === 'music') {
    OPTIONS.music = OPTIONS.music === false;
    if (OPTIONS.music === false && typeof Music !== 'undefined') Music.stopPreview();
  }
  else if (key === 'sfx') OPTIONS.sfx = OPTIONS.sfx === false;
  else if (key === 'combatMusic') {
    const i = Math.max(0, COMBAT_MUSIC_ORDER.indexOf(OPTIONS.combatMusic));
    OPTIONS.combatMusic = COMBAT_MUSIC_ORDER[(i + 1) % COMBAT_MUSIC_ORDER.length];
  }
  else if (key === 'speed') OPTIONS.speed = nextSpeedValue(OPTIONS.speed);
  else if (key === 'renderScale') {
    const ordem = [2, 1.5, 1];
    const i = Math.max(0, ordem.indexOf(OPTIONS.renderScale));
    OPTIONS.renderScale = ordem[(i + 1) % ordem.length];
  }
  else if (key === 'scene') {
    const ordem = ['lava', 'unknown'];
    const i = Math.max(0, ordem.indexOf(OPTIONS.scene));
    OPTIONS.scene = ordem[(i + 1) % ordem.length];
  }
  else if (key === 'autoUseProfile') {
    const ordem = ['conservador', 'equilibrado', 'agressivo'];
    const i = ordem.indexOf(OPTIONS.autoUseProfile);
    OPTIONS.autoUseProfile = ordem[(i + 1) % ordem.length];
  }
  else OPTIONS[key] = !OPTIONS[key];
  applyOptions();
  markSave();
  renderOptions();
  updateHUD(performance.now(), true);
}

/* ---------- testar bosses ---------- */
function bossPreviewFrame(c) {
  if (c.general) return 40;   // pose frontal do corte, mais legível que a asa do idle
  if (c.still || c.baby) return 0;
  return c.tags && c.tags.idle ? c.tags.idle[0] : 0;
}
let BOSS_PICKER_CHOICES = [];
function bossPickerChoices() {
  const out = [];
  BOSS_DEFS.forEach((d, i) => {
    const vars = (typeof BOSS_VARIANTS !== 'undefined' && BOSS_VARIANTS[i]) || [];
    out.push({ base: i, variant: 0, def: d, vd: null, name: d.name, color: d.color });
    vars.forEach((vd, k) => out.push({ base: i, variant: k + 1, def: d, vd, name: vd.name, color: vd.color }));
  });
  return out;
}
function renderBossPicker() {
  if (!els.bossPicker) return;
  BOSS_PICKER_CHOICES = bossPickerChoices();
  els.bossPicker.innerHTML = BOSS_PICKER_CHOICES.map((ch, idx) => {
    const d = ch.def;
    const vd = ch.vd;
    const localized = typeof window.tr === 'function' ? window.tr(ch.name) : ch.name;
    const parts = localized.split(' · ');
    const kicker = (parts[0] || 'BOSS') + (vd ? ' · VAR ' + ch.variant : ' · BASE');
    const name = parts.slice(1).join(' · ') || localized;
    const info = vd
      ? `PV ×${Number(vd.hpMul).toFixed(2)} · DANO ×${Number(vd.dmgMul).toFixed(2)}`
      : `${d.hp} ${window.GAME_LANG === 'en' ? 'HP/bar' : 'PV/barra'}`;
    return `<button class="boss-card" type="button" data-boss="${ch.base}" data-variant="${ch.variant}" style="--boss-color:${ch.color}">
      <canvas width="72" height="72" data-boss-preview="${idx}"></canvas>
      <span class="boss-card-kicker">${esc(kicker)}</span>
      <span class="boss-card-name">${esc(name)}</span>
      <span class="boss-card-hp">${esc(info)}</span>
    </button>`;
  }).join('');
  els.bossPicker.querySelectorAll('canvas[data-boss-preview]').forEach((cv) => {
    const ch = BOSS_PICKER_CHOICES[+cv.dataset.bossPreview];
    if (!ch) return;
    const d = ch.def;
    const c = BOSS_SHEETS[d.sheet];
    const g = cv.getContext('2d');
    // Carrega a arte sob demanda: imagens vazias reportam complete=true e nunca
    // disparariam o evento de load sozinhas.
    if (typeof ensureBoss === 'function') ensureBoss(d.sheet);
    const draw = () => {
      if (!c.img.complete || !c.img.naturalWidth) return;
      const fr = bossPreviewFrame(c);
      const sx = (fr % c.cols) * c.cw, sy = Math.floor(fr / c.cols) * c.ch;
      const s = Math.min(72 / c.cw, 72 / c.ch);
      g.clearRect(0, 0, 72, 72);
      g.imageSmoothingEnabled = false;
      g.drawImage(c.img, sx, sy, c.cw, c.ch,
        (72 - c.cw * s) / 2, (72 - c.ch * s) / 2, c.cw * s, c.ch * s);
      // Prévia das variações alternativas com a mesma tintura usada em batalha.
      if (ch.vd && ch.vd.tint) {
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = ch.vd.tint;
        g.fillRect(0, 0, 72, 72);
        g.globalCompositeOperation = 'source-over';
      }
    };
    if (c.img.complete && c.img.naturalWidth) draw(); else c.img.addEventListener('load', draw, { once: true });
  });
}
function clearBossArena() {
  MONSTERS = [];
  clearCombatFx();
  showToast('Arena limpa', 'Invoque outro chefe para testar.', 'skull');
}
function summonBossForTest(i, variant = 0) {
  const d = BOSS_DEFS[i];
  if (!d) return;
  const v = Math.max(0, Math.min(3, Math.floor(Number(variant) || 0)));
  const vd = typeof bossVariantDef === 'function' ? bossVariantDef(i, v) : null;
  closePanel();
  if (!RUN_ACTIVE || TEAM_DOWN) startRun();
  else if (UI_SCREEN !== 'game') resumeGame();
  MONSTERS = [];
  clearCombatFx();
  TEST_ARENA = true;   // não conta abates, não fecha onda nem concede recompensa
  spawnBoss(i, v);
  showToast('Chefe invocado', vd ? vd.name : d.name, 'skull');
}

/* ---------- painéis ---------- */
function eventTestTitle(k) { return k === 'dragon' ? 'Dragão do portal' : STOMP_KINDS[k].title; }
function renderEventTest() {
  const only = EVENT_TEST.only;
  const anyOn = EVENT_KEYS.some((k) => eventAllowed(k));
  const mode = only ? `Selecionado: ${eventTestTitle(only)} acontece a cada 30 s.`
    : (anyOn ? 'Ciclo normal: os eventos ativos se alternam a cada 30 s.'
      : 'Nenhum evento ativo: nenhum dano de evento acontece.');
  const rows = EVENT_KEYS.map((k) => {
    const on = eventAllowed(k);
    const isOnly = only === k;
    return `<div class="event-test-row${on ? '' : ' off'}">
      <span class="event-test-name">${eventTestTitle(k)}</span>
      <button class="btn small${on ? ' primary' : ' ghost'}" data-event-toggle="${k}"${only ? ' disabled' : ''}>${on ? 'ATIVO' : 'DESLIGADO'}</button>
      <button class="btn small${isOnly ? ' primary' : ''}" data-event-only="${k}">${isOnly ? 'SELECIONADO ✓' : 'SELECIONAR'}</button>
    </div>`;
  }).join('');
  els.eventTestList.innerHTML = `<div class="event-test-mode">${mode}</div>${rows}
    <div class="modal-actions"><button class="btn small${only ? ' ghost' : ' primary'}" data-event-clear>CICLO NORMAL</button></div>`;
}
els.eventTestList.addEventListener('click', (e) => {
  const tg = e.target.closest('[data-event-toggle]');
  const on = e.target.closest('[data-event-only]');
  const clear = e.target.closest('[data-event-clear]');
  if (!tg && !on && !clear) return;
  if (tg) {
    const k = tg.dataset.eventToggle;
    EVENT_TEST.enabled[k] = !eventAllowed(k);
    if (!eventAllowed(k) && EVENT_TEST.only === k) EVENT_TEST.only = null;
  }
  if (on) {
    const k = on.dataset.eventOnly;
    EVENT_TEST.only = EVENT_TEST.only === k ? null : k;
    if (EVENT_TEST.only) EVENT_TEST.enabled[k] = true;
  }
  if (clear) EVENT_TEST.only = null;
  saveEventTest();
  renderEventTest();
});
function openPanel(name) {
  if (UI_PANEL === name) { closePanel(); return; }
  if (typeof clearManualAbilityBuffer === 'function') clearManualAbilityBuffer();
  const returnTo = UI_PANEL ? PAUSE_RETURN : UI_SCREEN;
  if (!UI_PANEL && RUN_ACTIVE) { mode = 'menu'; clearPressed(); }
  PAUSE_RETURN = returnTo;
  UI_PANEL = name;
  document.body.classList.add('panel-open');
  hidePanels();
  if (returnTo !== 'game') {
    els.screenMenu.classList.add('hidden');
    els.screenSelect.classList.add('hidden');
  }
  if (name === 'character') { els.panelCharacter.classList.remove('hidden'); renderCharacter(); }
  if (name === 'bag') {
    els.panelBag.classList.remove('hidden');
    BAG_NEW = false;
    if (BAG_SELECTED < 0 || !BAG[BAG_SELECTED] || !bagMatches(BAG[BAG_SELECTED].item)) {
      BAG_SELECTED = BAG.findIndex((s) => s && bagMatches(s.item));
    }
    renderBag();
  }
  if (name === 'skills') { els.panelSkills.classList.remove('hidden'); renderSkills(); }
  if (name === 'stages') { els.panelStages.classList.remove('hidden'); renderStages(); }
  if (name === 'catalog') { els.panelCatalog.classList.remove('hidden'); renderCatalog(); }
  if (name === 'options') { els.modalOptions.classList.remove('hidden'); renderOptions(); }
  if (name === 'credits') { els.modalCredits.classList.remove('hidden'); }
  if (name === 'bosses') { els.modalBosses.classList.remove('hidden'); renderBossPicker(); }
  if (name === 'events') { els.modalEvents.classList.remove('hidden'); renderEventTest(); }
}
function stageGoalText(n) {
  const en = window.GAME_LANG === 'en';
  if (typeof isBossStage === 'function' && isBossStage(n)) {
    return en ? 'Defeat the boss · no time limit' : 'Derrote o chefe · sem limite de tempo';
  }
  return en
    ? `${waveQuota(n)} kills in ${formatStageTime(waveTimeLimit(n))}`
    : `${waveQuota(n)} abates em ${formatStageTime(waveTimeLimit(n))}`;
}
function renderStages() {
  const max = Math.max(1, WAVE_MAX);
  const min = Math.max(1, max - 3);
  els.stageRecord.textContent = `ESTÁGIO ${max}`;
  els.stageNote.textContent = max <= 1
    ? `Conclua o estágio ${max} para liberar o próximo.`
    : `Você pode voltar até o estágio ${min}. Conclua o estágio ${max} para liberar o próximo.`;
  let html = '';
  for (let n = max; n >= min; n--) {
    const ativo = n === WAVE;
    const fronteira = n === max;
    html += `<button class="stage-card ${ativo ? 'active' : ''} ${fronteira ? 'frontier' : ''}" data-stage="${n}">
      <span class="stage-card-top"><span class="stage-card-kicker">${fronteira ? 'FRONTEIRA' : ativo ? 'ATUAL' : 'ANTERIOR'}</span><span class="stage-card-number">${String(n).padStart(2, '0')}</span></span>
      <span class="stage-card-name">ESTÁGIO ${n}</span>
      <span class="stage-card-goal">${esc(stageGoalText(n))}</span>
      <span class="stage-card-state">${ativo ? 'EM ANDAMENTO' : fronteira ? 'CONCLUA PARA AVANÇAR' : 'JOGAR ESTÁGIO'}</span>
    </button>`;
  }
  els.stageList.innerHTML = html;
}
function selectStage(n) {
  const max = Math.max(1, WAVE_MAX);
  const min = Math.max(1, max - 3);
  const stage = Math.max(1, Math.round(Number(n) || 0));
  if (stage < min || stage > max) {
    showToast('Estágio bloqueado', `Você pode voltar no máximo 3 estágios (${min}–${max}).`, 'hourglass', 'rare');
    return;
  }
  if (!RUN_ACTIVE) {
    showToast('Sem jornada', 'Inicie uma jornada para escolher o estágio.', 'skull');
    return;
  }
  const wasDown = typeof TEAM_DOWN !== 'undefined' && (TEAM_DOWN || P.dead);
  if (wasDown) prepareNewAttempt();
  startStage(stage, { ageCards: true, heal: wasDown ? 0 : WAVE_HEAL });
  UI_PANEL = null;
  document.body.classList.remove('panel-open');
  hidePanels();
  PAUSE_RETURN = 'game';
  setScreen('game');
  clearPressed();
  showToast(`Estágio ${stage}`, stageGoalText(stage), 'skull');
  markSave();
  updateHUD(performance.now(), true);
  if (typeof openQueuedCardPick === 'function') openQueuedCardPick();
}
function closePanel() {
  if (typeof Music !== 'undefined') Music.stopPreview();
  const ret = PAUSE_RETURN || 'menu';
  UI_PANEL = null;
  document.body.classList.remove('panel-open');
  hidePanels();
  if (ret === 'game' && RUN_ACTIVE) { setScreen('game'); clearPressed(); }
  else if (ret === 'select') { setScreen('select'); }
  else { setScreen('menu'); }
  PAUSE_RETURN = 'menu';
}

/* ---------- enciclopédia ---------- */
const CATALOG_CATEGORY_LABEL = {
  all: 'TODOS', weapon: 'ARMAS', armor: 'ARMADURAS', offhand: 'MÃO SECUNDÁRIA',
  accessory: 'ACESSÓRIOS', relic: 'RELÍQUIAS', consumable: 'CONSUMÍVEIS', material: 'MATERIAIS'
};
const CATALOG_SOURCE_LABEL = {
  drops: 'Drops e baús', forge: 'Forja da Caravana', merchant: 'Mercado Noturno',
  mixed: 'Drops, mercado e recompensas', material: 'Drops e Caravana'
};
function catTr(text) { return window.tr ? window.tr(text) : text; }
function catalogSearchText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function catalogCategoryLabel(category) { return catTr(CATALOG_CATEGORY_LABEL[category] || category); }
function catalogEntryDisplayName(entry) {
  if (!entry) return '';
  if (window.GAME_LANG === 'en') {
    if (entry.nameEn) return entry.nameEn;
    return catalogTranslateItemName(entry.name || '');
  }
  return entry.name || '';
}
function catalogTranslateItemName(name) {
  if (!name) return '';
  return (window.GAME_LANG === 'en' && typeof window.trItemName === 'function') ? window.trItemName(name) : name;
}
function catalogEntryFlavor(entry) {
  if (!entry) return '';
  if (window.GAME_LANG === 'en' && entry.flavorEn) return entry.flavorEn;
  return catTr(entry.flavor || '');
}
function catalogBestRarity(found) {
  let best = null;
  for (const rarity of found) {
    if (!best || (RARITY_ORDER[rarity] || 0) > (RARITY_ORDER[best] || 0)) best = rarity;
  }
  return best;
}
function catalogStatRows(entry) {
  if (entry.sample) {
    const effect = itemEffectText(entry.sample);
    if (effect) return `<div class="detail-effect">${esc(effect)}</div>`;
    return '';
  }
  const pct = ['dmg', 'def', 'agi', 'crit', 'cdr', 'leech'];
  const rows = Object.entries(entry.stats || {}).filter(([, v]) => v).map(([key, value]) =>
    `<div class="item-stat-line"><span>${statName(key)}</span><b>+${value}${pct.includes(key) ? '%' : ''}</b></div>`);
  return rows.length ? `<div class="detail-stats">${rows.join('')}</div>` : '';
}
function catalogFilteredEntries() {
  const query = catalogSearchText(CATALOG_QUERY.trim());
  return catalogEntries().filter((entry) => {
    if (CATALOG_FILTER !== 'all' && entry.category !== CATALOG_FILTER) return false;
    if (CATALOG_FOUND_ONLY && !catalogEntryFound(entry)) return false;
    if (!query) return true;
    const haystack = catalogSearchText([entry.name, catalogEntryDisplayName(entry), slotLabel(entry.slot), catalogCategoryLabel(entry.category)].join(' '));
    return haystack.includes(query);
  });
}
const CATALOG_CARD_CACHE = new Map();
let CATALOG_RENDERED_SIG = '';
function catalogRenderSig() {
  return [CATALOG_FILTER, CATALOG_QUERY.trim(), CATALOG_FOUND_ONLY ? 1 : 0, CATALOG_SELECTED || '', typeof ITEM_DEX_REV !== 'undefined' ? ITEM_DEX_REV : 0].join('|');
}
function catalogCardHtml(entry) {
  const found = catalogEntryFound(entry);
  const foundRarities = catalogEntryRarities(entry);
  const best = catalogBestRarity(foundRarities);
  const selected = CATALOG_SELECTED === entry.dexKey;
  const cacheSig = (found ? '1' : '0') + '|' + Array.from(foundRarities).sort().join(',') + '|' + (selected ? '1' : '0');
  const hit = CATALOG_CARD_CACHE.get(entry.dexKey);
  if (hit && hit.sig === cacheSig) return hit.html;
  const name = catalogEntryDisplayName(entry);
  const pips = entry.possibleRarities.map((rarity) =>
    `<i class="${foundRarities.has(rarity) ? 'on rarity-' + rarity : ''}"></i>`).join('');
  const html = `<button type="button" class="catalog-card ${found ? 'found' : 'locked'} ${best ? 'rarity-' + best : ''} ${selected ? 'selected' : ''}" data-catalog="${esc(entry.dexKey)}" title="${esc(name)}">
    <span class="catalog-icon">${iconMarkup(entry.icon)}</span>
    <span class="catalog-name">${esc(name)}</span>
    <span class="catalog-meta">${esc(slotLabel(entry.slot))}</span>
    <span class="catalog-pips">${pips}</span>
  </button>`;
  CATALOG_CARD_CACHE.set(entry.dexKey, { sig: cacheSig, html });
  return html;
}
function catalogGroupsHtml(entries) {
  const order = ['weapon', 'armor', 'offhand', 'accessory', 'relic', 'consumable', 'material'];
  const groups = new Map();
  for (const entry of entries) {
    if (!groups.has(entry.category)) groups.set(entry.category, []);
    groups.get(entry.category).push(entry);
  }
  return order.filter((category) => groups.has(category)).map((category) => {
    const list = groups.get(category);
    const found = list.filter(catalogEntryFound).length;
    return `<section class="catalog-group">
      <div class="catalog-group-head"><span>${esc(catalogCategoryLabel(category))}</span><b>${found} / ${list.length}</b></div>
      <div class="catalog-group-grid">${list.map(catalogCardHtml).join('')}</div>
    </section>`;
  }).join('');
}
function renderCatalogDetail() {
  if (!els.catalogDetail) return;
  const entry = catalogEntries().find((e) => e.dexKey === CATALOG_SELECTED);
  if (!entry) {
    els.catalogDetail.className = 'bag-detail catalog-detail empty';
    els.catalogDetail.textContent = catTr('Selecione um item para ver os detalhes.');
    return;
  }
  const found = catalogEntryFound(entry);
  const foundRarities = catalogEntryRarities(entry);
  const best = catalogBestRarity(foundRarities);
  const name = catalogEntryDisplayName(entry);
  const icon = (best === 'mythic' && entry.mythicIcon) ? entry.mythicIcon : entry.icon;
  const classUse = entry.classUse ? entry.classUse.split(' · ').map(catTr).join(' · ') : '';
  const chips = entry.possibleRarities.map((rarity) =>
    `<span class="catalog-rarity-chip ${foundRarities.has(rarity) ? 'on' : 'off'} rarity-${rarity}">${esc(RARITY_LABEL[rarity] || rarity)}</span>`).join('');
  const variants = [];
  if (entry.commonName && entry.commonName !== entry.name) {
    variants.push(`<div><b class="rarity-common">${esc(RARITY_LABEL.common)}</b> ${esc(catalogTranslateItemName(entry.commonName))}</div>`);
  }
  if (entry.legendary && entry.legendary !== entry.name) {
    variants.push(`<div><b class="rarity-legendary">${esc(RARITY_LABEL.legendary)}</b> ${esc(catalogTranslateItemName(entry.legendary))}</div>`);
  }
  if (entry.mythic && entry.mythic !== entry.name && entry.mythic !== entry.legendary) {
    variants.push(`<div><b class="rarity-mythic">${esc(RARITY_LABEL.mythic)}</b> ${esc(catalogTranslateItemName(entry.mythic))}</div>`);
  }
  const flavor = catalogEntryFlavor(entry);
  const value = Number(entry.value);
  els.catalogDetail.className = `bag-detail catalog-detail ${found ? 'found' : 'locked'}`;
  els.catalogDetail.innerHTML = `<button type="button" class="catalog-detail-back" data-catalog-back>← ${esc(catTr('VOLTAR AOS ITENS'))}</button>
    <div class="detail-head">
      <div class="detail-icon">${iconMarkup(icon)}</div>
      <div class="detail-head-text">
        <div class="detail-title ${best ? 'rarity-' + best : ''}">${esc(name)}</div>
        <div class="detail-sub">${esc(catalogCategoryLabel(entry.category))} · ${esc(slotLabel(entry.slot))}</div>
      </div>
    </div>
    <div class="catalog-status ${found ? 'found' : 'locked'}"><span class="catalog-status-dot"></span><span>${esc(catTr(found ? 'DESCOBERTO' : 'NÃO DESCOBERTO'))}</span><b>${foundRarities.size} / ${entry.possibleRarities.length}</b></div>
    <div class="catalog-rarity-list">${chips}</div>
    ${variants.length ? `<div class="catalog-variants">${variants.join('')}</div>` : ''}
    ${entry.kind === 'equipment' || entry.kind === 'crafted' ? `<div class="detail-sub">${esc(catTr('ATRIBUTOS BASE · SOBEM COM RARIDADE E NÍVEL'))}</div>` : ''}
    ${catalogStatRows(entry)}
    ${classUse ? `<div class="detail-sub">${esc(catTr('USO'))}: ${esc(classUse)}</div>` : ''}
    ${entry.kind === 'crafted' ? `<div class="detail-sub">${esc(catTr('FORJADA NA CARAVANA'))}</div>` : ''}
    ${value > 0 ? `<div class="detail-sub">${esc(catTr('VALOR'))}: ${value} ${esc(catTr('OURO'))}</div>` : ''}
    ${flavor ? `<div class="detail-flavor">${esc(flavor)}</div>` : ''}
    <div class="detail-sub">${esc(catTr('ORIGEM'))}: ${esc(catTr(CATALOG_SOURCE_LABEL[entry.source] || entry.source))}</div>
    ${found ? '' : `<div class="catalog-locked-note">${esc(catTr('Obtenha este item para registrar a entrada. Cada raridade encontrada conta separadamente.'))}</div>`}`;
}
function renderCatalog() {
  if (!els.catalogGrid) return;
  hideTooltip();
  const all = catalogEntries();
  const foundTotal = all.filter(catalogEntryFound).length;
  const pct = all.length ? Math.round((foundTotal / all.length) * 100) : 0;
  if (els.catalogProgress) els.catalogProgress.textContent = `${foundTotal} / ${all.length}`;
  if (els.catalogProgressPct) els.catalogProgressPct.textContent = pct + '%';
  if (els.catalogProgressFill) els.catalogProgressFill.style.width = pct + '%';
  if (els.catalogFilters) $$('.filter-btn', els.catalogFilters).forEach((b) => b.classList.toggle('active', b.dataset.cat === CATALOG_FILTER));
  if (els.catalogFoundOnly) els.catalogFoundOnly.classList.toggle('active', CATALOG_FOUND_ONLY);
  const filtered = catalogFilteredEntries();
  if (!filtered.some((e) => e.dexKey === CATALOG_SELECTED)) {
    const previewOnDesktop = window.matchMedia('(min-width: 761px)').matches;
    CATALOG_SELECTED = previewOnDesktop && filtered.length ? filtered[0].dexKey : null;
  }
  if (els.catalogEmpty) els.catalogEmpty.classList.toggle('hidden', filtered.length > 0);
  const sig = catalogRenderSig();
  if (sig !== CATALOG_RENDERED_SIG || !els.catalogGrid.firstElementChild) {
    els.catalogGrid.innerHTML = catalogGroupsHtml(filtered);
    CATALOG_RENDERED_SIG = sig;
  }
  renderCatalogDetail();
}
function selectCatalogEntry(key) {
  if (!key) return;
  CATALOG_SELECTED = key;
  if (els.catalogGrid) {
    $$('.catalog-card', els.catalogGrid).forEach((card) => card.classList.toggle('selected', card.dataset.catalog === key));
    CATALOG_RENDERED_SIG = catalogRenderSig();
  }
  renderCatalogDetail();
  revealCatalogDetail();
}
function revealCatalogDetail() {
  if (!els.panelCatalog || !els.catalogDetail) return;
  if (!window.matchMedia('(max-width: 760px)').matches) return;
  const body = els.panelCatalog.querySelector('.bag-body');
  if (!body) return;
  const bodyRect = body.getBoundingClientRect();
  const detailRect = els.catalogDetail.getBoundingClientRect();
  if (detailRect.top < bodyRect.top - 2 || detailRect.top > bodyRect.bottom - 40) {
    body.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
function openCatalog() { openPanel('catalog'); }

/* ---------- HUD ---------- */
function renderActionBar() {
  if (!RUN_ACTIVE) { els.actionBar.innerHTML = ''; return; }
  actionBarChar = CUR.id;
  const abilities = abilityList();
  let html = '';
  if (abilities.length) {
    html = abilities.map((ab) => `<button class="action-slot" data-kind="ability" data-key="${esc(ab.key)}" data-tag="${esc(ab.tag)}" title="${window.tr ? window.tr(ab.nome) : esc(ab.nome)} · ${abilityCost(ab)} ${window.tr ? window.tr('essência') : 'essência'}">
      <span class="action-key">${esc(ab.key.toUpperCase())}</span>
      <span class="action-icon">${iconMarkup(abilityIcon(ab))}</span>
      <span class="action-cost">${abilityCost(ab)}</span>
      <span class="action-cd hidden"></span>
    </button>`).join('');
  } else {
    // Personagens sem técnicas próprias: a barra mostra as ações básicas.
    const base = [
      { key: 'z', label: 'Z', name: 'Ataque', icon: 'sword', kind: 'base' },
      { key: 'x', label: 'X', name: 'Bloquear', icon: 'shield', kind: 'base' },
      { key: ' ', label: 'SPC', name: 'Pular', icon: 'wing', kind: 'base' },
      { key: 'p', label: 'P', name: 'Ficha', icon: 'user', kind: 'sheet' }
    ];
    html = base.map((b) => `<button class="action-slot" data-kind="${b.kind}" data-key="${esc(b.key)}" title="${window.tr ? window.tr(b.name) : b.name}">
      <span class="action-key">${b.label}</span><span class="action-icon">${iconSvg(b.icon)}</span>
    </button>`).join('');
  }
  const potions = countPotion('health');
  html += `<button class="action-slot" data-kind="potion" title="${window.tr ? window.tr('Poção de vida (Q)') : 'Poção de vida (Q)'}">
    <span class="action-key">Q</span><span class="action-icon">${iconMarkup(makePotion('health').icon)}</span>
    <span class="action-cost" data-potion-count>${potions}</span><span class="action-cd hidden"></span>
  </button>`;
  html += `<button class="action-slot" data-kind="essence" title="${window.tr ? window.tr('Elixir de Essência (C)') : 'Elixir de Essência (C)'}">
    <span class="action-key">C</span><span class="action-icon">${iconMarkup(makePotion('essence').icon)}</span>
    <span class="action-cost" data-essence-count>${countPotion('essence')}</span><span class="action-cd hidden"></span>
  </button>`;
  els.actionBar.innerHTML = html;
  updateActionBar();
}
function updateActionBar() {
  if (!RUN_ACTIVE) return;
  for (const b of $$('.action-slot', els.actionBar)) {
    const kind = b.dataset.kind;
    if (kind === 'base' || kind === 'sheet') continue;
    if (kind === 'essence') {
      const n = countPotion('essence');
      const countEl = $('[data-essence-count]', b);
      if (countEl) countEl.textContent = n;
      const left = typeof potionCooldownLeft === 'function' ? potionCooldownLeft() : 0;
      const cdEl = $('.action-cd', b);
      if (cdEl) {
        cdEl.textContent = left > 0 ? (left / 1000).toFixed(1) : '';
        cdEl.classList.toggle('hidden', left <= 0);
      }
      b.classList.toggle('disabled', n <= 0 || TEAM_ESS >= TEAM_ESS_MAX || P.dead || left > 0);
      continue;
    }
    if (kind === 'potion') {
      const n = countPotion('health');
      const countEl = $('[data-potion-count]', b);
      if (countEl) countEl.textContent = n;
      const left = typeof potionCooldownLeft === 'function' ? potionCooldownLeft() : 0;
      const cdEl = $('.action-cd', b);
      if (cdEl) {
        cdEl.textContent = left > 0 ? (left / 1000).toFixed(1) : '';
        cdEl.classList.toggle('hidden', left <= 0);
      }
      b.classList.toggle('disabled', n <= 0 || P.hp >= P.maxHp || P.dead || left > 0);
      continue;
    }
    const tag = b.dataset.tag;
    const ab = abilityList().find((a) => a.tag === tag);
    if (!ab) continue;
    const cd = P.cool[tag] || 0;
    const cost = abilityCost(ab);
    const cdEl = $('.action-cd', b);
    if (cdEl) { cdEl.textContent = cd > 0 ? (cd / 60).toFixed(1) : ''; cdEl.classList.toggle('hidden', cd <= 0); }
    b.classList.toggle('disabled', cd > 0 || TEAM_ESS < cost);
  }
}
let partySig = '';
function renderParty() {
  if (!TEAM.length) { els.partyList.innerHTML = ''; partySig = ''; return; }
  const sig = TEAM.join(',') + '|' + PLAYER_SLOT;
  if (partySig !== sig || els.partyList.children.length !== TEAM.length) {
    partySig = sig;
    els.partyList.innerHTML = TEAM.map((ci, slot) => {
      const c = CHARS[ci];
      return `<div class="party-card" data-party-slot="${slot}" data-party-ci="${ci}">
        ${slot === PLAYER_SLOT ? '<span class="party-active-tag">▶ ATIVO</span>' : ''}
        <div class="party-portrait"><img src="${portraitSrc(c)}" alt="${esc(c.name)}"></div>
        <div class="party-info">
          <div class="party-name">${esc(c.short || c.name)}</div>
          <div class="party-lv">Nv <b>0</b> · <span class="party-essence">0 ess.</span></div>
          <div class="party-bars"><div class="bar"><i style="width:100%"></i></div><div class="bar ess"><i style="width:100%"></i></div></div>
        </div>
      </div>`;
    }).join('');
  }
  const cards = els.partyList.children;
  for (let slot = 0; slot < TEAM.length; slot++) {
    const card = cards[slot];
    if (!card) continue;
    const ci = TEAM[slot];
    const c = CHARS[ci];
    const f = slot === PLAYER_SLOT ? P : TEAM_AI.find((x) => x.slot === slot);
    if (!f) continue;
    const active = slot === PLAYER_SLOT;
    card.classList.toggle('active', active);
    let tag = card.querySelector('.party-active-tag');
    if (active && !tag) {
      tag = document.createElement('span');
      tag.className = 'party-active-tag';
      tag.textContent = '▶ ATIVO';
      card.insertBefore(tag, card.firstChild);
    } else if (!active && tag) tag.remove();
    const nameEl = card.querySelector('.party-name');
    const name = c.short || c.name;
    if (nameEl.textContent !== name) nameEl.textContent = name;
    const lv = card.querySelector('.party-lv');
    const nvLabel = window.tr ? window.tr('Nv') : 'Nv';
    const essLabel = window.tr ? window.tr('ess.') : 'ess.';
    const lvHtml = `${nvLabel} <b>${LEVELS[ci].lvl}</b> · <span class="party-essence">${Math.floor(f.essence || 0)} ${essLabel}</span>`;
    if (lv.innerHTML !== lvHtml) lv.innerHTML = lvHtml;
    const bars = card.querySelectorAll('.bar > i');
    if (bars[0]) bars[0].style.width = Math.max(0, Math.min(100, f.hp / f.maxHp * 100)) + '%';
    if (bars[1]) bars[1].style.width = Math.max(0, Math.min(100, (f.essence || 0) / (f.essenceMax || 100) * 100)) + '%';
  }
}
let quickSig = '';
function renderQuickBag() {
  const slice = BAG.slice(0, 8);
  const sig = slice.map((s) => s ? (s.item.key + ':' + (s.qty || 1)) : '-').join('|');
  // A grade é sempre 4x2. Antes o guard exigia 8 filhos, mas com menos de 8
  // itens só eram emitidas `slice.length` células e o innerHTML era refeito
  // a cada 500 ms para sempre.
  if (quickSig === sig && els.quickBag.children.length === 8) return;
  quickSig = sig;
  const cells = slice.map((slot) => {
    if (!slot) return `<div class="quick-slot"></div>`;
    return `<div class="quick-slot" data-quick-idx="${BAG.indexOf(slot)}" title="${esc(itemName(slot.item))}">${iconMarkup(slot.item.icon)}${slot.qty > 1 ? `<span class="qty">${slot.qty}x</span>` : ''}</div>`;
  });
  while (cells.length < 8) cells.push('<div class="quick-slot"></div>');
  els.quickBag.innerHTML = cells.join('');
}
function lootChatSub(entry) {
  const en = window.GAME_LANG === 'en';
  if (!entry || entry.kind === 'gold') return en ? 'Gold collected' : 'Ouro recolhido';
  if (entry.status === 'full') return en ? 'Bag full · item lost' : 'Bolsa cheia · item perdido';
  const rarity = RARITY_LABEL[entry.rarity] || (en ? 'Common' : 'Comum');
  if (entry.status === 'equipped') return en ? `${rarity} · auto-equipped` : `${rarity} · equipado automaticamente`;
  const isEquip = entry.item && entry.item.type === 'equipment';
  return en ? `${rarity} · ${isEquip ? 'equipment' : 'added to bag'}` : `${rarity} · ${isEquip ? 'equipamento' : 'adicionado à bolsa'}`;
}
function lootChatRowHtml(entry) {
  const rarity = entry.rarity || 'common';
  const icon = entry.kind === 'gold' ? 'icons/relics/03_golden_chalice.png' : (entry.icon || 'rune');
  const qty = entry.kind === 'gold' ? `+${entry.gold}` : (entry.qty > 1 ? `×${entry.qty}` : '');
  const fresh = LOOT_CHAT_FRESH === entry.id ? ' fresh' : '';
  return `<button type="button" class="loot-chat-row rarity-${rarity}${fresh}" data-loot-id="${entry.id}">
    <span class="loot-chat-icon">${iconMarkup(icon)}</span>
    <span class="loot-chat-main">
      <span class="loot-chat-name rarity-${rarity}">${esc(entry.item ? itemName(entry.item) : (window.tr ? window.tr(entry.name) : entry.name))}</span>
      <span class="loot-chat-sub">${esc(lootChatSub(entry))}</span>
    </span>
    ${qty ? `<span class="loot-chat-qty">${qty}</span>` : ''}
  </button>`;
}
function lootChatDetailHtml(entry) {
  if (!entry) return '';
  if (entry.kind === 'gold') {
    return `<div class="loot-chat-detail-head">
      <span class="loot-chat-detail-icon">${iconMarkup('icons/relics/03_golden_chalice.png')}</span>
      <span><span class="loot-chat-detail-name">${window.tr ? window.tr('Ouro') : 'Ouro'}</span><span class="loot-chat-detail-sub">${window.GAME_LANG === 'en' ? 'Loot collected' : 'Butim recolhido'}</span></span>
      <button type="button" class="loot-chat-back" data-loot-back aria-label="${window.GAME_LANG === 'en' ? 'Back' : 'Voltar'}">←</button>
    </div>
    <div class="loot-chat-detail-amount">+${entry.gold} ${window.tr ? window.tr('ouro') : 'ouro'}</div>
    <div class="loot-chat-detail-flavor">${window.GAME_LANG === 'en' ? 'Added straight to the bag. Nothing here is left behind.' : 'Somado direto à bolsa. Nada aqui fica para trás.'}</div>`;
  }
  const item = entry.item;
  if (!item) return '';
  const rarity = item.rarity || 'common';
  const en = window.GAME_LANG === 'en';
  const status = entry.status === 'full'
    ? `<div class="loot-chat-detail-status full">${en ? 'Bag full — the item was lost' : 'Bolsa cheia — o item foi perdido'}</div>`
    : entry.status === 'equipped'
      ? `<div class="loot-chat-detail-status">${en ? 'Auto-equipped' : 'Equipado automaticamente'}</div>`
      : `<div class="loot-chat-detail-status">${en ? 'Added to bag' : 'Adicionado à bolsa'}</div>`;
  return `<div class="loot-chat-detail-head">
      <span class="loot-chat-detail-icon">${iconMarkup(item.icon)}</span>
      <span><span class="loot-chat-detail-name rarity-${rarity}">${esc(itemName(item))}</span><span class="loot-chat-detail-sub">${RARITY_LABEL[rarity] || 'Comum'} · ${esc(slotLabel(item.slot || item.type))}${item.type === 'equipment' ? ` · ${window.tr ? window.tr('Nível') : 'Nível'} ${item.ilvl || 1} / ${gearLevelCap(item)}` : ''}</span></span>
      <button type="button" class="loot-chat-back" data-loot-back aria-label="${en ? 'Back' : 'Voltar'}">←</button>
    </div>
    <div class="loot-chat-detail-stats">${itemStatsRows(item)}</div>
    ${itemClassUseLabel(item) ? `<div class="loot-chat-detail-effect">${window.tr ? window.tr('USO') : 'USO'}: ${esc(itemClassUseLabel(item))}</div>` : ''}
    ${itemEffectText(item) ? `<div class="loot-chat-detail-effect">${esc(itemEffectText(item))}</div>` : ''}
    ${item.flavor ? `<div class="loot-chat-detail-flavor">${esc(itemFlavor(item))}</div>` : ''}
    ${status}
    <div class="loot-chat-detail-value">VALOR: ${item.value || 0} ${window.tr ? window.tr('OURO') : 'OURO'}</div>`;
}
const LOOT_CHAT_VISIBLE = 24;
function renderLootChat() {
  if (!els.lootChatList) return;
  const list = els.lootChatList;
  const wasHidden = list.classList.contains('hidden');
  const prevScroll = list.scrollTop;
  if (LOOT_CHAT_SELECTED != null && !LOOT_LOG.some((e) => e.id === LOOT_CHAT_SELECTED)) LOOT_CHAT_SELECTED = null;
  if (els.lootChatCount) els.lootChatCount.textContent = LOOT_LOG.length;
  if (LOOT_CHAT_SELECTED != null) {
    const entry = LOOT_LOG.find((e) => e.id === LOOT_CHAT_SELECTED);
    list.classList.add('hidden');
    els.lootChatDetail.classList.remove('hidden');
    els.lootChatDetail.innerHTML = lootChatDetailHtml(entry);
    return;
  }
  list.classList.remove('hidden');
  els.lootChatDetail.classList.add('hidden');
  els.lootChatDetail.innerHTML = '';
  // Nao le o layout de cada linha: reconstrucao completa so em abertura/troca de tela.
  list.innerHTML = LOOT_LOG.length
    ? LOOT_LOG.slice(0, LOOT_CHAT_VISIBLE).map(lootChatRowHtml).join('')
    : '<div class="loot-chat-empty">Nada além de cinzas…</div>';
  LOOT_CHAT_FRESH = 0;
  // Preserva a posição de quem está lendo o log; antes cada drop de equipamento
  // (auto-equip chama renderLootChat) jogava o scroll para o topo.
  list.scrollTop = wasHidden && LOOT_CHAT_SCROLL > 0 ? LOOT_CHAT_SCROLL : prevScroll;
}
// Caminho quente: 1 linha nova no topo, sem innerHTML do log inteiro e sem leitura de layout.
function updateLootChatIncremental(entry, stacked) {
  const list = els.lootChatList;
  if (!list) return;
  if (els.lootChatCount) els.lootChatCount.textContent = LOOT_LOG.length;
  if (LOOT_CHAT_SELECTED != null) return;
  list.classList.remove('hidden');
  if (els.lootChatDetail) { els.lootChatDetail.classList.add('hidden'); els.lootChatDetail.innerHTML = ''; }
  if (stacked) {
    const row = list.querySelector(`[data-loot-id="${entry.id}"]`);
    if (row) {
      let q = row.querySelector('.loot-chat-qty');
      if (!q) {
        q = document.createElement('span');
        q.className = 'loot-chat-qty';
        row.appendChild(q);
      }
      q.textContent = entry.kind === 'gold' ? '+' + (entry.gold || 0) : '×' + (entry.qty || 1);
      LOOT_CHAT_FRESH = 0;
      return;
    }
  }
  const first = list.firstElementChild;
  if (first && first.classList.contains('loot-chat-empty')) list.innerHTML = '';
  const tmp = document.createElement('div');
  tmp.innerHTML = lootChatRowHtml(entry);
  const row = tmp.firstElementChild;
  if (!row) return;
  list.insertBefore(row, list.firstChild);
  while (list.children.length > LOOT_CHAT_VISIBLE) list.removeChild(list.lastChild);
  LOOT_CHAT_FRESH = 0;
  if (list.scrollTop < 8) list.scrollTop = 0;
}
function noteLootChatEntry(id) { LOOT_CHAT_FRESH = id; }
function openLootLogEntry(id) {
  if (!LOOT_LOG.some((e) => e.id === id)) return false;
  LOOT_CHAT_SCROLL = els.lootChatList.scrollTop;
  LOOT_CHAT_SELECTED = id;
  renderLootChat();
  return true;
}
// Avisos compactos: uma linha curta no topo, no máximo dois por vez. O Registro de
// Drops continua cuidando do loot; estes avisos dão retorno imediato às ações que
// falham (essência, pontos, ouro, bolsa cheia) sem cobrir a cena como os antigos.
const TOAST_LIMIT = 2, TOAST_LIFE = 2200;
function toastLimit() {
  // No celular só a notificação mais recente fica visível: a faixa livre entre
  // o registro de drops e os controles comporta um aviso sem cobrir o chefe.
  return (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 760px)').matches) ? 1 : TOAST_LIMIT;
}
function showToast(title, sub, icon, rarity) {
  if (!els.toasts || !title) return;
  while (els.toasts.children.length >= toastLimit()) els.toasts.firstElementChild.remove();
  const node = document.createElement('div');
  node.className = 'toast compact';
  if (rarity) node.classList.add('rarity-' + rarity);
  node.innerHTML = `${icon ? `<span class="toast-icon">${iconMarkup(icon)}</span>` : ''}<span class="toast-text"><span class="toast-title">${esc(title)}</span>${sub ? `<span class="toast-sub">${esc(sub)}</span>` : ''}</span>`;
  els.toasts.appendChild(node);
  setTimeout(() => {
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 300);
  }, TOAST_LIFE);
}
function essenceWarn() {
  const now = performance.now();
  if (now - ESSENCE_WARN_AT < 1300) return;
  ESSENCE_WARN_AT = now;
  showToast('Essência insuficiente', 'Ataques básicos recuperam essência.', 'essence', 'magic');
}
function useHealthPotion() {
  if (!RUN_ACTIVE || UI_PANEL || mode !== 'game') return;
  if (P.dead) return;
  if (TEAM_HP >= TEAM_HP_MAX) { showToast('Vida cheia', 'Você não precisa de poção agora.', makePotion('health').icon); return; }
  const idx = BAG.findIndex((s) => s && s.item.key === 'potion_health');
  if (idx < 0) { showToast('Sem poções de vida', 'Compre na bolsa ou derrote monstros.', makePotion('health').icon); return; }
  useItemFromBag(idx);
  renderActionBar();
  updateHUD(performance.now(), true);
}
// Elixir de Essência no botão C: mesma recarga de 5 s das demais poções.
function useEssencePotion() {
  if (!RUN_ACTIVE || UI_PANEL || mode !== 'game') return;
  if (P.dead) return;
  if (TEAM_ESS >= TEAM_ESS_MAX) { showToast('Essência cheia', 'Você não precisa de elixir agora.', makePotion('essence').icon); return; }
  const idx = BAG.findIndex((s) => s && s.item.key === 'potion_essence');
  if (idx < 0) { showToast('Sem elixires de essência', 'Compre na bolsa ou derrote monstros.', makePotion('essence').icon); return; }
  useItemFromBag(idx);
  renderActionBar();
  updateHUD(performance.now(), true);
}
// Reinício do estágio após a morte: vida e essência cheias, sem custo de item,
// mas perde o progresso da tentativa (abates, tempo e chefe).
function prepareNewAttempt() {
  P.dead = false; P.deathT = 0;
  TEAM_DOWN = false;
  initPool();
  P.hitT = 0; P.immuneT = 60; P.vy = 0; P.y = GROUND; P.onGround = true;
  P.x = clamp(P.x, 30, W - 30);
  P.atk.t = 0; P.act.t = 0; P.roll.t = 0; P.sheatheT = 0;
  for (const f of TEAM_AI) { f.ab = null; f.atk.t = 0; f.walking = false; f.hitT = 0; }
  clearPressed();
}
function retryStage() {
  if (!RUN_ACTIVE) { startRun(); return; }
  UI_PANEL = null;
  document.body.classList.remove('panel-open');
  hidePanels();
  setScreen('game');
  prepareNewAttempt();
  startStage(WAVE, { ageCards: true });
  showToast('Tentando novamente', `Estágio ${WAVE} reiniciado.`, 'hourglass', 'rare');
  updateHUD(performance.now(), true);
}
// O Âmbar da Segunda Chama volta no mesmo combate, com no máximo 30% da vida.
function useReviveItem() {
  if (!P.dead && !TEAM_DOWN) {
    showToast('Segunda Chama', 'Use apenas quando a equipe cair.', makePotion('revive').icon, 'mythic');
    return false;
  }
  const idx = BAG.findIndex((s) => s && s.item && s.item.type === 'potion' && s.item.potion === 'revive');
  if (idx < 0) {
    showToast('Sem Âmbar', 'Compre o Âmbar da Segunda Chama com Ugor ou Vaskra.', 'skull');
    return false;
  }
  if (!removeFromBag(idx, 1)) return false;
  P.dead = false; P.deathT = 0;
  TEAM_DOWN = false;
  TEAM_HP = Math.max(1, Math.round(TEAM_HP_MAX * 0.30));
  TEAM_ESS = Math.max(TEAM_ESS, Math.round(TEAM_ESS_MAX * 0.30));
  syncPool();
  P.hitT = 0; P.immuneT = 90; P.vy = 0; P.y = GROUND; P.onGround = true;
  P.x = clamp(P.x, 30, W - 30);
  P.atk.t = 0; P.act.t = 0; P.roll.t = 0; P.sheatheT = 0;
  for (const f of TEAM_AI) { f.ab = null; f.atk.t = 0; f.walking = false; f.hitT = 0; }
  if (typeof TAUNT !== 'undefined') { TAUNT.f = null; TAUNT.ticks = 0; }
  markSave();
  if (typeof SFX !== 'undefined') SFX.potion();
  showToast('Segunda Chama', 'A equipe voltou com 30% de vida.', makePotion('revive').icon, 'mythic');
  updateHUD(performance.now(), true);
  return true;
}
// Anúncio recompensado do AdMob: assistir até o fim libera um reinício grátis
// quando o jogador morreu e não tem mais Âmbar da Segunda Chama.
async function watchAdForFreeRetry() {
  if (AD_RETRY.busy) return;
  if (!P.dead) return;
  if (countPotion('revive') > 0) return;
  if (typeof CasteloAds === 'undefined' || !CasteloAds.hasRewardedSupport()) {
    showToast('Anúncio indisponível', 'Tente novamente mais tarde ou vá ao mercador.', 'skull');
    return;
  }
  AD_RETRY.busy = true;
  updateHUD(performance.now(), true);
  let result = null;
  try {
    result = await CasteloAds.showRewarded({ placement: 'death_retry' });
  } catch (e) {
    result = { rewarded: false, reason: 'error' };
  } finally {
    AD_RETRY.busy = false;
  }
  // A equipe não pode ter sido revivida por outro caminho durante o anúncio.
  if (!P.dead) return;
  if (result && result.rewarded) {
    showToast('Tentativa grátis', 'Anúncio concluído. Boa sorte!', 'star', 'rare');
    retryStage();
    return;
  }
  if (result && result.reason === 'cancelled') {
    showToast('Anúncio não concluído', 'Assista ao anúncio até o fim para ganhar a tentativa grátis.', 'hourglass', 'rare');
  } else {
    showToast('Anúncio indisponível', 'Não foi possível carregar o anúncio agora. Tente novamente.', 'skull');
  }
  updateHUD(performance.now(), true);
}
// Abre o Mercado Noturno direto no Mestre da Caravana para reforçar os itens.
function openDeathMerchant() {
  openMarket();
  const npc = MARKET.npcs.find((n) => n.short === 'Caravana') || MARKET.npcs.find((n) => /Caravana/i.test(n.name));
  if (npc) openMarketShop(npc);
}
// Escrever o mesmo texto a cada 90 ms cria nós novos e faz o i18n
// re-traduzir o HUD à toa. Só toca no DOM quando o valor mudou.
function setText(el, value) {
  if (!el) return;
  const txt = String(value);
  if (el.textContent !== txt) el.textContent = txt;
}
function setWidth(el, pct) {
  if (!el) return;
  const v = pct + '%';
  if (el.style.width !== v) el.style.width = v;
}
// O líquido dos globos sobe e desce de baixo para cima: o controle é a altura.
function setHeight(el, pct) {
  if (!el) return;
  const v = pct + '%';
  if (el.style.height !== v) el.style.height = v;
}
function bossBarsHtml(m) {
  const bars = Math.max(1, m.bars || 1);
  const idx = Math.max(0, Math.min(bars - 1, m.barIndex || 0));
  const pct = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) * 100 : 0;
  // A barra atual fica grande no topo; as barras reservas aparecem finas abaixo.
  let tracks = `<div class="boss-track current"><i style="width:${pct}%"></i></div>`;
  for (let i = idx + 1; i < bars; i++) {
    tracks += `<div class="boss-track reserve"><i style="width:100%"></i></div>`;
  }
  const barLabel = bars > 1
    ? ` · ${window.GAME_LANG === 'en' ? 'BAR' : 'BARRA'} ${idx + 1}/${bars}`
    : '';
  return `<div class="boss-bar"><div class="boss-name">${esc(m.name)}</div>${tracks}<div class="boss-hp">${Math.ceil(m.hp)} / ${m.maxHp}${barLabel}</div></div>`;
}
function updateHUD(now = performance.now(), force = false) {
  if (!RUN_ACTIVE) return;
  if (!force && now - lastHudAt < 90) return;
  lastHudAt = now;
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.tick === 'function') {
    try { window.CasteloMeta.tick(now); } catch (e) { /* meta opcional */ }
  }
  const hpP = TEAM_HP_MAX > 0 ? Math.max(0, Math.min(100, TEAM_HP / TEAM_HP_MAX * 100)) : 0;
  const esP = TEAM_ESS_MAX > 0 ? Math.max(0, Math.min(100, TEAM_ESS / TEAM_ESS_MAX * 100)) : 0;
  setHeight(els.lifeLiquid, hpP);
  setHeight(els.essenceLiquid, esP);
  setText(els.lifeText, `${Math.ceil(TEAM_HP)} / ${TEAM_HP_MAX}`);
  setText(els.essenceText, `${Math.floor(TEAM_ESS)} / ${TEAM_ESS_MAX}`);
  const L = LEVELS[P.ci] || { lvl: 0, xp: 0 };
  const need = xpNeed(L.lvl);
  const xp = Math.min(1, L.xp / need);
  setWidth(els.xpFill, xp * 100);
  setText(els.xpText, `Nv ${L.lvl} · ${Math.floor(xp * 100)}%`);
  const quota = waveQuota(WAVE);
  const remaining = Math.max(0, quota - waveKilled);
  const leftSec = Math.max(0, Math.ceil(waveTimeLeft / 60));
  const clock = stageClock(waveTimeLeft);
  const bossStage = typeof isBossStage === 'function' && isBossStage(WAVE);
  const urgente = !bossStage && leftSec <= 10 && !waveEnding;
  const en = window.GAME_LANG === 'en';
  const boss = bossStage ? MONSTERS.find((m) => m.boss && !m.dead) : null;
  setText(els.hudWave, WAVE);
  if (bossStage) {
    setText(els.hudWaveSub, en ? 'BOSS · NO TIME LIMIT' : 'CHEFE · SEM TEMPO');
    setText(els.rightRemaining, '—');
    setText(els.rightRemainingLabel, en ? 'defeat the boss' : 'derrote o chefe');
    setText(els.rightTime, en ? 'NO LIMIT' : 'SEM LIMITE');
    setWidth(els.waveProgress, boss ? Math.max(0, Math.min(100, (1 - boss.hp / boss.maxHp) * 100)) : 100);
  } else {
    setText(els.hudWaveSub, `${waveKilled} / ${quota} · ${clock}`);
    setText(els.rightRemaining, remaining);
    setText(els.rightRemainingLabel, en ? 'kills remaining' : 'abates restantes');
    setText(els.rightTime, clock);
    setWidth(els.waveProgress, Math.min(100, waveKilled / quota * 100));
  }
  els.hudWaveSub.classList.toggle('danger', urgente);
  setText(els.sideGold, GOLD);
  setText(els.sideWave, WAVE);
  setText(els.sideEnemies, MONSTERS.filter((m) => !m.dead).length);
  setText(els.hudGold, GOLD);
  setText(els.rightWave, WAVE);
  if (els.rightTime) els.rightTime.classList.toggle('danger', urgente);
  els.bagBadge.classList.toggle('hidden', !BAG_NEW);
  if (actionBarChar !== CUR.id) renderActionBar(); else updateActionBar();
  if (force || now - lastPartyAt > 260) { lastPartyAt = now; renderParty(); }
  if (force || now - lastQuickAt > 500) { lastQuickAt = now; renderQuickBag(); }
  if (force || now - lastBossAt > 180) {
    lastBossAt = now;
    const bosses = MONSTERS.filter((m) => m.boss && !m.dead);
    const html = bosses.map(bossBarsHtml).join('');
    if (html !== lastBossHtml) { lastBossHtml = html; els.bossBars.innerHTML = html; }
    if (!bosses.length && lastBossHtml) { lastBossHtml = ''; els.bossBars.innerHTML = ''; }
  }
  if (force || now - lastNoticeAt > 140) {
    lastNoticeAt = now;
    let html = '';
    if (P.dead) {
      const reviveCount = countPotion('revive');
      const adReady = typeof CasteloAds !== 'undefined' && CasteloAds.hasRewardedSupport();
      if (reviveCount > 0) {
        const actions = `<button class="btn small primary" data-use-revive>USAR ÂMBAR (${reviveCount})</button><button class="btn small ghost" data-retry>TENTAR NOVAMENTE</button><button class="btn small ghost" data-death-market>IR AO MERCADOR</button>`;
        html = `<div class="notice-card"><div class="notice-kicker">A CHAMA SE APAGOU</div><div class="notice-title">VOCÊS CAÍRAM</div><div class="notice-sub">Use o Âmbar da Segunda Chama para voltar com 30% de vida, tente novamente ou vá ao mercador para fortalecer seus itens.</div><div class="notice-actions">${actions}</div></div>`;
      } else if (adReady) {
        // Sem Âmbar: a tentativa grátis exige assistir ao anúncio recompensado.
        if (now - AD_RETRY.lastPreloadAt > 15000) {
          AD_RETRY.lastPreloadAt = now;
          try { CasteloAds.preloadRewarded(); } catch (e) { /* sem bloqueio */ }
        }
        const adLabel = AD_RETRY.busy ? 'CARREGANDO ANÚNCIO...' : 'ASSISTIR ANÚNCIO · TENTAR DE GRAÇA';
        const actions = `<button class="btn small primary" data-watch-ad ${AD_RETRY.busy ? 'disabled' : ''}>${adLabel}</button><button class="btn small ghost" data-death-market>IR AO MERCADOR</button>`;
        html = `<div class="notice-card notice-death"><div class="notice-kicker">A CHAMA SE APAGOU</div><div class="notice-title">VOCÊS CAÍRAM</div><div class="notice-sub">Sem Âmbar. Assista a um anúncio para tentar novamente de graça ou vá ao mercador para fortalecer seus itens.</div><div class="notice-actions">${actions}</div></div>`;
      } else {
        // Navegador sem AdMob (fora do app/Play Store): mantém a tentativa grátis.
        const actions = `<button class="btn small primary" data-retry>TENTAR NOVAMENTE</button><button class="btn small ghost" data-death-market>IR AO MERCADOR</button>`;
        html = `<div class="notice-card"><div class="notice-kicker">A CHAMA SE APAGOU</div><div class="notice-title">VOCÊS CAÍRAM</div><div class="notice-sub">Sem Âmbar. Tente novamente ou vá ao mercador para fortalecer seus itens.</div><div class="notice-actions">${actions}</div></div>`;
      }
    } else if (waveEnding) {
      const total = breakLen();
      const left = Math.max(0, (total - waveWait) / (60 * SPEED));
      const pct = Math.max(0, Math.min(1, (total - waveWait) / total));
      if (waveFailed) {
        const bossIdx = bossForWave(WAVE);
        const bossVivo = bossIdx >= 0 && MONSTERS.some((m) => m.boss === bossIdx + 1 && !m.dead);
        const motivo = bossVivo ? 'O chefe ainda estava vivo' : `${waveKilled} / ${waveQuota(WAVE)} abates`;
        html = `<div class="notice-card"><div class="notice-kicker">TEMPO ESGOTADO</div><div class="notice-title">ESTÁGIO ${WAVE} NÃO CONCLUÍDO</div><div class="notice-sub">${motivo}</div><div class="notice-sub">O tempo acabou. Reinicie o estágio do zero ou escolha outro andar.</div><div class="notice-actions"><button class="btn small primary" data-retry>TENTAR NOVAMENTE</button><button class="btn small ghost" data-stage-panel>ESCOLHER ESTÁGIO</button></div></div>`;
      } else {
        const next = WAVE + 1;
        let offer = null;
        try {
          if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.stageOfferUi === 'function') offer = window.CasteloMeta.stageOfferUi();
        } catch (e) { offer = null; }
        let offerHtml = '';
        let waitLine = `Próximo estágio em ${Math.ceil(left)} s`;
        if (offer) {
          waitLine = offer.doubled ? 'Ouro dobrado! Continuando...' : `Continuando em ${offer.left} s...`;
          if (offer.doubled) {
            offerHtml = `<div class="notice-sub" style="margin-top:6px;color:#ffd75e">Ouro dobrado! +${offer.gold} extra</div>`;
          } else {
            offerHtml = `<div class="notice-sub" style="margin-top:6px">Dobre o ouro do estágio (+${offer.gold}) assistindo a um anúncio em tela cheia.</div><div class="notice-actions"><button type="button" class="btn small primary" data-meta-stage-double ${offer.busy ? 'disabled' : ''}>ASSISTIR ANÚNCIO · 2× OURO</button><button type="button" class="btn small ghost" data-meta-stage-continue>CONTINUAR</button></div>`;
          }
        }
        html = `<div class="notice-card"><div class="notice-kicker">ESTÁGIO ${WAVE} CONCLUÍDO</div><div class="notice-title">ESTÁGIO ${next}</div><div class="notice-sub">${esc(stageGoalText(next))}</div><div class="notice-progress"><i style="width:${pct * 100}%"></i></div><div class="notice-sub" style="margin-top:6px">${waitLine}</div>${offerHtml}</div>`;
      }
    }
    if (html !== lastNoticeHtml) { lastNoticeHtml = html; els.stageNotice.innerHTML = html; }
  }
}

/* ---------- previews ---------- */
function computeSulBox(c) {
  if (c.sulBox) return c.sulBox;
  const img = c.sulImg;
  if (!img || !img.complete || !img.naturalWidth) return null;
  try {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = iw; cv.height = ih;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, iw, ih).data;
    let x0 = iw, y0 = ih, x1 = -1, y1 = -1;
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
      if (d[(y * iw + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    c.sulBox = x1 >= 0 ? { x0, y0, x1: x1 + 1, y1: y1 + 1 } : { x0: 0, y0: 0, x1: iw, y1: ih };
  } catch (e) {
    c.sulBox = { x0: 0, y0: 0, x1: img.naturalWidth || 1, y1: img.naturalHeight || 1 };
  }
  return c.sulBox;
}
function drawCharPreview(cv, ci, time) {
  if (!cv) return;
  const c = CHARS[ci];
  if (!c) return;
  if (!c.sulImg) c.sulImg = sulImg(c.sul);
  const g = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  g.clearRect(0, 0, w, h);
  // Clarão de fundo, como nas fichas de personagem.
  const grd = g.createRadialGradient(w / 2, h * 0.5, 8, w / 2, h * 0.5, w * 0.55);
  grd.addColorStop(0, 'rgba(130,64,40,0.22)');
  grd.addColorStop(1, 'rgba(130,64,40,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // A prévia usa o retrato frontal (SUL); o sprite lateral fica só para a batalha.
  const img = c.sulImg;
  if (!(img && img.complete && img.naturalWidth)) return;
  const b = computeSulBox(c);
  if (!b) return;
  const sw = b.x1 - b.x0, sh = b.y1 - b.y0;
  if (sw <= 0 || sh <= 0) return;
  const padX = w * 0.08, padTop = h * 0.05, padBottom = h * 0.08;
  const scale = Math.min((w - padX * 2) / sw, (h - padTop - padBottom) / sh);
  const dw = sw * scale, dh = sh * scale;
  const bob = Math.sin((time || 0) / 650) * h * 0.008;
  const dx = (w - dw) / 2;
  const dy = h - padBottom - dh + bob;
  g.save();
  g.imageSmoothingEnabled = false;
  g.beginPath();
  g.ellipse(w / 2, h - padBottom + 1, Math.min(w * 0.28, Math.max(dw * 0.32, 8)), Math.max(3, h * 0.012), 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fill();
  g.drawImage(img, b.x0, b.y0, sw, sh, dx, dy, dw, dh);
  g.restore();
}
function drawPreviews(now) {
  if (UI_SCREEN === 'select') drawCharPreview(els.selectCanvas, SELECTED, now);
  if (UI_PANEL === 'character') drawCharPreview(els.charPreview, SELECTED, now);
}

/* ---------- input ---------- */
function bindEvents() {
  els.menuContinue.addEventListener('click', continueGame);
  els.menuPlay.addEventListener('click', newGame);
  els.menuOptions.addEventListener('click', () => openPanel('options'));
  els.menuCredits.addEventListener('click', () => openPanel('credits'));
  els.menuCatalog.addEventListener('click', openCatalog);
  els.btnCatalog.addEventListener('click', openCatalog);
  els.btnMarket.addEventListener('click', openMarket);
  els.btnStages.addEventListener('click', () => openPanel('stages'));
  els.btnStagesSide.addEventListener('click', () => openPanel('stages'));
  els.stageList.addEventListener('click', (e) => {
    const card = e.target.closest('[data-stage]');
    if (card) selectStage(+card.dataset.stage);
  });
  els.menuBosses.addEventListener('click', () => openPanel('bosses'));
  els.menuEvents.addEventListener('click', () => openPanel('events'));
  els.bossPicker.addEventListener('click', (e) => {
    const card = e.target.closest('[data-boss]');
    if (card) summonBossForTest(+card.dataset.boss, +(card.dataset.variant || 0));
  });
  els.bossClear.addEventListener('click', clearBossArena);
  els.marketBack.addEventListener('click', closeMarket);
  els.marketShopClose.addEventListener('click', hideMarketShop);
  els.marketShop.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-market-action]');
    if (!btn) return;
    const act = btn.dataset.marketAction;
    if (act === 'close') { hideMarketShop(); return; }
    if (act === 'potion') { marketBuyPotion(btn.dataset.marketKey, Number(btn.dataset.marketCost) || 0); return; }
    if (act === 'food') { marketBuyFood(btn.dataset.marketKey, Number(btn.dataset.marketCost) || 0); return; }
    if (act === 'material') { marketBuyMaterial(btn.dataset.marketKey, Number(btn.dataset.marketCost) || 0); return; }
    if (act === 'craft') { marketCraft(btn.dataset.marketKey); return; }
    if (act === 'character') { marketBuyCharacter(btn.dataset.marketKey, Number(btn.dataset.marketCost) || 0); return; }
    if (act === 'rest') { marketRest(Number(btn.dataset.marketCost) || 0); return; }
    if (act === 'upgrade-select') { MARKET.upgradeSel = btn.dataset.marketTarget; refreshMarketShop(); return; }
    if (act === 'upgrade-level') { marketUpgradeLevel(btn.dataset.marketTarget); return; }
    if (act === 'upgrade-xp') { marketUpgradeXp(btn.dataset.marketTarget); return; }
  });
  const mcv = els.marketCanvas;
  const marketPoint = (e) => {
    const r = mcv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (mcv.width / r.width), y: (e.clientY - r.top) * (mcv.height / r.height) };
  };
  mcv.addEventListener('mousemove', (e) => {
    if (UI_SCREEN !== 'market') return;
    const p = marketPoint(e);
    MARKET.hover = marketNpcAt(p.x, p.y);
    mcv.style.cursor = MARKET.hover ? 'pointer' : 'default';
  });
  mcv.addEventListener('mouseleave', () => { MARKET.hover = null; mcv.style.cursor = 'default'; });
  mcv.addEventListener('click', (e) => {
    if (UI_SCREEN !== 'market') return;
    const p = marketPoint(e);
    const npc = marketNpcAt(p.x, p.y);
    if (npc) openMarketShop(npc);
    else hideMarketShop();
  });

  els.btnMenu.addEventListener('click', () => openMenu());
  els.btnCharacter.addEventListener('click', () => openCharacter(currentCi()));
  els.btnBag.addEventListener('click', () => openBag());
  els.btnSpeed.addEventListener('click', toggleSpeed);
  els.btnOpenBag.addEventListener('click', openBag);

  els.lootChatList.addEventListener('click', (e) => {
    const row = e.target.closest('[data-loot-id]');
    if (row) openLootLogEntry(+row.dataset.lootId);
  });
  els.lootChatDetail.addEventListener('click', (e) => {
    if (!e.target.closest('[data-loot-back]')) return;
    LOOT_CHAT_SELECTED = null;
    renderLootChat();
  });

  els.selectBack.addEventListener('click', selectBack);
  els.selectStart.addEventListener('click', () => {
    if (!TEAM.length) return;
    if (RUN_ACTIVE && !confirm('Iniciar uma nova jornada agora? O estágio atual recomeça. Ouro, itens, níveis e personagens são mantidos.')) return;
    startRun();
  });
  els.selectAdd.addEventListener('click', () => {
    if (TEAM.length >= 4) return;
    if (!charOwned(CHARS[SELECTED].id)) { showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user'); return; }
    TEAM.push(SELECTED);
    markSave();
    renderSelect();
  });
  els.selectSheet.addEventListener('click', () => openPanel('character'));

  els.selectRoster.addEventListener('click', (e) => {
    const card = e.target.closest('[data-select]');
    if (!card) return;
    const idx = +card.dataset.select;
    if (!charOwned(CHARS[idx].id)) { showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user'); return; }
    SELECTED = idx;
    markSave();
    renderSelect();
  });
  els.teamSlots.addEventListener('click', (e) => {
    const rem = e.target.closest('[data-team-remove]');
    if (rem) {
      const slot = +rem.dataset.teamRemove;
      if (TEAM.length <= 1) { showToast('Equipe vazia', 'Mantenha ao menos um campeão.', 'user'); return; }
      TEAM.splice(slot, 1);
      markSave();
      renderSelect();
      return;
    }
    const slotEl = e.target.closest('[data-team-slot]');
    if (!slotEl) return;
    const slot = +slotEl.dataset.teamSlot;
    if (slotEl.dataset.teamCi !== undefined) { SELECTED = +slotEl.dataset.teamCi; renderSelect(); }
    else if (TEAM.length < 4) {
      if (!charOwned(CHARS[SELECTED].id)) { showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user'); return; }
      TEAM.push(SELECTED); markSave(); renderSelect();
    }
  });

  els.charRoster.addEventListener('click', (e) => {
    const card = e.target.closest('[data-char-roster]');
    if (!card) return;
    const idx = +card.dataset.charRoster;
    if (!charOwned(CHARS[idx].id)) { showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user'); return; }
    SELECTED = idx;
    markSave();
    renderCharacter();
  });
  els.charAutoEquip.addEventListener('click', autoEquipCurrentUi);
  els.charAutoEquipAll.addEventListener('click', autoEquipAllUi);
  els.charBagGrid.addEventListener('click', (e) => { if (e.target.closest('.bag-slot[data-idx]')) openBag(); });
  $('.panel-tabs', els.panelCharacter).addEventListener('click', (e) => {
    const tab = e.target.closest('[data-char-tab]');
    if (!tab) return;
    if (tab.dataset.charTab === 'skills') openPanel('skills');
    else if (tab.dataset.charTab === 'bag') openBag();
  });
  $('#skills-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-skills-tab]');
    if (!tab) return;
    if (tab.dataset.skillsTab === 'equipment') openPanel('character');
    else if (tab.dataset.skillsTab === 'bag') openBag();
  });
  $('#bag-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-bag-tab]');
    if (!tab) return;
    if (tab.dataset.bagTab === 'equipment') openPanel('character');
    else if (tab.dataset.bagTab === 'skills') openPanel('skills');
  });
  els.dollLeft.addEventListener('click', (e) => {
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    if (equipmentItem(slot.dataset.slot)) {
      unequip(slot.dataset.slot);
      renderCharacter(); updateHUD(performance.now(), true);
    } else {
      BAG_FILTER = 'equipment'; openBag();
    }
  });
  els.dollRight.addEventListener('click', (e) => {
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    if (equipmentItem(slot.dataset.slot)) {
      unequip(slot.dataset.slot);
      renderCharacter(); updateHUD(performance.now(), true);
    } else {
      BAG_FILTER = 'equipment'; openBag();
    }
  });
  if (els.charAccessories) els.charAccessories.addEventListener('click', (e) => {
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    if (equipmentItem(slot.dataset.slot)) {
      unequip(slot.dataset.slot);
      renderCharacter(); updateHUD(performance.now(), true);
    } else {
      BAG_FILTER = 'equipment'; openBag();
    }
  });
  els.bagFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    BAG_FILTER = b.dataset.filter;
    if (BAG_SELECTED < 0 || !BAG[BAG_SELECTED] || !bagMatches(BAG[BAG_SELECTED].item)) {
      BAG_SELECTED = BAG.findIndex((s) => s && bagMatches(s.item));
    }
    renderBag();
    revealBagDetail();
  });
  let catalogSearchTimer = 0;
  els.catalogSearch.addEventListener('input', () => {
    CATALOG_QUERY = els.catalogSearch.value || '';
    clearTimeout(catalogSearchTimer);
    catalogSearchTimer = setTimeout(renderCatalog, 120);
  });
  els.catalogFilters.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    CATALOG_FILTER = b.dataset.cat;
    renderCatalog();
  });
  els.catalogFoundOnly.addEventListener('click', () => {
    CATALOG_FOUND_ONLY = !CATALOG_FOUND_ONLY;
    renderCatalog();
  });
  els.catalogGrid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-catalog]');
    if (card) selectCatalogEntry(card.dataset.catalog);
  });
  els.catalogDetail.addEventListener('click', (e) => {
    if (!e.target.closest('[data-catalog-back]')) return;
    CATALOG_SELECTED = null;
    renderCatalog();
  });
  els.bagSort.addEventListener('click', sortBag);
  if (els.bagBody) els.bagBody.addEventListener('scroll', updateBagScrollHint, { passive: true });
  window.addEventListener('resize', updateBagScrollHint);
  els.bagGrid.addEventListener('click', (e) => {
    const slot = e.target.closest('.bag-slot[data-idx]');
    if (!slot) return;
    // Só troca o destaque; reconstruir a grade inteira a cada clique perdia o
    // hover/tooltip e recriava dezenas de nós.
    const prev = els.bagGrid.querySelector('.bag-slot.selected');
    if (prev && prev !== slot) prev.classList.remove('selected');
    slot.classList.add('selected');
    BAG_SELECTED = +slot.dataset.idx;
    hideTooltip();
    renderBagDetail();
    revealBagDetail();
  });
  els.bagGrid.addEventListener('dblclick', (e) => {
    const slot = e.target.closest('.bag-slot[data-idx]');
    if (!slot) return;
    BAG_SELECTED = +slot.dataset.idx;
    const item = BAG[BAG_SELECTED] && BAG[BAG_SELECTED].item;
    if (!item) return;
    if (item.type === 'potion') useItemFromBag(BAG_SELECTED);
    else if (item.type === 'equipment') equipFromBag(BAG_SELECTED);
    renderBag(); updateHUD(performance.now(), true);
  });
  els.bagDetail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bag-action]');
    if (!b || BAG_SELECTED < 0) return;
    const action = b.dataset.bagAction;
    if (action === 'equip') equipFromBag(BAG_SELECTED);
    else if (action === 'use') useItemFromBag(BAG_SELECTED);
    else if (action === 'destroy') {
      if (!confirm('Descartar este item? Ele será perdido para sempre.')) return;
      removeFromBag(BAG_SELECTED, 1);
    }
    if (!BAG[BAG_SELECTED]) BAG_SELECTED = -1;
    renderBag(); updateHUD(performance.now(), true);
  });

  els.partyList.addEventListener('click', (e) => {
    const card = e.target.closest('[data-party-slot]');
    if (!card) return;
    openCharacter(+card.dataset.partyCi, +card.dataset.partySlot);
  });
  els.quickBag.addEventListener('click', openBag);

  els.skillRoster.addEventListener('click', (e) => {
    const card = e.target.closest('[data-skill-roster]');
    if (!card) return;
    const idx = +card.dataset.skillRoster;
    if (!charOwned(CHARS[idx].id)) { showToast('Herói bloqueado', 'Recrute este personagem com Vaskra, no Mercado Noturno.', 'user'); return; }
    SELECTED = idx;
    SKILL_SELECTED = null;
    markSave();
    renderSkills();
  });
  els.skillTree.addEventListener('click', (e) => {
    const node = e.target.closest('[data-skill]');
    if (!node) return;
    SKILL_SELECTED = node.dataset.skill;
    renderSkillTree(); renderSkillDetail();
  });
  els.skillDetail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spend]');
    if (b) spendSkillPoint(b.dataset.spend);
  });

  els.optionsList.addEventListener('click', (e) => {
    const sc = e.target.closest('[data-scene]');
    if (sc) { setScene(sc.dataset.scene); return; }
    const music = e.target.closest('[data-combat-music]');
    if (music) { setCombatMusic(music.dataset.combatMusic); return; }
    const preview = e.target.closest('[data-music-preview]');
    if (preview) { toggleMusicPreview(); return; }
    const b = e.target.closest('[data-opt]');
    if (b) toggleOption(b.dataset.opt);
  });
  els.optionsList.addEventListener('input', (e) => {
    if (!e.target || !e.target.matches('[data-music-volume]')) return;
    OPTIONS.musicVolume = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
    const label = document.getElementById('music-volume-value');
    if (label) label.textContent = OPTIONS.musicVolume + '%';
    if (typeof Music !== 'undefined') Music.tick();
    markSave();
  });
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-close]');
    if (c) closePanel();
    const retry = e.target.closest('[data-retry]');
    if (retry) {
      if (P.dead && countPotion('revive') === 0 && typeof CasteloAds !== 'undefined' && CasteloAds.hasRewardedSupport()) {
        watchAdForFreeRetry();
        return;
      }
      retryStage();
      return;
    }
    const watchAd = e.target.closest('[data-watch-ad]');
    if (watchAd) { watchAdForFreeRetry(); return; }
    const rev = e.target.closest('[data-use-revive]');
    if (rev) { useReviveItem(); return; }
    const merchant = e.target.closest('[data-death-market]');
    if (merchant) { openDeathMerchant(); return; }
    const st = e.target.closest('[data-stage-panel]');
    if (st) openPanel('stages');
  });

  els.actionBar.addEventListener('click', (e) => {
    const b = e.target.closest('.action-slot');
    if (!b || !RUN_ACTIVE || UI_PANEL) return;
    if (b.classList.contains('disabled')) {
      if (b.dataset.kind === 'ability') essenceWarn();
      return;
    }
    const kind = b.dataset.kind;
    if (kind === 'potion') useHealthPotion();
    else if (kind === 'essence') useEssencePotion();
    else if (kind === 'base') { pressed[b.dataset.key] = true; }
    else if (kind === 'sheet') { openCharacter(currentCi()); }
    else if (kind === 'ability') { pressed[b.dataset.key] = true; }
  });

  // controles de toque
  for (const b of $$('.touch-btn')) {
    const key = b.dataset.key;
    const essenceBtn = key === 'c';
    const down = (e) => {
      e.preventDefault();
      if (!RUN_ACTIVE || UI_PANEL) return;
      b.classList.add('pressed');
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (essenceBtn) { useEssencePotion(); return; }
      keys[key] = true; pressed[key] = true;
    };
    const up = (e) => {
      e.preventDefault();
      keys[key] = false;
      b.classList.remove('pressed');
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  }

  // clique no cenário: coleta loot
  canvas.addEventListener('pointerdown', (e) => {
    if (!RUN_ACTIVE || UI_PANEL || mode !== 'game') return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 320;
    const y = (e.clientY - r.top) / r.height * 280 + (-100);
    if (lootClick(x, y)) { e.preventDefault(); return; }
    // clicar no personagem controlado abre a ficha completa
    if (!P.dead && Math.abs(x - P.x) < 17 && y > GROUND - 46 && y < GROUND + 6) {
      e.preventDefault();
      openCharacter(currentCi());
    }
  });

  // atalhos
  window.addEventListener('keydown', (e) => {
    // Não intercepta atalhos do navegador nem digitação em campos.
    const alvo = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable)) return;
    // A escolha de carta é modal: atalhos não podem abrir painéis por baixo dela.
    if (typeof CARD_PICK !== 'undefined' && CARD_PICK) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.repeat) return;
    if (k === 'Escape') {
      if (UI_PANEL) { e.preventDefault(); closePanel(); return; }
      if (UI_SCREEN === 'market') { e.preventDefault(); if (els.marketShop && !els.marketShop.classList.contains('hidden')) hideMarketShop(); else closeMarket(); return; }
      if (UI_SCREEN === 'select') { e.preventDefault(); selectBack(); return; }
      if (UI_SCREEN === 'game') { e.preventDefault(); openMenu(); return; }
      if (UI_SCREEN === 'menu' && RUN_ACTIVE) { e.preventDefault(); resumeGame(); }
      return;
    }
    if (UI_PANEL) {
      if (k === 'i') { e.preventDefault(); openPanel('bag'); }
      else if (k === 'p') { e.preventDefault(); openPanel('character'); }
      else if (k === 'k') { e.preventDefault(); openPanel('skills'); }
      return;
    }
    if (UI_SCREEN === 'game' && mode === 'game') {
      if (k === 'i') { e.preventDefault(); openBag(); }
      else if (k === 'p') { e.preventDefault(); openCharacter(currentCi()); }
      else if (k === 'k') { e.preventDefault(); openSkills(currentCi()); }
      else if (k === 'q') { e.preventDefault(); useHealthPotion(); }
      else if (k === 'c') { e.preventDefault(); useEssencePotion(); }
    }
  });

  // tooltip
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-tip]');
    if (!t) return;
    const item = itemFromTip(t.dataset.tip);
    if (item) showItemTooltip(item, t);
  });
  document.addEventListener('pointerout', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t && !t.contains(e.relatedTarget)) hideTooltip();
  });
  document.addEventListener('scroll', hideTooltip, true);

  // drag and drop
  document.addEventListener('dragstart', (e) => {
    const bag = e.target.closest('.bag-slot[data-idx]');
    if (bag && BAG[+bag.dataset.idx]) {
      DRAG = { type: 'bag', idx: +bag.dataset.idx };
      e.dataTransfer.setData('text/plain', 'bag:' + bag.dataset.idx);
      e.dataTransfer.effectAllowed = 'move';
      return;
    }
    const eq = e.target.closest('.equip-slot[data-slot]');
    if (eq && equipmentItem(eq.dataset.slot)) {
      DRAG = { type: 'equip', slot: eq.dataset.slot };
      e.dataTransfer.setData('text/plain', 'equip:' + eq.dataset.slot);
      e.dataTransfer.effectAllowed = 'move';
    }
  });
  document.addEventListener('dragover', (e) => {
    if (e.target.closest('.equip-slot') || e.target.closest('.bag-grid')) e.preventDefault();
  });
  document.addEventListener('drop', (e) => {
    // Soltar um arquivo externo no jogo não pode navegar para fora da página.
    e.preventDefault();
    if (!DRAG) return;
    const eq = e.target.closest('.equip-slot[data-slot]');
    if (eq && DRAG && DRAG.type === 'bag') {
      e.preventDefault();
      equipFromBag(DRAG.idx, eq.dataset.slot);
      DRAG = null;
      if (UI_PANEL === 'character') renderCharacter();
      if (UI_PANEL === 'bag') renderBag();
      updateHUD(performance.now(), true);
      return;
    }
    const grid = e.target.closest('.bag-grid');
    if (grid && DRAG && DRAG.type === 'equip') {
      e.preventDefault();
      unequip(DRAG.slot);
      DRAG = null;
      if (UI_PANEL === 'character') renderCharacter();
      if (UI_PANEL === 'bag') renderBag();
      updateHUD(performance.now(), true);
    }
  });
  document.addEventListener('dragend', () => { DRAG = null; });
}

/* ---------- loop ---------- */
const STEP = 1000 / 60;
const MAX_CATCHUP_STEPS = 3;
let gameAcc = 0, gameLast = performance.now(), lastSaveFlush = 0;
let renderAcc = STEP;

const perfHud = document.getElementById('perf-hud');
const PERF_COUNTS = {};
let perfInstrumented = false, perfHudAt = 0, perfHudFrames = 0, perfHudDraws = 0;
if (typeof PERF !== 'undefined') {
  PERF.debug = /(?:^|[?&])perf=1/.test(location.search);
  PERF.gap = 0; PERF.refresh = 16.7; PERF.autoScale = 0; PERF.stableAt = 0;
}
function perfInstrument() {
  if (perfInstrumented || !PERF || !PERF.debug) return;
  perfInstrumented = true;
  const proto = CanvasRenderingContext2D.prototype;
  for (const n of ['drawImage', 'fillRect', 'fillText', 'fill', 'stroke', 'save', 'restore', 'beginPath', 'ellipse', 'createLinearGradient', 'createRadialGradient']) {
    const orig = proto[n];
    PERF_COUNTS[n] = 0;
    proto[n] = function () {
      if (this.canvas && this.canvas.id === 'game') { PERF_COUNTS[n]++; PERF.drawsTotal = (PERF.drawsTotal || 0) + 1; }
      return orig.apply(this, arguments);
    };
  }
}
function perfAuto(dt) {
  if (!PERF || mode !== 'game') return;
  if (dt > 2 && dt < PERF.refresh) PERF.refresh = dt;
  PERF.gap = PERF.gap ? PERF.gap * 0.92 + dt * 0.08 : dt;
  PERF.autoReady = (PERF.autoReady || 0) + 1;
  if (PERF.autoReady < 120) return;
  const target = Math.max(16.7, PERF.refresh * 1.7);
  if (PERF.gap > target) PERF.slow = (PERF.slow || 0) + 1;
  else PERF.slow = Math.max(0, (PERF.slow || 0) - 1);
  if (PERF.slow > 90) {
    PERF.slow = 0;
    if (PERF.autoScale === 0 && RENDER_SCALE > 1.26) {
      PERF.autoScale = 1;
      setRenderScale(1.25);
    } else if (PERF.autoScale <= 1 && RENDER_SCALE > 1) {
      PERF.autoScale = 2;
      setRenderScale(1);
    }
  }
  if (PERF.autoScale && PERF.gap < PERF.refresh * 1.12) {
    PERF.stable = (PERF.stable || 0) + 1;
    if (PERF.stable > 360 && RENDER_SCALE < OPTIONS.renderScale) {
      PERF.autoScale = 0; PERF.stable = 0; PERF.slow = 0;
      setRenderScale(OPTIONS.renderScale);
    }
  } else PERF.stable = 0;
}
function updatePerfHud(now) {
  if (!PERF || !PERF.debug || !perfHud) return;
  perfInstrument();
  perfHud.classList.remove('hidden');
  if (now - perfHudAt < 500) return;
  const dt = now - perfHudAt;
  const fps = dt > 0 ? (PERF.frames - perfHudFrames) * 1000 / dt : 0;
  const frames = Math.max(1, PERF.frames - perfHudFrames);
  const draws = (PERF.drawsTotal || 0) - perfHudDraws;
  const counts = Object.keys(PERF_COUNTS).map((k) => k + ':' + ((PERF_COUNTS[k] || 0) / frames).toFixed(1)).join(' ');
  perfHud.textContent = `FPS ${fps.toFixed(0)}  render ${PERF.renderMs.toFixed(1)}ms  update ${PERF.updateMs.toFixed(1)}ms  draw ${(draws / frames).toFixed(0)}  DOM ${document.getElementsByTagName('*').length}  scale ${RENDER_SCALE}${PERF.autoScale ? ' AUTO' : ''}  ${counts}`;
  for (const k in PERF_COUNTS) PERF_COUNTS[k] = 0;
  perfHudAt = now;
  perfHudFrames = PERF.frames;
  perfHudDraws = PERF.drawsTotal || 0;
}
function loop(now) {
  const dt = Math.min(now - gameLast, 100);
  gameLast = now;
  const u0 = performance.now();
  const stageFailurePause = mode === 'game'
    && typeof waveEnding !== 'undefined' && waveEnding
    && typeof waveFailed !== 'undefined' && waveFailed;
  const adPaused = AD_RETRY.busy || (typeof CasteloAds !== 'undefined' && CasteloAds.isShowing && CasteloAds.isShowing());
  if (mode === 'game' && !stageFailurePause && !adPaused) {
    // Com a escolha de carta aberta o jogo fica parado (sem acumular tempo)
    gameAcc += cardPickOpen() ? 0 : dt;
    let steps = 0;
    while (gameAcc >= STEP && steps < MAX_CATCHUP_STEPS) {
      for (let k = 0; k < SPEED; k++) {
        assignTeamTargets();
        update(autoPilot(takeEdges()));
        updateMonsters();
        updateFight();
        // A escolha de carta abre no fim do intervalo: pausa imediatamente,
        // sem simular o resto deste passo.
        if (cardPickOpen()) break;
        updateTeam();
        updateLock();
        // updateFx() já roda dentro de updateMonsters(); chamar aqui de novo
        // dobrava a duração dos buffs e a regeneração.
        updateStomp();
        updateLoot();
        autoUseTick();   // poções e comidas: cura crítica, essência e buffs
      }
      gameAcc -= STEP;
      steps++;
      if (cardPickOpen()) { gameAcc = 0; break; }
    }
    // Depois de um engasgo, joga fora o backlog em vez de acumular updates.
    if (gameAcc >= STEP) gameAcc = 0;
    if (now - lastSaveFlush > 2500 && !(typeof cardPickOpen === 'function' && cardPickOpen())) {
      lastSaveFlush = now;
      flushSave();
    }
    if (RUN_ACTIVE && !MONSTERS.some((m) => m.boss && !m.dead) && els.bossBars.childElementCount) {
      els.bossBars.innerHTML = '';
      lastBossHtml = '';
    }
    updateHUD(now);
  } else {
    gameAcc = 0;
    // Na pausa de falha por tempo o HUD não roda no bloco acima: sem isto a
    // notificação "TEMPO ESGOTADO" e o botão "Tentar novamente" nunca aparecem.
    if (stageFailurePause) updateHUD(now);
  }
  PERF.updateMs = performance.now() - u0;
  // Em telas de 90/120 Hz, nao redesena a mesma logica de 60 Hz em todo rAF.
  // No mercado a tela é opaca e o próprio mercado tem loop de canvas: desenhar
  // a cena do jogo atrás dela é trabalho jogado fora.
  renderAcc = Math.min(renderAcc + dt, 100);
  // Com a escolha de carta aberta o jogo está pausado; redesenhar a cena
  // inteira atrás do painel só sobrecarrega a GPU do celular.
  const pickPaused = typeof cardPickOpen === 'function' && cardPickOpen();
  const overlayOpen = !!UI_PANEL || (typeof document !== 'undefined' && document.body && document.body.classList.contains('panel-open'));
  if (UI_SCREEN !== 'market' && !pickPaused && !adPaused && renderAcc >= STEP - 0.75) {
    renderAcc = renderAcc % STEP;
    if (overlayOpen) {
      // Painéis e modais em tela cheia são opacos: não gastar GPU redesenhando a cena escondida.
      if (UI_PANEL === 'character') drawPreviews(now);
    } else {
      const r0 = performance.now();
      render(now);
      PERF.renderMs = performance.now() - r0;
      if (UI_SCREEN === 'select') drawPreviews(now);
      PERF.frames++;
    }
  }
  perfAuto(dt);
  updatePerfHud(now);
  requestAnimationFrame(loop);
}

/* ---------- pré-aquecimento dos ícones/painéis ---------- */
function warmHeroPortraits() {
  if (typeof CHARS === 'undefined') return;
  for (const c of CHARS) {
    if (!c || !c.sul) continue;
    queueIdle(() => {
      try {
        if (!c.sulImg) c.sulImg = sulImg(c.sul);
        const im = c.sulImg;
        const dec = () => { if (im.decode) im.decode().catch(() => {}); };
        if (im.complete && im.naturalWidth) queueIdle(dec);
        else im.addEventListener('load', () => queueIdle(dec), { once: true });
      } catch (e) { /* opcional */ }
    });
  }
}
const CATALOG_WARM_IMGS = [];
function warmCatalogIcons(limit = 64) {
  let entries;
  try { entries = catalogEntries(); } catch (e) { return; }
  const seen = new Set();
  let n = 0;
  for (const e of entries) {
    if (!e || !e.icon || seen.has(e.icon)) continue;
    seen.add(e.icon);
    if (!/\.(png|webp|jpe?g)(\?|$)/i.test(e.icon)) continue;
    if (++n > limit) break;
    const name = e.icon;
    queueIdle(() => {
      try {
        const im = new Image();
        im.decoding = 'async';
        try { im.fetchPriority = 'low'; } catch (err) { /* opcional */ }
        im.src = name;
        CATALOG_WARM_IMGS.push(im);
        const dec = () => { if (im.decode) im.decode().catch(() => {}); };
        if (im.complete && im.naturalWidth) queueIdle(dec);
        else im.addEventListener('load', () => queueIdle(dec), { once: true });
      } catch (err) { /* opcional */ }
    });
  }
}
let CATALOG_PANEL_WARMED = false;
function warmCatalogData() {
  queueIdle(() => {
    try { catalogEntries(); } catch (e) { /* opcional */ }
    try { warmCatalogIcons(64); } catch (e) { /* opcional */ }
    setTimeout(warmCatalogPanel, 600);
  });
}
function warmCatalogPanel() {
  if (CATALOG_PANEL_WARMED) return;
  if (UI_SCREEN !== 'menu' || UI_PANEL) return;
  const panel = els.panelCatalog;
  if (!panel || !panel.classList.contains('hidden')) return;
  queueIdle(() => {
    if (CATALOG_PANEL_WARMED || UI_SCREEN !== 'menu' || UI_PANEL) return;
    if (!els.panelCatalog || !els.panelCatalog.classList.contains('hidden')) return;
    try {
      if (!CATALOG_RENDERED_SIG || !els.catalogGrid.firstElementChild) renderCatalog();
      CATALOG_PANEL_WARMED = true;
    } catch (e) { /* opcional */ }
  });
}

/* ---------- início ---------- */
function initUI() {
  // Só define o padrão; não sobrescreve a escolha salva do jogador.
  if (OPTIONS.auto === undefined) OPTIONS.auto = true;
  applyOptions();
  SELECTED = clamp(SELECTED, 0, CHARS.length - 1);
  CUR = CHARS[SELECTED];
  P = makePlayer();
  P.ci = SELECTED;
  P.maxHp = mhpOf(SELECTED);
  initPool();
  buildEmbers();
  if (typeof warmGameImages === 'function') {
    // Deixa o menu aparecer primeiro; depois decodifica as folhas pesadas em segundo plano.
    setTimeout(warmGameImages, 700);
  }
  bindEvents();
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'F9') return;
    PERF.debug = !PERF.debug;
    if (!PERF.debug && perfHud) perfHud.classList.add('hidden');
    if (PERF.debug) perfInstrument();
  });
  Music.init();
  setScreen('menu');   // já chama renderMenu()
  updateHUD(performance.now(), true);
  requestAnimationFrame(loop);
  // Pré-aquece em segundo plano o que os ícones abrem: primeiro quadro sem espera.
  setTimeout(() => { try { warmMarketCore(); } catch (e) { /* opcional */ } }, 120);
  setTimeout(() => { try { warmHeroPortraits(); } catch (e) { /* opcional */ } }, 180);
  setTimeout(() => { try { warmCatalogData(); } catch (e) { /* opcional */ } }, 260);
}
initUI();
