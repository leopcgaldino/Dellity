'use strict';

/* =========================================================================
   CARTAS DE ONDA
   Ao vencer uma onda, três cartas aparecem viradas para baixo (verso único).
   O jogador escolhe uma: só ela é revelada, com a animação de virada do
   Card Maker (24 quadros, cards/flip/<carta>.webp). As outras duas nunca
   têm o sprite carregado, então a arte delas não aparece na rede nem na tela.
   Positivas: efeitos temporários ou cura. Medianas: itens de raridade
   aleatória. Negativas: penalidades temporárias ou perda de vida.
   O sorteio usa um baralho embaralhado e bloqueia as últimas escolhas para
   não repetir a mesma carta em rodadas seguidas.
   ========================================================================= */

// Verso único (frame 0 do sprite, sem arte de frente). Gerado pelo Card Maker.
const CARD_VERSO_IMG = 'cards/flip/verso.webp';
// Sprite da virada: 24 quadros em grade de 8 colunas × 3 linhas, 1,1 s (FLIP_SECONDS do Card Maker)
const CARD_FLIP_FRAMES = 24, CARD_FLIP_COLS = 8, CARD_FLIP_ROWS = 3, CARD_FLIP_MS = 1100;

// fx.type: 'mul' (multiplicador temporário), 'heal' (cura instantânea),
// 'hurt' (perda instantânea, nunca mata a equipe), 'item' (itens aleatórios).
// Para 'mul': kind = dmg | def | agi. Em def, mul < 1 é bom (sofre menos dano).
const CARD_DEFS = [
  // ----- positivas -----
  { id: 'amanhecer',       cat: 'pos', img: 'cards/pos_01_amanhecer.png',      name: 'Amanhecer',       desc: 'Dano da equipe +15%',         fx: { type: 'mul', kind: 'dmg', mul: 1.15, waves: 2 } },
  { id: 'bau_tesouro',     cat: 'pos', img: 'cards/pos_02_bau_tesouro.png',    name: 'Baú de Tesouro',  desc: 'Restaura 20% da vida',        fx: { type: 'heal', frac: 0.20 } },
  { id: 'coracao_alado',   cat: 'pos', img: 'cards/pos_03_coracao_alado.png',  name: 'Coração Alado',   desc: 'Sofre 20% menos dano',        fx: { type: 'mul', kind: 'def', mul: 0.80, waves: 2 } },
  { id: 'trevo',           cat: 'pos', img: 'cards/pos_04_trevo.png',          name: 'Trevo da Sorte',  desc: 'Agilidade da equipe +20%',    fx: { type: 'mul', kind: 'agi', mul: 1.20, waves: 2 } },
  { id: 'trofeu',          cat: 'pos', img: 'cards/pos_05_trofeu.png',         name: 'Troféu Dourado',  desc: 'Dano da equipe +25%',         fx: { type: 'mul', kind: 'dmg', mul: 1.25, waves: 1 } },
  { id: 'fenix',           cat: 'pos', img: 'cards/pos_06_fenix.png',          name: 'Fênix',           desc: 'Restaura 40% da vida',        fx: { type: 'heal', frac: 0.40 } },
  { id: 'cornucopia',      cat: 'pos', img: 'cards/pos_07_cornucopia.png',     name: 'Cornucópia',      desc: 'Sofre 15% menos dano',        fx: { type: 'mul', kind: 'def', mul: 0.85, waves: 2 } },
  { id: 'fonte',           cat: 'pos', img: 'cards/pos_08_fonte.png',          name: 'Fonte Mágica',    desc: 'Restaura 25% da vida',        fx: { type: 'heal', frac: 0.25 } },
  { id: 'estrela_cadente', cat: 'pos', img: 'cards/pos_09_estrela_cadente.png', name: 'Estrela Cadente', desc: 'Agilidade da equipe +30%',   fx: { type: 'mul', kind: 'agi', mul: 1.30, waves: 1 } },
  { id: 'flor_dourada',    cat: 'pos', img: 'cards/pos_10_flor_dourada.png',   name: 'Flor Dourada',    desc: 'Dano da equipe +10%',         fx: { type: 'mul', kind: 'dmg', mul: 1.10, waves: 3 } },

  // ----- medianas (itens de raridade aleatória) -----
  { id: 'balanca',     cat: 'med', img: 'cards/med_01_balanca.png',     name: 'Balança',      desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'ampulheta',   cat: 'med', img: 'cards/med_02_ampulheta.png',   name: 'Ampulheta',    desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'bussola',     cat: 'med', img: 'cards/med_03_bussola.png',     name: 'Bússola',      desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'rota_antiga', cat: 'med', img: 'cards/med_04_rota_antiga.png', name: 'Rota Antiga',  desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'fogueira',    cat: 'med', img: 'cards/med_05_fogueira.png',    name: 'Fogueira',     desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'chave',       cat: 'med', img: 'cards/med_06_chave.png',       name: 'Chave',        desc: 'Recebe 2 itens aleatórios', fx: { type: 'item', count: 2 } },
  { id: 'livro_pena',  cat: 'med', img: 'cards/med_07_livro_pena.png',  name: 'Livro e Pena', desc: 'Recebe 2 itens aleatórios', fx: { type: 'item', count: 2 } },
  { id: 'poco',        cat: 'med', img: 'cards/med_08_poco.png',        name: 'Poço',         desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'moinho',      cat: 'med', img: 'cards/med_09_moinho.png',      name: 'Moinho',       desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },
  { id: 'arvore',      cat: 'med', img: 'cards/med_10_arvore.png',      name: 'Árvore',       desc: 'Recebe 1 item aleatório',   fx: { type: 'item', count: 1 } },

  // ----- negativas (penalidades) -----
  { id: 'ceifador',  cat: 'neg', img: 'cards/neg_01_ceifador.png',         name: 'Ceifador',          desc: 'Dano da equipe -20%',      fx: { type: 'mul', kind: 'dmg', mul: 0.80, waves: 2 } },
  { id: 'caveira',   cat: 'neg', img: 'cards/neg_02_caveira_espinhos.png', name: 'Caveira Espinhosa', desc: 'Sofre 30% mais dano',      fx: { type: 'mul', kind: 'def', mul: 1.30, waves: 2 } },
  { id: 'fenda',     cat: 'neg', img: 'cards/neg_03_fenda_sombria.png',    name: 'Fenda Sombria',     desc: 'Agilidade da equipe -25%', fx: { type: 'mul', kind: 'agi', mul: 0.75, waves: 2 } },
  { id: 'altar',     cat: 'neg', img: 'cards/neg_04_altar_sangrento.png',  name: 'Altar Sangrento',   desc: 'Perde 20% da vida',        fx: { type: 'hurt', frac: 0.20 } },
  { id: 'medico_peste', cat: 'neg', img: 'cards/neg_05_medico_peste.png',  name: 'Médico da Peste',   desc: 'Perde 15% da vida',        fx: { type: 'hurt', frac: 0.15 } },
  { id: 'forca',     cat: 'neg', img: 'cards/neg_06_forca.png',            name: 'Forca',             desc: 'Dano da equipe -15%',      fx: { type: 'mul', kind: 'dmg', mul: 0.85, waves: 1 } },
  { id: 'portao',    cat: 'neg', img: 'cards/neg_07_portao_ferro.png',     name: 'Portão de Ferro',   desc: 'Agilidade da equipe -30%', fx: { type: 'mul', kind: 'agi', mul: 0.70, waves: 1 } },
  { id: 'coroa',     cat: 'neg', img: 'cards/neg_08_coroa_espinhos.png',   name: 'Coroa de Espinhos', desc: 'Sofre 40% mais dano',      fx: { type: 'mul', kind: 'def', mul: 1.40, waves: 1 } },
  { id: 'olho',      cat: 'neg', img: 'cards/neg_09_olho_devorador.png',   name: 'Olho Devorador',    desc: 'Dano da equipe -10%',      fx: { type: 'mul', kind: 'dmg', mul: 0.90, waves: 2 } },
  { id: 'cidade',    cat: 'neg', img: 'cards/neg_10_cidade_chamas.png',    name: 'Cidade em Chamas',  desc: 'Perde 30% da vida',        fx: { type: 'hurt', frac: 0.30 } },
];

