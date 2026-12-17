'use strict';

/* =========================================================================
   CARTAS DE ESTÁGIO
   Ao concluir um estágio, três cartas aparecem viradas para baixo (verso único).
   O jogador escolhe uma: só ela é revelada, com a animação de virada do
   Card Maker (24 quadros, cards/flip/<carta>.webp). As outras duas nunca
   têm o sprite carregado, então a arte delas não aparece na rede nem na tela.
   São 15 cartas únicas, cinco por categoria:
   positivas (bônus, cura ou ouro), medianas (itens e utilidades) e
   negativas (penalidades, perda de vida ou de essência). Cada carta tem uma
   habilidade própria; o baralho embaralhado bloqueia as últimas escolhas para
   não repetir a mesma carta em rodadas seguidas.
   ========================================================================= */

// Verso único (frame 0 do sprite, sem arte de frente). Gerado pelo Card Maker.
const CARD_VERSO_IMG = 'cards/flip/verso.webp';
// Baixa o verso junto com o jogo: sem isso o primeiro painel abre vazio até a
// imagem chegar, e o jogo fica pausado esperando um clique numa carta invisível.
const CARD_VERSO_PRELOAD = new Image();
CARD_VERSO_PRELOAD.src = CARD_VERSO_IMG;
// Sprite da virada: 24 quadros em grade de 8 colunas × 3 linhas, 1,1 s (FLIP_SECONDS do Card Maker)
const CARD_FLIP_FRAMES = 24, CARD_FLIP_COLS = 8, CARD_FLIP_ROWS = 3, CARD_FLIP_MS = 1100;

