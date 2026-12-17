/* =====================================================================
   Habilidades dos chefes e efeitos negativos (status)
   - Cada chefe usa três habilidades de área. Antes de cair, o aviso mostra
     o ícone e o nome; depois, causa dano em quem estiver no raio e aplica o efeito.
   - Os eventos de campo (pé, punhos, espinhos, lâmina, raio, olho e dragão)
     também aplicam um efeito negativo em quem for atingido.
   - O painel STATUS, acima do registro de drops, lista as cartas ativas,
     os buffs das habilidades, os avisos de conjuração e os efeitos negativos
     que estão nos heróis. Nada disso vira texto flutuante no campo de batalha.
   ===================================================================== */

// Efeitos negativos. dot = dano por intervalo; agi/def = multiplicadores temporários.
const SKILL_EFFECTS = {
  poison: { label: 'Veneno', dot: 4, every: 60, ticks: 300, color: '#9be35a' },
  bleed:  { label: 'Sangramento', dot: 5, every: 90, ticks: 300, color: '#ff5a6a' },
  burn:   { label: 'Queimadura', dot: 6, every: 60, ticks: 240, color: '#ff9a3c' },
  slow:   { label: 'Lentidão', agi: 0.6, ticks: 300, color: '#8fd9ff' },
  weak:   { label: 'Vulnerável', def: 1.3, ticks: 300, color: '#ffd75e' }
};

// Habilidades: uma por arte enviada (ícone em skills/<id>.png).
const SKILL_DEFS = {
  bote_venenoso:    { name: 'Bote Venenoso', eff: 'poison', radius: 64 },
  nevoa_fantasmal:  { name: 'Névoa Fantasmal', eff: 'poison', radius: 96 },
  chuva_acida:      { name: 'Chuva Ácida', eff: 'poison', radius: 96 },
  garra_pegajosa:   { name: 'Garra Pegajosa', eff: 'slow', radius: 64 },
  ninho_escorpioes: { name: 'Ninho de Escorpiões', eff: 'poison', radius: 80 },
  esporos_toxicos:  { name: 'Esporos Tóxicos', eff: 'poison', radius: 80 },
  sopro_corrosivo:  { name: 'Sopro Corrosivo', eff: 'weak', radius: 80 },
  casulo_pegajoso:  { name: 'Casulo Pegajoso', eff: 'slow', radius: 64 },
  gueiser_gosma:    { name: 'Gêiser de Gosma', eff: 'poison', radius: 72 },
  foice_gotejante:  { name: 'Foice Gotejante', eff: 'bleed', radius: 72 },
  tempestade_sangue:{ name: 'Tempestade de Sangue', eff: 'bleed', radius: 96 },
  coracao_pulsante: { name: 'Coração Pulsante', eff: 'bleed', radius: 80 },
  espada_sangrenta: { name: 'Lâmina Sangrenta', eff: 'bleed', radius: 64 },
  mare_almas:       { name: 'Maré de Almas', eff: 'slow', radius: 110 },
  turbilhao_sangrento: { name: 'Turbilhão Sangrento', eff: 'slow', radius: 96 },
  mao_do_abismo:    { name: 'Mão do Abismo', eff: 'weak', radius: 72 },
  altar_maldito:    { name: 'Altar Maldito', eff: 'weak', radius: 88 },
  arauto_alado:     { name: 'Arauto Alado', eff: 'burn', radius: 96 },
  erupcao_sangrenta:{ name: 'Erupção Sangrenta', eff: 'burn', radius: 80 },
  vortice_espinhos: { name: 'Vórtice de Espinhos', eff: 'bleed', radius: 96 },
  punhada:          { name: 'Punhada Esmagadora', eff: 'weak', radius: 72 },
  martelada:        { name: 'Martelada Sísmica', eff: 'slow', radius: 88 },
  estacas_cristal:  { name: 'Estacas de Cristal', eff: 'bleed', radius: 80 },
  espada_igne:      { name: 'Espada Ígnea', eff: 'burn', radius: 64 },
  meteoro:          { name: 'Meteoro Flamejante', eff: 'burn', radius: 96 },
  pisao:            { name: 'Pisão Colossal', eff: 'slow', radius: 96 },
  mordida:          { name: 'Mordida Colossal', eff: 'bleed', radius: 72 },
  maca:             { name: 'Maça de Espinhos', eff: 'weak', radius: 72 },
  pilar:            { name: 'Pilar Desabando', eff: 'slow', radius: 80 },
  garras_magma:     { name: 'Garras de Magma', eff: 'burn', radius: 88 }
};