// Estado da escolha aberta e dos efeitos temporários ativos
let CARD_PICK = null;   // { wave, options, chosen, el, busy }
let CARD_FX = [];       // { id, name, img, cat, desc, kind, mul, waves }
let CARD_PENDING_WAVE = 0;   // onda vencida aguardando o fim do intervalo de 5 s

// Baralho rotativo: todas as cartas são sorteadas antes de repetirem. As últimas
// escolhas ficam bloqueadas por algumas rodadas para nunca virem em sequência.
const CARD_RECENT_LIMIT = 3;
let CARD_DECK = [];
let CARD_RECENT = [];

const cardPickOpen = () => !!CARD_PICK;

// Agenda a escolha para depois do intervalo entre ondas. O efeito só entra
// depois que as cartas antigas foram descontadas no começo da nova onda.
function queueCardPick(wave) {
  if (wave > 0) CARD_PENDING_WAVE = wave;
}
function openQueuedCardPick() {
  if (CARD_PICK || !CARD_PENDING_WAVE) return false;
  const wave = CARD_PENDING_WAVE;
  CARD_PENDING_WAVE = 0;
  openCardPick(wave);
  return true;
}

// Multiplicador de um atributo somando todos os efeitos de cartas ativos
function cardMul(kind) {
  let m = 1;
  for (const e of CARD_FX) if (e.kind === kind) m *= e.mul;
  return m;
}