// fx.type: 'mul' (buff/debuff temporário), 'regen' (cura por onda),
// 'essenceRegen' (essência por onda), 'drop' (sorte de equipamento),
// 'heal' (cura imediata), 'restore' (vida + essência), 'hurt' (perda imediata,
// nunca mata a equipe), 'gold', 'essence', 'cooldown', 'skill' e 'item'.
// Para 'mul': kind = dmg | def | agi. Em def, mul < 1 é bom (sofre menos dano).
// 'weight' reduz a frequência de cartas muito impactantes sem removê-las.
const CARD_DEFS = [
  // ----- positivas (7) -----
  { id: 'amanhecer',     cat: 'pos', img: 'cards/pos_01_amanhecer.png',     name: 'Amanhecer',      desc: 'Dano da equipe +20%',          fx: { type: 'mul', kind: 'dmg', mul: 1.20, waves: 2 } },
  { id: 'coracao_alado', cat: 'pos', img: 'cards/pos_03_coracao_alado.png', name: 'Coração Alado',  desc: 'Sofre 20% menos dano',         fx: { type: 'mul', kind: 'def', mul: 0.80, waves: 2 } },
  { id: 'trevo',         cat: 'pos', img: 'cards/pos_04_trevo.png',         name: 'Trevo da Sorte', desc: 'Agilidade da equipe +25%',     fx: { type: 'mul', kind: 'agi', mul: 1.25, waves: 2 } },
  { id: 'fenix',         cat: 'pos', img: 'cards/pos_06_fenix.png',         name: 'Fênix',          desc: 'Restaura 35% da vida',         fx: { type: 'heal', frac: 0.35 } },
  { id: 'trofeu',        cat: 'pos', img: 'cards/pos_05_trofeu.png',        name: 'Troféu Dourado', desc: 'Ganha 300 de ouro',            fx: { type: 'gold', amount: 300 } },
  { id: 'bau',           cat: 'pos', img: 'cards/pos_02_bau_tesouro.png',   name: 'Baú do Tesouro', desc: 'Chance de drop +60%',          fx: { type: 'drop', mul: 1.60, waves: 2 } },
  { id: 'fonte',         cat: 'pos', img: 'cards/pos_08_fonte.png',         name: 'Fonte',          desc: 'Restaura 20% da vida e 35 de essência', fx: { type: 'restore', heal: 0.20, essence: 35 } },

  // ----- medianas (6) -----
  { id: 'balanca',    cat: 'med', img: 'cards/med_01_balanca.png',    weight: 0.5, name: 'Balança', desc: 'Recebe 1 item aleatório', fx: { type: 'item', count: 1 } },
  { id: 'poco',       cat: 'med', img: 'cards/med_08_poco.png',       name: 'Poço',         desc: 'Restaura 60% da essência',      fx: { type: 'essence', frac: 0.60 } },
  { id: 'ampulheta',  cat: 'med', img: 'cards/med_02_ampulheta.png',  name: 'Ampulheta',    desc: 'Reduz recargas em 30%',         fx: { type: 'cooldown', frac: 0.30 } },
  { id: 'livro_pena', cat: 'med', img: 'cards/med_07_livro_pena.png', name: 'Livro e Pena', desc: 'Ganha 1 ponto de habilidade',   fx: { type: 'skill', points: 1 } },
  { id: 'fogueira',   cat: 'med', img: 'cards/med_05_fogueira.png',   name: 'Fogueira',     desc: 'Regenera 10% por estágio', fx: { type: 'regen', frac: 0.10, waves: 2 } },
  { id: 'moinho',     cat: 'med', img: 'cards/med_09_moinho.png',     name: 'Moinho',       desc: 'Regenera 12% de essência por estágio', fx: { type: 'essenceRegen', frac: 0.12, waves: 2 } },

  // ----- velocidade, dano e onda (cartas de uma única onda) -----
  { id: 'ritmo_veloz',    cat: 'pos', img: 'cards/pos_07_cornucopia.png',       name: 'Ritmo Veloz',       desc: 'Velocidade de ataque da equipe x2',       fx: { type: 'mul', kind: 'atkSpd', mul: 2, waves: 2 } },
  { id: 'relampago',      cat: 'pos', img: 'cards/pos_09_estrela_cadente.png',  name: 'Relâmpago Eterno',  desc: 'Velocidade de ataque da equipe x5',       fx: { type: 'mul', kind: 'atkSpd', mul: 5, waves: 1 }, weight: 0.4 },
  { id: 'fraqueza_viral', cat: 'pos', img: 'cards/pos_10_flor_dourada.png',     name: 'Fraqueza Viral',    desc: 'Monstros começam a onda com 50% de vida', fx: { type: 'mul', kind: 'monStart', mul: 0.5, waves: 1 } },
  { id: 'ira_dourada',    cat: 'pos', img: 'cards/med_03_bussola.png',          name: 'Ira Dourada',       desc: 'Dano da equipe +50%',                     fx: { type: 'mul', kind: 'dmg', mul: 1.50, waves: 1 } },
  { id: 'juizo_final',    cat: 'pos', img: 'cards/med_04_rota_antiga.png',      name: 'Juízo Final',       desc: 'Dano da equipe +100%',                    fx: { type: 'mul', kind: 'dmg', mul: 2.00, waves: 1 }, weight: 0.5 },

  // ----- negativas (5) -----
  { id: 'ceifador', cat: 'neg', img: 'cards/neg_01_ceifador.png',         name: 'Ceifador',          desc: 'Dano da equipe -20%',      fx: { type: 'mul', kind: 'dmg', mul: 0.80, waves: 2 } },
  { id: 'caveira',  cat: 'neg', img: 'cards/neg_02_caveira_espinhos.png', name: 'Caveira Espinhosa', desc: 'Sofre 25% mais dano',      fx: { type: 'mul', kind: 'def', mul: 1.25, waves: 2 } },
  { id: 'fenda',    cat: 'neg', img: 'cards/neg_03_fenda_sombria.png',    name: 'Fenda Sombria',     desc: 'Agilidade da equipe -25%', fx: { type: 'mul', kind: 'agi', mul: 0.75, waves: 2 } },
  { id: 'altar',    cat: 'neg', img: 'cards/neg_04_altar_sangrento.png',  name: 'Altar Sangrento',   desc: 'Perde 25% da vida',        fx: { type: 'hurt', frac: 0.25 } },
  { id: 'olho',     cat: 'neg', img: 'cards/neg_09_olho_devorador.png',   name: 'Olho Devorador',    desc: 'Perde 40% da essência',    fx: { type: 'essence', frac: -0.40 } },
  { id: 'carne_reforcada',  cat: 'neg', img: 'cards/neg_05_medico_peste.png',  name: 'Carne Reforçada',   desc: 'Monstros começam a onda com +20% de vida', fx: { type: 'mul', kind: 'monHp', mul: 1.20, waves: 1 } },
  { id: 'carapaca_infernal', cat: 'neg', img: 'cards/neg_07_portao_ferro.png', name: 'Carapaça Infernal', desc: 'Monstros começam a onda com +50% de vida', fx: { type: 'mul', kind: 'monHp', mul: 1.50, waves: 1 } }
];

