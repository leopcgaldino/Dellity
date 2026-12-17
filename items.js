'use strict';

/* =========================================================================
   ITENS, BOLSA, EQUIPAMENTO, HABILIDADES E LOOT
   ========================================================================= */

const SAVE_KEY = 'castelo_sombrio_save_v3';
window.CASTELO_SAVE_KEY = SAVE_KEY;
// Ordem dos personagens nas versões anteriores, para migrar saves por índice.
const LEGACY_CHAR_IDS = ['cavaleiro', 'assassino', 'huntress', 'cyber', 'santuario', 'espadachim', 'inquisidor', 'magister', 'hierofante', 'guardiao', 'caranguejo'];
// Elenco inicial fixo. Todos os outros heróis precisam ser recrutados no mercado.
const INITIAL_CHAR_IDS = ['crimson', 'huntress', 'glacierbreaker', 'santuario'];
const DEFAULT_TEAM_IDS = INITIAL_CHAR_IDS.slice();
// Preços altos: heróis são o investimento de longo prazo da jornada.
// Todos os heróis recrutáveis custam o mesmo valor em moedas.
const HERO_PRICE = 1000000;
const CHAR_SHOP_PRICES = {
  cyber: HERO_PRICE,
  orc: HERO_PRICE,
  guardiao: HERO_PRICE,
  inquisidor: HERO_PRICE,
  magister: HERO_PRICE,
  hierofante: HERO_PRICE,
  walker: HERO_PRICE,
  drone: HERO_PRICE,
  relampago: HERO_PRICE,
  sombrio: HERO_PRICE,
  samurai: HERO_PRICE,
  silverstorm: HERO_PRICE,
  chieftain: HERO_PRICE,
  necromante: HERO_PRICE,
  elvenbow: HERO_PRICE,
  silverveil: HERO_PRICE
};
let OWNED_CHARS = INITIAL_CHAR_IDS.slice();
function charOwned(id) { return OWNED_CHARS.includes(id); }
function charPrice(id) { return CHAR_SHOP_PRICES[id] || HERO_PRICE; }
const CHAR_SHOP_IDS = CHARS
  .filter((c) => !INITIAL_CHAR_IDS.includes(c.id))
  .sort((a, b) => charPrice(a.id) - charPrice(b.id))
  .map((c) => c.id);
function defaultTeam() {
  return DEFAULT_TEAM_IDS.map((id) => CHARS.findIndex((c) => c.id === id)).filter((i) => i >= 0).slice(0, 4);
}
function defaultSelected() {
  const team = defaultTeam();
  return team.length ? team[0] : 0;
}
const RARITY_ORDER = { common: 0, magic: 1, rare: 2, legendary: 3, mythic: 4 };
const RARITY_LABEL = { common: 'Comum', magic: 'Mágico', rare: 'Raro', legendary: 'Lendário', mythic: 'Mítico' };
const RARITY_COLOR = { common: '#cfc6b6', magic: '#6f9bff', rare: '#ffd75e', legendary: '#ff8a3c', mythic: '#d18cff' };
const RARITY_MULT = { common: 1, magic: 1.12, rare: 1.3, legendary: 1.55, mythic: 1.9 };
// Contagem fixa por raridade: itens superiores sempre recebem mais afixos.
const RARITY_AFFIXES = { common: 0, magic: 1, rare: 2, legendary: 3, mythic: 4 };
const RARITY_AFFIX_MULT = { common: 1, magic: 1.1, rare: 1.25, legendary: 1.45, mythic: 1.7 };
const RARITY_BASE_BONUS = { common: 0, magic: 0.35, rare: 0.9, legendary: 1.5, mythic: 2.2 };
// Piso de ataque das armas principais por raridade. Cada degrau fica acima do
// teto da raridade anterior para que uma adaga mágica nunca perca para um
// machado comum, por exemplo.
const WEAPON_MIN_ATK = { common: 0, magic: 6, rare: 7, legendary: 9, mythic: 11 };
// Teto de nível por raridade. Armas comuns param no 5; só uma relíquia mítica
// chega ao 50. O mesmo teto vale para armaduras e acessórios.
const GEAR_LEVEL_CAP = { common: 5, magic: 10, rare: 20, legendary: 35, mythic: 50 };
const GEAR_XP_FRAC = 0.25;   // cada Estrela de Aprimoramento concede 25% do XP do nível
function gearLevelCap(item) {
  const base = GEAR_LEVEL_CAP[item && item.rarity] || GEAR_LEVEL_CAP.common;
  // Itens de saves antigos podem ter nível acima do novo teto. Eles continuam
  // válidos, mas já contam como máximo e não sobem mais.
  const atual = Math.max(0, Math.floor(Number(item && item.ilvl) || 0));
  return Math.max(base, atual);
}
function gearXpNeed(level) { return 100 + Math.max(0, Math.floor(Number(level) || 1)) * 50; }
function gearXpForStar(item) { return Math.max(10, Math.ceil(gearXpNeed(item && item.ilvl) * GEAR_XP_FRAC)); }
function gearUpgradeCoreCost(item) { return 1 + Math.floor((Math.max(1, Number(item && item.ilvl) || 1) - 1) / 10); }
function gearUpgradeGoldCost(item) { return 100 + Math.max(1, Number(item && item.ilvl) || 1) * 40; }

/* ---------- ícones (SVG original, estilo pixel/gravura) ---------- */
const ICONS = {
  sword: `<path d="M18.6 2.4 21.6 5.4 9.2 17.8 6.2 14.8 18.6 2.4Z" fill="#d5d8de" stroke="#2b211a" stroke-width="1"/><path d="M18.6 2.4 21.6 5.4 20 7 17 4 18.6 2.4Z" fill="#fff4d6"/><path d="M6.2 14.8 9.2 17.8 6.6 20.4 3.6 17.4 6.2 14.8Z" fill="#8b5a2b" stroke="#2b211a" stroke-width="1"/><path d="M4.4 19.6 6.8 17.2M2.6 17.8 5 20.2" stroke="#d5d8de" stroke-width="1.2"/>`,
  axe: `<path d="M9 21 15 4" stroke="#6b4428" stroke-width="2.2" stroke-linecap="round"/><path d="M12 3c3-1 7 1 9 5-3 1-6 1-9-1V3Z" fill="#c5c9d2" stroke="#2b211a" stroke-width="1"/><path d="M12 3c-2 1-4 4-4 8 3 0 5-2 6-5L12 3Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1"/>`,
  dagger: `<path d="M16.5 3.5 18.5 5.5 9 15 7 13 16.5 3.5Z" fill="#d5d8de" stroke="#2b211a" stroke-width="1"/><path d="M7 13 9 15 5 19 3 17 7 13Z" fill="#8b5a2b" stroke="#2b211a" stroke-width="1"/><path d="M4 16.5 7.5 20" stroke="#d5d8de" stroke-width="1.1"/>`,
  staff: `<path d="M10 21 14 7" stroke="#6b4428" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="5" r="3.4" fill="#3a2a4a" stroke="#1a1118" stroke-width="1"/><path d="M16 2.2v5.6M13.2 5h5.6" stroke="#a79dff" stroke-width="1"/><path d="M15 5h2v2h-2z" fill="#ff6a2a"/>`,
  shield: `<path d="M12 2.4 20 5v6c0 5.2-3.3 8.7-8 10.8C7.3 19.7 4 16.2 4 11V5l8-2.6Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1.2"/><path d="M12 5.4 17 7v4c0 3.2-2 5.6-5 7-3-1.4-5-3.8-5-7V7l5-1.6Z" fill="#4a3326"/><path d="M12 7v7" stroke="#c9a35c" stroke-width="1.2"/>`,
  tome: `<path d="M4 4h11c2 0 4 1 5 3v13c-1-2-3-3-5-3H4V4Z" fill="#5a2a24" stroke="#2b211a" stroke-width="1"/><path d="M4 4h11c2 0 4 1 5 3v13c-1-2-3-3-5-3H4V4Z" fill="none" stroke="#c9a35c" stroke-width="1"/><path d="M8 8h6M8 11h6M8 14h4" stroke="#e7dcc6" stroke-width="1"/>`,
  helm: `<path d="M5 11c0-5 3-8 7-8s7 3 7 8v6l-3 4H8l-3-4v-6Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1.2"/><path d="M5 10 1.6 5.4 4 3.6 8 8M19 10l3.4-4.6L20 3.6 16 8" fill="#b8a078" stroke="#2b211a" stroke-width="1"/><path d="M8 12h8v3H8z" fill="#171010"/><path d="M10 12v3M14 12v3" stroke="#6f756f" stroke-width=".8"/>`,
  chest: `<path d="M6 5 9 3h6l3 2 2 5v9l-2 2H6l-2-2V10l2-5Z" fill="#8f959f" stroke="#2b211a" stroke-width="1.2"/><path d="M8 8h8v5H8z" fill="#4a3326"/><path d="M9 6 7 10v8M15 6l2 4v8" stroke="#c9a35c" stroke-width="1"/>`,
  gloves: `<path d="M7 21v-6L5 9c-1-2 1-3 2-1l2 4V4c0-2 3-2 3 0v7-8c0-2 3-2 3 0v8-7c0-2 3-2 3 0v8-4c0-2 3-2 3 0v7c0 4-3 6-6 6H7Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1.1"/><path d="M8 16h9" stroke="#c9a35c" stroke-width="1"/>`,
  boots: `<path d="M7 3h6v8l5 3c2 1 3 3 3 5v2H5v-6l2-2V3Z" fill="#6b4428" stroke="#2b211a" stroke-width="1.2"/><path d="M5 19h16" stroke="#c9a35c" stroke-width="1.2"/><path d="M8 7h4M8 10h4" stroke="#c9a35c" stroke-width=".8"/>`,
  ring: `<circle cx="12" cy="14" r="6" fill="none" stroke="#c9a35c" stroke-width="2"/><path d="M12 8 8 4l4-2 4 2-4 4Z" fill="#6f9bff" stroke="#2b211a" stroke-width="1"/><path d="M10 4h4" stroke="#fff3d0" stroke-width="1"/>`,
  amulet: `<path d="M5 4c2 6 5 8 7 8s5-2 7-8" fill="none" stroke="#c9a35c" stroke-width="1.4"/><path d="M12 11 8 15l4 6 4-6-4-4Z" fill="#b8261f" stroke="#2b211a" stroke-width="1"/><path d="M12 13v5" stroke="#ff8a8a" stroke-width="1"/>`,
  potionRed: `<path d="M9 2h6M10 2v5l-4 6a4 4 0 0 0 3.4 6h5.2A4 4 0 0 0 18 13l-4-6V2" fill="#3a2528" stroke="#2b211a" stroke-width="1.2"/><path d="M7.5 14h9l-1.5 2.5a3 3 0 0 1-2.5 1.5h-1a3 3 0 0 1-2.5-1.5L7.5 14Z" fill="#b8261f"/><path d="M10 3h4v3h-4z" fill="#c9a35c"/>`,
  potionBlue: `<path d="M9 2h6M10 2v5l-4 6a4 4 0 0 0 3.4 6h5.2A4 4 0 0 0 18 13l-4-6V2" fill="#20203a" stroke="#2b211a" stroke-width="1.2"/><path d="M7.5 14h9l-1.5 2.5a3 3 0 0 1-2.5 1.5h-1a3 3 0 0 1-2.5-1.5L7.5 14Z" fill="#5d55d6"/><path d="M10 3h4v3h-4z" fill="#c9a35c"/>`,
  gem: `<path d="M12 2 20 8 12 22 4 8l8-6Z" fill="#b8261f" stroke="#2b211a" stroke-width="1.1"/><path d="M12 2v20M4 8h16" stroke="#ff9a8a" stroke-width=".8"/><path d="M12 2 8 8l4 4 4-4-4-6Z" fill="#e04432"/>`,
  scroll: `<path d="M6 4h11c2 0 3 1 3 3v13H8c-2 0-3-1-3-3V6c0-1 .4-2 1-2Z" fill="#d8c9a8" stroke="#2b211a" stroke-width="1"/><path d="M7 7h9M7 10h9M7 13h7M7 16h5" stroke="#5a3b26" stroke-width=".9"/><path d="M5 6c-1 0-2 1-2 2v11c0 1 1 2 2 2h3V6H5Z" fill="#b8a078" stroke="#2b211a" stroke-width="1"/>`,
  key: `<circle cx="8" cy="8" r="4" fill="none" stroke="#c9a35c" stroke-width="2"/><path d="M11 11 21 21M17 17l2-2M14 14l2-2" stroke="#c9a35c" stroke-width="2" stroke-linecap="round"/><path d="M6 6h4v4H6z" fill="#2b211a"/>`,
  skull: `<path d="M6 10c0-4 2.7-6 6-6s6 2 6 6c0 2-1 3-1 5l-1 3H8l-1-3c0-2-1-3-1-5Z" fill="#d8c9b0" stroke="#2b211a" stroke-width="1"/><path d="M9 9h2v2H9zM13 9h2v2h-2zM11 12h2v2h-2z" fill="#171010"/><path d="M9 17v3M12 17v3M15 17v3" stroke="#171010" stroke-width="1"/>`,
  coin: `<circle cx="12" cy="12" r="8" fill="#c9a35c" stroke="#2b211a" stroke-width="1.2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#6d4b1e" stroke-width="1"/><path d="M9 9h6v2.5c0 2-1.3 3.5-3 3.5s-3-1.5-3-3.5V9Zm3 6v3" stroke="#6d4b1e" stroke-width="1"/>`,
  bone: `<path d="M5 4c-1 1-1 3 0 4l7 7 2-2-7-7c1-1 1-3 0-4-1-1-2-1-2 2ZM19 20c1-1 1-3 0-4l-7-7-2 2 7 7c-1 1-1 3 0 4 1 1 2 1 2-2Z" fill="#d8c9b0" stroke="#2b211a" stroke-width="1"/>`,
  rune: `<path d="M12 2 21 9l-3 12H6L3 9l9-7Z" fill="#3a2a4a" stroke="#2b211a" stroke-width="1"/><path d="M12 6v12M8 10h8M8 15h8" stroke="#a79dff" stroke-width="1.2"/>`,
  essence: `<circle cx="12" cy="12" r="7" fill="#5d55d6" stroke="#2b211a" stroke-width="1"/><circle cx="9.5" cy="9.5" r="2.5" fill="#cfcaff" opacity=".8"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3" stroke="#a79dff" stroke-width="1"/>`,
  flame: `<path d="M12 2c1 5-4 6-4 11a4 4 0 0 0 8 0c0-3-2-4-2-7 3 2 5 5 5 9a7 7 0 1 1-14 0c0-6 5-9 7-13Z" fill="#ff6a2a" stroke="#2b211a" stroke-width=".8"/><path d="M12 12c1 2-1 3-1 5a2 2 0 0 0 4 0c0-2-2-3-3-5Z" fill="#ffd75e"/>`,
  heart: `<path d="M12 21C6 16 3 12 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 4-3 8-9 13Z" fill="#b8261f" stroke="#2b211a" stroke-width="1"/><path d="M12 7v8M8 10h8" stroke="#ffb0a0" stroke-width="1.2"/>`,
  wing: `<path d="M3 18C8 9 14 5 21 4c-1 8-5 13-12 15l-2 2-4-3Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1"/><path d="M6 17c4-4 7-6 11-8" stroke="#fff3d0" stroke-width=".9"/>`,
  target: `<circle cx="12" cy="12" r="8" fill="none" stroke="#c9a35c" stroke-width="1.4"/><circle cx="12" cy="12" r="4" fill="none" stroke="#b8261f" stroke-width="1.4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="#c9a35c" stroke-width="1.2"/><circle cx="12" cy="12" r="1.4" fill="#ff6a2a"/>`,
  hourglass: `<path d="M6 3h12v4l-4 5 4 5v4H6v-4l4-5-4-5V3Z" fill="#c9a35c" stroke="#2b211a" stroke-width="1"/><path d="M8 5h8v2l-4 4-4-4V5Zm0 14h8v-2l-4-4-4 4v2Z" fill="#3a2a4a"/>`,
  drop: `<path d="M12 2C8 8 5 12 5 15a7 7 0 0 0 14 0c0-3-3-7-7-13Z" fill="#b8261f" stroke="#2b211a" stroke-width="1"/><path d="M9 15a3 3 0 0 0 3 3" stroke="#ffb0a0" stroke-width="1.2" fill="none"/>`,
  bolt: `<path d="M13 2 5 14h6l-2 8 10-13h-6l0-7Z" fill="#6f9bff" stroke="#2b211a" stroke-width="1"/><path d="M12 4 8 12h3l-1 5 4-7h-3l1-6Z" fill="#cfd8ff"/>`,
  star: `<path d="M12 2 14.4 8.6 21.5 9l-5.5 4.4 2 6.8-6-4-6 4 2-6.8L2.5 9l7.1-.4L12 2Z" fill="#ffd75e" stroke="#2b211a" stroke-width="1"/><path d="M12 6v8" stroke="#fff3d0" stroke-width="1"/>`,
  helm2: `<path d="M6 12a6 6 0 0 1 12 0v5l-2 4H8l-2-4v-5Z" fill="#9da3ad" stroke="#2b211a" stroke-width="1"/><path d="M8 11h8v3H8z" fill="#171010"/><path d="M6 9 3 5M18 9l3-4" stroke="#c9a35c" stroke-width="1.2"/>`,
  earring: `<path d="M12 2v4" stroke="#c9a35c" stroke-width="1.2"/><circle cx="12" cy="8.5" r="2.2" fill="none" stroke="#c9a35c" stroke-width="1.2"/><path d="M12 11 8.5 16l3.5 6 3.5-6L12 11Z" fill="#6f9bff" stroke="#2b211a" stroke-width="1"/><path d="M12 13v6" stroke="#fff3d0" stroke-width=".8"/>`,
  bracelet: `<circle cx="12" cy="12" r="7" fill="none" stroke="#c9a35c" stroke-width="2"/><circle cx="12" cy="5" r="1.3" fill="#6f9bff" stroke="#2b211a" stroke-width=".6"/><circle cx="17" cy="9" r="1.1" fill="#b8261f" stroke="#2b211a" stroke-width=".6"/><circle cx="16" cy="16" r="1.1" fill="#6fd68a" stroke="#2b211a" stroke-width=".6"/><circle cx="7" cy="16" r="1.1" fill="#ffd75e" stroke="#2b211a" stroke-width=".6"/>`
};

function iconSvg(name) {
  const key = typeof name === 'string' && Object.prototype.hasOwnProperty.call(ICONS, name) ? name : 'rune';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ICONS[key]}</svg>`;
}
const ICON_IMGS = new Map();
const ICON_VERSIONS = [
  ['icons/weapon_', '2.56'],
  ['icons/potion_', '2.55'],
  ['icons/material_', '2.55']
];
// Itens salvos guardam o caminho do ícone antigo; normaliza na hora de desenhar
// para que saves existentes também recebam a arte nova.
function normalizeIconUrl(name) {
  if (typeof name !== 'string') return name;
  const base = name.split('?')[0];
  for (const [prefix, v] of ICON_VERSIONS) {
    if (base.startsWith(prefix)) return base + '?v=' + v;
  }
  return name;
}
function isImageIcon(name) { return typeof name === 'string' && /\.(png|webp|jpe?g)(\?|$)/i.test(name); }
// Caminho de ícone seguro: relativo, sem aspas/espaços/esquema e sem subir de pasta.
// Um save importado/adulterado não pode injetar atributos no innerHTML via icon.
function safeIconSrc(src) {
  if (typeof src !== 'string') return '';
  const s = src.trim();
  if (!s || s.length > 240) return '';
  if (!/^[A-Za-z0-9_\-./?=&%]+$/.test(s)) return '';
  if (s.startsWith('/') || s.includes('..') || s.includes('\\')) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  return s;
}
function iconMarkup(name, cls = '') {
  const src = normalizeIconUrl(name);
  if (isImageIcon(src)) {
    const safe = safeIconSrc(src);
    if (safe) {
      const smooth = /^icons\/(potions|accessories|relics)\//.test(safe) ? ' icon-smooth' : '';
      const attr = safe.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<img class="icon-img${smooth} ${cls}" src="${attr}" alt="" draggable="false" loading="lazy" decoding="async">`;
    }
  }
  return iconSvg(name).replace('<svg ', `<svg class="icon-img ${cls}" `);
}
function iconImage(name) {
  const src = normalizeIconUrl(name);
  if (!ICON_IMGS.has(src)) {
    const im = new Image();
    const safe = safeIconSrc(src);
    im.src = isImageIcon(src) && safe ? safe : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(name));
    ICON_IMGS.set(src, im);
  }
  return ICON_IMGS.get(src);
}

