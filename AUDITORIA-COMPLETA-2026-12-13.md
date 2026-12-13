# Auditoria completa — Dellity

**Data:** 13/12/2026
**Base:** `main` @ `8f08764` (*Fix lazy-loaded boss previews and field effect art*, v3.62)
**Escopo:** 100% do código de jogo (`index.html`, `ui.js`, `items.js`, `cards.js`, `skills.js`, `i18n.js`, `auth.js`, pacotes de itens, `sw.js`, CSS e assets).
**Método:** análise estática em cinco frentes paralelas (duas metades do script inline, `ui.js`, dados do jogo, auth/i18n/PWA/CSS), seguida de verificação manual dos achados de maior impacto. Nada foi alterado no jogo; este arquivo não foi commitado.
**Limitação:** não há Node/browser neste ambiente, então as medições são de código, não de profiler. Itens que dependem de confirmação visual estão marcados com *(conferir em runtime)*.

> **Status:** as correções dos lotes 1–4 estão aplicadas na branch `fix/auditoria-completa` e validadas em Chrome headless. O que foi corrigido, como foi testado e o que ficou de fora estão em **`CORRECOES-2026-12-13.md`**. Este relatório permanece como diagnóstico original.

---

## 0. Números do repositório

| Área | Tamanho |
|---|---:|
| `.git` (working) | 159,5 MB |
| pack do Git | 72,6 MB |
| assets totais | ~107 MB |
| `audio/` | 20,8 MB (10 arquivos, ogg+mp3) |
| imagens no root | 39,4 MB (87 arquivos) |
| `cards/` | 14,1 MB |
| `scenes/` | 11,5 MB |
| `icons/` | 11,4 MB (513 arquivos) |
| `monsters/` | 8,5 MB (118 arquivos) |
| código | ~1,1 MB |

O primeiro carregamento ainda puxa arte pesada (heróis, cenário e NPC), e o service worker não conhece `sprite-bounds.js`.

---

## 1. Resumo executivo — 12 itens mais urgentes

| # | Sev. | Item | Onde |
|---|---|---|---|
| 1 | **CRÍTICO** | Save da nuvem sobrescreve progresso local mais novo, sem comparar `savedAt`, e recarrega a página | `auth.js:309-317` |
| 2 | **CRÍTICO** | Logout apaga o save local mesmo com `pendingSave` não enviado ao Firestore | `auth.js:439-449` |
| 3 | **CRÍTICO** | Troca de conta grava `LAST_UID` e apaga o save local antes do reconcile dar certo | `auth.js:263-291` |
| 4 | **ALTO** | `updateFx()` roda 2× por passo: buffs expiram na metade do tempo e regen cura 2× (4× em 2x) | `index.html:6871` + `ui.js:3137` |
| 5 | **ALTO** | XP por abate (10/kill) é inalcançável; só resta XP de estágio | `index.html:5220-5225` vs `5513` |
| 6 | **ALTO** | `ITEM_UID` reinicia em 1 a cada load → UIDs duplicados e mercado aprimora o item errado | `items.js:548,838,1129` |
| 7 | **ALTO** | Equipar de uma pilha compartilha o mesmo objeto com a bolsa → duplicação ao aprimorar | `items.js:1385-1392` |
| 8 | **ALTO** | 7 monstros da cripta caem na tabela de loot tier 1 (inclui Stonehide Ogre tier 4) | `items.js:1728-1751,1840` |
| 9 | **ALTO** | `keyFromSrc()` casa por sufixo sem `/`: VFX de 4 heróis usam bounds do corpo | `index.html:487` |
| 10 | **ALTO** | `cryptSheet()` seta `img.src` direto e baixa ~42 PNGs no primeiro paint | `index.html:2943` |
| 11 | **ALTO** | Mercado mantém o render do jogo rodando **e** um segundo loop de canvas | `ui.js:995-999,3160-3166` |
| 12 | **ALTO** | `statTotals()` é recalculado a cada golpe e a cada frame de movimento; painel STATUS rebuilda `innerHTML` 10×/s | `items.js:1281-1312`, `index.html:2452`, `skills.js:247` |