// Texto explícito da habilidade: dano direto e o que o efeito faz, em português ou inglês
function skillDesc(id, en = window.GAME_LANG === 'en') {
  const sk = SKILL_DEFS[id];
  const eff = SKILL_EFFECTS[sk.eff];
  const seg = (n) => String(n).replace('.', en ? '.' : ',');
  const dano = en
    ? `Direct damage 8 + 2 per stage to every hero within ${sk.radius} units.`
    : `Dano direto de 8 + 2 por onda em todos os heróis num raio de ${sk.radius} unidades.`;
  const efeito = {
    poison: en ? 'Poison: loses 4 + half the stage HP every 1 s for 5 s.' : 'Veneno: perde 4 + metade da onda de vida a cada 1 s por 5 s.',
    bleed:  en ? 'Bleeding: loses 5 + half the stage HP every 1.5 s for 5 s.' : 'Sangramento: perde 5 + metade da onda de vida a cada 1,5 s por 5 s.',
    burn:   en ? 'Burning: loses 6 + half the stage HP every 1 s for 4 s.' : 'Queimadura: perde 6 + metade da onda de vida a cada 1 s por 4 s.',
    slow:   en ? 'Slowed: moves 40% slower for 5 s.' : 'Lentidão: anda 40% mais devagar por 5 s.',
    weak:   en ? 'Vulnerable: takes 30% more damage from every hit for 5 s.' : 'Vulnerável: recebe 30% mais dano de todos os golpes por 5 s.'
  }[sk.eff];
  return dano + ' ' + efeito;
}

// Habilidades de cada chefe, na ordem em que são usadas (BOSS_DEFS[i] -> índice i)
const BOSS_SKILL_SETS = [
  ['bote_venenoso', 'nevoa_fantasmal', 'esporos_toxicos'],        // Medusa Abissal
  ['turbilhao_sangrento', 'mao_do_abismo', 'vortice_espinhos'],   // Olho do Vazio
  ['tempestade_sangue', 'coracao_pulsante', 'arauto_alado'],      // Serafim Sangrento
  ['espada_sangrenta', 'punhada', 'altar_maldito'],               // General Sangrento
  ['ninho_escorpioes', 'casulo_pegajoso', 'gueiser_gosma'],       // Bebê Monstruoso
  ['martelada', 'maca', 'pisao'],                                 // Ogro de Guerra
  ['foice_gotejante', 'mordida', 'estacas_cristal'],              // Samurai Caído
  ['pilar', 'meteoro', 'garras_magma'],                           // Coração Glacial
  ['erupcao_sangrenta', 'mare_almas', 'espada_igne'],              // Sentinela de Obsidiana
  ['martelada', 'estacas_cristal', 'pilar', 'maca'],               // Golem de Pedra (alternativo do Ogro)
  ['nevoa_fantasmal', 'esporos_toxicos', 'gueiser_gosma', 'sopro_corrosivo'] // Bebê Abissal (alternativo do Bebê)
];

// Eventos de campo que também aplicam um efeito negativo
const FIELD_SKILLS = {
  foot: 'pisao', fist: 'punhada', spike: 'estacas_cristal', sword: 'espada_igne',
  lightning: 'meteoro', eye: 'nevoa_fantasmal', dragon: 'sopro_corrosivo'
};