/* ---------- bases e afixos ---------- */
const BASES = [
  // elmos
  { key: 'elmo', name: 'Elmo do Carrasco', slot: 'helm', icon: 'icons/helm_iron.png', stats: { def: 2, hp: 8 }, legendary: 'Elmo do Rei Caído', mythic: 'Elmo do Rei Caído', flavor: 'A coroa pesa mais quando o reino já caiu.' },
  { key: 'elmo_runa', name: 'Elmo Rúnico', slot: 'helm', icon: 'icons/helm_rune.png', stats: { def: 3, crit: 2 }, legendary: 'Coroa do Último Rei', mythic: 'Coroa das Estrelas Mortas', mythicIcon: 'icons/helm_mythic.png', flavor: 'Cada runa guarda o nome de um rei esquecido.' },
  { key: 'capuz', name: 'Capuz Sombrio', slot: 'helm', icon: 'icons/helm_hood.png', stats: { def: 1, agi: 3 }, legendary: 'Véu da Noite Eterna', mythic: 'Véu da Noite Eterna', flavor: 'A sombra do capuz esconde mais do que o rosto.' },
  { key: 'capuz_runa', name: 'Capuz Rúnico', slot: 'helm', icon: 'icons/helm_hood2.png', stats: { def: 2, cdr: 2 }, legendary: 'Manto do Eclipse', mythic: 'Manto do Eclipse Perpétuo', flavor: 'Os olhos de quem o veste brilham no escuro.' },
  // peitorais
  { key: 'peitoral', name: 'Peitoral do Cavaleiro Caído', slot: 'chest', icon: 'icons/chest_iron.png', stats: { def: 4, hp: 12 }, legendary: 'Armadura da Vigília Eterna', mythic: 'Armadura da Vigília Eterna', mythicIcon: 'icons/chest_mythic.png', flavor: 'O cavaleiro morreu, mas a armadura continua de pé.' },
  { key: 'peitoral_runa', name: 'Peitoral Rúnico', slot: 'chest', icon: 'icons/chest_rune.png', stats: { def: 5, hp: 16 }, legendary: 'Coraça do Abismo', mythic: 'Coraça do Abismo', flavor: 'As placas são presas com ossos, não com rebites.' },
  { key: 'manto', name: 'Manto das Chamas', slot: 'chest', icon: 'icons/chest_robe.png', stats: { def: 2, dmg: 2 }, legendary: 'Veste da Pira', mythic: 'Veste da Pira', flavor: 'O tecido queima sem consumir o corpo.' },
  { key: 'manto_runa', name: 'Manto Rúnico', slot: 'chest', icon: 'icons/chest_mythic2.png', stats: { def: 3, cdr: 3 }, legendary: 'Túnica do Culto Esquecido', mythic: 'Túnica do Culto Esquecido', flavor: 'O tecido foi tingido com tinta feita de cinzas.' },
  { key: 'cota', name: 'Cota do Abismo', slot: 'chest', icon: 'icons/chest_mythic.png', stats: { def: 6, hp: 20 }, legendary: 'Coraça do Último Guardião', mythic: 'Coraça do Último Guardião', flavor: 'Nenhuma lâmina encontrou uma fresta.' },
  // luvas
  { key: 'manoplas', name: 'Manoplas do Inferno', slot: 'gloves', icon: 'icons/gloves.png', stats: { atk: 1, crit: 2 }, legendary: 'Garras de Brasa', mythic: 'Garras de Brasa', flavor: 'O couro foi curtido em lava.' },
  { key: 'bracadeiras', name: 'Braçadeiras Rúnicas', slot: 'gloves', icon: 'icons/gloves_rune.png', stats: { def: 2, cdr: 2 }, legendary: 'Punhos do Titã', mythic: 'Punhos do Titã', flavor: 'Quem as usa não solta a arma nem depois de morto.' },
  // botas
  { key: 'botas', name: 'Botas do Abismo', slot: 'boots', icon: 'icons/boots.png', stats: { agi: 4, def: 1 }, legendary: 'Passos do Vazio', mythic: 'Passos do Vazio', flavor: 'Elas não fazem som algum no chão de pedra.' },
  { key: 'grevas', name: 'Grevas do Vazio', slot: 'boots', icon: 'icons/boots_rune.png', stats: { def: 3, agi: 2 }, legendary: 'Grevas do Colosso', mythic: 'Grevas do Colosso', flavor: 'Cada passo deixa uma marca que não deveria existir.' }
];

/* ---------- armas do pacote Legendary Weapons ---------- */
// O catálogo do pacote é convertido em bases de item. Armas usam weapon;
// escudos, aljavas e relíquias usam offhand. O nome lendário só aparece nas
// raridades Lendária/Mítica; as demais usam o nome genérico da família.
const PACK_GROUP_NAMES = {
  '01-norse': 'da mitologia nórdica',
  '02-greek': 'da mitologia grega',
  '03-celtic': 'das lendas irlandesas',
  '04-arthur': 'das lendas arturianas',
  '05-japan': 'das lendas japonesas',
  '06-china': 'das epopeias chinesas',
  '07-india': 'dos deuses e épicos da Índia',
  '08-europe': 'das sagas heroicas europeias',
  '09-world': 'das tradições do mundo',
  '10-medieval-east': 'da Pérsia e do Leste Asiático',
  '11-epics': 'das epopeias gregas e romanas',
  '12-saga': 'das sagas nórdicas',
  '13-china-epics': 'dos tesouros da China antiga',
  '14-dhanurveda': 'das armas divinas da Índia',
  '15-japan-legends': 'das lendas de guerreiros japoneses',
  '16-ancient-gods': 'das relíquias divinas do Egito e da Grécia'
};
const PACK_FAMILY_DEFS = {
  sword:  { slot: 'weapon', commonName: 'Espada Antiga', stats: { atk: 3, crit: 1 }, flavor: 'O aço ainda guarda o nome de quem o empunhou.', flavorEn: 'The steel still remembers the name of the one who wielded it.' },
  spear:  { slot: 'weapon', commonName: 'Lança Antiga', stats: { atk: 3, agi: 2 }, flavor: 'A ponta alcança antes que a noite termine.', flavorEn: 'The tip reaches before the night ends.' },
  bow:    { slot: 'weapon', commonName: 'Arco Antigo', stats: { atk: 3, crit: 2 }, flavor: 'A corda sussurra a distância entre a vida e o alvo.', flavorEn: 'The string whispers the distance between life and the target.' },
  axe:    { slot: 'weapon', commonName: 'Machado Antigo', stats: { atk: 4 }, flavor: 'Cada golpe abre uma nova boca na noite.', flavorEn: 'Each blow opens a new mouth in the night.' },
  mace:   { slot: 'weapon', commonName: 'Maça Antiga', stats: { atk: 4, def: 1 }, flavor: 'O peso é medido em reinos caídos.', flavorEn: 'Its weight is measured in fallen kingdoms.' },
  staff:  { slot: 'weapon', commonName: 'Cajado Antigo', stats: { atk: 3, cdr: 3 }, flavor: 'O cristal no topo sonha com mundos que nunca existiram.', flavorEn: 'The crystal at its tip dreams of worlds that never existed.' },
  dagger: { slot: 'weapon', commonName: 'Adaga Antiga', stats: { atk: 3, crit: 2 }, flavor: 'A lâmina encontra o espaço entre as costelas.', flavorEn: 'The blade finds the space between the ribs.' },
  shield: { slot: 'offhand', commonName: 'Escudo Antigo', stats: { def: 3, hp: 6 }, flavor: 'Nenhum grito atravessa o ferro amaldiçoado.', flavorEn: 'No scream crosses the cursed iron.' },
  quiver: { slot: 'offhand', commonName: 'Aljava Antiga', stats: { crit: 2, agi: 3 }, flavor: 'Cada flecha carrega uma pequena maldição.', flavorEn: 'Each arrow carries a small curse.' },
  relic:  { slot: 'offhand', commonName: 'Talismã Antigo', stats: { dmg: 3, cdr: 3 }, flavor: 'O objeto pulsa com uma memória que não é sua.', flavorEn: 'The object pulses with a memory that is not its own.' }
};
const PACK_GROUP_NAMES_EN = {
  '01-norse': 'Norse myth', '02-greek': 'Greek myth', '03-celtic': 'Irish legend',
  '04-arthur': 'Arthurian legend', '05-japan': 'Japanese legend', '06-china': 'Chinese epics',
  '07-india': 'Indian gods and epics', '08-europe': 'European heroic sagas',
  '09-world': 'world traditions', '10-medieval-east': 'Persia and East Asia',
  '11-epics': 'Greek and Roman epics', '12-saga': 'Norse sagas',
  '13-china-epics': 'treasures of ancient China', '14-dhanurveda': 'divine weapons of India',
  '15-japan-legends': 'Japanese warrior legends', '16-ancient-gods': 'divine relics of Egypt and Greece'
};
const PACK_TYPE_FAMILY = {
  sword: 'sword', spear: 'spear', bow: 'bow', axe: 'axe',
  club: 'mace', hammer: 'mace', staff: 'staff', magic: 'relic',
  blade: 'dagger', shield: 'shield', arrow: 'quiver', relic: 'relic'
};
const PACK_BASES = (window.LEGENDARY_WEAPONS || []).map((asset) => {
  if (!asset) return null;
  const family = PACK_TYPE_FAMILY[asset.type];
  const def = PACK_FAMILY_DEFS[family];
  if (!def || !asset.icon) return null;
  const group = PACK_GROUP_NAMES[asset.group] || 'de terras esquecidas';
  const groupEn = PACK_GROUP_NAMES_EN[asset.group] || 'forgotten lands';
  return {
    key: 'lw_' + asset.key,
    name: asset.name,
    commonName: def.commonName,
    slot: def.slot,
    icon: asset.icon,
    stats: Object.assign({}, def.stats),
    legendary: asset.name,
    mythic: asset.name,
    flavor: `Relíquia ${group}. ${def.flavor}`,
    flavorEn: `Relic of ${groupEn}. ${def.flavorEn}`,
    weaponFamily: family,
    packKey: asset.key,
    packType: asset.type
  };
}).filter(Boolean);
if (!PACK_BASES.length) {
  // Fallback mínimo caso o arquivo de dados do pacote não carregue.
  PACK_BASES.push({
    key: 'fallback_sword', name: 'Espada Antiga', commonName: 'Espada Antiga',
    slot: 'weapon', icon: 'icons/weapon_sword.png?v=2.56', stats: { atk: 3 },
    legendary: 'Espada Antiga', mythic: 'Espada Antiga', weaponFamily: 'sword',
    packKey: 'fallback', packType: 'sword',
    flavor: 'Uma arma simples, mas ainda capaz de cortar a noite.',
    flavorEn: 'A simple weapon, yet still able to cut through the night.'
  });
}
BASES.push(...PACK_BASES);

/* ---------- acessórios dos pacotes Vol33/Vol34 ---------- */
const ACCESSORY_SLOT_DEFS = {
  ring: {
    flavor: 'Um anel que guarda uma promessa antiga.',
    stats: [{ crit: 3, atk: 1 }, { dmg: 3, agi: 2 }, { hp: 8, def: 2 }, { cdr: 3, crit: 2 }, { atk: 2, leech: 2 }]
  },
  amulet: {
    flavor: 'Um pingente que parece respirar quando a noite cai.',
    stats: [{ dmg: 3, crit: 2 }, { hp: 12, def: 2 }, { cdr: 3, agi: 2 }, { dmg: 2, hp: 8 }, { crit: 3, leech: 2 }]
  },
  earring: {
    flavor: 'Um pequeno talismã preso à orelha.',
    stats: [{ crit: 2, agi: 2 }, { cdr: 2, dmg: 2 }]
  },
  bracelet: {
    flavor: 'Proteção para o braço, forjada para durar.',
    stats: [{ def: 2, hp: 6 }, { atk: 1, crit: 2 }, { agi: 3, cdr: 2 }, { def: 3, leech: 1 }, { hp: 8, cdr: 1 }, { atk: 2, agi: 1 }]
  },
  cloak: {
    flavor: 'O tecido ainda lembra o frio de onde veio.',
    stats: [{ def: 1, hp: 5 }, { agi: 2, hp: 3 }, { dmg: 1, def: 1 }, { cdr: 1, hp: 4 }, { crit: 1, agi: 1 }]
  },
  pauldron: {
    flavor: 'Peso e proteção no mesmo ombro.',
    stats: [{ def: 2, hp: 5 }, { atk: 1, def: 1 }, { hp: 6, crit: 1 }, { def: 1, agi: 1 }, { atk: 1, def: 2 }]
  },
  belt: {
    flavor: 'Tudo o que você precisa, ao alcance da mão.',
    stats: [{ hp: 5, cdr: 1 }, { def: 1, agi: 1 }, { atk: 1, crit: 1 }, { hp: 4, leech: 1 }, { cdr: 1, crit: 1 }]
  },
  trinket: {
    flavor: 'Uma pequena relíquia que muda a sorte.',
    stats: [{ dmg: 1, crit: 1 }, { cdr: 1, agi: 1 }, { hp: 4, def: 1 }, { leech: 1, atk: 1 }, { crit: 1, cdr: 1 }, { hp: 3, agi: 1 }, { dmg: 2, cdr: 1 }]
  }
};
const ACCESSORY_PACK_BASES = [];
const ACCESSORY_SLOT_COUNTS = {};
for (const asset of (window.ACCESSORY_PACK || [])) {
  if (!asset) continue;
  const def = ACCESSORY_SLOT_DEFS[asset.slot];
  if (!def || !asset.icon) continue;
  const n = ACCESSORY_SLOT_COUNTS[asset.slot] || 0;
  ACCESSORY_SLOT_COUNTS[asset.slot] = n + 1;
  ACCESSORY_PACK_BASES.push({
    key: 'acc_' + asset.key,
    name: asset.name,
    nameEn: asset.nameEn || asset.name,
    slot: asset.slot,
    icon: asset.icon,
    stats: Object.assign({}, def.stats[n % def.stats.length]),
    legendary: asset.name,
    mythic: asset.name,
    flavor: def.flavor,
    packKey: 'acc_' + asset.key
  });
}
BASES.push(...ACCESSORY_PACK_BASES);

/* ---------- relíquias sagradas do pacote Vol17 ---------- */
const RELIC_STATS = [
  { hp: 6, def: 1 }, { cdr: 2, hp: 4 }, { dmg: 2, crit: 1 },
  { leech: 1, hp: 5 }, { crit: 1, agi: 1 }, { def: 2, hp: 4 }
];
const HOLY_RELIC_BASES = (window.HOLY_RELICS || []).map((asset, index) => {
  if (!asset || !asset.icon) return null;
  return {
    key: 'holy_' + asset.key,
    name: asset.name,
    nameEn: asset.nameEn || asset.name,
    slot: 'relic',
    icon: asset.icon,
    stats: Object.assign({}, RELIC_STATS[index % RELIC_STATS.length]),
    legendary: asset.name,
    mythic: asset.name,
    flavor: 'Uma relíquia sagrada. A fé ainda arde dentro dela.',
    packKey: 'holy_' + asset.key
  };
}).filter(Boolean);
BASES.push(...HOLY_RELIC_BASES);

// Restrições de classe por família de arma. O `classKey` do herói precisa
// estar nesta lista para equipar a arma ou o item de mão secundária.
const CLASS_WEAPON_FAMILIES = {
  dano: ['dagger', 'sword', 'bow', 'quiver'],
  tanque: ['axe', 'mace', 'spear', 'shield'],
  guerreiro: ['sword', 'axe', 'mace', 'spear', 'shield'],
  mago: ['staff', 'relic'],
  curandeiro: ['staff', 'mace', 'relic', 'shield']
};
const WEAPON_CLASS_LABELS = { dano: 'DANO', tanque: 'TANQUE', guerreiro: 'GUERREIRO', mago: 'MAGO', curandeiro: 'CURANDEIRO' };
const CLASS_KEY_BY_LABEL = { DANO: 'dano', TANQUE: 'tanque', GUERREIRO: 'guerreiro', MAGO: 'mago', CURANDEIRO: 'curandeiro' };
function classKeyOf(ch) {
  if (!ch) return null;
  return ch.classKey || CLASS_KEY_BY_LABEL[ch.classe] || ch.classe;
}
// Chaves antigas continuam válidas em saves existentes.
const LEGACY_WEAPON_FAMILIES = {
  espada: 'sword', espada_runa: 'sword',
  machado: 'axe', machado_runa: 'axe',
  adaga: 'dagger', adaga_runa: 'dagger',
  cajado: 'staff', cajado_runa: 'staff',
  maca: 'mace', maca_runa: 'mace',
  lanca: 'spear', lanca_runa: 'spear',
  arco: 'bow', arco_runa: 'bow',
  escudo: 'shield', escudo_runa: 'shield',
  grimorio: 'relic', orbe: 'relic',
  forja_osso: 'staff', forja_gema: 'sword', forja_ferro: 'axe',
  forja_erva: 'dagger', forja_essencia: 'bow'
};
function weaponFamilyOf(item) {
  if (!item || item.type !== 'equipment') return null;
  if (item.weaponFamily) return item.weaponFamily;
  if (item.crafted && item.recipeKey) {
    const recipe = CRAFT_RECIPES.find((r) => r.key === item.recipeKey);
    if (recipe && recipe.family) return recipe.family;
  }
  return LEGACY_WEAPON_FAMILIES[item.baseKey || item.key] || null;
}
// Localiza a definição original de uma base, inclusive as do pacote de armas.
function baseByKey(key) {
  return BASES.find((b) => b && b.key === key)
    || PACK_BASES.find((b) => b && b.key === key)
    || null;
}
// Ataque determinístico de uma arma: base × raridade × nível, com o piso da
// raridade. Refazer essa conta no reforço evita que o piso seja multiplicado
// duas vezes e crie armas de nível baixo mais fortes que as de nível alto.
function weaponAtkFor(base, rarity, ilvl) {
  if (!base || base.slot !== 'weapon') return 0;
  const level = Math.max(1, Math.floor(Number(ilvl) || 1));
  const mult = (RARITY_MULT[rarity] || 1) * (1 + (level - 1) * 0.12);
  const bonus = (RARITY_BASE_BONUS[rarity] || 0) * (1 + (level - 1) * 0.08);
  const raw = Math.round((((base.stats || {}).atk) || 0) * mult + bonus);
  return Math.max(raw, WEAPON_MIN_ATK[rarity] || 0);
}
// Atributos-base de um item antes dos afixos. Guardar esse retrato no item
// permite recalcular o crescimento no reforço sem amplificar o bônus fixo de
// raridade a cada nível.
function baseStatsFor(base, rarity, ilvl) {
  const level = Math.max(1, Math.floor(Number(ilvl) || 1));
  const mult = (RARITY_MULT[rarity] || 1) * (1 + (level - 1) * 0.12);
  const bonus = (RARITY_BASE_BONUS[rarity] || 0) * (1 + (level - 1) * 0.08);
  const stats = {};
  for (const [k, v] of Object.entries((base && base.stats) || {})) {
    stats[k] = Math.max(1, Math.round(v * mult + bonus));
  }
  if (base && base.slot === 'weapon') stats.atk = weaponAtkFor(base, rarity, level);
  return stats;
}
function classCanUseFamily(classe, family) {
  const key = typeof classe === 'string' ? (CLASS_KEY_BY_LABEL[classe] || classe) : classKeyOf(classe);
  const allowed = CLASS_WEAPON_FAMILIES[key];
  return !allowed || !family || allowed.includes(family);
}
function canCharacterUseItem(ci, item) {
  const ch = CHARS[ci];
  if (!ch) return false;
  if (!item || item.type !== 'equipment') return false;
  return classCanUseFamily(ch, weaponFamilyOf(item));
}
function classesForWeaponFamily(family) {
  return Object.keys(CLASS_WEAPON_FAMILIES)
    .filter((key) => CLASS_WEAPON_FAMILIES[key].includes(family))
    .map((key) => WEAPON_CLASS_LABELS[key] || key);
}
function itemClassUseText(item) {
  return classesForWeaponFamily(weaponFamilyOf(item)).join(' · ');
}