function shuffleCardDeck() {
  CARD_DECK = CARD_DEFS.slice();
  for (let i = CARD_DECK.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [CARD_DECK[i], CARD_DECK[j]] = [CARD_DECK[j], CARD_DECK[i]];
  }
}

function rememberCardPick(id) {
  CARD_RECENT.push(id);
  while (CARD_RECENT.length > CARD_RECENT_LIMIT) CARD_RECENT.shift();
}

function pickCards(n) {
  const out = [];
  const blocked = new Set(CARD_RECENT);
  // Evita travar quando o baralho acaba e as cartas recentes estão bloqueadas.
  for (let guard = 0; guard < 500 && out.length < n; guard++) {
    if (!CARD_DECK.length) shuffleCardDeck();
    let idx = CARD_DECK.findIndex((d) => !blocked.has(d.id) && !out.some((o) => o.id === d.id));
    if (idx < 0) {
      // Libera a carta mais antiga do histórico e tenta novamente.
      if (blocked.size) { blocked.delete(CARD_RECENT.find((id) => blocked.has(id))); continue; }
      idx = CARD_DECK.findIndex((d) => !out.some((o) => o.id === d.id));
      if (idx < 0) break;
    }
    out.push(CARD_DECK.splice(idx, 1)[0]);
  }
  return out;
}

// Sprite de virada da carta: mesmo nome do arquivo de frente, na pasta flip/ em WebP
const cardFlipSrc = (def) => def.img.replace('cards/', 'cards/flip/').replace(/\.png$/, '.webp');