---

## 2. CRÍTICO — perda de progresso / estado

### 2.1 Nuvem sobrescreve save local mais novo — `auth.js:309-317`
```js
if (hasCloud) {
  if (!local || JSON.stringify(local) !== JSON.stringify(cloud)) {
    if (!writeLocal(cloud)) { ... }
    setStatus('Save da nuvem carregado. Recarregando...', 'syncing');
    hardReload();
```
`reconcileCloud()` trata a nuvem como fonte absoluta. `pushCloud()` até tem proteção por timestamp (`auth.js:349-357`), mas o fluxo de boot não usa nada disso. Cenário real: jogar offline/instável, o push atrasa (debounce de 1,4 s em `auth.js:389-393`), fechar a aba → na próxima sessão o save local mais novo é substituído pelo antigo e a página recarrega.

**Correção:** no reconcile, comparar `savedAtOf(local)` com `savedAtOf(cloud)` com margem de relógio; se local for mais novo, empurrar local (ou abrir escolha explícita). Nunca recarregar depois de perder dados.

### 2.2 Logout destrói o save local sem flush — `auth.js:439-449`
```js
try { if (state.fbAuth) await state.fbAuth.signOut(); } catch (e) { /* ignore */ }
try {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem(LAST_UID_KEY);
  localStorage.removeItem(IMPORT_KEY);
} catch (e) { /* ignore */ }
```
Se o último `pushCloud` falhou ou ainda estava em `state.pendingSave`, o progresso existe só no localStorage — que é apagado logo em seguida. O `confirm()` promete que está na nuvem.

**Correção:** antes de limpar, `await pushCloud(state.pendingSave || readLocal(), { force:true })`; abortar o logout se falhar, mantendo o save local.

### 2.3 Troca de conta apaga antes de confirmar — `auth.js:263-291`
`LAST_UID_KEY` é gravado antes do reconcile e `removeItem(SAVE_KEY)` roda quando `switched && !imported`. Se a leitura/escrita da nuvem falhar (rede, regras), o save local sumiu e a próxima sessão da conta antiga também o considera “de outra conta”. **Correção:** só marcar o UID após reconcile bem-sucedido e manter saves separados por UID (ou preservar o antigo até confirmação).

### 2.4 Bolsa sem limite + save inteiro a cada 2,5 s — `items.js:1213-1227,1129-1146`, `ui.js:3148`
`addToBag()` nunca recusa e `saveGame()` serializa `BAG`/`EQUIP` inteiros. Ao estourar o ~5 MB do localStorage, o `catch` engole o erro e **os saves param em silêncio**. **Correção:** limite de slots/prune, schema compacto, checagem de tamanho e aviso visível de quota.

---

## 3. Bugs de lógica e gameplay

### ALTO

| Local | Problema | Impacto / correção |
|---|---|---|
| `index.html:6871` + `ui.js:3137` | `updateFx()` chamado em `updateMonsters()` **e** no loop principal; a 2x são 4 chamadas por passo | `tickFx` decrementa `e.t` (`index.html:2485`): buffs de 300–480 ticks duram metade; regen (`e.t % 60`) cura 2–4×. Remover uma das chamadas. |
| `index.html:5220-5225` + `5513` | `killMonster()` grava `m.counted = true`; o bloco que paga `KILL_XP` exige `!m.counted` | XP por abate nunca paga (`KILL_XP=10`, `index.html:4880`). Com 40–200 kills/estágio, a progressão fica ~10× mais lenta. Pagar dentro de `killMonster`. |
| `items.js:548,621,838,1129` | `ITEM_UID` não é salvo nem restaurado; novos itens repetem `item_1`, `item_2`… | `resolveGearTarget` busca por `uid` (`items.js:838`) e pode aprimorar/consumir o item errado. Restaurar contador a `max(uid)+1` ou usar UUID. |
| `items.js:1385-1392` | `target[slotKey] = slot.item` mantém o mesmo objeto na pilha restante (e `autoEquipRings` faz igual em `1449`) | Aprimorar o equipado também altera a pilha: duplicação de nível/item. Clonar (`cloneGearItem`) ao equipar. |
| `items.js:1728-1751,1840` | `MON_LOOT` tem 19 chaves; faltam `crypt_guard`, `crypt_sentinel`, `wandering_zombie`, `corpse_walker`, `goblin_scout`, `cavern_spider`, `stonehide_ogre` | Todos caem no fallback tier 1 / `itemChance 0.14`, sem `goldMul`. Incluir as 7 entradas. |
| `index.html:487` | `p.endsWith(k)` sem `/`: `vfx_magister.png` casa com `magister.png` (chave anterior no objeto) | Bounds de 160 px aplicados a VFX de 256 px → recorte/offset errado em Magister, Hierofante, Huntress e Santuário. Exigir `p === k || p.endsWith('/'+k)` ou ordenar por tamanho. |
| `auth.js:269-275` | Guard `state.reconciling` é um slot único; o `finally` de um reconcile antigo limpa o do novo | Troca rápida A→B pode rodar reconciles concorrentes. Só limpar se ainda for o mesmo UID. |