// ===== Forja de relíquias =====
// Cinco receitas, uma para cada matéria-prima do jogo. O nível da arma
// acompanha a jornada, então uma nova forja sempre produz uma versão melhor.
// Relíquias míticas são o objetivo de longo prazo: 200 materiais + 1.000.000 de ouro.
const RELIC_MATERIAL_QTY = 200;
const RELIC_GOLD = 1000000;
const CRAFT_RECIPES = [
  {
    key: 'forja_osso', material: 'bone', qty: RELIC_MATERIAL_QTY, gold: RELIC_GOLD,
    name: 'Cetro do Ossuário Eterno', icon: 'icons/legendary/yama-danda.png', family: 'staff',
    flavor: 'O osso do primeiro rei ainda lembra o peso da coroa.',
    stats: { atk: 22, dmg: 30, cdr: 18, crit: 8, hp: 40 }
  },
  {
    key: 'forja_gema', material: 'gem', qty: RELIC_MATERIAL_QTY, gold: RELIC_GOLD,
    name: 'Lâmina do Eclipse Rubro', icon: 'icons/legendary/excalibur.png', family: 'sword',
    flavor: 'A gema foi lapidada com o último suspiro de um eclipse.',
    stats: { atk: 34, dmg: 26, crit: 18, agi: 10, cdr: 8 }
  },
  {
    key: 'forja_ferro', material: 'ore', qty: RELIC_MATERIAL_QTY, gold: RELIC_GOLD,
    name: 'Carrasco da Forja Negra', icon: 'icons/legendary/parashu.png', family: 'axe',
    flavor: 'Ferro das cinco rotas, temperado no sangue da caravana.',
    stats: { atk: 38, dmg: 20, def: 14, hp: 90, crit: 8 }
  },
  {
    key: 'forja_erva', material: 'herb', qty: RELIC_MATERIAL_QTY, gold: RELIC_GOLD,
    name: 'Presa da Última Primavera', icon: 'icons/legendary/carnwennan.png', family: 'dagger',
    flavor: 'A lâmina foi banhada em erva sombria até sonhar com a primavera.',
    stats: { atk: 26, dmg: 26, crit: 24, agi: 14, leech: 10 }
  },
  {
    key: 'forja_essencia', material: 'essence', qty: RELIC_MATERIAL_QTY, gold: RELIC_GOLD,
    name: 'Arco da Estrela Morta', icon: 'icons/legendary/artemis-bow.png', family: 'bow',
    flavor: 'A corda é um fio de essência. A flecha, uma estrela que já morreu.',
    stats: { atk: 30, dmg: 28, crit: 16, cdr: 14, agi: 10 }
  }
];
function craftWeaponLevel() {
  const ativo = typeof RUN_ACTIVE !== 'undefined' && RUN_ACTIVE;
  const wave = typeof WAVE === 'number' ? WAVE : 1;
  return Math.min(GEAR_LEVEL_CAP.mythic, Math.max(15, Math.round((ativo ? Math.max(1, wave) : 1) + 5)));
}
function craftWeaponStats(recipe, level = craftWeaponLevel()) {
  const flat = 1 + Math.max(0, level - 15) * 0.05;
  const pct = 1 + Math.max(0, level - 15) * 0.02;
  const stats = {};
  for (const [k, v] of Object.entries((recipe && recipe.stats) || {})) {
    const mult = k === 'atk' || k === 'hp' ? flat : pct;
    stats[k] = Math.max(1, Math.round(v * mult));
  }
  return stats;
}
function makeCraftedWeapon(recipe) {
  const level = craftWeaponLevel();
  return {
    uid: uidItem('forja'),
    key: recipe.key,
    baseKey: recipe.key,
    name: recipe.name,
    baseName: recipe.name,
    slot: 'weapon',
    group: 'weapon',
    type: 'equipment',
    icon: recipe.icon,
    rarity: 'mythic',
    ilvl: level,
    stats: craftWeaponStats(recipe, level),
    xp: 0,
    upgraded: false,
    weaponFamily: recipe.family,
    flavor: recipe.flavor,
    value: Math.round(recipe.gold * 0.6),
    crafted: true,
    recipeKey: recipe.key
  };
}

function baseGroup(base) {
  if (['ring', 'amulet', 'earring', 'bracelet', 'cloak', 'pauldron', 'belt', 'trinket', 'relic'].includes(base.slot)) return 'accessory';
  if (base.slot === 'offhand') return 'offhand';
  if (base.slot === 'weapon') return 'weapon';
  return 'armor';
}
const AFFIXES = [
  { key: 'atk', label: 'Ataque', suffix: 'do Carniceiro', min: 1, max: 3, pct: false },
  { key: 'dmg', label: 'Dano', suffix: 'das Brasas', min: 4, max: 10, pct: true },
  { key: 'def', label: 'Defesa', suffix: 'do Muro', min: 3, max: 8, pct: true },
  { key: 'hp', label: 'Vida', suffix: 'do Vigor', min: 6, max: 18, pct: false },
  { key: 'agi', label: 'Agilidade', suffix: 'do Vento', min: 3, max: 7, pct: true },
  { key: 'crit', label: 'Crítico', suffix: 'do Olho', min: 2, max: 6, pct: true },
  { key: 'cdr', label: 'Recarga', suffix: 'do Ritual', min: 3, max: 7, pct: true },
  { key: 'leech', label: 'Roubo de Vida', suffix: 'do Sangue', min: 1, max: 4, pct: true }
];
const PREFIXES = ['Sombria', 'Infernal', 'Ossuária', 'Sangrenta', 'Profana', 'Gélida', 'Rúnica', 'Amaldiçoada'];
const SUFFIXES = ['do Crepúsculo', 'das Brasas', 'do Abismo', 'da Caveira', 'do Carrasco', 'da Noite Eterna'];

// Comida não cura mais: serve apenas para buffs temporários do estágio atual.
// Buffs de comida não usam ticks nem se acumulam com habilidades.
const FOOD_DEFS = [
  { key: 'pao', name: 'Pão de Centeio', icon: 'icons/food_bread.png', rarity: 'common', fx: { kind: 'def', mul: 0.90, label: 'DEFESA +10%' }, value: 10, flavor: 'Duro por fora, ainda quente por dentro.' },
  { key: 'carne', name: 'Carne Assada', icon: 'icons/food_meat.png', rarity: 'common', fx: { kind: 'dmg', mul: 1.12, label: 'DANO +12%' }, value: 18, flavor: 'Mal passada, como os caçadores gostam.' },
  { key: 'queijo', name: 'Queijo Curado', icon: 'icons/food_cheese.png', rarity: 'common', fx: { kind: 'def', mul: 0.88, label: 'DEFESA +12%' }, value: 14, flavor: 'O sabor melhora quanto mais perto da morte.' },
  { key: 'peixe', name: 'Peixe Grelhado', icon: 'icons/food_fish.png', rarity: 'common', fx: { kind: 'agi', mul: 1.10, label: 'AGI +10%' }, value: 16, flavor: 'Apanhado no rio que corre atrás do castelo.' },
  { key: 'fruta', name: 'Fruta Silvestre', icon: 'icons/food_fruit.png', rarity: 'common', fx: { kind: 'agi', mul: 1.08, label: 'AGI +8%' }, value: 8, flavor: 'Doce, mas com um fundo amargo de lembrança.' },
  { key: 'torta', name: 'Torta da Vovó', icon: 'icons/food_pie.png', rarity: 'common', fx: { kind: 'def', mul: 0.90, label: 'DEFESA +10%' }, value: 22, flavor: 'A receita foi encontrada num livro que não deveria ser aberto.' },
  { key: 'bolo', name: 'Bolo de Mel', icon: 'icons/food_cake.png', rarity: 'magic', fx: { kind: 'dmg', mul: 1.12, label: 'DANO +12%' }, value: 30, flavor: 'Coberto com uma calda que brilha no escuro.' },
  { key: 'vinho', name: 'Vinho Élfico', icon: 'icons/food_wine.png', rarity: 'magic', fx: { kind: 'dmg', mul: 1.10, label: 'DANO +10%' }, value: 28, flavor: 'Uma taça custa mais que uma armadura.' },
  { key: 'sushi', name: 'Sushi do Abismo', icon: 'icons/food_sushi.png', rarity: 'magic', fx: { kind: 'agi', mul: 1.12, label: 'AGI +12%' }, value: 26, flavor: 'O peixe ainda se mexe. É melhor não perguntar.' },
  { key: 'banquete', name: 'Banquete do Rei Caído', icon: 'icons/food_pizza.png', rarity: 'rare', fx: { kind: 'dmg', mul: 1.20, label: 'DANO +20%' }, value: 80, flavor: 'Servido pela última vez na noite em que o reino caiu.' }
];

// Cada passiva tem 10 ranks. O custo do próximo rank dobra: 1, 2, 4, 8... 512.
const PASSIVES = [
  { key: 'fury', name: 'Fúria', icon: 'flame', max: 10, desc: 'Aumenta todo o dano causado.', effect: (v) => `+${v * 6}% de dano`, apply: (v) => ({ dmg: v * 6 }) },
  { key: 'vigor', name: 'Vigor', icon: 'heart', max: 10, desc: 'Aumenta a vida máxima.', effect: (v) => `+${v * 15} de vida`, apply: (v) => ({ hp: v * 15 }) },
  { key: 'swift', name: 'Presteza', icon: 'wing', max: 10, desc: 'Aumenta a velocidade de movimento.', effect: (v) => `+${v * 4}% de agilidade`, apply: (v) => ({ agi: v * 4 }) },
  { key: 'precision', name: 'Precisão', icon: 'target', max: 10, desc: 'Chance de acerto crítico.', effect: (v) => `+${v * 3}% de crítico`, apply: (v) => ({ crit: v * 3 }) },
  { key: 'focus', name: 'Foco', icon: 'hourglass', max: 10, desc: 'Reduz a recarga das habilidades.', effect: (v) => `-${v * 4}% de recarga`, apply: (v) => ({ cdr: v * 4 }) },
  { key: 'bloodthirst', name: 'Sede', icon: 'drop', max: 10, desc: 'Recupera vida ao causar dano.', effect: (v) => `+${v * 2}% de roubo de vida`, apply: (v) => ({ leech: v * 2 }) }
];

// ===== Passivas por personagem =====
// Crimson mantém a árvore original (PASSIVES). Os demais heróis têm seis nós
// próprios, com nomes, ícones e efeitos escolhidos pela classe e pelos
// atributos principais. As chaves continuam as mesmas para os saves antigos
// aproveitarem os ranks já investidos. Cada nó pode combinar dois atributos.
const PASSIVE_SLOT_KEYS = ['fury', 'vigor', 'swift', 'precision', 'focus', 'bloodthirst'];
const PASSIVE_STAT_INFO = {
  dmg: { icon: 'icons/abilities3/warrior_7.png', label: 'dano', labelEn: 'damage', desc: 'Aumenta o dano causado.', descEn: 'Increases damage dealt.' },
  atk: { icon: 'icons/abilities3/warrior_9.png', label: 'ataque', labelEn: 'attack', desc: 'Aumenta o ataque dos golpes.', descEn: 'Increases attack damage.' },
  hp: { icon: 'icons/abilities3/cleric_9.png', label: 'vida', labelEn: 'health', desc: 'Aumenta a vida máxima.', descEn: 'Increases maximum health.' },
  agi: { icon: 'icons/abilities2/rogue_6.png', label: 'agilidade', labelEn: 'agility', desc: 'Aumenta a velocidade de movimento.', descEn: 'Increases movement speed.' },
  crit: { icon: 'icons/abilities2/rogue_9.png', label: 'crítico', labelEn: 'critical', desc: 'Chance de acerto crítico.', descEn: 'Critical hit chance.' },
  cdr: { icon: 'icons/abilities2/mage_4.png', label: 'recarga', labelEn: 'cooldown', desc: 'Reduz a recarga das habilidades.', descEn: 'Reduces ability cooldowns.' },
  leech: { icon: 'icons/abilities3/necromancer_7.png', label: 'roubo de vida', labelEn: 'life steal', desc: 'Recupera vida ao causar dano.', descEn: 'Restores health when dealing damage.' },
  def: { icon: 'icons/abilities/cleric_5.png', label: 'defesa', labelEn: 'defense', desc: 'Reduz o dano recebido.', descEn: 'Reduces damage taken.' }
};
const PASSIVE_THEMES = {
  huntress: {
    names: ['Dança das Lâminas', 'Fôlego de Aço', 'Passo Fantasma', 'Olho de Águia', 'Ritmo de Combate', 'Sede de Vitória'],
    namesEn: ["Dance of Blades", 'Steel Breath', 'Phantom Step', 'Eagle Eye', 'Combat Rhythm', 'Thirst for Victory'],
    stats: [[['dmg', 4]], [['hp', 12]], [['agi', 4], ['crit', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 4]], [['leech', 2]]]
  },
  cyber: {
    names: ['Lâmina Silenciosa', 'Pulso Frágil', 'Reflexo Neural', 'Ponto Cego', 'Overclock', 'Coração de Ferro'],
    namesEn: ['Silent Blade', 'Fragile Pulse', 'Neural Reflex', 'Blind Spot', 'Overclock', 'Iron Heart'],
    stats: [[['dmg', 4]], [['hp', 8]], [['agi', 5]], [['crit', 3], ['dmg', 1]], [['cdr', 4], ['crit', 1]], [['def', 1], ['hp', 2]]]
  },
  santuario: {
    names: ['Luz Interior', 'Coração Sagrado', 'Asas de Luz', 'Olhar Sereno', 'Prece Constante', 'Aura Curativa'],
    namesEn: ['Inner Light', 'Sacred Heart', 'Light Wings', 'Serene Gaze', 'Steady Prayer', 'Healing Aura'],
    stats: [[['dmg', 3]], [['hp', 16]], [['agi', 3], ['cdr', 1]], [['crit', 2]], [['cdr', 4]], [['leech', 2]]]
  },
  orc: {
    names: ['Força Brutal', 'Couro Grosso', 'Fúria de Guerra', 'Golpe Certeiro', 'Grito de Guerra', 'Sede de Batalha'],
    namesEn: ['Brute Force', 'Thick Hide', 'War Fury', 'True Strike', 'War Cry', 'Battle Thirst'],
    stats: [[['atk', 1]], [['hp', 14], ['def', 1]], [['dmg', 4]], [['crit', 2], ['dmg', 1]], [['cdr', 3]], [['leech', 2]]]
  },
  inquisidor: {
    names: ['Punição Sagrada', 'Couraça Sagrada', 'Peso da Cruz', 'Julgamento Firme', 'Cântico de Guerra', 'Retaliação'],
    namesEn: ['Sacred Punishment', 'Sacred Plate', 'Weight of the Cross', 'Steady Judgment', 'War Chant', 'Retaliation'],
    stats: [[['dmg', 3]], [['hp', 18], ['def', 1]], [['def', 2]], [['crit', 2]], [['cdr', 3], ['hp', 2]], [['leech', 2]]]
  },
  magister: {
    names: ['Mente Afiada', 'Éter Frágil', 'Passo Estático', 'Faísca Precisa', 'Ciclo Rápido', 'Condutor'],
    namesEn: ['Sharp Mind', 'Fragile Ether', 'Static Step', 'Precise Spark', 'Quick Cycle', 'Conductor'],
    stats: [[['dmg', 5]], [['hp', 8]], [['agi', 4], ['cdr', 1]], [['crit', 3], ['dmg', 1]], [['cdr', 4]], [['leech', 1]]]
  },
  hierofante: {
    names: ['Dívida Abissal', 'Sombra Vital', 'Passo Umbral', 'Olho do Vazio', 'Pacto de Essência', 'Dreno'],
    namesEn: ['Abyssal Debt', 'Vital Shadow', 'Umbral Step', 'Void Eye', 'Essence Pact', 'Drain'],
    stats: [[['dmg', 4]], [['hp', 11], ['leech', 1]], [['agi', 3], ['crit', 1]], [['crit', 1], ['dmg', 1]], [['cdr', 5]], [['leech', 3]]]
  },
  guardiao: {
    names: ['Cristal Cortante', 'Coração de Quartzo', 'Peso do Escudo', 'Faceta Afiada', 'Ressonância', 'Prisma Curativo'],
    namesEn: ['Cutting Crystal', 'Quartz Heart', 'Shield Weight', 'Sharp Facet', 'Resonance', 'Healing Prism'],
    stats: [[['dmg', 3]], [['hp', 18], ['def', 1]], [['def', 2]], [['crit', 2]], [['cdr', 4]], [['leech', 1], ['hp', 2]]]
  },
  necromante: {
    names: ['Ceifa Sombria', 'Casco Vazio', 'Passo Fantasma', 'Marca da Morte', 'Círculo Rápido', 'Fome do Vazio'],
    namesEn: ['Grim Reap', 'Hollow Shell', 'Phantom Step', 'Death Mark', 'Quick Circle', 'Void Hunger'],
    stats: [[['dmg', 5]], [['hp', 9]], [['agi', 3], ['crit', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 4]], [['leech', 3]]]
  },
  samurai: {
    names: ['Corte Certeiro', 'Vida de Aço', 'Fio da Katana', 'Lâmina Afiada', 'Respiração', 'Sede Escarlate'],
    namesEn: ['True Cut', 'Steel Life', 'Katana Edge', 'Keen Edge', 'Breathing', 'Scarlet Thirst'],
    stats: [[['dmg', 4]], [['hp', 14]], [['atk', 1], ['crit', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 3]], [['leech', 2]]]
  },
  relampago: {
    names: ['Trovão Interior', 'Faísca Vital', 'Passo Relâmpago', 'Mira Elétrica', 'Ciclo Rápido', 'Choque'],
    namesEn: ['Inner Thunder', 'Vital Spark', 'Lightning Step', 'Electric Aim', 'Quick Cycle', 'Shock'],
    stats: [[['dmg', 4]], [['hp', 11]], [['agi', 5], ['crit', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 5]], [['leech', 1], ['crit', 1]]]
  },
  sombrio: {
    names: ['Golpe Umbral', 'Véu de Névoa', 'Passo Sombrio', 'Olho na Escuridão', 'Selo Rápido', 'Fome Sombria'],
    namesEn: ['Umbral Strike', 'Mist Veil', 'Shadow Step', 'Night Eye', 'Quick Seal', 'Dark Hunger'],
    stats: [[['dmg', 5]], [['hp', 12]], [['agi', 4], ['crit', 1]], [['crit', 1], ['dmg', 1]], [['cdr', 3]], [['leech', 4]]]
  },
  walker: {
    names: ['Núcleo de Ferro', 'Chassi Reforçado', 'Blindagem Hidráulica', 'Mira Estável', 'Reator Eficiente', 'Placas Regenerativas'],
    namesEn: ['Iron Core', 'Reinforced Frame', 'Hydraulic Armor', 'Steady Aim', 'Efficient Reactor', 'Regenerative Plating'],
    stats: [[['atk', 1]], [['hp', 20]], [['def', 3]], [['crit', 1], ['dmg', 1]], [['cdr', 3]], [['leech', 1], ['hp', 2]]]
  },
  drone: {
    names: ['Pulso Óptico', 'Casco Leve', 'Propulsor', 'Mira de Precisão', 'Processamento', 'Blindagem de Campo'],
    namesEn: ['Optic Pulse', 'Light Shell', 'Thruster', 'Precision Sight', 'Processing', 'Field Armor'],
    stats: [[['dmg', 3], ['crit', 1]], [['hp', 10]], [['agi', 6], ['cdr', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 5]], [['def', 1], ['hp', 2]]]
  },
  glacierbreaker: {
    names: ['Força Glacial', 'Armadura de Gelo', 'Bastião de Rime', 'Impacto Frio', 'Ritmo do Inverno', 'Frio Vital'],
    namesEn: ['Glacial Strength', 'Ice Armor', 'Rime Bastion', 'Cold Impact', 'Winter Rhythm', 'Vital Cold'],
    stats: [[['dmg', 3], ['crit', 1]], [['hp', 18], ['def', 1]], [['def', 1], ['hp', 2]], [['crit', 1], ['dmg', 1]], [['cdr', 3]], [['leech', 2]]]
  },
  silverstorm: {
    names: ['Lança de Gelo', 'Coração de Gelo', 'Passo da Nevasca', 'Olhar Cortante', 'Sopro Glacial', 'Égide de Cristal'],
    namesEn: ['Ice Lance', 'Frozen Heart', 'Blizzard Step', 'Cutting Gaze', 'Glacial Breath', 'Crystal Aegis'],
    stats: [[['dmg', 2]], [['hp', 20], ['def', 1]], [['agi', 2], ['cdr', 1]], [['crit', 1], ['dmg', 1]], [['cdr', 2], ['def', 1]], [['def', 1], ['hp', 2]]]
  },
  chieftain: {
    names: ['Vontade do Chefe', 'Pele do Norte', 'Investida Boreal', 'Olho do Lobo', 'Grito de Guerra', 'Sangue do Lobo'],
    namesEn: ["Chief's Will", 'Northern Hide', 'Boreal Charge', 'Wolf Eye', 'War Cry', 'Wolf Blood'],
    stats: [[['atk', 1], ['crit', 1]], [['hp', 14], ['def', 1]], [['agi', 2], ['dmg', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 3], ['dmg', 1]], [['leech', 2]]]
  },
  elvenbow: {
    names: ['Instinto Élfico', 'Vigor da Floresta', 'Passo do Vento', 'Olho de Falcão', 'Respiração Leve', 'Seiva'],
    namesEn: ['Elven Instinct', 'Forest Vigor', 'Wind Step', 'Falcon Eye', 'Light Breath', 'Sap'],
    stats: [[['dmg', 4], ['crit', 1]], [['hp', 10]], [['agi', 5], ['cdr', 1]], [['crit', 3], ['dmg', 1]], [['cdr', 2], ['agi', 1]], [['leech', 1], ['hp', 2]]]
  },
  silverveil: {
    names: ['Instinto Gélido', 'Coração de Neve', 'Passo da Nevasca', 'Mira de Gelo', 'Ciclo do Inverno', 'Seiva Gélida'],
    namesEn: ['Frost Instinct', 'Snow Heart', 'Blizzard Step', 'Frost Sight', 'Winter Cycle', 'Frost Sap'],
    stats: [[['dmg', 4], ['crit', 1]], [['hp', 12], ['def', 1]], [['agi', 4], ['cdr', 1]], [['crit', 2], ['dmg', 1]], [['cdr', 4]], [['leech', 2]]]
  }
};
const PASSIVES_BY_CHAR = {};
function passiveStatText(stat, value, en) {
  const info = PASSIVE_STAT_INFO[stat];
  if (!info) return '';
  if (stat === 'hp') return en ? `+${value} health` : `+${value} de vida`;
  if (stat === 'atk') return en ? `+${value} attack` : `+${value} de ataque`;
  if (stat === 'cdr') return en ? `-${value}% cooldown` : `-${value}% de recarga`;
  return en ? `+${value}% ${info.labelEn}` : `+${value}% de ${info.label}`;
}
function buildPassive(slotKey, specs, name, nameEn) {
  const stats = specs.map(([stat, per]) => [stat, per]);
  const apply = (v) => {
    const out = {};
    for (const [stat, per] of stats) out[stat] = (out[stat] || 0) + per * v;
    return out;
  };
  const effect = (v) => {
    const en = typeof window !== 'undefined' && window.GAME_LANG === 'en';
    return stats.map(([stat, per]) => passiveStatText(stat, per * v, en)).join(' · ');
  };
  const descFor = (en) => Array.from(new Set(stats.map(([stat]) => stat)))
    .map((stat) => {
      const info = PASSIVE_STAT_INFO[stat];
      return en ? info.descEn : info.desc;
    }).join(' ');
  return {
    key: slotKey, name, nameEn, icon: PASSIVE_STAT_INFO[stats[0][0]].icon, max: 10,
    desc: descFor(false), descEn: descFor(true), effect, apply
  };
}
function passivesFor(c) {
  const id = typeof c === 'string' ? c : (c && c.id);
  if (!id || id === 'crimson' || !PASSIVE_THEMES[id]) return PASSIVES;
  if (!PASSIVES_BY_CHAR[id]) {
    const theme = PASSIVE_THEMES[id];
    PASSIVES_BY_CHAR[id] = PASSIVE_SLOT_KEYS.map((key, i) => buildPassive(key, theme.stats[i], theme.names[i], theme.namesEn[i]));
  }
  return PASSIVES_BY_CHAR[id];
}
function passiveName(p) {
  if (!p) return '';
  if (typeof window !== 'undefined' && window.GAME_LANG === 'en') {
    if (p.nameEn) return p.nameEn;
    if (typeof window.tr === 'function') return window.tr(p.name);
  }
  return p.name;
}
function passiveDesc(p) {
  if (!p) return '';
  if (typeof window !== 'undefined' && window.GAME_LANG === 'en') {
    if (p.descEn) return p.descEn;
    if (typeof window.tr === 'function') return window.tr(p.desc);
  }
  return p.desc;
}
function passiveEffect(p, v) {
  if (!p) return '';
  const text = p.effect(v);
  if (typeof window !== 'undefined' && window.GAME_LANG === 'en' && typeof window.tr === 'function') return window.tr(text);
  return text;
}