const SKILL_WARN_T = 60;     // aviso no chão antes da habilidade cair (1 s)
const SKILL_FX_LIFE = 24;    // brilho depois da queda
const SKILL_FIRST_T = 240;   // primeira habilidade do chefe, 4 s após aparecer
const SKILL_EVERY_T = 540;   // depois, uma a cada 9 s

let SKILL_CASTS = [];
let STATUS_NOTICES = [];
let SKILL_UI_T = 0;
const SKILL_IMGS = {};

// Registro temporário de habilidades/efeitos no painel STATUS. Serve para
// habilidades instantâneas (cura, essência, recarga) e para o nome da habilidade
// do chefe, que antes aparecia como texto flutuando no campo de batalha.
function noteStatusAbility(name, label, icon, cls = 'pos', ttl = 180, skill = null) {
  const key = skill || (name + '|' + label);
  const atual = STATUS_NOTICES.find((n) => n.key === key);
  if (atual) {
    atual.t = 0;
    atual.ttl = ttl;
    return;
  }
  STATUS_NOTICES.push({ key, name, label, icon, cls, ttl, t: 0, skill });
  if (STATUS_NOTICES.length > 18) STATUS_NOTICES.shift();
}

function skillImg(id) {
  if (!SKILL_IMGS[id]) {
    const img = new Image();
    img.src = 'skills/' + id + '.png';
    SKILL_IMGS[id] = img;
  }
  return SKILL_IMGS[id];
}

function skillPower() {
  return 8 + WAVE * 2;
}

// Aplica (ou renova) um efeito negativo em um personagem
function applyNegStatus(f, skillId, mul = 1) {
  if (!f || f.dead || !SKILL_DEFS[skillId]) return;
  if (f === P && P.immuneT > 0) return;
  const eff = SKILL_EFFECTS[SKILL_DEFS[skillId].eff];
  f.negs = f.negs || [];
  const atual = f.negs.find((e) => e.skill === skillId);
  if (atual) {
    atual.t = Math.max(atual.t, eff.ticks);
    atual.tick = 0;
    atual.mul = Math.max(atual.mul || 1, mul);
  } else f.negs.push({ skill: skillId, t: eff.ticks, tick: 0, mul });
}

// Multiplicador vindo dos status negativos ativos ('agi' = velocidade, 'def' = dano recebido)
function negMul(f, kind) {
  let m = 1;
  for (const e of f.negs || []) {
    const eff = SKILL_EFFECTS[SKILL_DEFS[e.skill].eff];
    if (kind === 'agi' && eff.agi) m *= eff.agi;
    if (kind === 'def' && eff.def) m *= eff.def;
  }
  return m;
}

// Evento de campo: pé, punhos, espinhos, lâmina, raio, olho e dragão
function applyFieldSkill(f, kind) {
  const id = FIELD_SKILLS[kind];
  if (!id) return;
  if (!f || f.dead || (f === P && P.immuneT > 0)) return;
  const sk = SKILL_DEFS[id];
  if (sk) noteStatusAbility(sk.name, SKILL_EFFECTS[sk.eff].label, 'skills/' + id + '.png', 'neg', 180, id);
  applyNegStatus(f, id);
}

function resetSkills() {
  SKILL_CASTS = [];
  STATUS_NOTICES = [];
  for (const f of allFighters()) if (f) f.negs = [];
}

// Habilidades ficam só no painel STATUS: o campo de batalha não mostra banner nem ícone.

// Chefe escolhe um personagem vivo para mirar; sem alvo, mira o obelisco
function startSkillCast(m, id) {
  const vivos = allFighters().filter((f) => f && !f.dead && !(f === P && (P.dead || P.immuneT > 0)));
  const alvo = vivos.length ? vivos[Math.floor(Math.random() * vivos.length)] : null;
  const x = alvo ? alvo.x : OBELISK.x;
  SKILL_CASTS.push({ id, x, t: 0, done: false, boss: m });
  noteStatusAbility(SKILL_DEFS[id].name, SKILL_EFFECTS[SKILL_DEFS[id].eff].label, 'skills/' + id + '.png', 'neg', 240, id);
  if (typeof SFX !== 'undefined') SFX.bossSkillCast(m, id);
}