### MÉDIO

| Local | Problema | Correção |
|---|---|---|
| `index.html:2752-2758` | `REACH` usa ids legacy (`cavaleiro`, `assassino`, `igq`); nenhum existe em `CHARS` (`index.html:630+`). Tabela tem valores negativos (`-18`, `-13`) | Toda tabela é morta e o golpe cai sempre em `min(localX2, 24)`. Remover ou migrar para ids reais e zerar negativos. |
| `index.html:1957-2005` | Nenhum `SCENES[...]` define `decor`/`torches`; `drawDecor()` retorna sempre. Ainda assim `NPC.img.src='serafim.png'` (1,18 MB) é baixado e `warmNpcFrames` monta 16 canvases | Remover a camada morta + warm-up, ou marcar a cena pretendida. |
| `index.html:3309-3310` | Dano de evento: onda 10 = 0,72; onda 11 = 1,03 | Salto de +43 % entre estágios. Começar o 2º trecho em 0,72. |
| `index.html:7121` | `drawBoss` usa `GROUND + hover`; monstros normais e projéteis usam `GROUND - hover` | Olho do Vazio (`hover:9`) e Coração Glacial (`hover:18`) desenham dentro do chão. *(conferir em runtime)* |
| `index.html:4358-4362` | `m.turnT` nunca é inicializado em `spawnBoss`; `++undefined` = `NaN` | Se o alvo estiver do lado oposto e perto, a Sentinela pode nunca mais virar/atacar. Inicializar `turnT:0` ou usar `(m.turnT|0)+1`. |
| `index.html:4207-4211` | `acidHit` não filtra `dead`/imunidade/bloqueio como `spikeHit` e demais hazards | Regras de dano diferentes para o mesmo tipo de área. Centralizar em um helper. |
| `index.html:5421` + `6889` | `nearestFighter()` não tem chamadas; todos os chefes usam `bossFocus()` (obelisco/taunt) | Comentários prometem “caçar o lutador mais próximo”; comportamento regrediu. Passar `nearestFighter(m)` nos chefes “caçadores” ou remover o helper e corrigir comentários. |
| `index.html:1531-1537,1685-1688` | `ART_FRAME_CACHE` pré-monta **todos** os quadros da cena (10–11 × 640×652 ≈ 1,67 MB cada) e nunca evicta | ~18 MB na cena padrão e ~50 MB após visitar as 3. Limitar ao quadro atual ou liberar a cena anterior. |
| `index.html:1690-1697` | Fade desenha dois canvases 640×652 por frame via `blendCanvas` | Durante 0,5–1,5 s de cada troca, 2 blits full-screen/frame. Pré-misturar em etapas ou cachear o blend. |
| `index.html:584-589` | `poolTake()` faz `for (k in o) delete o[k]` | Destrói hidden class a cada partícula; anula o pooling. Resetar campos conhecidos. |
| `index.html:964-978,7670` | Retry de prefetch sem limite (`setTimeout(build, 300/400)`) | Um 404 gera timer infinito a cada 300–400 ms. Limitar tentativas e abortar no `error`. |
| `index.html:2143-2159` | `damagePool`/`healPool`/`gainEssence` chamam `syncPool()` (varre todos os lutadores) a cada hit | Dúzias de varreduras por tick em onda cheia. Marcar dirty e sincronizar 1×/tick. |
| `cards.js:103,108,127-131` | `cardWeight()` é usado como chance de entrar no deck **e** como peso de sorteio | Peso 0,4 vira ~6× mais raro que peso 1, não 2,5×. Separar inclusão de amostragem. |
| `cards.js:176-197` | `CARD_FRAME` só cobre `med_`/`pos_`; as 7 cartas `neg_` não têm frame | Arte negativa esticada (`background-size:100% 100%`) em vez de recortada. |
| `cards/flip/pos_10_flor_dourada.webp` | Arquivo de **0 byte** | A virada dessa carta fica vazia (`cards.js:172`). Regerar o WebP. |
| `skills.js:89` | `FIELD_SKILLS.lightning = 'meteoro'` | Evento “Raio Carmesim” mostra “Meteoro Flamejante” e aplica burn. Criar skill de raio. |
| `items.js:1831-1834` | `normalItemChance()` tem teto `0.02` | Diferenciação de `itemChance` por tier é achatada. Aplicar o cap depois do bônus ou remover. |
| `items.js:994` | `defaultBag()` usa `ACCESSORY_PACK_BASES.find(...)` sem fallback | Se `accessory-pack.js` falhar/renomear, `makeItem(undefined)` quebra o boot. Adicionar base embutida/guard. |
| `items.js:1092-1102` | `Object.assign(OPTIONS, data.options)` com save do usuário | Save adulterado com `__proto__` pode poluir prototypes. Filtrar chaves conhecidas. |
| `items.js:1251` + `ui.js:2249-2257` | `removeFromBag` deixa `null`; quick bag usa `BAG.slice(0,8)` | Slots vazios no início escondem itens posteriores. Compactar após remoção ou filtrar nulos. |
| `ui.js:2249-2257` | Guard `quickSig === sig && children.length === 8` nunca fecha com `BAG < 8` | Rebuild de `innerHTML` 2×/s para sempre e grid com menos de 8 células. Comparar `slice.length` e preencher vazios. |
| `ui.js:1190-1200` | `newGame()` → `resetProgress()` zera `OPTIONS.language`, mas `GAME_LANG` não é reaplicado | UI fica em inglês com opções mostrando “Português”; próximo save grava `pt`. Recarregar ou não resetar idioma. |
| `ui.js:3160-3166` | `render()` do jogo roda em todas as telas, inclusive mercado | Trabalho de canvas atrás de tela opaca. Pular quando `UI_SCREEN==='market'`. |