const EQUIP_SLOTS = [
  { key: 'helm', label: 'Elmo', type: 'helm', icon: 'helm', side: 'left' },
  { key: 'weapon', label: 'Arma', type: 'weapon', icon: 'sword', side: 'left' },
  { key: 'ring1', label: 'Anel I', type: 'ring', icon: 'ring', side: 'left' },
  { key: 'chest', label: 'Peitoral', type: 'chest', icon: 'chest', side: 'left' },
  { key: 'bracelet', label: 'Bracelete', type: 'bracelet', icon: 'bracelet', side: 'left' },
  { key: 'offhand', label: 'Mão sec.', type: 'offhand', icon: 'shield', side: 'right' },
  { key: 'gloves', label: 'Luvas', type: 'gloves', icon: 'gloves', side: 'right' },
  { key: 'ring2', label: 'Anel II', type: 'ring', icon: 'ring', side: 'right' },
  { key: 'amulet', label: 'Amuleto', type: 'amulet', icon: 'amulet', side: 'right' },
  { key: 'earring', label: 'Brinco', type: 'earring', icon: 'earring', side: 'right' },
  { key: 'boots', label: 'Botas', type: 'boots', icon: 'boots', side: 'right' },
  { key: 'cloak', label: 'Capa', type: 'cloak', icon: 'wing', side: 'extra' },
  { key: 'pauldron', label: 'Ombreira', type: 'pauldron', icon: 'shield', side: 'extra' },
  { key: 'belt', label: 'Cinto', type: 'belt', icon: 'bracelet', side: 'extra' },
  { key: 'trinket', label: 'Adorno', type: 'trinket', icon: 'rune', side: 'extra' },
  { key: 'relic', label: 'Relíquia', type: 'relic', icon: 'star', side: 'extra' }
];

/* ---------- estado ---------- */
let GOLD = 0;
let SELECTED = defaultSelected();
let BAG = [];
let EQUIP = {};
let SKILL_POINTS = CHARS.map(() => 1);
let SKILL_RANKS = {};
let LOOT = [];
let LOOT_LOG = [];
let LOOT_LOG_ID = 1;
let BAG_NEW = false;
let PENDING_AUTO_EQUIP = [];   // equipamentos que acabaram de cair e aguardam o auto-equipar
let SAVE_DIRTY = false;
let SAVE_FAILED = false;
let SAVE_EXISTED = false;
let SAVE_STARTED = false;   // true depois que uma jornada de verdade começou (não só a equipe/bolsa padrão)
let MILESTONES = { firstBossWeapon: false };
// Dificuldade adaptativa invisível. O rating fica perto de 1 e se move devagar:
// acima de 1 quando o jogador sobra, abaixo de 1 quando ele apanha. É salvo
// junto da jornada, mas nunca aparece na interface.
const DDA_DEFAULTS = { rating: 1, clears: 0, fails: 0, failStreak: 0, lastWave: 1 };
let DDA = Object.assign({}, DDA_DEFAULTS);
let BAG_FULL_WARN_AT = -1e9;   // evita repetir o aviso de bolsa cheia a cada tentativa de coleta
let OPTIONS = { auto: true, speed: 1, scene: 'eyes', autoUse: true, autoUseProfile: 'equilibrado', music: true, musicVolume: 100, sfx: true, combatMusic: 'auto', renderScale: 1.5, language: 'pt' };
let LOOT_UID = 1;
let ITEM_UID = 1;
// Limite mensal de compras do Âmbar da Segunda Chama. A janela é o mês do
// calendário local do aparelho; o contador fica salvo junto da jornada.
const AMBER_MONTHLY_LIMIT = 3;
let AMBER_PURCHASES = { month: '', count: 0 };

/* ---------- estado das fases 1/2/3 (baús, bênção, login, missões, IAP) ---------- */
function defaultMetaState() {
  return {
    dailyChest: { date: '', freeClaims: 0, adClaims: 0 },
    stageReward: { nonce: '', wave: 0, waveGold: 0, at: 0, doubled: false, decided: true },
    blessing: { until: 0, date: '', adsToday: 0, passDate: '' },
    ads: { date: '', rewardedToday: 0, lastAdAt: 0, lastRewardedAt: 0, lastInterstitialAt: 0, stagesSinceInterstitial: 0 },
    login: { lastClaimDate: '', streak: 0, pending: null },
    quests: { date: '', kills: 0, stages: 0, market: 0, claimed: { kills: false, stages: false, market: false } },
    offline: { lastSeenAt: 0, pendingGold: 0, pendingHours: 0, claimedDate: '' },
    collectionClaimed: [],
    entitlements: { removeAds: false, starterPack: false, cosmeticsPack: false, passUntil: 0 },
    cosmetics: { theme: 'default' },
    recruitTokens: 0,
    notifications: { enabled: false },
    purchases: [],
    eventNotifiedDate: ''
  };
}
const META_THEMES = ['default', 'crimson', 'glacial', 'golden'];
function normalizeMetaState(raw) {
  const d = defaultMetaState();
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const num = (v, min, max, def = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
  const int = (v, min, max, def = 0) => Math.floor(num(v, min, max, def));
  const str = (v, max = 128) => (typeof v === 'string' ? v.slice(0, max) : '');
  const bool = (v) => v === true;
  const dc = obj(r.dailyChest);
  d.dailyChest = { date: str(dc.date, 10), freeClaims: int(dc.freeClaims, 0, 5), adClaims: int(dc.adClaims, 0, 3) };
  const sr = obj(r.stageReward);
  d.stageReward = {
    nonce: str(sr.nonce, 64), wave: int(sr.wave, 0, 100000),
    waveGold: int(sr.waveGold, 0, 1e9), at: num(sr.at, 0, 1e15),
    doubled: bool(sr.doubled), decided: sr.decided !== false
  };
  const bl = obj(r.blessing);
  d.blessing = { until: num(bl.until, 0, 1e15), date: str(bl.date, 10), adsToday: int(bl.adsToday, 0, 3), passDate: str(bl.passDate, 10) };
  const ad = obj(r.ads);
  d.ads = {
    date: str(ad.date, 10), rewardedToday: int(ad.rewardedToday, 0, 1000),
    lastAdAt: num(ad.lastAdAt, 0, 1e15), lastRewardedAt: num(ad.lastRewardedAt, 0, 1e15),
    lastInterstitialAt: num(ad.lastInterstitialAt, 0, 1e15),
    stagesSinceInterstitial: int(ad.stagesSinceInterstitial, 0, 100000)
  };
  const lg = obj(r.login);
  const pend = lg.pending && typeof lg.pending === 'object' ? lg.pending : null;
  d.login = {
    lastClaimDate: str(lg.lastClaimDate, 10), streak: int(lg.streak, 0, 7),
    pending: pend ? { date: str(pend.date, 10), day: int(pend.day, 1, 7), doubled: bool(pend.doubled) } : null
  };
  const qu = obj(r.quests);
  const qc = obj(qu.claimed);
  d.quests = {
    date: str(qu.date, 10), kills: int(qu.kills, 0, 1e6), stages: int(qu.stages, 0, 1e6), market: int(qu.market, 0, 1e3),
    claimed: { kills: bool(qc.kills), stages: bool(qc.stages), market: bool(qc.market) }
  };
  const of = obj(r.offline);
  d.offline = {
    lastSeenAt: num(of.lastSeenAt, 0, 1e15), pendingGold: int(of.pendingGold, 0, 1e9),
    pendingHours: int(of.pendingHours, 0, 48), claimedDate: str(of.claimedDate, 10)
  };
  if (Array.isArray(r.collectionClaimed)) {
    d.collectionClaimed = Array.from(new Set(r.collectionClaimed.map((v) => int(v, 0, 1e6)).filter((v) => v > 0))).slice(0, 50);
  }
  const en = obj(r.entitlements);
  // Passe limitado a no máximo ~2 anos à frente (evita save adulterado com data absurda).
  const maxPassUntil = Date.now() + 730 * 24 * 60 * 60 * 1000;
  d.entitlements = {
    removeAds: bool(en.removeAds), starterPack: bool(en.starterPack),
    cosmeticsPack: bool(en.cosmeticsPack), passUntil: Math.min(num(en.passUntil, 0, maxPassUntil), maxPassUntil)
  };
  const co = obj(r.cosmetics);
  d.cosmetics = { theme: META_THEMES.includes(co.theme) ? co.theme : 'default' };
  d.recruitTokens = int(r.recruitTokens, 0, 100);
  d.notifications = { enabled: bool(obj(r.notifications).enabled) };
  if (Array.isArray(r.purchases)) {
    d.purchases = r.purchases.slice(0, 100).map((p) => {
      const o = obj(p);
      return { productId: str(o.productId, 64), txId: str(o.txId, 128), at: num(o.at, 0, 1e15) };
    }).filter((p) => p.productId);
  }
  d.eventNotifiedDate = str(r.eventNotifiedDate, 10);
  return d;
}
let META = defaultMetaState();

const POTION_ICONS = {
  health: 'icons/potions/ruby_red_healing_potion.png',
  essence: 'icons/potions/sapphire_blue_mana_potion.png',
  elixir: 'icons/potions/golden_elixir_of_vitality.png',
  revive: 'icons/potions/eternal_potion.png'
};
const POTION_DEFS = {
  health: { name: 'Poção de Vida', icon: POTION_ICONS.health, value: 20, flavor: 'Sangue engarrafado. Não pergunte de quem.' },
  essence: { name: 'Elixir de Essência', icon: POTION_ICONS.essence, value: 30, flavor: 'Um fio de essência pura, ainda quente.' },
  elixir: { name: 'Elixir do Rei Caído', icon: POTION_ICONS.elixir, value: 90, flavor: 'Uma única dose. O gosto dura mais que a vida.' },
  revive: { name: 'Âmbar da Segunda Chama', icon: POTION_ICONS.revive, value: 1500, flavor: 'Uma relíquia caríssima. Quando a chama apaga, ela ainda pode arder uma última vez.' }
};
const makePotion = (kind = 'health') => {
  const d = POTION_DEFS[kind] || POTION_DEFS.health;
  const rarity = kind === 'revive' ? 'mythic' : kind === 'elixir' ? 'rare' : 'common';
  return {
    uid: 'potion_' + kind, key: 'potion_' + kind, name: d.name,
    type: 'potion', potion: kind, icon: d.icon, rarity,
    stackable: true, maxStack: kind === 'revive' ? 9 : 999, value: d.value, flavor: d.flavor
  };
};

function amberMonthKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return y + '-' + m;
}
// Zera o contador quando o mês vira e limita o valor salvo a [0, limite].
function normalizeAmberPurchases() {
  const month = amberMonthKey();
  const raw = AMBER_PURCHASES && typeof AMBER_PURCHASES === 'object' ? AMBER_PURCHASES : {};
  if (raw.month !== month) {
    const changed = raw.month !== '' || raw.count !== 0;
    AMBER_PURCHASES = { month, count: 0 };
    return changed;
  }
  const count = Math.max(0, Math.min(AMBER_MONTHLY_LIMIT, Math.floor(Number(raw.count) || 0)));
  const changed = count !== raw.count;
  AMBER_PURCHASES = { month, count };
  return changed;
}
function amberPurchasesUsed() {
  normalizeAmberPurchases();
  return AMBER_PURCHASES.count;
}
function amberPurchasesLeft() {
  return Math.max(0, AMBER_MONTHLY_LIMIT - amberPurchasesUsed());
}
function recordAmberPurchase() {
  normalizeAmberPurchases();
  if (AMBER_PURCHASES.count >= AMBER_MONTHLY_LIMIT) return false;
  AMBER_PURCHASES.count += 1;
  markSave();
  return true;
}
const MATERIAL_DEFS = {
  bone: { name: 'Osso Antigo', icon: 'icons/material_bone.png?v=2.55', value: 8, flavor: 'Osso denso, usado pela forja de relíquias do Serafim.' },
  gem: { name: 'Gema Infernal', icon: 'icons/material_gem_red.png?v=2.55', value: 35, flavor: 'Uma pedra que parece pulsar quando o fogo se apaga.' },
  ore: { name: 'Minério de Ferro', icon: 'icons/material_ore.png?v=2.55', value: 14, flavor: 'Ferro escuro, denso e frio como a própria noite.' },
  herb: { name: 'Erva Sombria', icon: 'icons/material_herb.png?v=2.55', value: 12, flavor: 'Cresce apenas onde alguém foi enterrado sem nome.' },
  essence: { name: 'Essência Arcana', icon: 'icons/material_essence.png?v=2.55', value: 40, flavor: 'Um fio de magia cristalizado em forma de gema.' },
  // Itens especiais da Caravana para reforçar equipamento.
  forge_core: { name: 'Núcleo de Forja', icon: 'icons/material_gem_blue.png?v=2.55', rarity: 'rare', value: 900, flavor: 'Um núcleo azul que guarda o calor da bigorna. Usado para reforçar armas.' },
  upgrade_star: { name: 'Estrela de Aprimoramento', icon: 'star', rarity: 'magic', value: 1000, flavor: 'Uma estrela lapidada pela caravana. Concede XP a qualquer arma, armadura ou acessório.' }
};
const makeMaterial = (kind = 'bone') => {
  const d = MATERIAL_DEFS[kind] || MATERIAL_DEFS.bone;
  return { uid: 'mat_' + kind, key: 'mat_' + kind, name: d.name, type: 'material', icon: d.icon, rarity: d.rarity || 'common', stackable: true, maxStack: 999, value: d.value, flavor: d.flavor };
};

/* =========================================================================
   ENCICLOPÉDIA / COLEÇÃO
   O catálogo é derivado das definições reais. O jogador descobre uma entrada
   ao obter qualquer item daquela base; as raridades encontradas ficam salvas.
   ========================================================================= */
let ITEM_DEX = new Map();   // dexKey -> Set(raridades encontradas)
let ITEM_DEX_REV = 0;       // incrementa quando uma descoberta muda (cache do catálogo)

function dexKeyForItem(item) {
  if (!item) return null;
  if (item.type === 'equipment') {
    if (item.recipeKey) return 'craft:' + item.recipeKey;
    const base = item.baseKey || item.key;
    return base ? 'base:' + base : null;
  }
  if (item.type === 'potion' || item.type === 'food' || item.type === 'material') {
    const key = item.key || (item.type === 'potion' ? 'potion_' + item.potion : null);
    return key ? 'item:' + key : null;
  }
  return null;
}

function markItemDiscovered(item, silent = false) {
  const key = dexKeyForItem(item);
  if (!key) return false;
  const rarity = RARITY_ORDER[item.rarity] !== undefined ? item.rarity : 'common';
  let found = ITEM_DEX.get(key);
  if (!found) { found = new Set(); ITEM_DEX.set(key, found); }
  if (found.has(rarity)) return false;
  found.add(rarity);
  ITEM_DEX_REV++;
  if (!silent) markSave();
  return true;
}

function serializeItemDex() {
  const out = {};
  for (const [key, found] of ITEM_DEX) out[key] = Array.from(found);
  return out;
}

function restoreItemDex(data) {
  ITEM_DEX = new Map();
  ITEM_DEX_REV++;
  if (!data || typeof data !== 'object') return;
  for (const [key, arr] of Object.entries(data)) {
    if (!Array.isArray(arr)) continue;
    const found = new Set(arr.filter((rarity) => typeof rarity === 'string' && Object.prototype.hasOwnProperty.call(RARITY_ORDER, rarity)));
    if (found.size) ITEM_DEX.set(key, found);
  }
}

function backfillItemDex(silent = true) {
  let changed = false;
  const scan = (item) => { if (markItemDiscovered(item, true)) changed = true; };
  for (const slot of BAG) if (slot && slot.item) scan(slot.item);
  for (const id in EQUIP) {
    if (!charOwned(id)) continue;
    const eq = EQUIP[id];
    if (!eq) continue;
    for (const k of Object.keys(eq)) if (eq[k]) scan(eq[k]);
  }
  if (changed && !silent) markSave();
  return changed;
}

function catalogCategoryOfSlot(slot) {
  if (slot === 'weapon') return 'weapon';
  if (slot === 'offhand') return 'offhand';
  if (slot === 'relic') return 'relic';
  if (['helm', 'chest', 'gloves', 'boots'].includes(slot)) return 'armor';
  return 'accessory';
}