// Estado da escolha aberta e dos efeitos temporários ativos
let CARD_PICK = null;   // { wave, options, chosen, el, busy }
let CARD_FX = [];       // { id, name, img, cat, desc, kind, mul, waves }
let CARD_PENDING_WAVE = 0;   // onda vencida aguardando o fim do intervalo de 5 s

// Baralho rotativo: todas as cartas são sorteadas antes de repetirem. As últimas
// cartas oferecidas (escolhidas ou não) e seus efeitos ficam bloqueados por duas
// rodadas, evitando que o mesmo efeito surja em ofertas consecutivas.
const CARD_RECENT_LIMIT = 6;
const CARD_RECENT_KEY_LIMIT = 6;
let CARD_DECK = [];
let CARD_RECENT = [];
let CARD_RECENT_KEYS = [];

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
// Velocidade de ataque da equipe: as cartas somam em multiplicação, com teto de 5x
function atkSpeedMul() {
  return Math.min(5, cardMul('atkSpd'));
}

const cardAbilityKey = (def) => def.fx.type + ':' + (def.fx.kind || '');
const cardWeight = (def) => Math.max(0.05, Number(def.weight) || 1);

function shuffleCardDeck() {
  // Cartas de peso baixo (como a Balança) entram em parte dos ciclos do baralho,
  // em vez de aparecerem obrigatoriamente em todos.
  CARD_DECK = CARD_DEFS.filter((def) => Math.random() < cardWeight(def));
  if (!CARD_DECK.length) CARD_DECK = CARD_DEFS.slice();
  for (let i = CARD_DECK.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [CARD_DECK[i], CARD_DECK[j]] = [CARD_DECK[j], CARD_DECK[i]];
  }
}

function rememberOfferedCards(defs) {
  for (const def of defs) {
    CARD_RECENT.push(def.id);
    CARD_RECENT_KEYS.push(cardAbilityKey(def));
  }
  while (CARD_RECENT.length > CARD_RECENT_LIMIT) CARD_RECENT.shift();
  while (CARD_RECENT_KEYS.length > CARD_RECENT_KEY_LIMIT) CARD_RECENT_KEYS.shift();
}