---

## 4. Performance

### ALTO

| Local | Problema | Correção |
|---|---|---|
| `ui.js:995-999,3160-3166` | `loop()` continua desenhando a cena a 60 fps enquanto `marketLoop()` desenha o mercado (1280×960) no mesmo rAF | Dois loops simultâneos. Parar `render()` no mercado e/ou throttle do mercado. |
| `items.js:1281-1312` + `index.html:2452-2458,5599,7335` | `fxMul()` chama `statTotals()` (equipment + skills + passivas) a cada avaliação; movimento chama por frame e `rollHit` chama duas vezes | Cachear totais por personagem com dirty flag; `fxMul` receber totais prontos. |
| `skills.js:247,278-353` | `renderStatusPanel()` a cada 6 ticks (10×/s), rebuild de arrays + `innerHTML`, mesmo com painel oculto | Renderizar só quando o conteúdo mudar e o painel estiver visível. |
| `index.html:2943` | `cryptSheet()` usa `im.src` (eager); `forestSheet()` usa `im.__asset` (lazy) | ~42 PNGs da cripta no boot. Padronizar `im.__asset`. |
| `index.html:1649-1688` | Cache de quadros de cenário sem limite (~50 MB) | Ver §3. |
| `sw.js:91-99` | Todo GET same-origin é cacheado sem limite; ~65 MB de arte/áudio e variantes `?v=` | Whitelist + poda + não cachear áudio/arte de monstro. |
| `index.html:1350-1358,2104` | `activeTorches()` sempre retorna `[]` (nenhuma cena tem `torches`) e é chamado 2×/frame | Remover loops e `getTorchGlow`. |
| `index.html:6978-6981,5242-5248,5274-5290` | Alocações por frame: `monsterFrame` cria array/objeto por monstro, `MONSTERS.filter/some` e `Map/Set/filter` por tick | Hoistar arrays, reusar objetos, cachear por ficha. |