let CATALOG_CACHE = null;
function catalogEntries() {
  if (CATALOG_CACHE) return CATALOG_CACHE;
  const entries = new Map();
  const add = (entry) => {
    if (!entry || !entry.dexKey || entries.has(entry.dexKey)) return;
    entries.set(entry.dexKey, entry);
  };

  // Equipamentos normais, armas do pacote, acessórios e relíquias.
  for (const base of BASES) {
    if (!base || !base.key || !base.icon) continue;
    const family = base.weaponFamily || LEGACY_WEAPON_FAMILIES[base.key] || null;
    add({
      dexKey: 'base:' + base.key,
      kind: 'equipment',
      category: catalogCategoryOfSlot(base.slot),
      slot: base.slot,
      name: base.name || base.commonName,
      commonName: base.commonName || null,
      nameEn: base.nameEn || null,
      legendary: base.legendary || null,
      mythic: base.mythic || null,
      icon: base.icon,
      mythicIcon: base.mythicIcon || null,
      rarity: 'common',
      // Qualquer base pode cair nas cinco raridades; o nome exibido muda.
      possibleRarities: ['common', 'magic', 'rare', 'legendary', 'mythic'],
      stats: Object.assign({}, base.stats || {}),
      family,
      classUse: family ? classesForWeaponFamily(family).join(' · ') : '',
      flavor: base.flavor || '',
      flavorEn: base.flavorEn || '',
      source: 'drops'
    });
  }

  // Relíquias forjadas na Caravana.
  for (const recipe of CRAFT_RECIPES) {
    add({
      dexKey: 'craft:' + recipe.key,
      kind: 'crafted',
      category: 'weapon',
      slot: 'weapon',
      name: recipe.name,
      nameEn: null,
      legendary: null,
      mythic: recipe.name,
      icon: recipe.icon,
      rarity: 'mythic',
      possibleRarities: ['mythic'],
      stats: Object.assign({}, recipe.stats || {}),
      family: recipe.family,
      classUse: classesForWeaponFamily(recipe.family).join(' · '),
      flavor: recipe.flavor || '',
      flavorEn: '',
      source: 'forge'
    });
  }

  // Poções.
  for (const [kind, def] of Object.entries(POTION_DEFS)) {
    const sample = makePotion(kind);
    add({
      dexKey: 'item:' + sample.key,
      kind: 'consumable',
      category: 'consumable',
      slot: 'potion',
      name: def.name,
      nameEn: null,
      icon: def.icon,
      rarity: sample.rarity,
      possibleRarities: [sample.rarity],
      stats: {},
      family: null,
      classUse: '',
      flavor: def.flavor || '',
      flavorEn: '',
      value: def.value,
      sample,
      source: 'mixed'
    });
  }

  // Comidas.
  for (const def of FOOD_DEFS) {
    const sample = makeFood(def.key);
    add({
      dexKey: 'item:' + sample.key,
      kind: 'consumable',
      category: 'consumable',
      slot: 'food',
      name: def.name,
      nameEn: null,
      icon: def.icon,
      rarity: def.rarity || 'common',
      possibleRarities: [def.rarity || 'common'],
      stats: {},
      family: null,
      classUse: '',
      flavor: def.flavor || '',
      flavorEn: '',
      value: def.value,
      sample,
      source: 'mixed'
    });
  }

  // Materiais de forja e reforço.
  for (const [kind, def] of Object.entries(MATERIAL_DEFS)) {
    const sample = makeMaterial(kind);
    add({
      dexKey: 'item:' + sample.key,
      kind: 'material',
      category: 'material',
      slot: 'material',
      name: def.name,
      nameEn: null,
      icon: def.icon,
      rarity: def.rarity || 'common',
      possibleRarities: [def.rarity || 'common'],
      stats: {},
      family: null,
      classUse: '',
      flavor: def.flavor || '',
      flavorEn: '',
      value: def.value,
      sample,
      source: 'material'
    });
  }

  const categoryOrder = { weapon: 0, armor: 1, offhand: 2, accessory: 3, relic: 4, consumable: 5, material: 6 };
  const nameCollator = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator('pt-BR') : null;
  CATALOG_CACHE = Array.from(entries.values()).sort((a, b) => {
    const ca = categoryOrder[a.category] ?? 9, cb = categoryOrder[b.category] ?? 9;
    if (ca !== cb) return ca - cb;
    const an = String(a.name), bn = String(b.name);
    return nameCollator ? nameCollator.compare(an, bn) : an.localeCompare(bn, 'pt-BR');
  });
  return CATALOG_CACHE;
}

function catalogEntryFound(entry) {
  return !!(entry && ITEM_DEX.has(entry.dexKey));
}

function catalogEntryRarities(entry) {
  return (entry && ITEM_DEX.get(entry.dexKey)) || new Set();
}
function foodDefinition(item) {
  if (!item) return null;
  return FOOD_DEFS.find((f) => f.key === item.food || 'food_' + f.key === item.key) || null;
}
function normalizePotionItems() {
  for (const slot of BAG) {
    const item = slot && slot.item;
    if (!item || item.type !== 'potion') continue;
    const kind = item.potion || (item.key && item.key.startsWith('potion_') ? item.key.slice(7) : null);
    if (kind && POTION_ICONS[kind]) item.icon = POTION_ICONS[kind];
  }
}
function normalizeFoodItems() {
  for (const slot of BAG) {
    if (!slot || !slot.item || slot.item.type !== 'food') continue;
    const def = foodDefinition(slot.item);
    if (!def) continue;
    slot.item.name = def.name;
    slot.item.icon = def.icon;
    slot.item.rarity = def.rarity || 'common';
    slot.item.value = def.value || 10;
    slot.item.flavor = def.flavor;
    slot.item.use = { fx: def.fx };
  }
}
function makeFood(key) {
  const d = FOOD_DEFS.find((f) => f.key === key) || FOOD_DEFS[0];
  return {
    uid: 'food_' + d.key, key: 'food_' + d.key, name: d.name, type: 'food', food: d.key,
    icon: d.icon, rarity: d.rarity || 'common', stackable: true, maxStack: 999, value: d.value || 10,
    flavor: d.flavor, use: { fx: d.fx }
  };
}

function randomInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function uidItem(prefix) { return prefix + '_' + (ITEM_UID++); }
// Maior UID numérico presente na bolsa/equipamento. Usado ao carregar o save
// para que itens novos não repitam UIDs antigos (o mercado busca por uid).
function maxItemUid() {
  let max = 0;
  const scan = (it) => {
    const m = it && typeof it.uid === 'string' ? /^[a-z]+_(\d+)$/i.exec(it.uid) : null;
    if (m) max = Math.max(max, Number(m[1]));
  };
  for (const slot of BAG) if (slot && slot.item) scan(slot.item);
  for (const id in EQUIP) {
    const eq = EQUIP[id];
    if (!eq) continue;
    for (const k of Object.keys(eq)) scan(eq[k]);
  }
  return max;
}
function slotIsRing(slot) { return slot === 'ring' || slot === 'ring1' || slot === 'ring2'; }

function itemName(item) {
  if (!item) return '';
  return (window.GAME_LANG === 'en' && typeof window.trItemName === 'function') ? window.trItemName(item.name) : item.name;
}
function itemFlavor(item) {
  if (!item) return '';
  const flavor = (window.GAME_LANG === 'en' && item.flavorEn) ? item.flavorEn : (item.flavor || '');
  return (window.GAME_LANG === 'en' && typeof window.tr === 'function') ? window.tr(flavor) : flavor;
}
function itemStatLabel(key, val) {
  const pct = ['dmg', 'def', 'agi', 'crit', 'cdr', 'leech'].includes(key);
  const labels = window.GAME_LANG === 'en'
    ? { atk: 'Attack', dmg: 'Damage', def: 'Defense', hp: 'Health', agi: 'Agility', crit: 'Critical', cdr: 'Cooldown', leech: 'Life Steal' }
    : { atk: 'Ataque', dmg: 'Dano', def: 'Defesa', hp: 'Vida', agi: 'Agilidade', crit: 'Crítico', cdr: 'Recarga', leech: 'Roubo de Vida' };
  return `+${val}${pct ? '%' : ''} ${labels[key] || key}`;
}
function itemStatsHtml(item) {
  return Object.entries(item.stats || {})
    .filter(([, v]) => v)
    .map(([k, v]) => `<div class="item-stat-line"><span>${itemStatLabel(k, v)}</span><b>${['dmg', 'def', 'agi', 'crit', 'cdr', 'leech'].includes(k) ? '%' : ''}</b></div>`)
    .join('');
}

function rarityProfile(tier = 1, wave = 1, boss = false) {
  if (boss) {
    return tier >= 5
      ? { magic: 8, rare: 30, legendary: 42, mythic: 20 }
      : { magic: 18, rare: 42, legendary: 32, mythic: 8 };
  }
  // Drops comuns dominam em qualquer estágio; a sorte sobe devagar e o tier do
  // monstro melhora um pouco a qualidade. Itens raros continuam excepcionais.
  const luck = Math.min(12, Math.floor((wave - 1) / 2));
  const base = tier >= 4
    ? { common: 74, magic: 21, rare: 4.2, legendary: 0.7, mythic: 0.1 }
    : tier === 3
      ? { common: 80, magic: 17, rare: 2.6, legendary: 0.35, mythic: 0.05 }
      : tier === 2
        ? { common: 86, magic: 12, rare: 1.8, legendary: 0.18, mythic: 0.02 }
        : { common: 92, magic: 7.2, rare: 0.7, legendary: 0.09, mythic: 0.01 };
  const common = Math.max(55, base.common - luck);
  const shift = base.common - common;
  return {
    common,
    magic: base.magic,
    rare: base.rare + shift * 0.6,
    legendary: base.legendary + shift * 0.3,
    mythic: base.mythic + shift * 0.1
  };
}
function rollRarityFor(tier = 1, wave = 1, boss = false) {
  const weights = rarityProfile(tier, wave, boss);
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const rarity of ['common', 'magic', 'rare', 'legendary', 'mythic']) {
    r -= weights[rarity] || 0;
    if (r <= 0) return rarity;
  }
  return 'common';
}
// A carta "item aleatório" é um bônus, não um atalho para equipamento forte.
// A sorte sobe bem devagar e fica muito abaixo da tabela normal de drops.
function rollCardItemRarity(wave = 1) {
  const luck = Math.min(8, Math.floor((wave - 1) / 3));
  const weights = {
    common: 96 - luck,
    magic: 3.4 + luck * 0.65,
    rare: 0.55 + luck * 0.22,
    legendary: 0.04 + luck * 0.035,
    mythic: 0.004 + luck * 0.004
  };
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const rarity of ['common', 'magic', 'rare', 'legendary', 'mythic']) {
    r -= weights[rarity] || 0;
    if (r <= 0) return rarity;
  }
  return 'common';
}

function makeItem(base, rarity, level = 1, opts = {}) {
  const cap = gearLevelCap({ rarity });
  const ilvl = Math.min(cap, Math.max(1, Math.round(level)));
  const item = {
    uid: uidItem('item'),
    key: base.key,
    baseKey: base.key,
    name: base.name,
    baseName: base.name,
    slot: base.slot,
    group: baseGroup(base),
    type: 'equipment',
    icon: base.icon,
    rarity,
    ilvl,
    weaponFamily: base.weaponFamily || null,
    packKey: base.packKey || null,
    stats: {},
    xp: 0,
    upgraded: false,
    flavor: base.flavor || '',
    flavorEn: base.flavorEn || '',
    value: 8 + ilvl * 3 + RARITY_ORDER[rarity] * 25
  };
  const baseStats = baseStatsFor(base, rarity, ilvl);
  item.stats = Object.assign({}, baseStats);
  item.baseStats = Object.assign({}, baseStats);
  const affixRange = RARITY_AFFIXES[rarity] || 0;
  const affixCount = Array.isArray(affixRange) ? randomInt(affixRange[0], affixRange[1]) : affixRange;
  const affixMult = RARITY_AFFIX_MULT[rarity] || 1;
  const used = new Set(Object.keys(item.stats));
  for (let i = 0; i < affixCount; i++) {
    const pool = AFFIXES.filter((a) => !used.has(a.key));
    if (!pool.length) break;
    const a = pick(pool);
    used.add(a.key);
    item.stats[a.key] = (item.stats[a.key] || 0) + Math.max(1, Math.round(randomInt(a.min, a.max) * (1 + (ilvl - 1) * 0.1) * affixMult));
  }
  const baseLabel = base.commonName || base.name;
  if (rarity === 'common') item.name = baseLabel;
  else if (rarity === 'magic') item.name = baseLabel + ' ' + pick(AFFIXES).suffix;
  else if (rarity === 'rare') item.name = baseLabel + ' ' + pick(SUFFIXES);
  else if (rarity === 'legendary') item.name = base.legendary || ('Lendário: ' + baseLabel);
  else {
    let name = base.mythic || base.legendary || ('Mítico: ' + base.name);
    if (name === base.legendary) name += ' Eterno';
    item.name = name;
    item.icon = base.mythicIcon || base.icon;
  }
  return item;
}

function itemSignature(item) {
  // Dois itens com o mesmo nome são o mesmo item para efeito de equipamento.
  return item ? String(item.name) : '';
}
// Equipamentos iguais (mesmo nome, raridade e espaço) empilham, mesmo que os
// atributos internos tenham variações. Para a bolsa, o item visível é um só.
function bagStackKey(item) {
  if (!item) return '';
  if (item.type !== 'equipment') return 'item:' + item.key;
  // Só empilha o que é realmente equivalente. Nível e atributos fazem parte da
  // identidade: uma arma de nível 5 não pode ser absorvida por uma pilha de
  // nível 1 e depois ser equipada com os atributos errados.
  const stats = item.stats || {};
  const statSig = Object.keys(stats).sort()
    .map((k) => k + ':' + (Number(stats[k]) || 0)).join(',');
  const forja = item.crafted ? ':forja:' + (item.ilvl || 1) : '';
  const pack = item.packKey ? ':pack:' + item.packKey : '';
  const up = item.upgraded ? ':up:' + (item.ilvl || 1) + ':' + (item.xp || 0) : '';
  return 'eq:' + itemSignature(item) + ':' + (item.rarity || '') + ':' + (item.slot || '')
    + ':lvl' + (item.ilvl || 1) + ':st:' + statSig + forja + pack + up;
}
function cloneGearItem(item) {
  const out = Object.assign({}, item, {
    uid: uidItem('item'),
    stats: Object.assign({}, item.stats || {})
  });
  if (item.baseStats) out.baseStats = Object.assign({}, item.baseStats);
  return out;
}
// Recalcula os atributos para o novo nível. Itens novos guardam o retrato dos
// atributos-base: o crescimento recalcula essa parte e escala só os afixos.
// Relíquias forjadas usam a receita. Saves antigos caem na curva multiplicativa.
function scaleGearStats(item, fromLevel, toLevel) {
  if (!item || !item.stats) return;
  if (item.crafted) {
    const recipe = CRAFT_RECIPES.find((r) => r.key === item.recipeKey);
    if (recipe) { item.stats = craftWeaponStats(recipe, toLevel); return; }
  }
  const base = baseByKey(item.baseKey || item.key);
  if (base && item.baseStats) {
    const oldBase = item.baseStats;
    const newBase = baseStatsFor(base, item.rarity, toLevel);
    const oldF = 1 + Math.max(0, fromLevel - 1) * 0.1;
    const newF = 1 + Math.max(0, toLevel - 1) * 0.1;
    const mult = newF / oldF;
    const stats = {};
    const keys = new Set([...Object.keys(oldBase), ...Object.keys(item.stats), ...Object.keys(newBase)]);
    for (const key of keys) {
      const oldBaseVal = Number(oldBase[key]) || 0;
      const current = Number(item.stats[key]) || 0;
      const affix = Math.max(0, current - oldBaseVal);
      const scaledAffix = affix > 0 ? Math.max(1, Math.round(affix * mult)) : 0;
      const value = (Number(newBase[key]) || 0) + scaledAffix;
      if (value > 0) stats[key] = Math.max(1, Math.round(value));
    }
    item.stats = stats;
    item.baseStats = newBase;
    return;
  }
  const fromF = 1 + Math.max(0, fromLevel - 1) * 0.12;
  const toF = 1 + Math.max(0, toLevel - 1) * 0.12;
  const mult = toF / fromF;
  const subindo = toLevel > fromLevel;
  for (const key of Object.keys(item.stats)) {
    const raw = (Number(item.stats[key]) || 0) * mult;
    item.stats[key] = Math.max(1, subindo ? Math.ceil(raw) : Math.round(raw));
  }
}
function upgradeGearLevel(item, levels = 1) {
  if (!item || item.type !== 'equipment') return 0;
  const cap = gearLevelCap(item);
  const from = Math.max(1, Math.floor(Number(item.ilvl) || 1));
  const to = Math.min(cap, from + Math.max(0, Math.floor(Number(levels) || 0)));
  if (to <= from) return 0;
  scaleGearStats(item, from, to);
  item.ilvl = to;
  item.upgraded = true;
  const xp = Math.max(0, Math.floor(Number(item.xp) || 0));
  item.xp = to >= cap ? 0 : Math.min(xp, Math.max(0, gearXpNeed(to) - 1));
  item.value = Math.round((Number(item.value) || 0) * (1 + (to - from) * 0.12));
  return to - from;
}
// XP de equipamento: sobe de nível enquanto houver XP suficiente, respeitando
// o teto da raridade. Retorna quantos níveis ganhou.
function addGearXp(item, amount) {
  if (!item || item.type !== 'equipment') return 0;
  const cap = gearLevelCap(item);
  item.xp = Math.max(0, Math.floor(Number(item.xp) || 0)) + Math.max(0, Math.floor(Number(amount) || 0));
  let gained = 0;
  while (Math.max(1, Math.floor(Number(item.ilvl) || 1)) < cap) {
    const need = gearXpNeed(item.ilvl || 1);
    if (item.xp < need) break;
    item.xp -= need;
    const up = upgradeGearLevel(item, 1);
    if (!up) break;
    gained += up;
  }
  if (Math.max(1, Math.floor(Number(item.ilvl) || 1)) >= cap) item.xp = 0;
  item.upgraded = true;
  return gained;
}
// Alvos do serviço de reforço: equipamento da equipe ativa + equipamento na bolsa.
function resolveGearTarget(target) {
  if (typeof target !== 'string') return null;
  if (target.startsWith('eq:')) {
    const rest = target.slice(3);
    const sep = rest.indexOf(':');
    if (sep < 0) return null;
    const charId = rest.slice(0, sep);
    const slot = rest.slice(sep + 1);
    const item = EQUIP[charId] && EQUIP[charId][slot];
    if (!item || item.type !== 'equipment') return null;
    return { item, charId, slot, ci: CHARS.findIndex((c) => c.id === charId), equipped: true };
  }
  if (target.startsWith('bag:')) {
    const uid = target.slice(4);
    const bagIdx = BAG.findIndex((s) => s && s.item && s.item.uid === uid && s.item.type === 'equipment');
    if (bagIdx < 0) return null;
    return { item: BAG[bagIdx].item, bagIdx, equipped: false };
  }
  return null;
}
// Tira uma unidade da bolsa para reforçar. Pilhas com mais de uma unidade são
// clonadas para que o reforço não altere as outras cópias.
function takeGearForUpgrade(found) {
  if (!found) return null;
  if (found.equipped) return found;
  const slot = BAG[found.bagIdx];
  if (!slot || !slot.item) return null;
  let item = slot.item;
  const qty = Math.max(1, Math.floor(Number(slot.qty) || 1));
  if (qty > 1) {
    slot.qty = qty - 1;
    item = cloneGearItem(item);
  } else {
    BAG[found.bagIdx] = null;
  }
  return Object.assign({}, found, { item, equipped: false });
}
function returnGearAfterUpgrade(found) {
  if (!found) return null;
  if (found.equipped) {
    if (found.ci >= 0) refreshStats(found.ci);
    return 'eq:' + found.charId + ':' + found.slot;
  }
  const placed = addToBag(found.item, 1);
  return 'bag:' + ((placed && placed.uid) || found.item.uid);
}
function pickBaseForBias(bias) {
  const list = Array.isArray(bias) && bias.length ? bias : null;
  let pool = BASES.filter((base) => !list || list.some((b) => b === base.slot || b === baseGroup(base)));
  if (!pool.length) pool = BASES;
  return pick(pool);
}
function makeLootItem(ci, level, bias, opts = {}) {
  const { tier = 1, boss = false, minRarity = null, exclude = new Set() } = opts;
  for (let tries = 0; tries < 22; tries++) {
    const base = pickBaseForBias(bias);
    const rarity = rollRarityFor(tier, WAVE, boss);
    if (minRarity && RARITY_ORDER[rarity] < RARITY_ORDER[minRarity]) continue;
    const item = makeItem(base, rarity, level);
    const sig = itemSignature(item);
    if (exclude.has(sig)) continue;
    exclude.add(sig);
    return item;
  }
  return null;
}