function resolveSkill(c) {
  const sk = SKILL_DEFS[c.id];
  const dano = Math.max(2, Math.round(skillPower() * (sk.power || 1)));
  const mul = c.boss ? (c.boss.dmgMul || 1) : 1;
  for (const f of allFighters()) {
    if (!f || f.dead) continue;
    if (Math.abs(f.x - c.x) > sk.radius) continue;
    serafDamage(f, dano, sk.name, c.x, mul);
    applyNegStatus(f, c.id, mul);
  }
  SHOCKS.push({ x: c.x, t: 0, color: SKILL_EFFECTS[sk.eff].color });
  SHAKE = Math.max(SHAKE, 8);
  if (typeof SFX !== 'undefined') SFX.bossSkillImpact(c.id, c.x);
}

// Chamado a cada quadro, junto com a atualização de combate
function updateSkillSystem() {
  // 1) Efeitos negativos: dano ao longo do tempo e fim da duração
  for (const f of allFighters()) {
    if (!f || f.dead || !f.negs || !f.negs.length) continue;
    for (let i = f.negs.length - 1; i >= 0; i--) {
      const e = f.negs[i];
      const eff = SKILL_EFFECTS[SKILL_DEFS[e.skill].eff];
      e.t--;
      if (eff.dot) {
        e.tick++;
        if (e.tick >= eff.every) {
          e.tick = 0;
          serafDamage(f, eff.dot + Math.floor(WAVE / 2), eff.label, f.x, e.mul || 1);
        }
      }
      if (e.t <= 0) f.negs.splice(i, 1);
    }
  }

  // 2) Chefes agendam suas habilidades. Variações alternativas trazem o próprio
  // conjunto (m.skills) e ritmo (m.skillFirst/m.skillEvery); o chefe base usa
  // BOSS_SKILL_SETS[m.boss - 1] e os tempos padrão.
  for (const m of MONSTERS) {
    if (!m.boss || m.dead) continue;
    const set = (Array.isArray(m.skills) && m.skills.length) ? m.skills : BOSS_SKILL_SETS[m.boss - 1];
    if (!set || !set.length) continue;
    if (m.skillT === undefined) {
      m.skillT = Number.isFinite(Number(m.skillFirst)) ? Math.max(30, Math.round(Number(m.skillFirst))) : SKILL_FIRST_T;
      m.skillN = 0;
    }
    m.skillT--;
    if (m.skillT <= 0) {
      m.skillT = Number.isFinite(Number(m.skillEvery)) ? Math.max(120, Math.round(Number(m.skillEvery))) : SKILL_EVERY_T;
      startSkillCast(m, set[m.skillN % set.length]);
      m.skillN++;
    }
  }

  // 3) Habilidades em curso: cair depois do aviso
  for (const c of SKILL_CASTS) {
    c.t++;
    if (!c.done && c.t >= SKILL_WARN_T) { c.done = true; resolveSkill(c); }
  }
  SKILL_CASTS = SKILL_CASTS.filter((c) => c.t < SKILL_WARN_T + SKILL_FX_LIFE);
  for (const n of STATUS_NOTICES) n.t++;
  STATUS_NOTICES = STATUS_NOTICES.filter((n) => n.t < n.ttl);

  // 6x/s já é mais que suficiente para contadores em segundos.
  if (++SKILL_UI_T % 10 === 0) renderStatusPanel();
}