### MÉDIO

| Local | Problema |
|---|---|
| `ui.js:2492,2529,2553` | HUD reescreve texto PT a cada 90–180 ms mesmo sem mudança; i18n re-traduz via MutationObserver |
| `ui.js:915,936,962,819,846` | Compra/upgrade no mercado re-renderiza bolsa **oculta** e HUD completo |
| `ui.js:2824-2840` | Clicar num slot da bolsa reconstrói a grade inteira só para mudar o destaque |
| `ui.js:1522-1536` | Tooltip: `innerHTML` seguido de leitura de `offsetHeight` a cada `pointerover`; não fecha em re-render |
| `ui.js:2315-2337` | `renderLootChat` volta o scroll ao topo em cada auto-equip |
| `ui.js:434-446` | Primeira abertura do mercado baixa 14 JPGs (~3,8 MB) + 5 NPCs de uma vez |
| `ui.js:3059-3071` | F9 instrumenta 11 métodos de canvas e nunca restaura ao desligar |
| `ui.js:2664-2668` | Trocar o `<select>` de upgrade o substitui e perde foco/teclado |
| `skills.js:243-245` | `.filter()` de `SKILL_CASTS`/`STATUS_NOTICES` aloca arrays a cada frame mesmo vazios |
| `index.html:4601-4755` | Gradientes criados por frame nos avisos de AOE dos chefes |
| `index.html:6937-6947` | Números de dano com 2 `fillText` + `font` por pop (até 80 pops = 160 textos/frame) |
| `index.html:7281` + `7260-7276` | `P.crouch` forçado a `false`; `P.roll.t` nunca positivo → ramos mortos e custo inútil |
| `index.html:6602-6630` | `eb_vortex` desenha 18 elipses com `save/translate/rotate/restore` por frame |
| `ui.css:68-76,107-113,418-422,833` | Fundo com SVG turbulence + `mix-blend-mode` + `box-shadow` inset; 26 brasas com `box-shadow`; `box-shadow` animado; `backdrop-filter` full-screen |
| `ui.css:39-40` | `Cinzel`/`Cormorant Garamond` nunca carregadas (sem `@font-face`/link) — tipografia cai para Georgia |
| `i18n.js:1435-1450` | `MutationObserver` no `body` inteiro re-localiza cada nó de HUD/bolsa/chat |
| `items.js:1383` (`i18n.js:1383`) | `Object.keys(ITEM_SUFFIXES).sort()` a cada nome de item |
| `items.js:1429-1471,1529-1553` | Auto-equip varre a bolsa por slot, O(n²) para anéis e rebuild de HUD/loot por drop |

---

## 5. Código morto e dados órfãos

