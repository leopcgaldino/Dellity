# Balanceamento adaptativo (DDA) e chefes alternativos — v3.92

## 1. Auditoria do DDA (dificuldade adaptativa invisível)

**Como estava:** rating entre 0,75 e 1,40; subia no máximo ~0,054 por estágio
quando o jogador vencia com vida cheia e tempo sobrando; os multiplicadores
máximos eram modestos (HP de monstros +34%, dano +28%, spawn ~14% mais rápido,
+1 monstro vivo) e o chefe recebia apenas +22%. O desempenho usava 65% vida +
35% tempo restante, então um jogador muito forte (matando tudo em segundos)
ainda encontrava teto baixo e continuava vendo monstros morrerem rápido demais.

**O que foi ajustado (`index.html`, `items.js`):**
- Faixa ampliada para **0,70 – 2,40** (clamp também no load do save).
- Desempenho agora é **60% vida + 40% rapidez** (tempo restante do estágio);
  em estágio de chefe continua usando a vida da equipe.
- Escalada mais responsiva: em domínio total (desempenho ≥ 0,88) o rating sobe
  até **+0,134 por estágio** (antes ~0,05), chegando perto do teto em ~10
  estágios dominados; vitória no limite/sofrida continua aliviando e falhas
  derrubam mais rápido (-0,105 a -0,22 por falha consecutiva).
- Multiplicadores mais fortes no topo: HP de monstros até **×2,47**, dano até
  **×2,19**, HP/dano de chefes até **×2,05**, spawn até **×1,63** mais rápido e
  até **+5** monstros vivos simultâneos (respeitando o teto de 20).
- Estágio 5 (tutorial) e arena de teste continuam fora do DDA; save/load foram
  revalidados (rating 99 → 2,4; 0,01 → 0,7; 1,8 permanece 1,8).

**Testes (Chrome headless):** 10 vitórias dominantes consecutivas em estágio
normal levaram o rating de 1,0 a 2,34 (deltas de +0,1342, desempenho 1,0);
20 vitórias seguintes atingiram o teto 2,4; falhas consecutivas a partir do
teto derrubaram o rating até o piso; vitória com 20% de vida e sem tempo
aliviou 1,50 → 1,432; limpeza de chefe com vida cheia subiu 1,20 → 1,334;
`WAVE <= 5` e `TEST_ARENA` mantiveram todos os multiplicadores em 1.

## 2. Variações alternativas dos chefes (3 por chefe)

Cada chefe base ganhou **3 variações** em `BOSS_VARIANTS` (9 × 3 = **27** novas
entradas; 36 cartas no Teste de Chefes na v3.91, 38 na v3.92 com os dois chefes
alternativos com arte própria da seção 3):

- **Aparência:** mesma folha/arte do chefe base, com tintura de sprite em cache
  (`bossTintedSprite`) + cor de aura/ondas de choque própria — sem novos assets.
- **Nome e dificuldade:** nome próprio e multiplicadores crescentes por tier
  (variação 1: PV ×1,30 / dano ×1,15; variação 2: PV ×1,65 / dano ×1,30;
  variação 3: PV ×2,05 / dano ×1,50).
- **Habilidades:** cada variação tem um conjunto próprio de 3–4 habilidades
  (usando `SKILL_DEFS` existentes, com efeitos/raios diferentes) e ritmo de
  conjuração mais rápido por tier (1ª em 230/210/190 ticks; depois a cada
  480/440/400 ticks).
- **Golpes/rotação:** cada variação tem uma rotação própria de golpes do chefe
  (ex.: Medusa alterna maré em momentos diferentes; General alterna
  slash/storm/stomp/heal; Ogro prioriza trovão/pisão/chute; Samurai alterna
  mergulhos/gritos/esquiva; Coração Glacial alterna barreira/raio/zero; etc.).
- **Rodízio das ondas:** ondas 5–40 usam os chefes base; ondas 45–80 usam a
  variação 1; 85–120 a variação 2; 125–160 a variação 3; depois repete 1–3.
  O Teste de Chefes lista base + 3 variações de cada um (36 cartas, mais as 2
  bases novas da seção 3 = 38 no total) com prévia tintada, nome, tier e
  multiplicadores.
- **i18n:** os 27 nomes de variação ganharam tradução em inglês.

| Chefe base | Variação 1 | Variação 2 | Variação 3 |
|---|---|---|---|
| MEDUSA ABISSAL | MEDUSA CARMESIM | MEDUSA GLACIAL | MEDUSA ÁUREA |
| OLHO DO VAZIO | OLHO RUBRO | OLHO ESMERALDA | OLHO ÂMBAR |
| SERAFIM SANGRENTO | SERAFIM GLACIAL | SERAFIM PÚTRIDO | SERAFIM DOURADO |
| GENERAL SANGRENTO | GENERAL GÉLIDO | GENERAL PÚTRIDO | GENERAL SOMBRIO |
| BEBÊ MONSTRUOSO | BEBÊ CARMESIM | BEBÊ GLACIAL | BEBÊ PÚRPURA |
| OGRO DE GUERRA | OGRO ÍGNEO | OGRO GÉLIDO | OGRO PÚRPURA |
| SAMURAI CAÍDO | SAMURAI GLACIAL | SAMURAI DOURADO | SAMURAI PÚTRIDO |
| CORAÇÃO GLACIAL | CORAÇÃO CARMESIM | CORAÇÃO ÁUREO | CORAÇÃO PÚTRIDO |
| SENTINELA DE OBSIDIANA | SENTINELA RUBRA | SENTINELA ÁUREA | SENTINELA ESMERALDA |