function weightedCardPick(pool) {
  if (!pool || !pool.length) return null;
  // O peso já controla a entrada da carta no deck (shuffleCardDeck). Sortear
  // de novo pelo mesmo peso aplicava a raridade duas vezes (~w²).
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickCards(n) {
  const out = [];
  const blockedIds = new Set(CARD_RECENT);
  const blockedKeys = new Set(CARD_RECENT_KEYS);
  const livre = (d) => !out.some((o) => o.id === d.id || cardAbilityKey(o) === cardAbilityKey(d));
  const elegivel = (d) => !blockedIds.has(d.id) && !blockedKeys.has(cardAbilityKey(d)) && livre(d);
  // Renova o ciclo antes do fim para não precisar liberar cartas bloqueadas
  // no meio de uma oferta e acabar repetindo efeitos recentes.
  if (CARD_DECK.length < n + 3) shuffleCardDeck();
  for (let guard = 0; guard < 500 && out.length < n; guard++) {
    if (!CARD_DECK.length) shuffleCardDeck();
    let pool = CARD_DECK.filter(elegivel);
    if (!pool.length) {
      // Libera o histórico mais antigo, primeiro por carta e depois por efeito.
      while (!pool.length && blockedIds.size) {
        const oldId = CARD_RECENT.find((id) => blockedIds.has(id));
        if (oldId === undefined) break;
        blockedIds.delete(oldId);
        pool = CARD_DECK.filter(elegivel);
      }
      if (!pool.length && blockedKeys.size) {
        blockedKeys.clear();
        pool = CARD_DECK.filter(elegivel);
      }
      if (!pool.length) pool = CARD_DECK.filter(livre);
      if (!pool.length) pool = CARD_DECK.slice();
    }
    const chosen = weightedCardPick(pool);
    const idx = CARD_DECK.indexOf(chosen);
    if (idx < 0) break;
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
  if (!f) {
    // Cartas sem recorte medido (as negras) usam cover em vez de esticar.
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    return;
  }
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
  // Bloqueia as três ofertas, não só a escolhida: as recusadas não voltam já.
  rememberOfferedCards(options);
  const el = document.createElement('div');
  el.id = 'card-pick';
  el.className = 'card-pick';
  // Nenhuma arte de frente é colocada no DOM aqui: só o verso de cada carta.
  el.innerHTML = `
    <div class="cp-panel" role="dialog" aria-modal="true" aria-label="Escolha uma carta">
      <div class="cp-kicker">ESTÁGIO ${wave} CONCLUÍDO</div>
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
      <button type="button" class="btn small ghost cp-reroll" data-cp-reroll hidden>ASSISTIR ANÚNCIO · TROCAR CARTAS</button>
      <button type="button" class="btn small primary cp-continue" disabled>CONTINUAR</button>
    </div>`;
  document.body.appendChild(el);
  CARD_PICK = { wave, options, chosen: -1, el, busy: false, revealed: false, auto: false, closeAt: 0, rerolled: false };
  startCardPickTimer(CARD_PICK);
  const rerollBtn = el.querySelector('[data-cp-reroll]');
  if (rerollBtn) {
    const can = typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.canRerollCards === 'function' && window.CasteloMeta.canRerollCards();
    rerollBtn.hidden = !can;
    rerollBtn.addEventListener('click', rerollCardPick);
  }
  el.querySelectorAll('.cp-card').forEach((btn) => btn.addEventListener('click', () => chooseCard(+btn.dataset.idx)));
  el.querySelector('.cp-continue').addEventListener('click', closeCardPick);
  // Foco inicial em um frame separado: focar durante a criação do painel
  // forçava layout no mesmo instante em que a nova onda era montada.
  requestAnimationFrame(() => {
    if (!CARD_PICK || CARD_PICK.el !== el) return;
    const first = el.querySelector('.cp-card');
    if (!first) return;
    try { first.focus({ preventScroll: true }); }
    catch (err) { try { first.focus(); } catch (e) { /* sem foco */ } }
  });
}

// Anúncio recompensado (tela cheia): troca as três cartas ofertadas uma vez por escolha.
function rerollCardPick() {
  const pick = CARD_PICK;
  if (!pick || pick.chosen >= 0 || pick.busy || pick.rerolled) return;
  if (typeof window.CasteloMeta !== 'object' || !window.CasteloMeta || typeof window.CasteloMeta.watchCardRerollAd !== 'function') return;
  const btn = pick.el.querySelector('[data-cp-reroll]');
  const resultEl = pick.el.querySelector('.cp-result');
  pick.busy = true;
  if (btn) { btn.disabled = true; btn.textContent = 'CARREGANDO ANÚNCIO...'; }
  Promise.resolve(window.CasteloMeta.watchCardRerollAd()).then((res) => {
    pick.busy = false;
    if (CARD_PICK !== pick) return;
    if (!res || !res.rewarded) {
      if (btn) { btn.disabled = false; btn.textContent = 'ASSISTIR ANÚNCIO · TROCAR CARTAS'; }
      return;
    }
    const options = pickCards(3);
    rememberOfferedCards(options);
    pick.options = options;
    pick.chosen = -1;
    pick.revealed = false;
    pick.auto = false;
    pick.rerolled = true;
    pick.endsAt = Date.now() + CARD_PICK_TIME_MS;
    const row = pick.el.querySelector('.cp-row');
    if (row) {
      row.innerHTML = options.map((_, i) => `
        <button type="button" class="cp-card" data-idx="${i}" aria-label="Carta ${i + 1}, virada para baixo">
          <span class="cp-flip" style="background-image:url('${CARD_VERSO_IMG}')"></span>
          <span class="cp-front"></span>
          <span class="cp-label"></span>
        </button>`).join('');
      row.querySelectorAll('.cp-card').forEach((b) => b.addEventListener('click', () => chooseCard(+b.dataset.idx)));
    }
    const cont = pick.el.querySelector('.cp-continue');
    if (cont) cont.disabled = true;
    if (resultEl) resultEl.textContent = 'Cartas trocadas! Escolha uma.';
    if (btn) { btn.disabled = true; btn.textContent = 'CARTAS TROCADAS ✓'; }
  }).catch(() => {
    pick.busy = false;
    if (btn) { btn.disabled = false; btn.textContent = 'ASSISTIR ANÚNCIO · TROCAR CARTAS'; }
  });
}

// Só a carta escolhida é virada. As outras duas continuam com o verso e sem sprite carregado.
function chooseCard(i) {
  if (!CARD_PICK || CARD_PICK.chosen >= 0) return;
  const pick = CARD_PICK;
  const def = CARD_PICK.options[i];
  CARD_PICK.chosen = i;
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
  if (typeof SFX !== 'undefined') SFX.card();
  playCardFlip(btn, def, () => {
    // O timeout do flip pode disparar depois de outra escolha/estágio: só
    // atualiza se esta ainda for a escolha aberta.
    if (CARD_PICK !== pick) return;
    pick.revealed = true;
    btn.querySelector('.cp-label').innerHTML = cardLabelHtml(def);
    btn.classList.add('is-revealed');
    CARD_PICK.el.querySelector('.cp-result').textContent = applyCardEffect(def, CARD_PICK.wave);
    const cont = CARD_PICK.el.querySelector('.cp-continue');
    cont.disabled = false;
    try { cont.focus({ preventScroll: true }); }
    catch (err) { try { cont.focus(); } catch (e) { /* sem foco */ } }
  });
}

// Toca os 24 quadros do sprite do Card Maker. O quadro 0 é o verso, igual ao estado inicial.
// A arte de frente só entra no DOM/na rede depois que a escolha é feita.
function playCardFlip(btn, def, onDone) {
  const flip = btn.querySelector('.cp-flip');
  const src = cardFlipSrc(def);
  const im = new Image();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone();
  };
  const begin = () => {
    if (finished) return;
    flip.style.backgroundImage = `url('${src}')`;
    flip.classList.add('is-sprite');
    const t0 = performance.now();
    const step = (now) => {
      if (finished) return;
      const f = Math.min(CARD_FLIP_FRAMES - 1, Math.floor((now - t0) / (CARD_FLIP_MS / CARD_FLIP_FRAMES)));
      flip.style.backgroundPosition = `${((f % CARD_FLIP_COLS) / (CARD_FLIP_COLS - 1)) * 100}% ${(Math.floor(f / CARD_FLIP_COLS) / (CARD_FLIP_ROWS - 1)) * 100}%`;
      if (f < CARD_FLIP_FRAMES - 1) requestAnimationFrame(step);
      else finish();
    };
    requestAnimationFrame(step);
  };
  im.onload = begin;
  im.onerror = finish;   // sem sprite: revela direto, sem travar a escolha
  im.src = src;
  // Sprite grande/offline não pode deixar o botão CONTINUAR desabilitado para sempre.
  setTimeout(finish, 1600);
}

// Aplica o efeito da carta escolhida e devolve o texto de resultado
function applyCardEffect(def, wave) {
  if (window.GAME_LANG === 'en') return applyCardEffectEn(def, wave);
  const fx = def.fx;
  if (fx.type === 'mul') {
    addCardFx(def);
    return `${def.desc} por ${fx.waves} ${fx.waves > 1 ? 'estágios' : 'estágio'}.`;
  }
  if (fx.type === 'regen') {
    addCardFx(def);
    return `A equipe recupera ${Math.round(fx.frac * 100)}% no início dos próximos ${fx.waves} estágios.`;
  }
  if (fx.type === 'drop') {
    addCardFx(def);
    return `${def.desc} por ${fx.waves} ${fx.waves > 1 ? 'estágios' : 'estágio'}.`;
  }
  if (fx.type === 'essenceRegen') {
    addCardFx(def);
    return `A equipe regenera ${Math.round(fx.frac * 100)}% de essência por estágio nos próximos ${fx.waves} estágios.`;
  }
  if (fx.type === 'restore') {
    const hpAntes = TEAM_HP, essAntes = TEAM_ESS;
    healPool(Math.round(TEAM_HP_MAX * (fx.heal || 0)));
    gainEssence(Math.max(0, Math.round(fx.essence || 0)));
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return `A equipe recuperou ${Math.round(TEAM_HP - hpAntes)} de vida e ${Math.round(TEAM_ESS - essAntes)} de essência.`;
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
  if (fx.type === 'gold') {
    const amount = Math.max(0, Math.round(fx.amount || 0));
    logGold(amount);
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return `A equipe ganhou ${amount} de ouro.`;
  }
  if (fx.type === 'essence') {
    const amount = Math.round(TEAM_ESS_MAX * Math.abs(fx.frac || 0));
    const antes = TEAM_ESS;
    if (fx.frac >= 0) gainEssence(amount);
    else {
      TEAM_ESS = Math.max(0, TEAM_ESS - amount);
      syncPool();
    }
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return fx.frac >= 0
      ? `A equipe recuperou ${Math.round(TEAM_ESS - antes)} de essência.`
      : `A equipe perdeu ${Math.round(antes - TEAM_ESS)} de essência.`;
  }
  if (fx.type === 'cooldown') {
    const frac = Math.max(0, Math.min(1, fx.frac || 0));
    let cortado = 0;
    const cortar = (cool) => {
      if (!cool) return;
      for (const tag in cool) {
        const antes = cool[tag];
        if (antes > 0) {
          cool[tag] = Math.max(0, Math.round(antes * (1 - frac)));
          cortado += antes - cool[tag];
        }
      }
    };
    if (typeof P !== 'undefined' && P) cortar(P.cool);
    if (typeof TEAM_AI !== 'undefined') TEAM_AI.forEach((f) => cortar(f.cool));
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return cortado > 0 ? `As recargas da equipe foram reduzidas em ${Math.round(frac * 100)}%.` : 'Nenhuma recarga estava ativa.';
  }
  if (fx.type === 'skill') {
    const ci = typeof P !== 'undefined' && P && Number.isInteger(P.ci) ? P.ci : (typeof TEAM !== 'undefined' && TEAM.length ? TEAM[0] : 0);
    const pontos = Math.max(1, Math.round(fx.points || 1));
    SKILL_POINTS[ci] = (SKILL_POINTS[ci] || 0) + pontos;
    markSave();
    if (typeof showToast === 'function') showToast('Ponto de habilidade', `${CHARS[ci].name} ganhou +${pontos} ponto${pontos > 1 ? 's' : ''}.`, 'star');
    return `${CHARS[ci].name} ganhou ${pontos} ponto${pontos > 1 ? 's' : ''} de habilidade.`;
  }
  if (fx.type === 'item') {
    const got = [];
    for (let k = 0; k < fx.count; k++) {
      const base = BASES[Math.floor(Math.random() * BASES.length)];
      const item = makeItem(base, rollCardItemRarity(wave), wave);
      if (addToBag(item)) got.push(item);
    }
    if (!got.length) return 'A bolsa está cheia: nenhum item coube.';
    return 'Recebeu: ' + got.map((it) => `${it.name} (${RARITY_LABEL[it.rarity] || 'Comum'})`).join(', ') + '.';
  }
  return '';
}

function applyCardEffectEn(def, wave) {
  const fx = def.fx;
  const desc = typeof window.tr === 'function' ? window.tr(def.desc) : def.desc;
  if (fx.type === 'mul') {
    addCardFx(def);
    return `${desc} for ${fx.waves} ${fx.waves > 1 ? 'stages' : 'stage'}.`;
  }
  if (fx.type === 'regen') {
    addCardFx(def);
    return `The team regenerates ${Math.round(fx.frac * 100)}% at the start of the next ${fx.waves} stages.`;
  }
  if (fx.type === 'drop') {
    addCardFx(def);
    return `${desc} for ${fx.waves} ${fx.waves > 1 ? 'stages' : 'stage'}.`;
  }
  if (fx.type === 'essenceRegen') {
    addCardFx(def);
    return `The team regenerates ${Math.round(fx.frac * 100)}% essence per stage for the next ${fx.waves} stages.`;
  }
  if (fx.type === 'restore') {
    const hpAntes = TEAM_HP, essAntes = TEAM_ESS;
    healPool(Math.round(TEAM_HP_MAX * (fx.heal || 0)));
    gainEssence(Math.max(0, Math.round(fx.essence || 0)));
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return `The team recovered ${Math.round(TEAM_HP - hpAntes)} health and ${Math.round(TEAM_ESS - essAntes)} essence.`;
  }
  if (fx.type === 'heal') {
    const antes = TEAM_HP;
    healPool(Math.round(TEAM_HP_MAX * fx.frac));
    return `The team recovered ${Math.round(TEAM_HP - antes)} health.`;
  }
  if (fx.type === 'hurt') {
    const amount = Math.min(Math.max(0, TEAM_HP - 1), Math.round(TEAM_HP_MAX * fx.frac));
    const dealt = damagePool(amount);
    return `The team lost ${Math.round(dealt)} health.`;
  }
  if (fx.type === 'gold') {
    const amount = Math.max(0, Math.round(fx.amount || 0));
    logGold(amount);
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return `The team gained ${amount} gold.`;
  }
  if (fx.type === 'essence') {
    const amount = Math.round(TEAM_ESS_MAX * Math.abs(fx.frac || 0));
    const antes = TEAM_ESS;
    if (fx.frac >= 0) gainEssence(amount);
    else {
      TEAM_ESS = Math.max(0, TEAM_ESS - amount);
      syncPool();
    }
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return fx.frac >= 0 ? `The team recovered ${Math.round(TEAM_ESS - antes)} essence.` : `The team lost ${Math.round(antes - TEAM_ESS)} essence.`;
  }
  if (fx.type === 'cooldown') {
    const frac = Math.max(0, Math.min(1, fx.frac || 0));
    let cortado = 0;
    const cortar = (cool) => {
      if (!cool) return;
      for (const tag in cool) {
        const antes = cool[tag];
        if (antes > 0) {
          cool[tag] = Math.max(0, Math.round(antes * (1 - frac)));
          cortado += antes - cool[tag];
        }
      }
    };
    if (typeof P !== 'undefined' && P) cortar(P.cool);
    if (typeof TEAM_AI !== 'undefined') TEAM_AI.forEach((f) => cortar(f.cool));
    if (typeof updateHUD === 'function') updateHUD(performance.now(), true);
    return cortado > 0 ? `Team cooldowns were reduced by ${Math.round(frac * 100)}%.` : 'No cooldowns were active.';
  }
  if (fx.type === 'skill') {
    const ci = typeof P !== 'undefined' && P && Number.isInteger(P.ci) ? P.ci : (typeof TEAM !== 'undefined' && TEAM.length ? TEAM[0] : 0);
    const pontos = Math.max(1, Math.round(fx.points || 1));
    SKILL_POINTS[ci] = (SKILL_POINTS[ci] || 0) + pontos;
    markSave();
    if (typeof showToast === 'function') showToast('Skill point', `${CHARS[ci].name} gained +${pontos} skill point${pontos > 1 ? 's' : ''}.`, 'star');
    return `${CHARS[ci].name} gained ${pontos} skill point${pontos > 1 ? 's' : ''}.`;
  }
  if (fx.type === 'item') {
    const got = [];
    for (let k = 0; k < fx.count; k++) {
      const base = BASES[Math.floor(Math.random() * BASES.length)];
      const item = makeItem(base, rollCardItemRarity(wave), wave);
      if (addToBag(item)) got.push(item);
    }
    if (!got.length) return 'The bag is full: no item fit.';
    return 'Received: ' + got.map((it) => `${typeof window.trItemName === 'function' ? window.trItemName(it.name) : (typeof window.tr === 'function' ? window.tr(it.name) : it.name)} (${RARITY_LABEL[it.rarity] || 'Common'})`).join(', ') + '.';
  }
  return '';
}

function addCardFx(def) {
  const fx = def.fx;
  const ativo = CARD_FX.find((e) => e.id === def.id);
  // Mesma carta de novo: renova a duração em vez de empilhar
  if (ativo) { ativo.waves = Math.max(ativo.waves, fx.waves); renderCardHud(); return; }
  const entry = { id: def.id, name: def.name, img: def.img, frame: CARD_FRAME[def.img] || null, cat: def.cat, desc: def.desc, waves: fx.waves };
  if (fx.type === 'mul') { entry.kind = fx.kind; entry.mul = fx.mul; }
  else if (fx.type === 'regen') { entry.kind = 'regen'; entry.heal = fx.frac; }
  else if (fx.type === 'essenceRegen') { entry.kind = 'essenceRegen'; entry.essence = fx.frac; }
  else if (fx.type === 'drop') { entry.kind = 'drop'; entry.mul = fx.mul; }
  else return;
  CARD_FX.push(entry);
  renderCardHud();
}

// Multiplicador de chance de equipamento vindo das cartas ativas.
function cardDropMul() {
  let m = 1;
  for (const e of CARD_FX) if (e.kind === 'drop') m *= e.mul;
  return m;
}

function closeCardPick() {
  if (!CARD_PICK || CARD_PICK.chosen < 0) return;
  stopCardPickTimer(CARD_PICK);
  CARD_PICK.el.remove();
  CARD_PICK = null;
  renderCardHud();
  if (typeof window.CasteloMeta === 'object' && window.CasteloMeta && typeof window.CasteloMeta.onCardPickClosed === 'function') {
    try { window.CasteloMeta.onCardPickClosed(); } catch (e) { /* meta opcional */ }
  }
}

// Tempo para escolher: 20 s. Sem escolha, o jogo sorteia uma carta sozinho.
const CARD_PICK_TIME_MS = 20000;
const CARD_PICK_AUTO_CLOSE_MS = 1500;   // depois de revelada, a janela fecha sozinha
function startCardPickTimer(pick) {
  pick.endsAt = Date.now() + CARD_PICK_TIME_MS;
  const resultEl = pick.el.querySelector('.cp-result');
  const tick = () => {
    if (CARD_PICK !== pick) return;
    if (pick.chosen < 0) {
      // Enquanto o anúncio de trocar cartas está aberto, o tempo não escolhe sozinho.
      if (pick.busy) return;
      const s = Math.max(0, Math.ceil((pick.endsAt - Date.now()) / 1000));
      if (resultEl) resultEl.textContent = `Toque em uma carta. Escolha automática em ${s} s.`;
      if (s <= 0 && !pick.auto) escolhaAutomaticaCarta(pick);
      return;
    }
    // Escolhida pelo tempo: fecha assim que a carta estiver revelada e o efeito aplicado.
    if (pick.auto && pick.revealed && Date.now() >= pick.closeAt) closeCardPick();
  };
  pick.tick = setInterval(tick, 250);
  tick();
}
function stopCardPickTimer(pick) {
  if (!pick) return;
  if (pick.tick) { clearInterval(pick.tick); pick.tick = null; }
  if (pick.autoT) { clearTimeout(pick.autoT); pick.autoT = null; }
}
// Sem escolha no tempo, simula um toque do jogador: foco e pressão na carta sorteada,
// uma pausa curta e só então a virada, igual a um clique real.
const CARD_PICK_AUTO_PRESS_MS = 450;
function escolhaAutomaticaCarta(pick) {
  if (CARD_PICK !== pick || pick.chosen >= 0 || pick.auto || !pick.options.length) return;
  pick.auto = true;
  const i = Math.floor(Math.random() * pick.options.length);
  const btn = pick.el.querySelectorAll('.cp-card')[i];
  const resultEl = pick.el.querySelector('.cp-result');
  if (resultEl) resultEl.textContent = 'Tempo esgotado. Escolhendo uma carta...';
  if (btn) {
    try { btn.focus({ preventScroll: true }); } catch (err) { /* sem foco */ }
    btn.classList.add('is-press');
  }
  pick.autoT = setTimeout(() => {
    pick.autoT = null;
    if (CARD_PICK !== pick || pick.chosen >= 0) return;
    if (btn) btn.classList.remove('is-press');
    pick.closeAt = Date.now() + CARD_FLIP_MS + CARD_PICK_AUTO_CLOSE_MS;
    chooseCard(i);
  }, CARD_PICK_AUTO_PRESS_MS);
}

// Chamado no início de cada onda: regenera, encurta os efeitos e tira os que acabaram
function onCardWaveStart() {
  // Fogueira e Moinho agem no início de cada onda antes de descontar a duração.
  for (const e of CARD_FX) {
    if (e.kind === 'regen' && e.heal > 0) healPool(Math.round(TEAM_HP_MAX * e.heal));
    if (e.kind === 'essenceRegen' && e.essence > 0) gainEssence(Math.round(TEAM_ESS_MAX * e.essence));
  }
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
  CARD_RECENT_KEYS = [];
  CARD_PENDING_WAVE = 0;
  if (CARD_PICK) { stopCardPickTimer(CARD_PICK); CARD_PICK.el.remove(); CARD_PICK = null; }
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
    const en = window.GAME_LANG === 'en';
    const name = en && window.tr ? window.tr(e.name) : e.name;
    const desc = en && window.tr ? window.tr(e.desc) : e.desc;
    const unit = en ? (e.waves > 1 ? 'stages' : 'stage') : (e.waves > 1 ? 'estágios' : 'estágio');
    chip.innerHTML = `<span class="card-chip-img" style="background-image:url('${e.img}');${cardFrameStyle(e.frame)}"></span>
      <span class="card-chip-txt"><b>${name}</b><i>${desc} · ${e.waves} ${unit}</i></span>`;
    hud.appendChild(chip);
  }
  for (const a of avisos) hud.appendChild(a);
}

function cardLostNotice(nome) {
  const hud = cardHudEl();
  hud.classList.remove('hidden');
  const el = document.createElement('div');
  el.className = 'card-lost';
  el.textContent = window.GAME_LANG === 'en'
    ? `Effect ended: ${typeof window.tr === 'function' ? window.tr(nome) : nome}`
    : `Efeito encerrado: ${nome}`;
  // Vários efeitos podem acabar na mesma virada: empilha os avisos.
  const stack = hud.querySelectorAll('.card-lost:not(.out)').length;
  el.style.bottom = `calc(100% + ${4 + stack * 25}px)`;
  hud.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => { el.remove(); renderCardHud(); }, 2800);
}