// Recorte da moldura real em cada PNG de frente: [x, y, largura, altura, larguraImg, alturaImg].
// Remove a margem externa colorida/assimétrica que o Card Maker deixa em algumas artes.
const CARD_FRAME = {
  'cards/med_01_balanca.png': [18, 16, 220, 310, 238, 331],
  'cards/med_02_ampulheta.png': [10, 16, 224, 310, 236, 331],
  'cards/med_03_bussola.png': [7, 16, 224, 310, 238, 331],
  'cards/med_04_rota_antiga.png': [1, 16, 224, 310, 235, 331],
  'cards/med_05_fogueira.png': [0, 10, 221, 320, 238, 331],
  'cards/med_06_chave.png': [18, 2, 220, 310, 238, 331],
  'cards/med_07_livro_pena.png': [10, 2, 224, 310, 236, 331],
  'cards/med_08_poco.png': [7, 2, 224, 310, 238, 331],
  'cards/med_09_moinho.png': [1, 2, 224, 310, 235, 331],
  'cards/med_10_arvore.png': [0, 2, 219, 310, 238, 331],
  'cards/pos_01_amanhecer.png': [4, 4, 228, 321, 238, 331],
  'cards/pos_02_bau_tesouro.png': [2, 4, 228, 321, 236, 331],
  'cards/pos_03_coracao_alado.png': [5, 3, 228, 322, 238, 331],
  'cards/pos_04_trevo.png': [5, 4, 228, 321, 235, 331],
  'cards/pos_05_trofeu.png': [5, 4, 228, 321, 238, 331],
  'cards/pos_06_fenix.png': [4, 4, 228, 321, 238, 331],
  'cards/pos_07_cornucopia.png': [2, 4, 228, 321, 236, 331],
  'cards/pos_08_fonte.png': [5, 4, 228, 321, 238, 331],
  'cards/pos_09_estrela_cadente.png': [5, 4, 228, 321, 235, 331],
  'cards/pos_10_flor_dourada.png': [5, 4, 228, 321, 238, 331]
};

function applyCardFrame(el, def) {
  const f = CARD_FRAME[def && def.img];
  if (!f) return;
  const [x, y, w, h, W, H] = f;
  const sizeX = (W / w) * 100;
  const sizeY = (H / h) * 100;
  const posX = W > w ? (x / (W - w)) * 100 : 0;
  const posY = H > h ? (y / (H - h)) * 100 : 0;
  el.style.backgroundSize = `${sizeX.toFixed(3)}% ${sizeY.toFixed(3)}%`;
  el.style.backgroundPosition = `${posX.toFixed(3)}% ${posY.toFixed(3)}%`;
}

function cardFrameStyle(frame) {
  if (!frame) return '';
  const [x, y, w, h, W, H] = frame;
  const sizeX = (W / w) * 100;
  const sizeY = (H / h) * 100;
  const posX = W > w ? (x / (W - w)) * 100 : 0;
  const posY = H > h ? (y / (H - h)) * 100 : 0;
  return `background-size:${sizeX.toFixed(3)}% ${sizeY.toFixed(3)}%;background-position:${posX.toFixed(3)}% ${posY.toFixed(3)}%;`;
}

function cardLabelHtml(def) {
  return `<span class="cp-name">${def.name}</span><span class="cp-desc">${def.desc}</span>`;
}

function openCardPick(wave) {
  if (CARD_PICK) return;
  const options = pickCards(3);
  const el = document.createElement('div');
  el.id = 'card-pick';
  el.className = 'card-pick';
  // Nenhuma arte de frente é colocada no DOM aqui: só o verso de cada carta.
  el.innerHTML = `
    <div class="cp-panel" role="dialog" aria-modal="true" aria-label="Escolha uma carta">
      <div class="cp-kicker">ONDA ${wave} VENCIDA</div>
      <div class="cp-title">Escolha uma carta</div>
      <div class="cp-row">
        ${options.map((_, i) => `
          <button type="button" class="cp-card" data-idx="${i}" aria-label="Carta ${i + 1}, virada para baixo">
            <span class="cp-flip" style="background-image:url('${CARD_VERSO_IMG}')"></span>
            <span class="cp-front"></span>
            <span class="cp-label"></span>
          </button>`).join('')}
      </div>
      <div class="cp-result" aria-live="polite">Toque em uma carta. As demais continuam viradas.</div>
      <button type="button" class="btn small primary cp-continue" disabled>CONTINUAR</button>
    </div>`;
  document.body.appendChild(el);
  CARD_PICK = { wave, options, chosen: -1, el, busy: false };
  el.querySelectorAll('.cp-card').forEach((btn) => btn.addEventListener('click', () => chooseCard(+btn.dataset.idx)));
  el.querySelector('.cp-continue').addEventListener('click', closeCardPick);
}