### Script inline
- `index.html:1109-1127` — bloco de layout abandonado: `PH`, `STAGE_K`, `STAGE_H`, `STAGE_Y`, `CARDS_H`, `PAD*_Y/H`, `HINT_Y`, `setStageTransform`, `setPortraitTransform`.
- `index.html:1946-2102` — camada de decoração/NPC/GOAT/`NPC_FALAS` inteira inalcançável (`drawDecor` retorna na 1ª linha); inclui `serafim.png` 1,18 MB e 16 canvases.
- `index.html:1363-1475` — `buildLava()` + cena `lava` (não está em `SCENES`).
- `index.html:1635-1647,1565-1566` — `artScene`/`SCENE_CACHE`/`SCENE_CACHE_MAX` inúteis (todas as cenas têm `anim`).
- `index.html:1672-1682` — ramo `s.blink` inalcançável.
- `index.html:1350-1358,2106` — `buildVignette()`/`VIG_CANVAS` nunca usados.
- `index.html:4924` — `ATTR_KEYS` sem referências.
- `index.html:5352` — `toggleFight()` sem chamadas.
- `index.html:5421` — `nearestFighter()` sem chamadas.
- `index.html:3632,3665` — `m.barrierT` escrito e decrementado, nunca lido.
- `index.html:6904`, `5265`, `5704`, `7339`, `5641`, `5512` — `lastRoll`, `waveSpawned`, `menuSel`, `P.prevY`, `c._frameW/H`, `m.killer` write-only.
- `index.html:7618-7624` — `ASSET_MANIFEST` + `window.__assetManifest` só existem como hook de debug.
- `index.html:568` — `window.__perfAssets` exposto sempre.
- `index.html:1155-1181` — teclas de debug de produção: `1–9` invocam monstros; `0` limpa a arena; `, . / ; \ = - \`` invocam chefes; `[ ]` trocam a família da onda; `r` reinicia o jogador; `b` troca cenário; `l` mata o jogador; `n` invoca o dragão. Sem gate de `?debug`.
- `index.html:964-978,7670` — retries sem limite (ver §3).

### `ui.js`
- `ui.js:12-31` — `borderPx`, `wrapText`, `rectPx` sem chamadas (apenas `rectPx` é usado por `borderPx`).
- `ui.js:84,91,96-97,268` — `CHAR_TAB`, `LAST_TOAST_TIME`, `previewBoxes`, `TOASTS`, `charIndexById`.
- `ui.js:984-994` — `marketRest()` morto (nenhuma ação `rest`).
- `ui.js:1912-1916` — `toggleOption('scene')` morto; referencia cenas inexistentes `lava`/`unknown`.
- `ui.js:889-899` — ramo “NPC sem loja” inalcançável.
- `ui.js:2134-2145` — barra de ações base (Z/X/SPC/P) inalcançável (todos têm `ABIL`).
- `ui.js:1871-1875,1838-1854` — `pack`/`SCENE_THUMBS` sem cenas correspondentes.
- `ui.js:913,924,934` — caminhos “Bolsa cheia” inalcançáveis (bolsa ilimitada), mas `marketCraft` não checa `addToBag` — se um limite voltar, armas forjadas somem.
- `ui.js:1970-1974` — **(falso positivo verificado)** `clearBossArena()` desliga `TEST_ARENA` via `clearCombatFx()` (`index.html:2188`).

### `items.js` / `cards.js` / `skills.js`
- `items.js:482,1155,1268,1274` — `PREFIXES`, `hasSave`, `bagFindItem`, `consumePotion` sem chamadas.
- `items.js:234` — `packType` em 192 bases, nunca lido.
- `items.js:296,318,703,750,876-889` — `nameEn` não é copiado para o item; parâmetros `opts`/`ci` ignorados; `makeLootItem` exclui por nome (variantes de pack se anulam).
- `items.js:556-584` — `makePotion`/`makeMaterial` reconstroem definições a cada drop.
- `items.js:16-40` — `CHAR_SHOP_PRICES` e `sort` no-op (todos os preços iguais).
- `cards.js:182,186` — frames de `med_06_chave`/`med_10_arvore` sem carta correspondente.
- `cards.js:9-13` — comentário diz 15 cartas; `CARD_DEFS` tem 25.
- `skills.js:25-26` — `chuva_acida` e `garra_pegajosa` sem boss/evento (arte órfã).
- `skills.js:59` — helper `seg` local sem uso; `182` (`c.boss`) e `193` (`sk.power`) mortos.
- `cards.js:306-399` vs `401-491` — `applyCardEffect` duplicado PT/EN (~90 linhas cada), já divergente.