const CHAR_STARTER_WEAPON_FAMILIES = {
  crimson: 'dagger', huntress: 'sword', cyber: 'dagger', santuario: 'staff',
  orc: 'axe', inquisidor: 'mace', magister: 'staff', hierofante: 'staff',
  guardiao: 'mace', necromante: 'staff', samurai: 'sword', relampago: 'sword',
  sombrio: 'sword', walker: 'axe', drone: 'staff', glacierbreaker: 'axe',
  silverstorm: 'spear', chieftain: 'axe', elvenbow: 'bow', silverveil: 'bow'
};
// Arma-assinatura usada no primeiro chefe e no visual da arma inicial.
const CHAR_SIGNATURE_WEAPON_KEYS = {
  crimson: 'carnwennan', huntress: 'arondight', cyber: 'carnwennan',
  santuario: 'caduceus', orc: 'hel-axe', inquisidor: 'mjolnir',
  magister: 'laevateinn', hierofante: 'thyrsus', guardiao: 'kaumodaki',
  necromante: 'yama-danda', samurai: 'kusanagi', relampago: 'ame-no-ohabari',
  sombrio: 'muramasa', walker: 'hephaestus-hammer', drone: 'demon-subduing-staff',
  glacierbreaker: 'parashu', silverstorm: 'gungnir', chieftain: 'rimmugygr',
  elvenbow: 'artemis-bow', silverveil: 'sharanga'
};
function packBaseByKey(key) {
  return PACK_BASES.find((b) => b.packKey === key) || null;
}
function starterWeaponBaseFor(ci) {
  const ch = CHARS[ci];
  if (!ch) return PACK_BASES.find((b) => b.slot === 'weapon') || BASES[0];
  const sig = packBaseByKey(CHAR_SIGNATURE_WEAPON_KEYS[ch.id]);
  if (sig && sig.slot === 'weapon' && classCanUseFamily(ch.classe, sig.weaponFamily)) return sig;
  const family = CHAR_STARTER_WEAPON_FAMILIES[ch.id] || 'sword';
  return PACK_BASES.find((b) => b.slot === 'weapon' && b.weaponFamily === family)
    || PACK_BASES.find((b) => b.slot === 'weapon' && classCanUseFamily(ch.classe, b.weaponFamily))
    || BASES[0];
}
function makeStarterWeapon(ci) {
  const base = starterWeaponBaseFor(ci);
  const it = makeItem(base, 'common', 1);
  it.name = (base.commonName || base.name) + ' de Treino';
  it.stats = { atk: 1 };
  it.value = 6;
  return it;
}
// Recompensa única ao chegar no primeiro Boss (estágio 5): uma arma lendária
// para um dos personagens de ataque da equipe atual.
function maybeGrantFirstBossWeapon(wave = WAVE) {
  if (MILESTONES.firstBossWeapon) return false;
  // Para saves antigos que já passaram do estágio 5, concede no próximo estágio
  // jogado a partir do 5, em vez de deixar a recompensa perdida.
  if (Math.floor(Number(wave) || 1) < 5) return false;
  const team = (Array.isArray(TEAM) ? TEAM : [])
    .map((ci) => ({ ci, c: CHARS[ci] }))
    .filter((entry) => entry.c);
  const preferred = team.filter((entry) => entry.c.id === 'crimson' || entry.c.id === 'huntress');
  const pool = preferred.length ? preferred : team;
  const chosen = pool[0] || (CHARS.find((c) => c.id === 'crimson') ? { ci: CHARS.findIndex((c) => c.id === 'crimson'), c: CHARS.find((c) => c.id === 'crimson') } : null);
  if (!chosen) return false;
  const base = starterWeaponBaseFor(chosen.ci);
  if (!base) return false;
  MILESTONES.firstBossWeapon = true;
  const level = Math.min(5, Math.max(1, Math.floor(Number(wave) || 1)));
  const item = makeItem(base, 'legendary', level);
  markItemDiscovered(item, true);
  if (!EQUIP[chosen.c.id]) EQUIP[chosen.c.id] = defaultEquip()[chosen.c.id];
  const target = EQUIP[chosen.c.id];
  let equipped = false;
  if (target) {
    const current = target.weapon;
    if (!current || !canCharacterUseItem(chosen.ci, current) || autoEquipScore(item, chosen.ci) > autoEquipScore(current, chosen.ci)) {
      target.weapon = item;
      if (current && !/ de Treino$/.test(current.name)) addToBag(current, 1);
      refreshStats(chosen.ci);
      equipped = true;
    }
  }
  if (!equipped) {
    if (!addToBag(item, 1) && target) {
      if (target.weapon && !/ de Treino$/.test(target.weapon.name)) addToBag(target.weapon, 1);
      target.weapon = item;
      refreshStats(chosen.ci);
      equipped = true;
    }
  }
  addLootLog({ kind: 'item', item, name: item.name, icon: item.icon, rarity: item.rarity, qty: 1, status: equipped ? 'equipped' : 'bag' });
  if (typeof showToast === 'function') showToast('Arma lendária', `${itemName(item)} · ${chosen.c.name}`, item.icon, 'legendary');
  markSave();
  saveGame();
  return true;
}

function defaultEquip() {
  const e = {};
  for (const c of CHARS) e[c.id] = { helm: null, weapon: null, ring1: null, chest: null, bracelet: null, offhand: null, gloves: null, ring2: null, amulet: null, earring: null, boots: null, cloak: null, pauldron: null, belt: null, trinket: null, relic: null };
  return e;
}
function defaultSkills() {
  const s = {};
  for (const c of CHARS) { s[c.id] = {}; for (const p of passivesFor(c)) s[c.id][p.key] = 0; }
  return s;
}

function defaultBag() {
  const bag = [
    { item: makePotion('health'), qty: 3 },
    { item: makePotion('essence'), qty: 1 },
    { item: makeFood('pao'), qty: 2 },
    { item: makeFood('carne'), qty: 1 },
    { item: makeMaterial('bone'), qty: 2 },
    { item: makeMaterial('gem'), qty: 1 }
  ];
  // O anel vem do pacote de acessórios; sem o pacote, não cria item inválido.
  const ringBase = ACCESSORY_PACK_BASES.find((b) => b.slot === 'ring') || BASES.find((b) => b.slot === 'ring');
  if (ringBase) bag.push({ item: makeItem(ringBase, 'magic', 1), qty: 1 });
  return bag;
}

function applyEquipmentDefaults(giveStarter = false) {
  for (const [ci, c] of CHARS.entries()) {
    if (!EQUIP[c.id]) EQUIP[c.id] = defaultEquip()[c.id];
    const base = defaultEquip()[c.id];
    for (const key of Object.keys(base)) if (!(key in EQUIP[c.id])) EQUIP[c.id][key] = null;
    if (giveStarter && !EQUIP[c.id].weapon) EQUIP[c.id].weapon = makeStarterWeapon(ci);
  }
}

function normalizeEquipmentClasses() {
  // Saves antigos podem ter armas fora da classe. Elas voltam para a bolsa em
  // vez de continuarem equipadas, para a regra valer também na continuidade.
  for (const c of CHARS) {
    if (!charOwned(c.id)) continue;
    const eq = EQUIP[c.id];
    if (!eq) continue;
    const ci = CHARS.indexOf(c);
    for (const slot of ['weapon', 'offhand']) {
      const item = eq[slot];
      if (!item || item.type !== 'equipment') continue;
      if (canCharacterUseItem(ci, item)) continue;
      eq[slot] = null;
      addToBag(item, 1);
    }
    if (!eq.weapon) eq.weapon = makeStarterWeapon(ci);
  }
}
const VALID_ITEM_STATS = ['atk', 'dmg', 'def', 'hp', 'agi', 'crit', 'cdr', 'leech'];
const VALID_RARITIES = new Set(['common', 'magic', 'rare', 'legendary', 'mythic']);
let SANITIZE_UID_SEQ = 0;
// Saves importados ou sincronizados podem ter sido editados. Normaliza campos
// usados em HTML/atributos (raridade, ícone, UID, stats) para evitar XSS e
// valores absurdos sem descartar itens legítimos.
function sanitizeLoadedItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  if (typeof item.icon !== 'string') item.icon = 'rune';
  if (isImageIcon(item.icon) && !safeIconSrc(normalizeIconUrl(item.icon))) item.icon = 'rune';
  if (!VALID_RARITIES.has(item.rarity)) item.rarity = 'common';
  const cleanStats = (obj) => {
    const out = {};
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
    for (const k of VALID_ITEM_STATS) {
      const v = Number(obj[k]);
      if (Number.isFinite(v) && v !== 0) out[k] = Math.max(-9999, Math.min(999999, v));
    }
    return out;
  };
  item.stats = cleanStats(item.stats);
  if (item.baseStats) item.baseStats = cleanStats(item.baseStats);
  item.value = Math.max(0, Math.min(1e9, Math.floor(Number(item.value) || 0)));
  if (item.type === 'equipment') {
    item.ilvl = Math.max(1, Math.min(9999, Math.floor(Number(item.ilvl) || 1)));
    item.xp = Math.max(0, Math.min(1e9, Math.floor(Number(item.xp) || 0)));
  }
  if (typeof item.uid !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(item.uid)) item.uid = 'item_sanitized_' + (++SANITIZE_UID_SEQ);
  return item;
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.version !== 3) return false;
    restoreItemDex(data.itemDex);
    const validCharIds = new Set(CHARS.map((c) => c.id));
    const savedOwned = Array.isArray(data.ownedChars) ? data.ownedChars.filter((id) => validCharIds.has(id)) : [];
    OWNED_CHARS = Array.from(new Set(INITIAL_CHAR_IDS.concat(savedOwned)));
    // Saves antigos (sem a flag) contam como jornada iniciada para não perder o botão CONTINUAR.
    SAVE_STARTED = data.started !== false;
    const savedMax = Number.isFinite(Number(data.waveMax)) ? Math.max(1, Math.floor(Number(data.waveMax))) : 1;
    const savedWave = Number.isFinite(Number(data.wave)) ? Math.max(1, Math.floor(Number(data.wave))) : savedMax;
    WAVE_MAX = Math.max(1, savedMax, savedWave);
    WAVE = Math.max(1, Math.min(WAVE_MAX, savedWave));
    GOLD = Math.max(0, Math.min(1e12, Math.floor(Number(data.gold) || 0)));
    const rawBag = Array.isArray(data.bag) ? data.bag : defaultBag();
    BAG = [];
    // Limita a quantidade lida de um save adulterado (evita travar o carregamento).
    for (const slot of rawBag.slice(0, 5000)) {
      if (!slot || typeof slot !== 'object') continue;
      const item = sanitizeLoadedItem(slot.item);
      if (!item) continue;
      const qty = Math.max(1, Math.min(999999, Math.floor(Number(slot.qty) || 1)));
      BAG.push({ item, qty });
    }
    compactBag();
    normalizePotionItems();
    normalizeFoodItems();
    const rawEquip = data.equip && typeof data.equip === 'object' ? data.equip : defaultEquip();
    EQUIP = defaultEquip();
    for (const c of CHARS) {
      const srcEq = rawEquip[c.id];
      if (!srcEq || typeof srcEq !== 'object') continue;
      for (const slotKey of Object.keys(EQUIP[c.id])) {
        if (Object.prototype.hasOwnProperty.call(srcEq, slotKey)) {
          EQUIP[c.id][slotKey] = srcEq[slotKey] ? sanitizeLoadedItem(srcEq[slotKey]) : null;
        }
      }
    }
    // O contador não era salvo em saves antigos. Retoma depois do maior UID
    // existente para não colidir com itens guardados.
    ITEM_UID = Math.max(1, Number(data.itemUid) || 0, maxItemUid() + 1);
    const CHAR_ALIASES = { assassino: 'crimson', espadachim: 'orc' };
    const CHAR_ALIAS_IDS = { crimson: 'assassino', orc: 'espadachim' };
    const indexById = (id) => CHARS.findIndex((c) => c.id === (CHAR_ALIASES[id] || id));
    const legacyIndex = (id) => LEGACY_CHAR_IDS.indexOf(id);
    const legacyIndexFor = (id) => legacyIndex(CHAR_ALIAS_IDS[id] || id);
    const normLevel = (v) => ({ lvl: Math.max(0, Math.floor(Number(v && v.lvl) || 0)), xp: Math.max(0, Math.floor(Number(v && v.xp) || 0)) });
    if (data.levelsById && typeof data.levelsById === 'object') {
      LEVELS = CHARS.map((c) => normLevel(data.levelsById[c.id]));
    } else if (Array.isArray(data.levels)) {
      // Save antigo: os níveis eram indexados pela ordem antiga dos personagens.
      LEVELS = CHARS.map((c) => normLevel(data.levels[legacyIndexFor(c.id)]));
    } else {
      LEVELS = CHARS.map(() => ({ lvl: 0, xp: 0 }));
    }
    if (data.skillPointsById && typeof data.skillPointsById === 'object') {
      SKILL_POINTS = CHARS.map((c) => {
        const v = data.skillPointsById[c.id];
        return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 1;
      });
    } else if (Array.isArray(data.skillPoints)) {
      SKILL_POINTS = CHARS.map((c) => {
        const v = data.skillPoints[legacyIndexFor(c.id)];
        return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 1;
      });
    } else {
      SKILL_POINTS = CHARS.map(() => 1);
    }
    SKILL_RANKS = data.skillRanks && typeof data.skillRanks === 'object' ? data.skillRanks : defaultSkills();
    let teamIds = null;
    if (Array.isArray(data.teamIds)) teamIds = data.teamIds;
    else if (Array.isArray(data.team)) teamIds = data.team.map((i) => LEGACY_CHAR_IDS[i] || null);
    const validTeam = (teamIds || []).map((id) => indexById(id)).filter((i) => i >= 0 && charOwned(CHARS[i].id)).slice(0, 4);
    for (const id of INITIAL_CHAR_IDS) {
      if (validTeam.length >= 4) break;
      const i = indexById(id);
      if (i >= 0 && !validTeam.includes(i)) validTeam.push(i);
    }
    for (let i = 0; i < CHARS.length && validTeam.length < 4; i++) {
      if (charOwned(CHARS[i].id) && !validTeam.includes(i)) validTeam.push(i);
    }
    TEAM = validTeam.length ? validTeam.slice(0, 4) : defaultTeam();
    const selectedId = typeof data.selectedId === 'string'
      ? data.selectedId
      : (Number.isInteger(data.selected) ? LEGACY_CHAR_IDS[data.selected] : null);
    const selectedIndex = selectedId ? indexById(selectedId) : -1;
    SELECTED = selectedIndex >= 0 && charOwned(CHARS[selectedIndex].id) ? selectedIndex : (TEAM.length ? TEAM[0] : defaultSelected());
    if (data.options && typeof data.options === 'object') {
      // Copia só chaves conhecidas: um save adulterado com "__proto__" não
      // pode alterar o protótipo de OPTIONS.
      for (const k of Object.keys(OPTIONS)) {
        if (Object.prototype.hasOwnProperty.call(data.options, k)) OPTIONS[k] = data.options[k];
      }
      delete OPTIONS.antiLock;
      delete OPTIONS.debug;
      delete OPTIONS.skin;
      if (OPTIONS.music === undefined) OPTIONS.music = true;
      if (OPTIONS.sfx === undefined) OPTIONS.sfx = true;
    }
    MILESTONES = {
      firstBossWeapon: !!(data.milestones && typeof data.milestones === 'object' ? data.milestones.firstBossWeapon : false)
    };
    const savedDda = data.dda && typeof data.dda === 'object' ? data.dda : {};
    const ddaRating = Number(savedDda.rating);
    DDA = {
      rating: Number.isFinite(ddaRating) ? Math.max(0.7, Math.min(2.4, ddaRating)) : 1,
      clears: Math.max(0, Math.floor(Number(savedDda.clears) || 0)),
      fails: Math.max(0, Math.floor(Number(savedDda.fails) || 0)),
      failStreak: Math.max(0, Math.floor(Number(savedDda.failStreak) || 0)),
      lastWave: Math.max(1, Math.floor(Number(savedDda.lastWave) || 1))
    };
    const savedAmber = data.amberPurchases && typeof data.amberPurchases === 'object' ? data.amberPurchases : {};
    AMBER_PURCHASES = {
      month: typeof savedAmber.month === 'string' ? savedAmber.month : '',
      count: Math.max(0, Math.min(AMBER_MONTHLY_LIMIT, Math.floor(Number(savedAmber.count) || 0)))
    };
    normalizeAmberPurchases();
    META = normalizeMetaState(data.meta);
    for (const c of CHARS) {
      // Personagem novo em um save antigo: cria a ficha e já entrega a arma inicial.
      if (!EQUIP[c.id]) {
        EQUIP[c.id] = defaultEquip()[c.id];
        EQUIP[c.id].weapon = makeStarterWeapon(CHARS.indexOf(c));
      }
      if (!SKILL_RANKS[c.id]) SKILL_RANKS[c.id] = defaultSkills()[c.id];
    }
    normalizeEquipmentClasses();
    if (backfillItemDex(true)) markSave();
    invalidateStatTotals();
    return true;
  } catch (e) {
    console.warn('Falha ao carregar o save:', e);
    return false;
  }
}

function saveGame() {
  // Uma recarga de conta/importação não pode gravar o estado antigo por cima.
  if (window.CASTELO_SUPPRESS_SAVE) return;
  try {
    normalizeAmberPurchases();
    if (META && META.offline) META.offline.lastSeenAt = Date.now();
    const levelsById = {}, skillPointsById = {};
    CHARS.forEach((c, i) => {
      levelsById[c.id] = LEVELS[i] || { lvl: 0, xp: 0 };
      skillPointsById[c.id] = SKILL_POINTS[i] || 0;
    });
    const data = {
      version: 3, started: SAVE_STARTED, savedAt: Date.now(), gold: GOLD, bag: BAG, equip: EQUIP,
      levels: LEVELS, levelsById,
      skillPoints: SKILL_POINTS, skillPointsById,
      skillRanks: SKILL_RANKS,
      team: TEAM, teamIds: TEAM.map((i) => CHARS[i] && CHARS[i].id).filter(Boolean),
      selected: SELECTED, selectedId: CHARS[SELECTED] && CHARS[SELECTED].id,
      wave: WAVE, waveMax: WAVE_MAX,
      ownedChars: OWNED_CHARS.slice(),
      milestones: MILESTONES,
      dda: DDA,
      amberPurchases: { month: AMBER_PURCHASES.month, count: AMBER_PURCHASES.count },
      meta: META,
      itemDex: serializeItemDex(),
      options: OPTIONS,
      itemUid: ITEM_UID
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    SAVE_DIRTY = false;
    SAVE_FAILED = false;
    // Gancho de sincronização com a nuvem (auth.js). Não bloqueia o save local.
    if (typeof window.CASTELO_ON_SAVE === 'function') {
      try { window.CASTELO_ON_SAVE(data); } catch (e) { /* a nuvem nunca impede o jogo local */ }
    }
  } catch (e) {
    // Quota cheia / modo privado: avisa uma vez e mantém SAVE_DIRTY para tentar
    // de novo, em vez de parar de salvar em silêncio.
    if (!SAVE_FAILED) {
      SAVE_FAILED = true;
      if (typeof showToast === 'function') {
        showToast('Não foi possível salvar', 'Armazenamento cheio. Libere espaço no navegador para não perder progresso.', 'skull', 'negative');
      }
    }
  }
}
function markSave() { SAVE_DIRTY = true; }
function flushSave() { if (SAVE_DIRTY) saveGame(); }
window.addEventListener('beforeunload', saveGame);

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}
function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

function resetProgress() {
  // Heróis comprados e a enciclopédia são progressão permanente:
  // não somem ao começar outra jornada.
  const keepOwned = OWNED_CHARS.slice();
  const keepLang = (OPTIONS && OPTIONS.language) || 'pt';
  // O limite mensal de Âmbar não pode ser contornado criando um "Novo Jogo".
  normalizeAmberPurchases();
  const keepAmber = { month: AMBER_PURCHASES.month, count: AMBER_PURCHASES.count };
  clearSave();
  SAVE_STARTED = false;
  LOOT = [];
  LOOT_LOG = [];
  LOOT_LOG_ID = 1;
  WAVE = 1; WAVE_MAX = 1; waveTimeLeft = 0; waveFailed = false;
  GOLD = 75;
  BAG = defaultBag();
  EQUIP = defaultEquip();
  LEVELS = CHARS.map(() => ({ lvl: 0, xp: 0 }));
  SKILL_POINTS = CHARS.map(() => 1);
  SKILL_RANKS = defaultSkills();
  MILESTONES = { firstBossWeapon: false };
  DDA = Object.assign({}, DDA_DEFAULTS);
  OWNED_CHARS = keepOwned.length ? keepOwned : INITIAL_CHAR_IDS.slice();
  TEAM = defaultTeam();
  SELECTED = defaultSelected();
  OPTIONS = { auto: true, speed: 1, scene: 'eyes', autoUse: true, autoUseProfile: 'equilibrado', music: true, musicVolume: 100, sfx: true, combatMusic: 'auto', renderScale: 1.5, language: keepLang };
  AMBER_PURCHASES = keepAmber;
  normalizeAmberPurchases();
  META = normalizeMetaState(META);
  if (META.stageReward) META.stageReward.decided = true;
  applyEquipmentDefaults(true);
  backfillItemDex(true);
  invalidateStatTotals();
  saveGame();
}

function initItems() {
  const loaded = loadSave();
  // Só existe "jornada para continuar" se uma partida já foi iniciada.
  SAVE_EXISTED = loaded && SAVE_STARTED;
  if (!loaded) {
    SAVE_STARTED = false;
    WAVE = 1; WAVE_MAX = 1; waveTimeLeft = 0; waveFailed = false;
    GOLD = 75;
    BAG = defaultBag();
    normalizePotionItems();
    normalizeFoodItems();
    EQUIP = defaultEquip();
    LEVELS = CHARS.map(() => ({ lvl: 0, xp: 0 }));
    SKILL_POINTS = CHARS.map(() => 1);
    SKILL_RANKS = defaultSkills();
    DDA = Object.assign({}, DDA_DEFAULTS);
    AMBER_PURCHASES = { month: amberMonthKey(), count: 0 };
    META = defaultMetaState();
    OWNED_CHARS = INITIAL_CHAR_IDS.slice();
    TEAM = defaultTeam();
    SELECTED = defaultSelected();
    applyEquipmentDefaults(true);
    backfillItemDex(true);
    saveGame();
  } else {
    applyEquipmentDefaults(false);
    if (backfillItemDex(true)) markSave();
  }
}