// Desenha o aviso no chão e o brilho da queda
// Só a área de dano no chão (sem ícone). Não desenha durante a pausa de falha
// ou entre estágios: antes o ícone ficava congelado na tela.
function drawSkillFx() {
  if (!SKILL_CASTS.length) return;
  if (typeof waveEnding !== 'undefined' && waveEnding) return;
  for (const c of SKILL_CASTS) {
    const sk = SKILL_DEFS[c.id];
    const cor = SKILL_EFFECTS[sk.eff].color;
    const aviso = c.t < SKILL_WARN_T;
    const k = aviso ? c.t / SKILL_WARN_T : 1;
    const fade = aviso ? 1 : Math.max(0, 1 - (c.t - SKILL_WARN_T) / SKILL_FX_LIFE);
    if (fade <= 0) continue;
    ctx.save();
    ctx.globalAlpha = (aviso ? 0.2 + 0.4 * k : 0.6) * fade;
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.ellipse(c.x, GROUND, sk.radius * (aviso ? 0.5 + 0.5 * k : 1 + 0.3 * (1 - fade)), 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Painel STATUS: cartas ativas, buffs das habilidades, avisos de conjuração e
// efeitos negativos dos chefes. Tudo que altera a luta aparece aqui, não como
// texto flutuando no campo de batalha.
function renderStatusPanel() {
  const lista = document.getElementById('status-chat-list');
  const contador = document.getElementById('status-chat-count');
  if (!lista || !contador) return;
  const en = window.GAME_LANG === 'en';
  const tr = (t) => (typeof window.tr === 'function' ? window.tr(t) : t);
  const quem = (n) => n + (en ? (n > 1 ? ' heroes' : ' hero') : (n > 1 ? ' heróis' : ' herói'));
  const seg = (t) => Math.max(1, Math.ceil(t / 60)) + 's';
  const linhas = [];
  for (const e of CARD_FX) {
    const sub = e.waves + ' ' + (en ? (e.waves > 1 ? 'stages' : 'stage') : (e.waves > 1 ? 'estágios' : 'estágio'));
    linhas.push({ cls: e.cat === 'neg' ? 'neg' : 'pos', img: e.img, nome: tr(e.name), sub });
  }

  // Buffs persistentes das habilidades (dano, agilidade, defesa e regeneração).
  // O valor vem do multiplicador real do efeito: assim defesa e regeneração da
  // mesma habilidade não viram um chip duplicado nem somam heróis a mais.
  const buffs = new Map();
  const buffNome = { dmg: 'DANO', agi: 'AGI', def: 'DEFESA', regen: 'REGEN' };
  for (const f of allFighters()) {
    if (!f || f.dead || !f.fx) continue;
    for (const kind in buffNome) {
      const e = f.fx[kind];
      if (!e || e.t <= 0) continue;
      const valor = kind === 'regen' ? '' : ' +' + Math.round((kind === 'def' ? 1 - e.mul : e.mul - 1) * 100) + '%';
      const rotulo = tr(buffNome[kind] + valor);
      const chave = kind + '|' + (e.name || '') + '|' + valor;
      const g = buffs.get(chave) || { kind, e, rotulo, n: 0, t: 0 };
      g.n++;
      g.t = Math.max(g.t, e.t);
      buffs.set(chave, g);
    }
  }
  for (const g of buffs.values()) {
    const nome = g.e.name ? tr(g.e.name) : tr(buffNome[g.kind]);
    linhas.push({ cls: 'pos', img: g.e.icon, nome, sub: g.rotulo + ' · ' + seg(g.t) + (g.n > 1 ? ' · ' + quem(g.n) : '') });
  }
  // Buffs de comida valem só na onda atual; o painel mostra a fonte e a onda,
  // não um relógio que não existe para eles.
  const comidas = new Map();
  for (const f of allFighters()) {
    if (!f || f.dead || !f.foodFx || f.foodFx.wave !== WAVE) continue;
    for (const kind of ['dmg', 'agi', 'def']) {
      const value = f.foodFx[kind];
      if (!(kind === 'def' ? value < 1 : value > 1)) continue;
      const meta = (f.foodFx.meta && f.foodFx.meta[kind]) || {};
      const valor = ' +' + Math.round((kind === 'def' ? 1 - value : value - 1) * 100) + '%';
      const rotulo = tr(buffNome[kind] + valor);
      const chave = 'food|' + kind + '|' + (meta.name || '') + '|' + valor;
      const g = comidas.get(chave) || { meta, rotulo, n: 0 };
      g.n++;
      comidas.set(chave, g);
    }
  }
  for (const g of comidas.values()) {
    const nome = g.meta.name ? tr(g.meta.name) : tr('Comida');
    const sub = g.rotulo + ' · ' + tr('esta onda') + (g.n > 1 ? ' · ' + quem(g.n) : '');
    linhas.push({ cls: 'pos', img: g.meta.icon || '', nome, sub });
  }
  if (typeof TAUNT !== 'undefined' && TAUNT.f && !TAUNT.f.dead && TAUNT.ticks > 0) {
    const sub = (TAUNT.name ? tr(TAUNT.name) + ' · ' : '') + seg(TAUNT.ticks);
    linhas.push({ cls: 'pos', img: TAUNT.icon, nome: tr('AGRO'), sub });
  }

  // Efeitos negativos ativos, agrupados por habilidade.
  const grupos = new Map();
  for (const f of allFighters()) {
    if (!f || f.dead || !f.negs) continue;
    for (const e of f.negs) {
      const g = grupos.get(e.skill) || { n: 0, t: 0 };
      g.n++; g.t = Math.max(g.t, e.t);
      grupos.set(e.skill, g);
    }
  }
  for (const [id, g] of grupos) {
    const sk = SKILL_DEFS[id];
    const eff = SKILL_EFFECTS[sk.eff];
    linhas.push({ cls: 'neg', skill: id, img: 'skills/' + id + '.png', nome: tr(sk.name), sub: tr(eff.label) + ' · ' + seg(g.t) + ' · ' + quem(g.n), dica: skillDesc(id, en) });
  }

  // Avisos de habilidades recém-conjuradas (cura, essência, recarga, chefes).
  // Quando a habilidade já aplicou um efeito negativo, o chip ativo acima basta.
  for (const n of STATUS_NOTICES) {
    if (n.skill && grupos.has(n.skill)) continue;
    linhas.push({
      cls: n.cls,
      img: n.icon,
      nome: tr(n.name),
      sub: (n.label ? tr(n.label) + ' · ' : '') + seg(n.ttl - n.t),
      dica: n.skill ? skillDesc(n.skill, en) : '',
      skill: n.skill
    });
  }
  const html = linhas.length
    ? linhas.map((l) => {
        const aberto = l.skill && STATUS_OPEN.has(l.skill);
        const desc = aberto && l.dica ? `<span class="status-chip-desc">${l.dica}</span>` : '';
        return `<div class="status-chip ${l.cls}${aberto ? ' open' : ''}" title="${l.dica || ''}"${l.skill ? ` data-skill="${l.skill}"` : ''}><span class="status-chip-icon">${l.img ? `<img src="${l.img}" alt="">` : ''}</span><span class="status-chip-main"><span class="status-chip-name">${l.nome}</span><span class="status-chip-sub">${l.sub}</span>${desc}</span></div>`;
      }).join('')
    : `<div class="status-chat-empty">${en ? 'No active effects' : 'Sem efeitos ativos'}</div>`;
  // Só toca no DOM quando algo realmente mudou.
  if (html === STATUS_HTML_LAST && contador.textContent === String(linhas.length)) return;
  STATUS_HTML_LAST = html;
  contador.textContent = String(linhas.length);
  lista.innerHTML = html;
}
let STATUS_HTML_LAST = '';

// Toque (mobile) ou clique em um efeito do painel STATUS abre ou fecha a explicação
// dentro do próprio chip. Guardamos quais estão abertos para sobreviver às renderizações.
const STATUS_OPEN = new Set();
const STATUS_LIST_EL = document.getElementById('status-chat-list');
if (STATUS_LIST_EL) {
  STATUS_LIST_EL.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-skill]');
    if (!chip) return;
    const id = chip.dataset.skill;
    if (!SKILL_DEFS[id]) return;
    if (STATUS_OPEN.has(id)) STATUS_OPEN.delete(id); else STATUS_OPEN.add(id);
    STATUS_HTML_LAST = '';
    renderStatusPanel();
  });
}