### Assets órfãos
- ~100 ícones em `icons/abilities*` nunca referenciados (~2 MB).
- 5 cartas + 5 flips mortos (`neg_06`, `neg_08`, `neg_10`, `med_06`, `med_10`): ~2,45 MB.
- 2 artes de skill mortas (~18 KB) + ~42 ícones legados (~35 KB).
- `cards/flip/pos_10_flor_dourada.webp` existe mas com 0 byte (não é órfão, é corrompido).

---

## 6. PWA, i18n, CSS e acessibilidade

### PWA (`sw.js`)
| Sev. | Local | Problema |
|---|---|---|
| ALTO | `sw.js:5-36` vs `index.html:467` | `sprite-bounds.js?v=3.00` não está no CORE, mas é síncrono no boot. Offline cai para `BOUNDS_DATA={}` (sprites/hitboxes degradados). `ui-skull.svg` (usado em 6 pontos do CSS) também falta. |
| ALTO | `sw.js:91-99` | Cache ilimitado de todo GET (arte/áudio/`?v=`) → quota e possível evicção do shell. |
| MÉDIO | `sw.js:69,83,95` | `cache.put` sem checar `res.ok`/status: um 404/500 pode virar `ui.js` em cache. |
| MÉDIO | `sw.js:64-73` | Navegação network-first sem timeout; qualquer rota/404 cai no `index.html` e é cacheada. |
| BAIXO | `sw.js:4` | `CACHE='dellity-shell-v3.71'` vs rodapé `v3.62` — drift de versão (hoje todos os `?v=` batem). |

### i18n
| Sev. | Local | Problema |
|---|---|---|
| ALTO | `index.html:166` vs `i18n.js:23` | Título do menu é `CASTELO` + `<span>SOMBRIO</span>`; a chave é `'CASTELO SOMBRIO'`. Em inglês o título principal fica em português. |
| MÉDIO | `ui.js:1277-1282,1346-1358,1818-1819,2075-2079` | Strings sem chave: `EQUIPE CHEIA`, `ESCOLHA AO MENOS UM`, `FORA DE JOGO`, `FORA DA EQUIPE`, `FRONTEIRA`, `CONTROLE NA BATALHA`, textos de velocidade 2x. |
| MÉDIO | `i18n.js:1435-1450` | MutationObserver global re-traduz todo o HUD a cada mutação. |
| BAIXO | `i18n.js` | 154 entradas sem uso, 17 chaves duplicadas (só `'Castelo Sombrio'` difere: `409` vs `1176`), plurais errados (`1 stages`), placeholders `{item}`/`{n}` não interpolados. |
| BAIXO | `index.html:390-431` | Bloco de créditos parcialmente traduzido (nomes de packs/linhas). |

### CSS / UX
| Sev. | Local | Problema |
|---|---|---|
| MÉDIO | `ui.css:39-40` | Fontes `Cinzel`/`Cormorant Garamond` nunca carregadas. |
| MÉDIO | `ui.css:68-76,107-113,418-422,833` | Efeitos full-viewport caros (turbulence + blend + inset shadow, 26 brasas, box-shadow animado, backdrop-filter). |
| MÉDIO | `ui.js:2383-2395` | `showToast(title, sub, …)` ignora `sub`; todo texto explicativo/erro some. `.toast-sub` no CSS é morto. |
| MÉDIO | `index.html:7681` + `auth.js:144-156` | Diálogo `aria-modal` sem trap de foco, sem restaurar foco, sem `aria-expanded`. |
| BAIXO | `index.html:462` | Container de toasts sem `role="status"`/`aria-live`. |
| BAIXO | `index.html` | 55 de 63 botões sem `type="button"`; falta `meta description`/Open Graph. |
| BAIXO | `ui.css` | Seletores mortos: `.font-title`, `.rule`, `.panel-scroll*`, `.equip-slot .slot-empty`, `.ability-key`, `.loot-icon img`, `.toast-sub`; classes usadas sem CSS: `.shop-item-info`, `.shop-char-icon`, `.account-open`. Comentários em mojibake. |
| BAIXO | `ui.js:3022-3043` | `drop` de arquivo externo sem `preventDefault` navega para fora do jogo. |
| BAIXO | `ui.js:2964-2988` | Atalhos não ignoram Ctrl/Cmd/Alt nem foco em input. |
| BAIXO | `ui.js:159-173` | Troca de faixa duas vezes em 1,5 s deixa o player anterior tocando. |
| BAIXO | `ui.js:105-114` | Música automática sempre retorna `forest`; ramo `combat` inalcançável. |
| BAIXO | `ui.js:3175` + `1168` | `OPTIONS.auto = true` forçado no load e em todo run, anulando a preferência salva. |