// Só a carta escolhida é virada. As outras duas continuam com o verso e sem sprite carregado.
function chooseCard(i) {
  if (!CARD_PICK || CARD_PICK.chosen >= 0) return;
  const def = CARD_PICK.options[i];
  CARD_PICK.chosen = i;
  rememberCardPick(def.id);   // a escolha não volta nas próximas rodadas
  const cards = CARD_PICK.el.querySelectorAll('.cp-card');
  const btn = cards[i];
  // A arte da frente já entra recortada na moldura real da carta.
  const front = btn.querySelector('.cp-front');
  if (front) {
    front.style.backgroundImage = `url('${def.img}')`;
    applyCardFrame(front, def);
  }
  cards.forEach((b, k) => {
    b.disabled = true;
    if (k !== i) b.classList.add('is-dim');
  });
  btn.setAttribute('aria-label', `${def.name}: ${def.desc}`);
  CARD_PICK.el.querySelector('.cp-result').textContent = 'Virando...';
  playCardFlip(btn, def, () => {
    btn.querySelector('.cp-label').innerHTML = cardLabelHtml(def);
    btn.classList.add('is-revealed');
    CARD_PICK.el.querySelector('.cp-result').textContent = applyCardEffect(def, CARD_PICK.wave);
    CARD_PICK.el.querySelector('.cp-continue').disabled = false;
  });
}

// Toca os 24 quadros do sprite do Card Maker. O quadro 0 é o verso, igual ao estado inicial.
// A arte de frente só entra no DOM/na rede depois que a escolha é feita.
function playCardFlip(btn, def, onDone) {
  const flip = btn.querySelector('.cp-flip');
  const src = cardFlipSrc(def);
  const im = new Image();
  const begin = () => {
    flip.style.backgroundImage = `url('${src}')`;
    flip.classList.add('is-sprite');
    const t0 = performance.now();
    const step = (now) => {
      const f = Math.min(CARD_FLIP_FRAMES - 1, Math.floor((now - t0) / (CARD_FLIP_MS / CARD_FLIP_FRAMES)));
      flip.style.backgroundPosition = `${((f % CARD_FLIP_COLS) / (CARD_FLIP_COLS - 1)) * 100}% ${(Math.floor(f / CARD_FLIP_COLS) / (CARD_FLIP_ROWS - 1)) * 100}%`;
      if (f < CARD_FLIP_FRAMES - 1) requestAnimationFrame(step);
      else onDone();
    };
    requestAnimationFrame(step);
  };
  im.onload = begin;
  im.onerror = () => { onDone(); };   // sem sprite: revela direto, sem travar a escolha
  im.src = src;
}

// Aplica o efeito da carta escolhida e devolve o texto de resultado
function applyCardEffect(def, wave) {
  const fx = def.fx;
  if (fx.type === 'mul') {
    addCardFx(def);
    return `${def.desc} por ${fx.waves} ${fx.waves > 1 ? 'ondas' : 'onda'}.`;
  }
  if (fx.type === 'heal') {
    const antes = TEAM_HP;
    healPool(Math.round(TEAM_HP_MAX * fx.frac));
    return `A equipe recuperou ${Math.round(TEAM_HP - antes)} de vida.`;
  }
  if (fx.type === 'hurt') {
    // Nunca derruba a equipe: a penalidade deixa pelo menos 1 de vida
    const amount = Math.min(Math.max(0, TEAM_HP - 1), Math.round(TEAM_HP_MAX * fx.frac));
    const dealt = damagePool(amount);
    return `A equipe perdeu ${Math.round(dealt)} de vida.`;
  }
  if (fx.type === 'item') {
    const got = [];
    for (let k = 0; k < fx.count; k++) {
      const base = BASES[Math.floor(Math.random() * BASES.length)];
      const item = makeItem(base, rollRarityFor(1, wave), wave);
      if (addToBag(item)) got.push(item);
    }
    if (!got.length) return 'A bolsa está cheia: nenhum item coube.';
    return 'Recebeu: ' + got.map((it) => `${it.name} (${RARITY_LABEL[it.rarity] || 'Comum'})`).join(', ') + '.';
  }
  return '';
}