/* ---------- bolsa / equipamento ---------- */
function bagItemCount() {
  return BAG.reduce((n, s) => n + (s && s.item ? Math.max(1, Math.floor(Number(s.qty) || 1)) : 0), 0);
}
// Bolsa sem limite: pilhas iguais crescem juntas e itens novos são sempre aceitos.
function addToBag(item, qty = 1) {
  const amount = Math.max(0, Math.floor(Number(qty) || 0));
  if (!item || amount <= 0) return false;
  markItemDiscovered(item, true);
  const key = bagStackKey(item);
  for (const slot of BAG) {
    if (!slot || !slot.item) continue;
    if (bagStackKey(slot.item) === key) {
      slot.qty = Math.max(1, Math.floor(Number(slot.qty) || 1)) + amount;
      markSave();
      return slot.item;
    }
  }
  BAG.push({ item, qty: amount });
  markSave();
  return item;
}
// Consolida pilhas antigas do save sem perder quantidades e sem limite de espaço.
function compactBag() {
  const compacted = [];
  const byKey = new Map();
  for (const slot of BAG) {
    if (!slot || !slot.item) continue;
    const qty = Math.max(1, Math.floor(Number(slot.qty) || 1));
    const key = bagStackKey(slot.item);
    const out = byKey.get(key);
    if (out) out.qty += qty;
    else {
      const stack = { item: slot.item, qty };
      compacted.push(stack);
      byKey.set(key, stack);
    }
  }
  BAG = compacted;
}
function removeFromBag(idx, qty = 1) {
  const slot = BAG[idx];
  if (!slot) return false;
  slot.qty -= qty;
  // Remove de verdade em vez de deixar buracos: a barra rápida mostra os
  // primeiros 8 slots e buracos escondiam itens que ainda existiam.
  if (slot.qty <= 0) BAG.splice(idx, 1);
  markSave();
  return true;
}
// Remove uma quantidade de qualquer material/item espalhado em pilhas.
function removeBagQty(key, qty = 1) {
  let left = Math.max(0, Math.floor(Number(qty) || 0));
  if (!left) return true;
  for (let i = 0; i < BAG.length && left > 0; i++) {
    const slot = BAG[i];
    if (!slot || !slot.item || slot.item.key !== key) continue;
    const take = Math.min(left, Math.max(1, Math.floor(Number(slot.qty) || 1)));
    removeFromBag(i, take);
    left -= take;
  }
  return left === 0;
}
function bagFindItem(key) {
  return BAG.findIndex((s) => s && s.item.key === key);
}
function countPotion(kind) {
  return BAG.reduce((n, s) => n + (s && s.item.key === 'potion_' + kind ? s.qty : 0), 0);
}
function consumePotion(kind) {
  const idx = BAG.findIndex((s) => s && s.item.key === 'potion_' + kind);
  if (idx < 0) return false;
  removeFromBag(idx, 1);
  return true;
}

function equipmentStats(ci) {
  const out = { atk: 0, dmg: 0, def: 0, hp: 0, agi: 0, crit: 0, cdr: 0, leech: 0 };
  const eq = EQUIP[CHARS[ci].id];
  if (!eq) return out;
  for (const slot of Object.values(eq)) {
    if (!slot || !slot.stats) continue;
    for (const [k, v] of Object.entries(slot.stats)) out[k] = (out[k] || 0) + (Number(v) || 0);
  }
  return out;
}
function skillStats(ci) {
  const out = { atk: 0, dmg: 0, def: 0, hp: 0, agi: 0, crit: 0, cdr: 0, leech: 0 };
  const ranks = SKILL_RANKS[CHARS[ci].id];
  if (!ranks) return out;
  for (const p of passivesFor(CHARS[ci])) {
    const v = ranks[p.key] || 0;
    if (!v) continue;
    const add = p.apply(v);
    for (const [k, n] of Object.entries(add)) out[k] = (out[k] || 0) + n;
  }
  return out;
}
// Totais de equipamento + passivas são lidos em todo golpe e, para agilidade,
// todo frame. O cache é invalidado por refreshStats()/loadSave().
let STAT_TOTALS_CACHE = new Map();
let STAT_TOTALS_VERSION = 0;
function invalidateStatTotals() {
  STAT_TOTALS_VERSION++;
  STAT_TOTALS_CACHE.clear();
}
function statTotals(ci) {
  const hit = STAT_TOTALS_CACHE.get(ci);
  if (hit && hit.v === STAT_TOTALS_VERSION) return hit.t;
  const a = equipmentStats(ci), b = skillStats(ci), out = {};
  for (const k of ['atk', 'dmg', 'def', 'hp', 'agi', 'crit', 'cdr', 'leech']) out[k] = (a[k] || 0) + (b[k] || 0);
  // limites efetivos: itens míticos são fortes, mas não quebram os atributos
  out.def = Math.min(75, out.def);
  out.crit = Math.min(60, out.crit);
  out.cdr = Math.min(60, out.cdr);
  out.leech = Math.min(30, out.leech);
  out.agi = Math.min(100, out.agi);
  STAT_TOTALS_CACHE.set(ci, { v: STAT_TOTALS_VERSION, t: out });
  return out;
}
function totalMaxHp(ci) {
  return 80 + 5 * attrOf(ci, 'vit') + 10 * LEVELS[ci].lvl + statTotals(ci).hp;
}
// Ajuste global do dano dos heróis (jogador + aliados). Reduzido para o jogo
// não virar uma varredura quando o time está bem equipado.
const HERO_DMG_MULT = 0.8;
function rollHit(f, n, sides, opts = {}) {
  const ci = f.ci !== undefined ? f.ci : CHARS.indexOf(CUR);
  const t = statTotals(ci);
  let roll = rollDice(n, sides) + forBonus(ci) + (t.atk || 0);
  roll *= fxMul(f, 'dmg');
  roll *= HERO_DMG_MULT;
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.damageMultiplier === 'function') {
    roll *= window.CasteloMeta.damageMultiplier();
  }
  // Habilidades também crescem com FOR, além do bônus plano de dano.
  if (opts.ability && typeof abilityDamageMul === 'function') roll *= abilityDamageMul(ci);
  const crit = Math.random() * 100 < (t.crit || 0);
  if (crit) roll *= 1.75;
  return { roll: Math.max(1, Math.round(roll)), crit };
}
function abilityCost(ab) {
  const base = { a: 18, s: 22, d: 30, f: 40 }[ab.key] || 20;
  return ab.cost || base;
}
function agilityCdr(ci) {
  // AGI encurta recargas: 1,5% por ponto acima de 2, com teto de 25%.
  return typeof attrOf === 'function' ? Math.min(25, 1.5 * Math.max(0, attrOf(ci, 'agi') - 2)) : 0;
}
function totalCdrOf(ci) {
  return Math.min(60, (statTotals(ci).cdr || 0) + agilityCdr(ci));
}
function cooldownOf(ci, tag) {
  const c = CHARS[ci];
  const lista = c ? ABILITY_CD[c.id] : null;
  const base = (lista && lista[tag]) || COOLDOWN[tag] || 90;
  const cdr = totalCdrOf(ci);
  return Math.max(20, Math.round(base * (1 - cdr / 100)));
}
function refreshStats(ci) {
  invalidateStatTotals();
  const mx = totalMaxHp(ci);
  if (P.ci === ci) P.maxHp = mx;
  for (const f of TEAM_AI) if (f.ci === ci) f.maxHp = mx;
  syncPool(true);
  markSave();
}
function equipFromBag(bagIdx, slotKey) {
  const slot = BAG[bagIdx];
  if (!slot || !slot.item || slot.item.type !== 'equipment') return false;
  const item = slot.item;
  const target = EQUIP[CHARS[SELECTED].id];
  if (!target) return false;
  if (!canCharacterUseItem(SELECTED, item)) {
    if (typeof showToast === 'function') showToast('Classe incompatível', `${CHARS[SELECTED].name} não pode usar ${itemName(item)}.`, item.icon, item.rarity);
    return false;
  }
  let key = slotKey;
  if (!key) {
    if (item.slot === 'ring') key = !target.ring1 ? 'ring1' : !target.ring2 ? 'ring2' : 'ring1';
    else key = item.slot;
  }
  const compatible = item.slot === 'ring' ? slotIsRing(key) : item.slot === key;
  if (!compatible) return false;
  const sig = itemSignature(item);
  for (const [k, it] of Object.entries(target)) {
    if (k !== key && it && itemSignature(it) === sig) {
      if (typeof showToast === 'function') showToast('Item duplicado', `${CHARS[SELECTED].name} já possui este item equipado.`, item.icon, item.rarity);
      return false;
    }
  }
  if (!equipBagItemFor(SELECTED, bagIdx, key)) return false;
  refreshStats(SELECTED);
  markSave();
  if (typeof SFX !== 'undefined') SFX.equip();
  if (typeof showToast === 'function') showToast(itemName(item), 'Equipado por ' + CHARS[SELECTED].name, item.icon, item.rarity);
  return true;
}
// Remove uma unidade da bolsa e devolve o item substituído, respeitando pilhas.
function equipBagItemFor(ci, bagIdx, slotKey) {
  const target = EQUIP[CHARS[ci].id];
  const slot = BAG[bagIdx];
  if (!target || !slot || !slot.item) return false;
  if (!canCharacterUseItem(ci, slot.item)) return false;
  const old = target[slotKey];
  let item;
  if (slot.qty > 1) {
    if (old && !addToBag(old, 1)) return false;
    // Copia o item: a pilha restante continua na bolsa com uid próprio, para
    // que aprimorar o equipado não altere também a cópia guardada.
    item = cloneGearItem(slot.item);
    slot.qty -= 1;
  } else {
    if (old && !addToBag(old, 1)) return false;
    item = slot.item;
    BAG.splice(bagIdx, 1);
  }
  target[slotKey] = item;
  return true;
}
function unequip(slotKey) {
  const target = EQUIP[CHARS[SELECTED].id];
  if (!target || !target[slotKey]) return false;
  addToBag(target[slotKey], 1);
  target[slotKey] = null;
  refreshStats(SELECTED);
  markSave();
  return true;
}

/* ---------- auto-equipar ---------- */
// Pesos por atributo: personagens com FOR alta valorizam ataque; VIT defesa/vida;
// AGI crítica/agilidade. Assim o "melhor item" muda de acordo com o boneco.
function autoEquipWeights(ci) {
  const a = (typeof ATTR_BASE !== 'undefined' && ATTR_BASE[CHARS[ci].id]) || { for: 3, vit: 3, agi: 3 };
  return {
    atk: 2.6 + (a.for || 0) * 0.28,
    dmg: 2.3,
    crit: 1.15 + (a.agi || 0) * 0.1,
    cdr: 1.25,
    agi: 0.65 + (a.agi || 0) * 0.09,
    hp: 0.14 + (a.vit || 0) * 0.025,
    def: 0.85 + (a.vit || 0) * 0.11,
    leech: 0.75
  };
}
function autoEquipScore(item, ci) {
  if (!item || item.type !== 'equipment') return 0;
  const w = autoEquipWeights(ci), stats = item.stats || {};
  let score = 0;
  for (const key in w) score += (Number(stats[key]) || 0) * w[key];
  return score;
}
function autoEquipHasSignature(target, sig, ignoreKey) {
  for (const [key, item] of Object.entries(target)) {
    if (key !== ignoreKey && item && itemSignature(item) === sig) return true;
  }
  return false;
}
function autoEquipSlot(ci, target, slotKey, slotType) {
  const current = target[slotKey];
  const usableCurrent = current && canCharacterUseItem(ci, current);
  let best = null;
  let bestScore = usableCurrent ? autoEquipScore(current, ci) : 0;
  BAG.forEach((slot, idx) => {
    if (!slot || !slot.item || slot.item.type !== 'equipment' || slot.item.slot !== slotType) return;
    if (!canCharacterUseItem(ci, slot.item)) return;
    if (autoEquipHasSignature(target, itemSignature(slot.item), slotKey)) return;
    const score = autoEquipScore(slot.item, ci);
    if (score > bestScore + 0.001) { best = { idx, item: slot.item }; bestScore = score; }
  });
  if (!best) return 0;
  return equipBagItemFor(ci, best.idx, slotKey) ? 1 : 0;
}
function autoEquipRings(ci, target) {
  const keys = ['ring1', 'ring2'];
  const current = keys.map((key) => target[key] || null);
  const currentSigs = new Set(current.filter(Boolean).map(itemSignature));
  const pool = [];
  current.forEach((item) => { if (item) pool.push({ item, score: autoEquipScore(item, ci), source: 'equipped' }); });
  BAG.forEach((slot, idx) => {
    if (!slot || !slot.item || slot.item.type !== 'equipment' || slot.item.slot !== 'ring') return;
    const sig = itemSignature(slot.item);
    if (currentSigs.has(sig) || autoEquipHasSignature(target, sig, 'ring1')) return;
    pool.push({ idx, item: slot.item, score: autoEquipScore(slot.item, ci), source: 'bag' });
  });
  pool.push({ item: null, score: 0, source: 'empty' });
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i], b = pool[j];
      if (!a.item && !b.item) continue;
      if (a.item && b.item && itemSignature(a.item) === itemSignature(b.item)) continue;
      const score = a.score + b.score;
      if (score > bestScore + 0.001) { bestScore = score; best = [a, b]; }
    }
  }
  if (!best) return 0;
  const currentSig = current.filter(Boolean).map(itemSignature).sort().join('|');
  const nextSig = best.filter((entry) => entry.item).map((entry) => itemSignature(entry.item)).sort().join('|');
  if (currentSig === nextSig) return 0;
  const chosen = best.filter((entry) => entry.item);
  const chosenSigs = new Set(chosen.map((entry) => itemSignature(entry.item)));
  const bagBackup = BAG.map((slot) => slot ? { item: slot.item, qty: slot.qty } : null);
  // Retira uma unidade de cada anel escolhido e devolve os anéis substituídos.
  for (const entry of best) {
    if (entry.source !== 'bag') continue;
    const slot = BAG[entry.idx];
    if (!slot) continue;
    slot.qty -= 1;
    if (slot.qty <= 0) BAG[entry.idx] = null;
  }
  compactBag();
  for (const item of current) {
    if (!item || chosenSigs.has(itemSignature(item))) continue;
    if (!addToBag(item, 1)) { BAG = bagBackup; return 0; }
  }
  // Anel vindo de pilha também é copiado, pelo mesmo motivo do equipar manual.
  const equipRing = (entry) => {
    if (!entry) return null;
    return entry.source === 'bag' ? cloneGearItem(entry.item) : entry.item;
  };
  target.ring1 = equipRing(chosen[0]);
  target.ring2 = equipRing(chosen[1]);
  return chosen.filter((entry) => entry.source === 'bag').length;
}
function autoEquipCharacter(ci) {
  const ch = CHARS[ci];
  if (!ch) return { equipped: 0, ci, name: '' };
  const target = EQUIP[ch.id];
  if (!target) return { equipped: 0, ci, name: ch.name };
  let equipped = 0;
  for (const slot of EQUIP_SLOTS) {
    if (slot.type === 'ring') continue;
    equipped += autoEquipSlot(ci, target, slot.key, slot.type);
  }
  equipped += autoEquipRings(ci, target);
  if (equipped) { refreshStats(ci); markSave(); }
  return { equipped, ci, name: ch.name };
}
function autoEquipTeamCharacters() {
  const order = [];
  const add = (ci) => { if (Number.isInteger(ci) && ci >= 0 && ci < CHARS.length && !order.includes(ci)) order.push(ci); };
  // Só a equipe ativa recebe o auto-equipar em massa. Heróis fora da equipe
  // mantêm o equipamento que já têm, mesmo que estejam selecionados na ficha.
  if (typeof TEAM !== 'undefined') {
    if (TEAM.includes(SELECTED)) add(SELECTED);
    TEAM.forEach(add);
  }
  if (!order.length) add(SELECTED);
  let equipped = 0, characters = 0;
  for (const ci of order) {
    const result = autoEquipCharacter(ci);
    equipped += result.equipped;
    if (result.equipped) characters++;
  }
  return { equipped, characters };
}
// Depois de um drop: equipa os melhores itens da bolsa apenas na equipe ativa
// e marca no Registro de Drops quais dos itens que caíram foram para o corpo.
function autoEquipPendingLoot() {
  if (!PENDING_AUTO_EQUIP.length) return;
  const dropped = PENDING_AUTO_EQUIP.slice();
  PENDING_AUTO_EQUIP.length = 0;
  autoEquipTeamCharacters();
  for (const item of dropped) {
    let equipped = false;
    for (const ch of CHARS) {
      const eq = EQUIP[ch.id];
      if (!eq) continue;
      for (const k in eq) if (eq[k] === item) { equipped = true; break; }
      if (equipped) break;
    }
    if (!equipped) continue;
    for (const entry of LOOT_LOG) {
      if (entry.item === item && entry.status === 'bag') { entry.status = 'equipped'; break; }
    }
  }
  if (typeof renderLootChat === 'function') renderLootChat();
  if (typeof UI_PANEL !== 'undefined') {
    if (UI_PANEL === 'character' && typeof renderCharacter === 'function') renderCharacter();
    if (UI_PANEL === 'bag' && typeof renderBag === 'function') renderBag();
  }
  if (typeof renderQuickBag === 'function') renderQuickBag();
  if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
}
/* ---------- consumíveis ---------- */
// Efeito real de um consumível, sempre aplicado no pool da equipe.
// Devolve null quando o item não é consumível.
function consumableEffect(item) {
  if (!item) return null;
  if (item.type === 'potion') {
    // O Âmbar da Segunda Chama só é usado na tela de morte.
    if (item.potion === 'revive') return null;
    if (item.potion === 'health') return { heal: 0.35 };
    if (item.potion === 'essence') return { essence: 55 };
    return { heal: 0.5, essence: 60, buff: { kind: 'dmg', mul: 1.2, ticks: 900, label: 'DANO +20%' } };
  }
  if (item.type === 'food') {
    const def = foodDefinition(item);
    return def && def.fx ? { foodFx: def.fx } : null;
  }
  return null;
}
// Aplica o efeito no pool. Cura/essência valem para a equipe inteira; buffs de comida
// também, o que conserta o antigo comportamento de buffar só quem estava controlando.
function applyConsumable(item) {
  const ef = consumableEffect(item);
  if (!ef) return false;
  if (ef.heal) healFighter(P, Math.round(TEAM_HP_MAX * ef.heal));
  if (ef.essence) gainEssence(ef.essence);
  if (ef.buff) {
    const buffMeta = { name: itemName(item), icon: item.icon, label: ef.buff.label || '' };
    for (const f of allFighters()) giveFx(f, ef.buff.kind, ef.buff.mul, ef.buff.ticks, buffMeta);
  }
  if (ef.foodFx) {
    const foodMeta = { name: itemName(item), icon: item.icon, label: ef.foodFx.label || '' };
    for (const f of allFighters()) giveFoodFx(f, ef.foodFx.kind, ef.foodFx.mul, foodMeta);
  }
  if (typeof SFX !== 'undefined') SFX.potion();
  return true;
}
// Vale a pena gastar agora? Evita desperdício com a equipe cheia.
function consumableUseful(item) {
  const ef = consumableEffect(item);
  if (!ef) return false;
  if (ef.heal && TEAM_HP < TEAM_HP_MAX - 1) return true;
  if (ef.essence && TEAM_ESS < TEAM_ESS_MAX - 1) return true;
  return !!(ef.buff || ef.foodFx);
}
function useItemFromBag(idx) {
  const slot = BAG[idx];
  if (!slot) return false;
  const item = slot.item;
  if (item.type !== 'potion' && item.type !== 'food') return false;
  if (item.potion === 'revive') {
    if (typeof showToast === 'function') showToast('Segunda Chama', 'Use quando a equipe cair.', item.icon, item.rarity);
    return false;
  }
  if (item.type === 'potion') {
    const left = potionCooldownLeft();
    if (left > 0) {
      if (typeof showToast === 'function') showToast('Poção em recarga', `Aguarde ${(left / 1000).toFixed(1)}s para usar outra.`, item.icon, item.rarity);
      return false;
    }
  }
  // Consumíveis só valem durante uma jornada e quando realmente fazem efeito.
  if (typeof RUN_ACTIVE !== 'undefined' && !RUN_ACTIVE) {
    if (typeof showToast === 'function') showToast('Fora de combate', 'Inicie uma jornada para usar consumíveis.', 'bag');
    return false;
  }
  if (P.dead) {
    if (typeof showToast === 'function') showToast('Sem vida', 'Use o Âmbar da Segunda Chama ou tente novamente.', 'heart');
    return false;
  }
  if (!consumableUseful(item)) {
    if (typeof showToast === 'function') showToast('Sem efeito agora', 'Vida e essência já estão cheias.', item.icon, item.rarity);
    return false;
  }
  if (!applyConsumable(item)) return false;
  if (item.type === 'potion') startPotionCooldown();
  removeFromBag(idx, 1);
  if (typeof showToast === 'function') showToast(itemName(item), item.type === 'potion' ? 'Usado · recarga 5s' : 'Usado', item.icon, item.rarity || 'magic');
  return true;
}