**Validação (Chrome headless):** integridade das 27 variações (nomes únicos,
cores distintas por chefe, skills válidas e distintas do base, rotação
presente); spawn das 36 entradas conferindo nome, HP, dano, tintura, skills,
rotação e cadência; simulação de 2000 ticks por entrada confirmando que todas
as variações visitam os estados de golpe da própria rotação e conjuram todas
as suas habilidades; tintura de sprite testada em pixel; seletor com 36 cartas
e escolha automática por onda (45 → variação 1, 90 → variação 2); **0 erros de
console**.

## 3. Chefes alternativos com arte própria (v3.92)

Como o projeto não tem um asset chamado "golem", o "gigante" foi mapeado para o
chefe **OGRO DE GUERRA** (`ogre_sheet.png`, sheet 5); o outro é baseado no chefe
**BEBÊ MONSTRUOSO** (`bebe_sheet.png`, sheet 4). Em vez de apenas tintura, cada
um ganhou uma **spritesheet nova**, derivada da original, mantendo o mesmo grid,
a mesma contagem/ordem de quadros e todos os movimentos:

| Chefe | Folha | Grade | Pivô dos pés | Aparência | Habilidades | Rotação de golpes |
|---|---|---|---|---|---|---|
| BOSS XI · GOLEM DE PEDRA | `golem_sheet.png` (1728×1536) | 9×8, 192 px | (100, 178) | pedra musgo/bronze, 2% mais largo e 4% mais baixo, contorno rochoso | `martelada`, `estacas_cristal`, `pilar`, `maca` | `stomp`, `smash`, `slam`, `thunder`, `slam` |
| BOSS XII · BEBÊ ABISSAL | `bebe_abissal_sheet.png` (1728×768) | 9×4, 192 px | (98, 179) | cabeça azul-osso, corpo violeta, ácido ciano, 4% maior | `nevoa_fantasmal`, `esporos_toxicos`, `gueiser_gosma`, `sopro_corrosivo` | `vomit`, `vomit`, `attack` |

- **Integração:** novas entradas em `BOSS_SHEETS` (flags `ogre`/`baby`
  reutilizam `updateOgre`/`updateBaby` e as tags de quadros; largura de colisão
  ajustada de 84→87 no ogro e 80→84 no bebê), `BOSS_DEFS` (BOSS XI: 72.000 PV;
  BOSS XII: 66.000 PV; dano ×2), `BOSS_SKILL_SETS` (11 conjuntos) e frases de
  entrada próprias. Cadência de skills: 230/460 ticks no Golem e 230/450 no Bebê.
- **Seletor e rodízio:** entram como cartas **BASE** no Testar Bosses (38 cartas
  no total, com prévia renderizada da nova arte). Permanecem fora do rodízio
  normal das ondas (`WAVE_BOSS_COUNT = 8`), assim como a Sentinela de Obsidiana;
  `spawnBoss(i, variante)` ignora variante inexistente para esses índices.
- **Áudio e i18n:** `BOSS_ELEMENT` 9 = `earth` e 10 = `poison`; Golem usa
  impacto pesado + `stomp` no golpe básico e `bossRoar`; Bebê Abissal usa
  `demonRoar`; nomes e frases dos dois têm tradução EN.
- **Assets e versão:** `tools/gen-sprite-bounds.ps1` regerado com os bounds e
  bytes das duas folhas em `sprite-bounds.js`; service worker `v4.06`; versões
  de `skills.js?v=9`, `sfx.js?v=8`, `i18n.js?v=55`, `sprite-bounds.js?v=3.03`;
  app web e Android **v3.92 / 3.92.0 / versionCode 5**.

**Validação (Chrome headless):** 38 cartas do seletor (11 bases + 27 variações)
com nome, folha, PV, dano, barras, tintura, skills, rotação e cadência
conferidos; todas as 38 prévias com pixels desenhados; 0 erros de console.
Simulação de 2400 ticks: Golem visitou `idle/recover/slam/smash/stomp/thunder`,
conjurou as 4 skills e gerou espinhos e raios; Bebê Abissal visitou
`attack/idle/recover/vomit`, conjurou as 4 skills e gerou poças de ácido. Frases
de entrada, roteamento de sons e chaves EN verificados; partidas em andamento
com os dois chefes capturadas em tela. Rodízio original preservado (onda 45 →
variação 1; 90 → 2; 125 → 3; 165 → 1). Android recompilado com
`assembleDebug` + `bundleRelease` e assets novos/service worker `v4.06`
confirmados dentro do APK e do AAB.