function addCardFx(def) {
  const fx = def.fx;
  const ativo = CARD_FX.find((e) => e.id === def.id);
  // Mesma carta de novo: renova a duração em vez de empilhar
  if (ativo) { ativo.waves = Math.max(ativo.waves, fx.waves); renderCardHud(); return; }
  CARD_FX.push({ id: def.id, name: def.name, img: def.img, frame: CARD_FRAME[def.img] || null, cat: def.cat, desc: def.desc, kind: fx.kind, mul: fx.mul, waves: fx.waves });
  renderCardHud();
}

function closeCardPick() {
  if (!CARD_PICK || CARD_PICK.chosen < 0) return;
  CARD_PICK.el.remove();
  CARD_PICK = null;
  renderCardHud();
}

// Chamado no início de cada onda: encurta os efeitos e tira da lista os que acabaram
function onCardWaveStart() {
  const perdidos = [];
  CARD_FX = CARD_FX.filter((e) => {
    e.waves -= 1;
    if (e.waves <= 0) { perdidos.push(e.name); return false; }
    return true;
  });
  renderCardHud();
  for (const nome of perdidos) cardLostNotice(nome);
}

function resetCardRun() {
  CARD_FX = [];
  CARD_DECK = [];
  CARD_RECENT = [];
  CARD_PENDING_WAVE = 0;
  if (CARD_PICK) { CARD_PICK.el.remove(); CARD_PICK = null; }
  renderCardHud();
}

/* ---------- HUD superior: efeitos ativos ---------- */
function cardHudEl() {
  let hud = document.getElementById('card-hud');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'card-hud';
    hud.className = 'card-hud hidden';
    hud.setAttribute('aria-live', 'polite');
    // Fica ancorado logo acima do registro de drops.
    const loot = document.getElementById('loot-chat');
    if (loot) loot.appendChild(hud); else document.body.appendChild(hud);
  }
  return hud;
}

function renderCardHud() {
  const hud = cardHudEl();
  // Mantém os avisos de perda que ainda estão na tela
  const avisos = Array.from(hud.querySelectorAll('.card-lost'));
  const visivel = mode === 'game' && (CARD_FX.length > 0 || avisos.length > 0);
  hud.classList.toggle('hidden', !visivel);
  hud.innerHTML = '';
  for (const e of CARD_FX) {
    const chip = document.createElement('div');
    chip.className = `card-chip ${e.cat}`;
    chip.innerHTML = `<span class="card-chip-img" style="background-image:url('${e.img}');${cardFrameStyle(e.frame)}"></span>
      <span class="card-chip-txt"><b>${e.name}</b><i>${e.desc} · ${e.waves} ${e.waves > 1 ? 'ondas' : 'onda'}</i></span>`;
    hud.appendChild(chip);
  }
  for (const a of avisos) hud.appendChild(a);
}

function cardLostNotice(nome) {
  const hud = cardHudEl();
  hud.classList.remove('hidden');
  const el = document.createElement('div');
  el.className = 'card-lost';
  el.textContent = `Efeito encerrado: ${nome}`;
  // Vários efeitos podem acabar na mesma virada: empilha os avisos.
  const stack = hud.querySelectorAll('.card-lost:not(.out)').length;
  el.style.bottom = `calc(100% + ${4 + stack * 25}px)`;
  hud.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => { el.remove(); renderCardHud(); }, 2800);
}