/* ---------- consumo automático ---------- */
// Perfis de agressividade: quanto de vida perdida já justifica gastar um consumível.
const AUTO_USE_PROFILES = { conservador: 0.25, equilibrado: 0.40, agressivo: 0.55 };
let AUTO_USE_CD = 0;   // passos (60 = 1 s) até poder usar outro item
let AUTO_SCAN = 0;     // varre a bolsa a cada 15 passos, não a cada quadro
const POTION_CD_MS = 5000;
let POTION_READY_AT = 0;
function potionCooldownLeft() { return Math.max(0, POTION_READY_AT - performance.now()); }
function startPotionCooldown() { POTION_READY_AT = performance.now() + POTION_CD_MS; }
function autoConsumables() {
  const out = [];
  BAG.forEach((slot, idx) => {
    if (!slot) return;
    const it = slot.item;
    if (it.type !== 'potion' && it.type !== 'food') return;
    if (it.potion === 'revive') return;
    if (it.type === 'potion' && potionCooldownLeft() > 0) return;
    const ef = consumableEffect(it);
    if (ef) out.push({ idx, item: it, ef });
  });
  return out;
}
function foodBuffActive() {
  return allFighters().some((f) => f.foodFx && f.foodFx.wave === WAVE
    && (f.foodFx.dmg > 1 || f.foodFx.agi > 1 || f.foodFx.def < 1));
}
function usarConsumivelAuto(c) {
  if (c.item.type === 'potion' && potionCooldownLeft() > 0) return;
  applyConsumable(c.item);
  if (c.item.type === 'potion') startPotionCooldown();
  removeFromBag(c.idx, 1);
  AUTO_USE_CD = 150;   // 2,5 s entre usos automáticos
  if (typeof markSave === 'function') markSave();
  if (typeof showToast === 'function') showToast('Consumo automático', c.item.name, c.item.icon, c.item.rarity || 'common');
}
// Escolhe, entre os itens de cura, o menor que cobre o buraco. Se nenhum cobre,
// prefere a maior cura simples (poção) antes de gastar comida de buff.
function melhorCura(list, falta) {
  const curas = list.filter((c) => c.ef.heal > 0)
    .map((c) => ({ c, amount: TEAM_HP_MAX * c.ef.heal, buff: !!c.ef.foodFx }))
    .sort((a, b) => a.amount - b.amount);
  if (!curas.length) return null;
  const cobre = curas.find((x) => x.amount >= falta);
  if (cobre) return cobre.c;
  const simples = curas.filter((x) => !x.buff);
  if (simples.length) return simples[simples.length - 1].c;
  return curas[curas.length - 1].c;
}
function melhorEssencia(list, falta) {
  const itens = list.filter((c) => c.ef.essence > 0)
    .map((c) => ({ c, amount: c.ef.essence }))
    .sort((a, b) => a.amount - b.amount);
  if (!itens.length) return null;
  const cobre = itens.find((x) => x.amount >= falta);
  return (cobre || itens[itens.length - 1]).c;
}
// Prioridade: cura crítica → essência baixa → buff de comida no começo da onda/chefe.
function autoUseTick() {
  if (AUTO_USE_CD > 0) AUTO_USE_CD--;
  if (typeof OPTIONS === 'undefined' || !OPTIONS.autoUse) return;
  AUTO_SCAN = (AUTO_SCAN + 1) % 15;
  if (AUTO_SCAN) return;
  if (typeof RUN_ACTIVE === 'undefined' || !RUN_ACTIVE) return;
  if (typeof mode !== 'undefined' && mode !== 'game') return;
  if (typeof UI_PANEL !== 'undefined' && UI_PANEL) return;
  if (P.dead || TEAM_DOWN) return;
  if (AUTO_USE_CD > 0) return;

  const hpFrac = TEAM_HP_MAX > 0 ? TEAM_HP / TEAM_HP_MAX : 1;
  const esFrac = TEAM_ESS_MAX > 0 ? TEAM_ESS / TEAM_ESS_MAX : 1;
  const lim = AUTO_USE_PROFILES[OPTIONS.autoUseProfile] || 0.40;
  const list = autoConsumables();
  if (!list.length) return;

  // 1) Vida crítica
  if (hpFrac <= lim) {
    const c = melhorCura(list, TEAM_HP_MAX - TEAM_HP);
    if (c) { usarConsumivelAuto(c); return; }
  }
  // 2) Essência baixa e com habilidade pronta para gastar
  const temHabilidade = abilityList().some((ab) => !(P.cool[ab.tag] > 0));
  if (esFrac <= 0.30 && temHabilidade && TEAM_ESS < TEAM_ESS_MAX * 0.9) {
    const c = melhorEssencia(list, TEAM_ESS_MAX - TEAM_ESS);
    if (c) { usarConsumivelAuto(c); return; }
  }
  // 3) Buff de comida: início da onda ou chefe vivo, com a equipe saudável
  const chefeVivo = MONSTERS.some((m) => m.boss && !m.dead);
  const inicioDeOnda = spawnT < 200;
  if (hpFrac > 0.7 && !foodBuffActive() && (inicioDeOnda || chefeVivo)) {
    const buff = list.filter((c) => c.ef.foodFx && (!c.ef.heal || TEAM_HP > TEAM_HP_MAX * 0.6));
    if (buff.length) {
      buff.sort((a, b) => (b.ef.foodFx.mul || 0) - (a.ef.foodFx.mul || 0));
      usarConsumivelAuto(buff[0]);
    }
  }
}

/* ---------- loot ---------- */
// Tabela de butim por monstro, indexada pela chave do registro (MON_DB no index.html).
// Cada entrada tem um viés de item e uma chance de consumível, além do tier de raridade.
const MON_LOOT = {
  fungal_0: { tier: 1, bias: ['weapon', 'helm'], itemChance: 0.14, consumable: 0.30 },        // Mawcap
  fungal_1: { tier: 2, bias: ['weapon', 'gloves'], itemChance: 0.17, consumable: 0.30 },      // Bloodstalker
  fungal_2: { tier: 2, bias: ['helm', 'chest'], itemChance: 0.17, consumable: 0.28 },         // Deathcap
  fungal_3: { tier: 1, bias: ['accessory'], itemChance: 0.05, consumable: 0.65 },             // Lanterncap
  fungal_4: { tier: 3, bias: ['offhand', 'armor'], itemChance: 0.23, consumable: 0.30 },      // Ironcap
  fungal_5: { tier: 1, bias: ['accessory'], itemChance: 0.12, consumable: 0.45 },             // Blightbloat
  fungal_6: { tier: 3, bias: ['weapon', 'chest'], itemChance: 0.23, consumable: 0.26 },       // Thorncap
  fungal_7: { tier: 2, bias: ['accessory'], itemChance: 0.19, consumable: 0.25 },             // Ghostcap
  fungal_8: { tier: 2, bias: ['weapon', 'accessory'], itemChance: 0.19, consumable: 0.30 },   // Sporeshaman
  // Esqueletos: armadura e escudo; o campeão paga mais ouro.
  skeleton_white: { tier: 2, bias: ['armor', 'offhand'], itemChance: 0.20, consumable: 0.28 },
  skeleton_yellow: { tier: 3, bias: ['armor', 'weapon'], itemChance: 0.24, consumable: 0.26, goldMul: 1.4 },
  // Cripta e caverna: antes caíam no fallback tier 1 (loot pobre para todos).
  crypt_guard: { tier: 2, bias: ['armor', 'offhand'], itemChance: 0.18, consumable: 0.28 },
  crypt_sentinel: { tier: 3, bias: ['armor', 'weapon'], itemChance: 0.22, consumable: 0.26, goldMul: 1.2 },
  wandering_zombie: { tier: 1, bias: ['armor', 'accessory'], itemChance: 0.14, consumable: 0.30 },
  corpse_walker: { tier: 2, bias: ['weapon', 'boots'], itemChance: 0.17, consumable: 0.28 },
  goblin_scout: { tier: 1, bias: ['weapon', 'accessory'], itemChance: 0.13, consumable: 0.30, goldMul: 1.15 },
  cavern_spider: { tier: 1, bias: ['weapon', 'gloves'], itemChance: 0.14, consumable: 0.30 },
  stonehide_ogre: { tier: 4, bias: ['armor', 'weapon'], itemChance: 0.26, consumable: 0.26, goldMul: 1.5 },
  // Demônio: recompensa maior por ser voador e atacar à distância.
  demon: { tier: 3, bias: ['accessory', 'weapon'], itemChance: 0.24, consumable: 0.30, goldMul: 1.3 },
  // Floresta: presas e árvores antigas; o tier acompanha o tamanho do inimigo.
  sacred_boar: { tier: 2, bias: ['weapon', 'armor'], itemChance: 0.17, consumable: 0.30 },
  corrupted_boar: { tier: 2, bias: ['armor', 'accessory'], itemChance: 0.17, consumable: 0.30 },
  corrupted_wolf: { tier: 2, bias: ['weapon', 'boots'], itemChance: 0.18, consumable: 0.28, goldMul: 1.2 },
  sacred_bear: { tier: 3, bias: ['armor', 'offhand'], itemChance: 0.22, consumable: 0.28 },
  corrupted_bear: { tier: 3, bias: ['armor', 'weapon'], itemChance: 0.22, consumable: 0.28, goldMul: 1.25 },
  sacred_treant: { tier: 4, bias: ['armor', 'accessory'], itemChance: 0.26, consumable: 0.26, goldMul: 1.5 },
  fungal_horror: { tier: 4, bias: ['weapon', 'armor'], itemChance: 0.26, consumable: 0.26, goldMul: 1.6 }
};

function addLootLog(data) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const last = LOOT_LOG[0];
  // Pilhas iguais (materiais, poções) viram uma linha só em vez de inundar o registro.
  if (last && data.kind === 'item' && last.kind === 'item' && last.status === data.status && now - last.at < 2500
      && last.item && data.item && last.item.stackable && data.item.stackable && last.item.key === data.item.key) {
    last.qty = (last.qty || 1) + 1;
    last.at = now;
    if (typeof noteLootChatEntry === 'function') noteLootChatEntry(last.id);
    if (typeof updateLootChatIncremental === 'function') updateLootChatIncremental(last, true);
    return last;
  }
  const entry = Object.assign({ id: LOOT_LOG_ID++, at: now }, data);
  LOOT_LOG.unshift(entry);
  if (LOOT_LOG.length > 60) LOOT_LOG.length = 60;
  if (typeof noteLootChatEntry === 'function') noteLootChatEntry(entry.id);
  if (typeof updateLootChatIncremental === 'function') updateLootChatIncremental(entry, false);
  return entry;
}
function logGold(amount, opts = {}) {
  if (!(amount > 0)) return 0;
  if (!opts || !opts.skipMultiplier) {
    const meta = window.CasteloMeta;
    if (meta && typeof meta.goldMultiplier === 'function') {
      const mul = Number(meta.goldMultiplier());
      if (Number.isFinite(mul) && mul > 0) amount = Math.max(1, Math.round(amount * mul));
    }
  }
  GOLD += amount;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const last = LOOT_LOG[0];
  // Junta o ouro de abates próximos em uma única linha, em vez de inundar o registro.
  if (last && last.kind === 'gold' && now - last.at < 3500) {
    last.gold += amount;
    last.at = now;
    if (typeof noteLootChatEntry === 'function') noteLootChatEntry(last.id);
    if (typeof updateLootChatIncremental === 'function') updateLootChatIncremental(last, true);
  } else {
    addLootLog({ kind: 'gold', name: 'Ouro', icon: 'coin', rarity: 'common', gold: amount, status: 'gold' });
  }
  if (typeof SFX !== 'undefined') SFX.coin();
  markSave();
  return amount;
}
function spawnGroundLoot(x, kind, payload, dx = 0, opts = {}) {
  LOOT.push({
    id: LOOT_UID++,
    x: clamp(x + dx + randomInt(-5, 5), 20, W - 20),
    kind, item: payload && payload.item, gold: payload && payload.gold,
    t: 0, ttl: opts.ttl || 110, lost: !!opts.lost, logId: opts.logId || null,
    bob: Math.random() * Math.PI * 2
  });
}
function awardLootItem(item, kind, x, dx = 0) {
  if (!item) return null;
  const got = addToBag(item, 1);
  const entry = addLootLog({
    kind: 'item', item, name: item.name, icon: item.icon,
    rarity: item.rarity || 'common', qty: 1, status: got ? 'bag' : 'full'
  });
  if (got) {
    if (item.type === 'equipment') { BAG_NEW = true; PENDING_AUTO_EQUIP.push(item); }
    markSave();
  } else {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - BAG_FULL_WARN_AT > 2500) {
      BAG_FULL_WARN_AT = now;
      if (typeof showToast === 'function') showToast('Bolsa cheia', itemName(item) + ' foi perdido. Libere um espaço.', 'bag');
    }
  }
  spawnGroundLoot(x, kind, { item }, dx, { ttl: 110, lost: !got, logId: entry.id });
  if (typeof SFX !== 'undefined') SFX.item();
  return entry;
}
function randomFood(boss = false) {
  const pool = boss ? FOOD_DEFS.filter((f) => f.rarity !== 'common') : FOOD_DEFS.filter((f) => f.rarity !== 'rare');
  return makeFood(pick(pool.length ? pool : FOOD_DEFS).key);
}
function randomConsumableItem(boss = false) {
  if (Math.random() < (boss ? 0.55 : 0.62)) return randomFood(boss);
  const kind = Math.random() < 0.75 ? 'health' : (Math.random() < 0.7 ? 'essence' : 'elixir');
  return makePotion(kind);
}
// Equipamento é recompensa rara: a chance começa muito baixa e sobe devagar
// com o estágio. O nível do item acompanha a onda, então ele é básico para o momento.
// DROP_RATE_MULT dobra a generosidade dos drops normais (itens, materiais,
// consumíveis e ouro) em relação à tabela anterior.
const DROP_RATE_MULT = 2;
function normalItemChance(baseInfo, wave = WAVE) {
  const tierChance = (baseInfo && baseInfo.itemChance) || 0.14;
  return Math.min(0.02, 0.004 + wave * 0.0005 + tierChance * 0.015);
}
function dropLootFor(m) {
  const boss = !!m.boss;
  const ci = Number.isInteger(m.killer) ? m.killer : (P.ci !== undefined ? P.ci : CHARS.indexOf(CUR));
  const baseInfo = boss
    ? { tier: m.boss >= 2 ? 5 : 4 }
    : (MON_LOOT[m.key] || MON_LOOT[m.def && m.def.key] || { tier: 1, bias: ['weapon', 'armor'], itemChance: 0.14, consumable: 0.3 });
  const level = Math.max(1, WAVE + (boss ? 4 : 0));
  const exclude = new Set();

  if (boss) {
    // Tesouro do chefe: entra direto na bolsa e no registro; fica 2 s no cenário como feedback.
    logGold(120 + WAVE * 22 + (m.boss >= 2 ? 90 : 0));
    awardLootItem(makePotion(Math.random() < 0.7 ? 'health' : 'elixir'), 'potion', m.x, -14);
    awardLootItem(randomFood(true), 'potion', m.x, -2);
    const biasA = m.boss >= 2 ? ['accessory', 'weapon'] : ['weapon', 'armor', 'offhand'];
    const biasB = m.boss >= 2 ? ['accessory', 'armor'] : ['weapon', 'armor', 'accessory'];
    const first = makeLootItem(ci, level, biasA, { tier: baseInfo.tier, boss: true, minRarity: 'rare', exclude });
    awardLootItem(first, 'item', m.x, 10);
    const second = makeLootItem(ci, level, biasB, { tier: baseInfo.tier, boss: true, minRarity: 'magic', exclude });
    awardLootItem(second, 'item', m.x, 22);
    const thirdChance = m.boss >= 2 ? 0.55 : 0.35;
    if (Math.random() < thirdChance) {
      const third = makeLootItem(ci, level, ['weapon', 'armor', 'accessory', 'offhand'], { tier: baseInfo.tier, boss: true, minRarity: 'legendary', exclude });
      awardLootItem(third, 'item', m.x, 34);
    }
    if (!first && !second) awardLootItem(randomFood(true), 'potion', m.x, 46);
    autoEquipPendingLoot();
    return;
  }

  logGold(Math.round((randomInt(3, 8) + WAVE * 2) * (baseInfo.goldMul || 1) * DROP_RATE_MULT));
  // No máximo um item extra por abate, com chance menor: o registro substitui a enxurrada de loot no chão.
  // Cartas de sorte multiplicam apenas a chance de equipamento, com teto de 6%.
  const dropMul = typeof cardDropMul === 'function' ? cardDropMul() : 1;
  const metaDrop = (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.dropMultiplier === 'function') ? Number(window.CasteloMeta.dropMultiplier()) || 1 : 1;
  const itemChance = Math.min(0.06, normalItemChance(baseInfo, WAVE) * DROP_RATE_MULT * dropMul * metaDrop);
  const materialChance = 0.018 * DROP_RATE_MULT;
  const consumableChance = Math.min(0.22, (baseInfo.consumable || 0.3) * 0.32 * DROP_RATE_MULT);
  const roll = Math.random();
  if (roll < itemChance) {
    const item = makeLootItem(ci, level, baseInfo.bias, { tier: baseInfo.tier, boss: false, exclude });
    if (item) awardLootItem(item, 'item', m.x, 22);
    else awardLootItem(randomConsumableItem(false), 'potion', m.x, 22);
  } else if (roll < itemChance + materialChance) {
    awardLootItem(makeMaterial(pick(['bone', 'gem', 'ore', 'herb', 'essence'])), 'potion', m.x, 12);
  } else if (roll < itemChance + materialChance + consumableChance) {
    awardLootItem(randomConsumableItem(false), 'potion', m.x, 12);
  }
  autoEquipPendingLoot();
}
function updateLoot() {
  for (const l of LOOT) {
    l.t++;
    if (l.t >= l.ttl) l.dead = true;
  }
  if (LOOT.some((l) => l.dead)) LOOT = LOOT.filter((l) => !l.dead);
}
function drawLoot() {
  const colors = { common: '#cfc6b6', magic: '#6f9bff', rare: '#ffd75e', legendary: '#ff8a3c', mythic: '#d18cff' };
  for (const l of LOOT) {
    // O loot já entra na bolsa na hora; o brilho no chão é só feedback e some em < 2 s.
    const fade = Math.max(0, Math.min(1, (l.ttl - l.t) / 18));
    if (fade <= 0) continue;
    const bob = Math.sin((l.t + l.bob * 10) / 18) * 2;
    const item = l.item;
    const rarity = item ? item.rarity : 'common';
    const col = l.lost ? '#8a7f76' : (l.kind === 'gold' ? '#ffd75e' : colors[rarity] || '#cfc6b6');
    const x = Math.round(l.x);
    const baseY = GROUND - 2;
    const topY = baseY - 44;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createLinearGradient(0, topY, 0, baseY);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.62, col + '33');
    gr.addColorStop(0.88, col + '88');
    gr.addColorStop(1, col + 'cc');
    ctx.fillStyle = gr;
    ctx.fillRect(x - 6, topY, 12, baseY - topY);
    ctx.beginPath();
    ctx.ellipse(x, baseY - 1, 8, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = col + '33';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    R(ctx, x - 6, baseY, 12, 1, 'rgba(0,0,0,0.4)');
    const icon = l.kind === 'gold' ? iconImage('coin') : (item ? iconImage(item.icon) : iconImage('rune'));
    const iy = baseY - 18 + bob;
    if (icon.complete && icon.naturalWidth) {
      const smoothIcon = item && /icons\/(potions|accessories|relics)\//.test(item.icon);
      const smoothBefore = ctx.imageSmoothingEnabled;
      if (smoothIcon) ctx.imageSmoothingEnabled = true;
      ctx.drawImage(icon, x - 10, iy, 20, 20);
      if (smoothIcon) ctx.imageSmoothingEnabled = smoothBefore;
    } else R(ctx, x - 6, iy + 3, 12, 12, col);
    ctx.restore();
  }
}
function lootClick(worldX, worldY) {
  for (const l of LOOT) {
    if (Math.abs(l.x - worldX) < 13 && Math.abs((GROUND - 14) - worldY) < 22) {
      if (l.logId && typeof openLootLogEntry === 'function') return openLootLogEntry(l.logId);
      return false;
    }
  }
  return false;
}

/* ---------- progressão ---------- */
function onWaveComplete(wave) {
  const credited = logGold(25 + wave * 8) || (25 + wave * 8);
  const reward = makePotion('health');
  const gotPotion = addToBag(reward, 1);
  addLootLog({ kind: 'item', item: reward, name: reward.name, icon: reward.icon, rarity: reward.rarity, qty: 1, status: gotPotion ? 'bag' : 'full' });
  if (typeof showToast === 'function') showToast('Estágio ' + wave + ' concluído', '+' + credited + ' ouro' + (gotPotion ? ' · poção de vida' : ' · bolsa cheia'), 'coin');
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.onStageReward === 'function') {
    try { window.CasteloMeta.onStageReward(wave, credited); } catch (e) { /* meta opcional */ }
  }
  markSave();
  // A escolha abre somente quando o intervalo de 5 s entre ondas terminar.
  if (typeof queueCardPick === 'function') queueCardPick(wave);
  else if (typeof openCardPick === 'function') openCardPick(wave);
}
function onLevelUp(ci) {
  markSave();
  if (typeof SFX !== 'undefined') SFX.levelUp();
  if (typeof showToast === 'function') showToast('Nível ' + LEVELS[ci].lvl + ' alcançado', CHARS[ci].name + ' · +1 ponto de habilidade', 'star');
}

/* ---------- inicialização dos itens ---------- */
initItems();