---

## 7. O que foi verificado e está OK (para não reabrir)

- `clearBossArena()` **desliga** `TEST_ARENA` via `clearCombatFx()` (`index.html:2188`) — o alerta em contrário é falso positivo.
- 163 `id`s únicos; todos os alvos de `aria-controls`/`aria-labelledby` existem; sem `<form>`; sem aninhamento inválido.
- Todos os 396 caminhos literais de asset existem no disco (exceto o WebP de 0 byte).
- Todas as 199 chaves de `SPRITE_BOUNDS` e os `?v=` do CORE batem com o `index.html` hoje.
- Não há arrays de partículas sem limite (pops 80, sangue 420, chuva 340, etc.).
- `saveGame` valida `version === 3`; sem migração quebrada no load.
- Todos os `save()` de canvas no intervalo de render têm `restore()` correspondente.
- Drop tables não sorteiam `undefined` (há fallback); o problema é o fallback ser tier 1.
- Nenhum `console.log` em hot path; `auth.js` tem 2 `console.warn` de debug.

---

## 8. Ordem de correção recomendada

**Lote 1 — integridade de dados (fazer primeiro, é o que perde progresso)**
1. Reconcile por `savedAt` (`auth.js:309`).
2. Flush antes do logout (`auth.js:439`).
3. UID de item persistido + migração (`items.js:548`).
4. Clone ao equipar (`items.js:1385`).
5. Guard de quota no `saveGame`.

**Lote 2 — gameplay quebrado (baixo risco, alto impacto)**
6. Remover uma chamada de `updateFx` (`index.html:6871` **ou** `ui.js:3137`).
7. Pagar `KILL_XP` no `killMonster`.
8. `MON_LOOT` da cripta.
9. Bounds por sufixo com `/` (`index.html:487`).
10. `turnT` da Sentinela, hover dos chefes, salto de dano onda 10→11.

**Lote 3 — performance**
11. `statTotals` com cache/dirty flag.
12. Painel STATUS só quando visível/mudou.
13. `cryptSheet` lazy + cache de cenário limitado.
14. Parar render do jogo no mercado + quick bag.
15. Remover retries infinitos e `poolTake` delete.

**Lote 4 — limpeza**
16. Camada decor/NPC morta + `serafim.png`.
17. Teclas de debug atrás de `?debug`.
18. Blocos mortos de layout/lava/SCENE_CACHE.
19. Assets órfãos (cartas, ícones, skills).
20. i18n: título do menu, strings do `ui.js`, observer.

**Lote 5 — PWA/UX**
21. CORE com `sprite-bounds.js`/`ui-skull.svg`; cache com whitelist e `res.ok`.
22. `showToast` com `sub`; fontes; foco do diálogo; toasts com `aria-live`.

---

## 9. Como medir depois (quando houver browser)

- `?perf=1` já liga o HUD (`ui.js:3056`): FPS, render, update, draw calls, nós DOM e escala.
- Medir antes/depois: mercado aberto (dois loops), onda cheia com 4 heróis + 16 monstros, primeira magia de cada herói (cache de VFX), troca de cena (blend + memória), 3 min de jogo com painel STATUS aberto.
- Memória: `performance.memory` no Chrome ou DevTools Memory → comparar após visitar as 3 cenas (ART_FRAME_CACHE).
- Offline: DevTools → Application → Cache Storage; conferir se `sprite-bounds.js` está no shell e se o cache não cresceu para dezenas de MB.
