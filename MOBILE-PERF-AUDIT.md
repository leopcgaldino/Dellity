# Auditoria de performance mobile — Dellity

> **Atualização:** as correções foram implementadas na branch `leopcgaldino/perf-mobile`; resultados antes/depois, status item a item e pendências estão na **§9**. O corpo abaixo é o diagnóstico original (antes das mudanças).

Data: 11/12/2026 · Worktree: `perf-mobile` · Auditoria original somente leitura; as correções aplicadas estão na §9.

Alvo primário: Moto G86 (Android, GPU de entrada, ~1080×2400, DPR ~2,6–3, 90 Hz).
Alvos secundários: iPhone 12 (A14, 1170×2532, DPR 3), iPhone 12 mini (375×812 CSS, DPR 3) e telas pequenas em geral.

---

## 1. Resumo (10 linhas)

1. O gargalo não é a resolução do canvas (só 480×420 px por padrão): é **fill rate desperdiçado em sprites com muita área transparente**, somado a custo de comandos 2D, texto e reconstruções de DOM.
2. Os sprites são desenhados como o **quadro inteiro da célula**: o cogumelo tem célula 160×160 mas só 5,7% de pixels opacos; o chefe glacial tem 256×256 com 12%. Isso gera ~8–14× de overdraw no pior caso.
3. No cenário normal em 375×812 medi **58 fps** (teto de 60 no headless), ~130 comandos de canvas/frame e 624 nós de DOM; no estresse (16 monstros + 2 chefes) caiu para **34,8 fps**, ~340 comandos/frame, **76,7 `fillText`/frame** e p95 de 50 ms entre frames.
4. O **registro de drops** reconstrói até 40–60 linhas de uma vez a cada drop: medi **7,6 ms em média e 12,2 ms no pior caso** (desktop), com 400+ nós de DOM criados; é o pior pico garantido por evento.
5. Todos os **19 heróis (17,9 MB / 99,4 MP)**, 13 planilhas de chefe (14 PNGs) e 75 arquivos de monstro são pedidos no início; só o warm-up decodifica 8 heróis (~59 MP ≈ 235 MB em RGBA, no pior caso).
6. O payload de imagens no início é **~42,9 MB**; áudio soma **4,1 MB no Android (ogg)** ou **7,3 MB no iPhone (mp3)**; código 0,58 MB. Em 4G isso significa dezenas de segundos até a primeira batalha.
7. Em 90 Hz o jogo **renderiza em todo rAF (90×/s)** enquanto a lógica é fixa em 60 Hz e sem interpolação: 50% de render extra sem informação nova e movimento com judder; o `while` de catch-up roda até 6 passos (12 no 2×) após um engasgo.
8. O canvas é **fixo em 480×420 independente do DPR** (2,34 px de dispositivo por px de backing no mini): imagem mole, porém barata. Aumentar a resolução sem cortar o desperdício dos sprites multiplicaria o custo.
9. Em telas pequenas: em **320×568 o registro de drops invade 32 px da cena** e o botão DASH é cortado; em paisagem a cena fica **sob a topbar**, com apenas 336 px de largura; não há `safe-area-inset`.
10. Maiores ganhos, em ordem: cortar padding transparente dos sprites; tornar o log de drops incremental; limitar catch-up/render a 60 Hz; carregar só o time/onda atual; corrigir layout de 320×568 e paisagem.

---

## 2. Como foi medido

- Chrome 159 headless via CDP, emulação mobile (`Emulation.setDeviceMetricsOverride`), viewports **375×812 @DPR 3**, **320×568 @DPR 2** e **844×390 @DPR 3**.
- Host de medição: Intel Core i5-8250U (4c/8t, 2017), Intel UHD 620 via ANGLE/D3D11, 8 GB. É um iGPU de entrada, mas **não é um celular**: os ms absolutos servem para comparar cenários e localizar hotspots, não como número final do Moto.
- rAF real capado em 60 Hz no headless; **não foi possível medir 90 Hz**.
- Contagem de chamadas feita instrumentando `CanvasRenderingContext2D.prototype` (main canvas vs. offscreen), amostras de 3 s.
- Assets: varredura de todos os PNG/JPG/áudio com tamanho em disco e dimensões reais; soma dos arquivos que o código instancia no load.
- `getImageData`/`putImageData` no loop: nenhum medido no jogo (`0/frame`); há um `getImageData` pontual em menu (`computeSulBox`).

Limitações importantes no fim do relatório.

---

## 3. Números medidos

### 3.1 Canvas, layout e DPR

| Viewport | Canvas (backing) | Canvas (CSS) | Backing/CSS | Px de dispositivo por px de backing | Render scale |
|---|---:|---:|---:|---:|---:|
| 375×812 @3 | 480×420 | 375×328 | 1,28× | **2,34×** | 1.5 |
| 320×568 @2 | 480×420 | 320×280 | 1,50× | 1,33× | 1.5 |
| 844×390 @3 (paisagem) | 480×420 | 336×294 | 1,43× | 2,10× | 1.5 |

- `OPTIONS.renderScale` padrão = **1.5** (`items.js:231`), aplicado em `ui.js:1293-1294`; o canvas nasce 640×560 no HTML (`index.html:64`), mas é redimensionado para 480×420.
- Em 375×812: cena em `top: 52`, 375×328; HUD em `top: 704`, 108 px; log de drops 359×248 (`top: 388`).
- Em 320×568: cena 320×280 (`top: 52`, termina em 332), mas o log começa em **300** → **32 px de sobreposição**.
- Em paisagem 844×390: cena 336×294 em `left: 254, top: 0` (40% da largura) e topbar fixa de 46 px por cima.
- Não há `willReadFrequently`, `alpha:false` nem `desynchronized` no contexto principal (`index.html:826-828`).

### 3.2 Loop e draw calls por frame

Amostra de 3 s, cenário normal (7 monstros) e estresse sintético (19 monstros, 2 chefes, 4 elites — acima do teto real de 16 + 1 chefe):

| Métrica (por frame, canvas principal) | Normal | Estresse |
|---|---:|---:|
| `drawImage` | 20,3 | 37,5 |
| `fillRect` | 23,2 | 57,8 |
| `fillText` | 24,2 | **76,7** |
| `save` / `restore` | 21,3 / 21,3 | 41,0 / 41,0 |
| `translate` / `scale` | 13,9 / 11,9 | 28,0 / 25,1 |
| `fill` / `stroke` | 1,0 / 0 | 10,3 / 7,1 |
| `beginPath` / `ellipse` | 1,0 / 1,0 | 13,8 / 7,1 |
| `clearRect` (main) | 1,0 | 1,1 |
| `clearRect` (todos, inclusive offscreen) | 2,3 | **10,9** |
| `drawImage` (todos, inclusive offscreen) | 22,7 | 48,7 |

| Frame / tempo | Normal | Estresse |
|---|---:|---:|
| FPS (teto 60) | 58,0 | **34,8** |
| intervalo médio | 17,2 ms | 28,6 ms |
| p95 do intervalo | 17,0 ms | **50,0 ms** |
| pior intervalo | 83 ms | **383 ms** |
| `render()` explícito (12 chamadas) | — | **5,21 ms médio**, p95 8,2 ms |
| `updateHUD(force)` | — | **1,04 ms médio**, máx 1,5 ms |
| log de drops (40 entradas) | — | **7,61 ms médio**, p95 11,8 ms, máx 12,2 ms |

Observações:
- O pico de 383 ms no estresse ocorreu **antes** da rajada de loot, provavelmente na primeira aparição/upload do chefe glacial e das planilhas grandes.
- `render()` explícito mede CPU + raster do canvas 2D no iGPU; não inclui composição final da página.
- `fillText` domina o custo de comandos: cada número de dano faz **4 `fillText`** (dado + valor, cada um com sombra preta e cor), com troca de fonte entre eles (`index.html:5787-5805`).

### 3.3 Ocupação real dos sprites (desperdício de fill)

Célula do atlas vs. pixels opacos vs. bounding box do conteúdo:

| Sprite | Célula | Pixels com alpha > 20 | Bounding box do conteúdo | Área útil da célula |
|---|---:|---:|---:|---:|
| `fungal_idle.png` (cogumelo) | 160×160 | **5,7%** | 41×60 | **10%** |
| `monsters/skeleton_white_idle.png` | 96×64 | 7,4% | 34×45 | 25% |
| `boss_jelly.png` | 126×97 | 24,2% | 45×84 | 31% |
| `boss_eldritch.png` | 177×173 | 13,1% | 75×89 | 22% |
| `glacial_heart.png` | 256×256 | 12,2% | 107×120 | **20%** |
| `orc_sheet.png` (herói) | 160×160 | 8,0% | 44×77 | 13% |

- Monstro comum fungal é desenhado com `normalMonsterScale = 1.4 × 1.9 = 2,66` (`index.html:4371-4374`) sobre célula 160/ss 2 → **213×213 unidades lógicas**, ou ~320×320 px de canvas a 1.5×. A célula tem 10% de área útil → **~90% do fill é transparente**.
- Estimativa de fill por frame (quads, não pixels únicos): normal ~1,1 Mpx; estresse ~2,9 Mpx para um canvas de **0,20 Mpx** → **5,5× a 14× de overdraw**. A 60 fps isso é 66–174 Mpx/s; a 90 fps, 99–261 Mpx/s.
- Chefes: glacial 256×256 desenhado a 486×486 unidades → ~729×729 px de canvas (531 kpx) com 20% de área útil; general 423×423 px; além do `BOSS_TMP` 256×256 copiado por frame.
- Heróis também usam célula cheia no cache (`getHeroFrame`, `index.html:4487-4505`) e no draw (`4507-4541`, `6237-6252`): 87% da área é transparente.

### 3.4 Assets: peso, dimensões e memória

Totais do worktree: **53,4 MB de PNG em 475 arquivos / 229 MP**; áudio 20,8 MB (5 faixas em mp3 + ogg); cenas 4,1 MB; ícones 6,0 MB; VFX 0,67 MB.

15 PNGs mais pesados:

| # | Arquivo | KB | Dimensões | MP | Uso |
|---:|---|---:|---:|---:|---|
| 1 | `dragon_portal.png` | 3.008,8 | 2016×1136 | 2,29 | dragão do portal |
| 2 | `inquisidor.png` | 2.034,9 | 3584×2240 | 8,03 | herói |
| 3 | `orc_sheet.png` | 1.712,1 | 2560×2080 | 5,32 | herói |
| 4 | `crimson_sheet.png` | 1.639,3 | 2560×2240 | 5,73 | herói |
| 5 | `ogre_sheet.png` | 1.607,1 | 1728×1536 | 2,65 | chefe |
| 6 | `vfx_hierofante.png` | 1.318,9 | **8960×1024** | 9,18 | VFX (célula 256) |
| 7 | `santuario.png` | 1.294,6 | 2304×2016 | 4,64 | herói |
| 8 | `serafim.png` | 1.152,6 | 2320×870 | 2,02 | NPC gigante |
| 9 | `magister.png` | 1.134,6 | 2560×2080 | 5,32 | herói |
| 10 | `huntress.png` | 1.109,9 | 2816×1760 | 4,96 | herói |
| 11 | `cyber.png` | 1.063,9 | 2288×1010 | 2,31 | **não referenciado** (o usado é `cyber_sheet.png`) |
| 12 | `general_sheet.png` | 1.045,6 | 2304×1536 | 3,54 | chefe |
| 13 | `drone_sheet.png` | 1.005,9 | 2560×1440 | 3,69 | herói |
| 14 | `chieftain.png` | 1.001,5 | 4608×2288 | **10,54** | herói |
| 15 | `hierofante.png` | 973,0 | 2560×1440 | 3,69 | herói |

Memória decodificada (pior caso, 4 bytes/px):

| Conjunto | MP | MB RGBA |
|---|---:|---:|
| 19 heróis | 99,4 | **379** |
| 8 heróis do warm-up | 58,7 | **235** |
| 13 planilhas de chefe (14 PNGs, inclui a tira de ataque do Serafim) | 21,1 | 82 |
| 75 PNGs de monstro | 19,0 | 73 |
| 25 cenas | 13,0 | 49 |
| 39 VFX | 3,0 | 13 |
| Cache de VFX (528 frames ~116×116) | — | ~28 |

- `CHARS.forEach` cria **todas** as 19 imagens no load (`index.html:703`); as 14 de chefe em `2804-2873`; os 75 monstros em `2388-2501`; VFX, dragão, pé gigante, NPC e demônios também são instanciados no load.
- `warmGameImages` (`6441-6459`) chama `decode()` em 8 heróis + VFX + chefe glacial + dragão só **depois de 700 ms**.
- `warmVfxCaches` (`6420-6440`) constrói 528 canvases (~28 MB) a partir de folhas de até 9,2 MP; **aborta se o jogador entrar no jogo** (`if mode === 'game') return`), então o primeiro uso de habilidade constrói o cache durante a batalha.

**Payload aproximado para abrir e jogar:**

| Item | Bytes |
|---|---:|
| Imagens instanciadas no load (heróis + chefes + monstros + VFX + dragão + NPC + spawn/hazards + extras) | **~42,9 MB** |
| Áudio (Android, ogg: menu 1,8 MB + combate 2,4 MB) | ~4,1 MB |
| Áudio (iPhone/Safari, mp3: menu 3,2 MB + combate 4,1 MB) | **~7,3 MB** |
| HTML + CSS + JS | ~0,58 MB |
| Fonte externa (Google Fonts: 2 famílias, 4 pesos) | não medida; request de terceiro |

Em 4G a 9 Mbps (~1,1 MB/s, RTT 80 ms), 47–50 MB dão **~40–46 s em série**; com paralelismo, algo como **20–30 s** para o conjunto completo. A primeira batalha precisa de bem menos (herói + fungos + spawn + combate, ~6–8 MB), mas esses requests competem com os 19 heróis e 13 chefes na fila.

### 3.5 DOM, CSS e áudio

- Nós no DOM: **506 no menu**, **624 em batalha** (7 monstros), **1.024 após 40 drops** (o log guarda até 60 entradas, `items.js:1100-1104`) → ~1.200 nós no pior caso.
- `updateHUD` roda no máximo a cada 90 ms (`ui.js:1704`): escreve ~12 nós, faz `MONSTERS.filter` (`1723`), reconstrói a party com `innerHTML` a cada 260 ms (`1730`) e a bolsa rápida a cada 500 ms (`1731`), além de boss bars (180 ms) e avisos (140 ms).
- `renderLootChat` (`ui.js:1622-1649`) faz `getBoundingClientRect` da lista e de **cada linha** antes de reconstruir todo o `innerHTML`.
- Fontes CSS: `@import` do Google Fonts na **linha 2 de `ui.css`** (Cinzel + Cormorant Garamond). É um request de terceiro que atrasa a conclusão do CSS/first paint.
- O HTML manda `no-cache, no-store, must-revalidate` (`index.html:6-8`): o documento de 311 KB nunca é cacheado.
- `prefers-reduced-motion` existe e desliga animações (`ui.css:1241-1243`).
- 26 brasas DOM com animação infinita e `box-shadow` (`ui.js:207-218`, `ui.css:97-113`); `.ambient::before/after` com `filter: blur(18px)` em 340×560 (`ui.css:84-95`).
- `backdrop-filter: blur(2px)` só em painéis/modais (`ui.css:704, 931`), não durante a batalha.
- Áudio: **2 elementos `Audio` reutilizados** (`ui.js:114-129`), `preload='auto'`; ao trocar de faixa faz `src` + `load()` (`143`). Não há WebAudio nem decode explícito.
- `fillText` de canvas: fontes 5 px e `bold 8 px` em coordenadas lógicas, sem `shadowBlur` (a sombra é um segundo `fillText`).
- Ausência total de `env(safe-area-inset-*)`, apesar de `viewport-fit=cover` (`index.html:5`).

---

## 4. Problemas priorizados

Impacto em ms/FPS é **estimativa** a partir do medido no iGPU de entrada; o que é medido está marcado.

| # | P | Problema | Arquivo:linha | Por que pesa no Moto G86 / iPhone 12 mini | Impacto estimado | Esforço |
|---|---|---|---|---|---|---|
| 1 | **P1** | Sprites desenhados como célula inteira, com 70–90% de padding transparente; overdraw de 5–14× | `index.html:5851-5903` (monstro), `5932-5985` (chefe), `4487-4505` (cache herói), `6237-6252` | Fill rate é o recurso mais escasso no Adreno de entrada; em 90 Hz o mesmo quadro é preenchido 90×/s. No iPhone o A14 aguenta, mas gasta bateria e aquece; no mini o ganho aparece como menos drops | Cortar 6–10× o fill dos sprites; estimo **+2–4 ms/frame** e +5–10 FPS em onda cheia no Moto (estimado) | Médio (gerar bboxes/trim nos caches; não precisa de arte nova) |
| 2 | **P1** | Log de drops reconstrói 40–60 linhas e mede layout de cada linha por drop | `ui.js:1622-1649`, `items.js:1088-1104` | **Medido 7,6 ms médio / 12,2 ms máx** num i5; num Moto estimo 15–25 ms por drop → 1–2 frames perdidos a cada drop. O DOM salta de 624 para ~1.024 nós | **1 frame perdido por drop**; com 2–3 drops/s, 5–15% dos frames | Baixo (prepend de 1 linha + cap + remover o loop de `getBoundingClientRect`) |
| 3 | **P1** | Render em todo rAF (90 Hz) com lógica fixa 60 Hz sem interpolação; catch-up até 6 passos (12 no 2×) | `ui.js:2191-2226` (`STEP`, `while gameAcc`, `SPEED`) | No Moto 90 Hz são 90 draws/s para 60 updates/s: 50% de trabalho extra e judder. Após um engasgo, o `while` executa vários updates antes de desenhar, prolongando o hitch | Elimina ~30 renders/s sem informação nova; reduz picos de 50–100 ms para ≤2 frames | Baixo–médio |
| 4 | **P1** | Todos os heróis/chefes/monstros são baixados e decodificados no início | `index.html:703`, `2804-2873`, `2388-2501`, `6441-6459` | ~42,9 MB de imagem + 99 MP de heróis (379 MB RGBA no pior caso); no Moto/Safari isso vira pressão de memória, eviction e hitches de primeiro uso. A primeira partida espera a fila | Primeira batalha: **20–40 s em 4G** (estimado); decodificação de warm-up ~235 MB (8 heróis) | Médio (lazy por time/onda; downscale de atlas) |
| 5 | **P1** | Layout quebra em 320×568 e em paisagem; sem safe-area | `ui.css:1140-1146` (portrait), `1186-1193` (landscape), `80/1019/1144` | Em 320×568 o log cobre 32 px da cena e o DASH é cortado; em paisagem a topbar cobre os 46 px do topo da cena e o botão 2× fica embaixo dela; notch/home indicator do iPhone não são tratados | Sem impacto em FPS; quebra de usabilidade em aparelhos pequenos/paisagem | Baixo |
| 6 | **P2** | Cópia offscreen por chefe e por elite tingida, todo frame; `imageSmoothingQuality='high'` em chefe grande | `index.html:5867-5888` (tint), `5964-5985` (BOSS_TMP) | **Medido 10,9 clearRect offscreen/frame** no estresse (vs. 1,1 no main). No Adreno, trocar de canvas + copiar 256² e reescalar com smoothing alto custa fill e banda | ~1–3 ms/frame no Moto em onda com chefe/elites | Médio (cachear variantes tingidas/espelhadas por frame; baixar smoothing) |
| 7 | **P2** | 4 `fillText` por número de dano; 24/frame normal e **76,7/frame** no estresse | `index.html:5787-5805`, pops em `5725-5726` | `fillText` é caro em canvas mobile (rasterização de glifo + troca de fonte). O volume cresce com o número de acertos da equipe | ~1–3 ms/frame em onda cheia; reduzir para 1–2 textos por pop | Baixo |
| 8 | **P2** | `innerHTML` da party/bolsa rápida a cada 260/500 ms + `updateHUD` a cada 90 ms | `ui.js:1543-1568`, `1702-1751` | **Medido 1,04 ms** por `updateHUD(force)` no desktop; no Moto estimo 2–4 ms, 11×/s, com style/layout recalculado. As `<img>` de retrato são recriadas | 5–10% do orçamento de frame em picos | Baixo (atualizar texto/widths existentes; sem innerHTML) |
| 9 | **P2** | Warm-up de VFX aborta quando o jogo começa; primeiro cast constrói 30–35 canvases de folha 9 MP | `index.html:6401-6459`, `6257-6275` | O primeiro Hierofante/Crimson em batalha pode construir ~28 MB de cache e decodificar uma folha de 8960×1024 no meio do combate | Hitch de **100–300 ms** no primeiro cast (estimado) | Baixo–médio (pré-aquecer em idle, ou decode assíncrono por frame) |
| 10 | **P2** | Google Fonts por `@import` + HTML `no-store` | `ui.css:2`, `index.html:6-8` | Request de terceiro bloqueia a conclusão do CSS/first paint; sem rede, cai no fallback e muda o layout. O HTML de 311 KB nunca cacheia | +200–500 ms no primeiro paint em 4G (estimado) | Baixo (self-host/subset ou fonte de sistema) |
| 11 | **P2** | Áudio de 4,1 MB (Android) / 7,3 MB (iPhone) e `load()` da faixa de combate no início da batalha | `ui.js:114-150` | No Safari o teste cai em mp3 (3,2 + 4,1 MB). Carregar/decodificar 4 MB no começo da onda pode competir com o primeiro frame | +50–200 ms no início da batalha (estimado) | Baixo (bitrate menor, preload após o menu) |
| 12 | **P2** | Alvos de toque pequenos e texto de 8–9 px | `ui.css:370-384` (2× 42×32), `1012/1133` (ícones 30–32), `1035-1038` (log 8–9 px) | Botões de topo com 30 px e 2× com 32 px de altura ficam abaixo dos 44 px recomendados; o log tem 12 nós a 8 px e 37 a 9 px | Sem FPS; afeta precisão e legibilidade | Baixo |
| 13 | **P3** | `clearRect` integral + canvas com alpha + sem `desynchronized` | `index.html:826-828`, `6327-6328` | Limpa 0,20 MP e recompõe com transparência todo frame; o fundo é opaco e cobre a tela toda | ~0,2–0,5 ms/frame no Moto (estimado) | Baixo |
| 14 | **P3** | `MONSTERS.filter` por HUD/tick e 44 loops separados sobre `MONSTERS`/`allFighters` | `ui.js:1723`, `index.html:4162-4197` e loops de update/draw | Com 16 monstros são centenas de iterações e alocações por tick; escala com a onda | <0,5 ms/frame; GC menor | Baixo |
| 15 | **P3** | Gradiente radial criado por frame na caveira e no demônio da vila; `imageSmoothingQuality='high'` nesses draws | `index.html:1545`, `1649`, `1641-1642` | Alocações e mudança de estado por frame; só nas cenas/eventos correspondentes | ~0,3–1 ms/frame nesses eventos | Baixo |
| 16 | **P3** | `getImageData` sem `willReadFrequently` em `computeSulBox` | `ui.js:1755-1775` | Leitura síncrona de até ~1 MP no menu (uma vez por personagem), pode causar stall no primeiro retrato | Hitch pontual de menu | Baixo |
| 17 | **P3** | Resolução interna fixa 480×420, `image-rendering: pixelated` | `index.html:6303-6314`, `ui.css:366` | Não é gargalo (é o que segura o FPS), mas em DPR 3 a imagem fica 2,34× ampliada e mole; subir a resolução sem cortar sprites multiplicaria o custo | Qualidade, não FPS | Estrutural (fase 3) |
| 18 | **P3** | Código morto de desenho (`drawBossBars`, `drawNpcBubble`) e `cyber.png`/`assassin.png`/`swordswoman.png`/`monsters.png` sem referência | `index.html:6024`, `1819`; PNGs na raiz | Não roda, mas confunde a auditoria e soma ~2 MB de peso morto | Nenhum em runtime | Baixo |

---

## 5. Telas pequenas e responsividade (separado do render)

### 5.1 iPhone 12 mini — 375×812

Medido: cena 375×328 (40% da altura), log de drops 359×248 (**31% da altura**), HUD 108 px, topbar 52 px, botões de toque 46/56 px, sem overflow de documento (`scrollWidth == innerWidth`).

O que está bom:
- `100dvh` em vez de `100vh`, então a barra de endereço do Safari não corta o HUD.
- A proporção 8:7 da cena é preservada no portrait (`ui.css:1140`), sem esticar o canvas.
- `prefers-reduced-motion` desliga as animações.

O que incomoda/quebra:
- O log de drops fica com **248 px quase vazios** (na captura, uma única linha de ouro) enquanto a cena tem 328 px. Em combate, o espaço é roubado do jogo, não do log. Isso é layout, não FPS, mas é a maior queixa visual no mini.
- `safe-area`: o HUD e os botões inferiores não usam `env(safe-area-inset-bottom)`; no iPhone com home indicator (34 px) o rótulo “375/375” e o globo encostam/ficam sob a área de gesto. A topbar também não considera o notch em paisagem.
- Texto: o log usa 8–9 px (`ui.css:1035-1038`); os rótulos do HUD e as dicas usam 9–10 px. Em 375 CSS isso é pequeno, sobretudo com a cena desfocada ao lado.
- Alvos de toque: 46 px nos botões de ação (ok), mas os ícones da topbar têm **30 px** e o 2× tem **42×32** (`ui.css:370-384, 1012, 1133`).
- O canvas é ampliado 2,34× (backing 480 → 1.125 px de dispositivo): a cena parece “mole”, e o `image-rendering: pixelated` não compensa porque o próprio canvas já foi rasterizado em baixa resolução.
- Em 90 Hz, como a lógica é 60 Hz, o movimento visível continua com cadência de 60 Hz; o dono pode perceber “não é 90 Hz de verdade”, mesmo com FPS alto.

### 5.2 Telas realmente pequenas — 320×568 (iPhone SE / Android antigo)

Medido e confirmado por captura:
- A cena termina em `y = 332`; o log começa em `y = 300` → **32 px de sobreposição** sobre o campo de batalha. A regra `height: clamp(92px, calc(100dvh - 176px - 52px - 8px - 87.5vw), 360px)` (`ui.css:1141`) tem piso 92 px, mas o espaço disponível é 52 px; o `clamp` força o overlap em vez de encolher.
- A fileira DEF/PULO/ATK/DASH não cabe em 320 px: **DASH é cortado na borda direita** (o `#app` tem `overflow:hidden`, então não há scroll; o botão fica parcialmente inacessível). O grupo usa botões de 46/56 px sem `flex-wrap` (`ui.css:1144-1146`).
- HUD com 108 px + log 92 px + toque 46 px + topbar 52 px consome 298 px dos 568; sobra pouca cena.
- Sem `env(safe-area-inset)` em nenhum breakpoint; em aparelhos com gesto inferior o HUD de 108 px não reserva os 34 px.

### 5.3 Paisagem — 844×390

Medido e confirmado por captura:
- A cena fica em `left: 254, top: 0`, 336×294, ou seja **40% da largura**; o resto são margens escuras. O jogo não aproveita a tela larga.
- A topbar é `position: fixed` com 46 px (`ui.css:1187`), mas a cena começa em `top: 0` (`ui.css:1189-1190`): **o topo da cena e o botão 2× ficam sob a topbar**. O botão de velocidade (top 6, z-index 5) fica abaixo do header (z-index 45) e tende a não receber toque.
- O log de drops vai para a esquerda (`top: 52`, 230×86) e ocupa a área vazia; os controles de toque vão para as laterais extremas (`ui.css:1192`), longe da cena. Funciona, mas a ergonomia é ruim.
- HUD de 96 px no rodapé; a cena de 294 px + HUD 96 = 390, então não há folga para a barra de endereço/notch.
- Não há `screen.orientation.lock`, prompt de rotação nem tratamento de notch; o usuário pode girar e cair nesse layout.
- Em paisagem o host mediu 37,7 FPS com apenas 5 monstros, contra 58 no portrait. Isso é influenciado pelo raster de 2.532×1.170 px do headless, mas mostra que as camadas de fundo de tela cheia (brasas, `ambient`, vinheta) passam a custar mais área sem aumentar a cena útil.

### 5.4 O que quebra no iPhone 12 mini, em resumo

Nada catastrófico em 375×812: o jogo cabe, mas perde 31% da tela para um log quase vazio, tem texto de 8–9 px, alvos de 30 px na topbar e não respeita o home indicator. O que quebra de fato é **320×568** (overlap de 32 px + DASH cortado) e **paisagem** (cena sob a topbar, 40% de largura útil). O canvas em 480×420 também deixa a cena visivelmente mais mole que a UI DOM, que é nítida em DPR 3 — a diferença de nitidez entre HUD e jogo é percebida.

---

## 6. Plano sugerido em 3 fases

### Fase 1 — Ganho rápido (1–2 dias, baixo risco)

1. **Log de drops incremental**: manter no máximo ~20–30 linhas visíveis, inserir 1 nó no topo e remover o último; eliminar o `getBoundingClientRect` de todas as linhas e o `innerHTML` completo (`ui.js:1622-1649`). É o maior ganho por esforço: devolve 1 frame por drop.
2. **Cortar catch-up**: no `while (gameAcc >= STEP)`, limitar a 2–3 passos por frame e descartar o resto (`ui.js:2199-2213`). Evita o efeito bola de neve após hitches.
3. **Render a 60 Hz**: se o display for 90 Hz, renderizar no máximo a cada ~16,7 ms (ou interpolar posições e manter 90). Elimina 30 draws/s sem informação nova e reduz o judder.
4. **Trim de padding dos sprites**: gerar bounding boxes por frame e desenhar só o sub-retângulo útil (ou pré-renderizar caches já recortados). Maior ganho de fill; não muda arte, só o retângulo de desenho.
5. **Lazy load por seleção**: carregar só o herói do time e a família da onda atual; adiar os outros 15 heróis e os 13 chefes até serem necessários. Reduz a primeira partida de ~42,9 MB para ~6–8 MB.
6. **Remover `no-store` e o `@import` de fonte** (self-host/subset ou fallback de sistema); pré-carregar a faixa de combate depois do menu, não no clique de início.
7. **Atualizar HUD sem `innerHTML`**: manter os nós da party/bolsa e só ajustar `textContent`/`style.width`; remover a chamada duplicada de `updateHUD` no mesmo frame (`ui.js:2219` e `2225`).

### Fase 2 — Médio prazo (1–2 semanas)

1. **Caches de sprite com DPR orçado**: definir resolução interna = `min(DPR, 2)` **depois** do trim, e comparar o custo; hoje 480×420 é barato mas mole, e subir sem trim estoura o fill.
2. **Chefes/elites sem cópia offscreen por frame**: pré-renderizar as variantes espelhadas/tingidas por frame de animação; usar `imageSmoothingQuality='low'` ou pré-escala.
3. **Texto de dano**: desenhar só o valor (sem o dado) ou usar um atlas de glifos; reduzir de 4 para 1–2 `fillText` por pop.
4. **Camada estática**: compor fundo + casas + NPC + obelisco num offscreen atualizado só quando o cenário/NPC muda; por frame desenhar 1 `drawImage` em vez de ~10.
5. **Warm-up fora do caminho crítico**: pré-aquecer VFX/caches em idle, com orçamento de 1–2 ms por frame; nunca construir 35 canvases no meio de um cast.
6. **Pool de partículas/VFX**: reutilizar objetos de fogo/sangue/folhas e limitar a contagem por tipo; hoje há `push`/alocação por evento e `DMG_POPS` cresce com o número de acertos.
7. **Responsividade**: recalcular a altura do log com piso 0 (ou colapsar em telas < 600 px de altura), permitir quebra/encolhimento da fileira de toque em 320, reservar `safe-area-inset` no HUD e nos controles, e corrigir a cena em paisagem (topbar fora do fluxo da cena ou `padding-top:46px`).

### Fase 3 — Estrutural (3–6 semanas)

1. **Pipeline de assets**: um atlas por animação (não uma folha gigante de 10 MP), potência de 2, WebP/AVIF, trim automático, limite de textura 2048 e versões pré-escaladas para DPR 2. Os heróis de 2–8 MP e a folha de 8960×1024 são os piores casos.
2. **Carregamento por conteúdo**: manifesto por personagem/onda/cenário, `decode()` assíncrono com orçamento, prefetch da próxima onda em idle, e não baixar chefes antes da onda 5.
3. **Loop com orçamento de frame**: lógica 60 Hz com interpolação para 90/120 Hz, ou lógica variável com passo máximo; medir `render` e `update` com um budget (ex.: 8 ms CPU / 6 ms GPU) e degradar qualidade (resolução, partículas) antes de perder frame.
4. **Renderer**: se o trim + cache não bastarem, migrar o desenho para WebGL/bitmap batching (Pixi ou renderer próprio) mantendo a UI DOM. O canvas 2D com 300–400 comandos/frame e 10 offscreen clears/frame é o teto estrutural atual.
5. **Métricas no aparelho**: adicionar um HUD de debug opcional (ms de render/update, draw calls, nós DOM, memória) para validar Moto G86/iPhone 12 mini em 90 Hz e 60 Hz, com e sem 2×.

---

## 7. O que não foi possível medir (e por quê)

- **FPS e ms reais no Moto G86, iPhone 12 e mini**: não havia aparelhos conectados; as medições foram em Chrome headless no i5-8250U/UHD 620, com rAF capado em 60 Hz.
- **90 Hz**: o headless não roda a 90 Hz; a análise de 90 Hz é baseada no código (`requestAnimationFrame` + `STEP` fixo) e no custo por frame medido.
- **Timings de GPU/Adreno e banda de memória**: o CDP não expõe contadores de GPU no headless; os números de fill são estimativas geométricas a partir de células/bboxes medidos.
- **Memória real de bitmaps decodificados**: `performance.memory` só mostra heap JS (9,5 MB); o navegador não expõe a memória de imagens. Os 379 MB/235 MB são pior caso calculado (`px × 4`).
- **Waterfall de rede em 4G**: `PerformanceResourceTiming` volta vazio em `file://` e o domain `Network` do CDP falhou no meio da captura; o payload foi somado por arquivos reais que o código instancia, não por transferência de rede.
- **Custo do Google Fonts**: não medido (request externo); citado como risco de first paint, não como número.
- **Decode de áudio no aparelho**: não medido; a estimativa de hitch no início da batalha é qualitativa.
- **Frequência real de drops**: varia com a onda/IA; o custo por drop foi medido em rajada de 40 entradas, que é o pior caso do componente.

---

## 8. Arquivos e referências principais

- Loop/render: `ui.js:2191-2227`; `index.html:6326-6396`.
- Canvas/contexto: `index.html:826-828`, `6303-6314`; `ui.css:341-366`.
- Sprites: `index.html:5851-5921` (monstro), `5932-5998` (chefe), `4487-4541` (herói), `6237-6252` (player).
- Partículas/VFX: `index.html:738-791`, `2588-2595`, `4825-5723`, `6257-6291`.
- DOM/HUD: `ui.js:1543-1568`, `1622-1649`, `1702-1751`.
- Assets: `index.html:437-703`, `2388-2501`, `2804-2873`, `4845-4858`, `6401-6459`.
- Responsividade: `ui.css:80`, `341-366`, `1004-1059`, `1137-1146`, `1186-1194`.
- Áudio/fontes: `ui.js:103-150`; `ui.css:2`; `index.html:5-8`.

---

## 9. Correções aplicadas (rodada atual)

Esta seção substitui o status do relatório original. Nenhum arquivo do jogo em outras worktrees foi tocado; tudo foi feito na branch `leopcgaldino/perf-mobile`.

### 9.1 Antes × depois (mesmo método)

Medições em Chrome 159 headless via CDP, viewport 375×812 @DPR 3, cenário normal (5–7 monstros) e estresse sintético (16–19 monstros, 2 chefes, elites). O host é o mesmo i5-8250U/UHD 620; FPS tem variância térmica, então os números abaixo são o par mais próximo medido na mesma sessão.

| Métrica | Antes | Depois | Ganho |
|---|---:|---:|---:|
| FPS normal (375×812) | 48,8 | **60,0** | +23% |
| p95 do intervalo normal | 17,0 ms | 16,9 ms | — |
| FPS estresse | 51,0 | **60,2** | +18% |
| `render()` estresse | 6,38 ms | **1,44 ms** | −77% |
| p95 de `render()` estresse | 7,8 ms | 2,1 ms | −73% |
| `updateHUD(force)` estresse | 1,32 ms | **0,15 ms** | −89% |
| Log de drops (40 entradas) | 6,78 ms médio / 17,6 máx | **1,06 ms médio / 1,9 máx** | −84% |
| `fillText`/frame normal | 31,1 | **11,1** | −64% |
| `fillText`/frame estresse | 73,3 | **41,6** | −43% |
| `drawImage`/frame normal | 21,4 | 20,1 | −6% |
| `fillRect`/frame normal | 28,9 | 23,7 | −18% |
| `clearRect`/frame em todos os canvases (estresse) | 10,37 | **1,04** | −90% |
| Nós DOM em batalha | 624 | 628–640 | +1% |
| Nós DOM com 40 drops | 1.024 | **863** | −16% |
| Payload de imagens ao iniciar batalha | 42,9 MB | **7,86 MB** | −82% |
| Payload de imagens 4,5 s depois (com VFX de habilidades) | 42,9 MB | 9,28 MB | −78% |
| 320×568 FPS | 57,6 | **59,9** | +4% |
| Paisagem 844×390 FPS | 37,7 | **59,4** | +58% |

Observações:
- O payload de 42,9 MB é a soma dos arquivos que o código instanciava no load (heróis, chefes, monstros, VFX, NPC, dragão etc.). O de 7,86 MB é o registrado por `window.__perfAssets()` **0,7 s após iniciar a batalha**, com o time carregado, fungos, spawn e cenário; sobe para 9,28 MB quando as habilidades do time carregam seus VFX. Áudio continua 4,1 MB no Android (ogg) ou 7,3 MB no iPhone (mp3).
- A resolução interna foi **mantida em 480×420** (`RENDER_SCALE=1.5`). Subir para 2× daria 640×560, ainda 1,7 px de backing por px CSS e 1,78× mais pixels; em DPR 3 a nitidez real exigiria ~1126×984 (5,5× mais fill). Não se justifica nesta rodada; o trim liberou fill, mas a meta é FPS estável.
- A camada estática offscreen foi **implementada e medida, mas revertida**: no estresse ela caiu de 49,7 FPS (desenho direto) para 30,3 FPS (blit de canvas por frame). O número está no item 9 abaixo; o próximo passo é batching/WebGL, não uma camada 2D.
- O menu/320/paisagem foram medidos com o mesmo harness; a cena em paisagem agora fica fora da topbar e usa 345×302 (antes 336×294 sob a topbar).

### 9.2 Item a item (P1/P2/P3)

| # | Item do relatório | Status | Onde ficou | Resultado / motivo |
|---:|---|---|---|---|
| 1 | Log de drops incremental | **Feito** | `ui.js:1668` (`renderLootChat`), `ui.js:1692` (`updateLootChatIncremental`), `items.js:1088` | 1 linha por drop, cap de 24 visíveis, sem `getBoundingClientRect` por linha e sem `innerHTML` da lista inteira. **6,78 → 1,06 ms** médio e **17,6 → 1,9 ms** no pior caso. |
| 2 | Loop 60 Hz + catch-up limitado | **Feito** | `ui.js:2323` (`loop`), `ui.js:2256` (`MAX_CATCHUP_STEPS=3`) | Render no máximo a 60 Hz; catch-up de 3 passos; `updateHUD` duplicado removido; backlog descartado. Normal **60 fps**; estresse **60,2 fps** (teto de 60). |
| 3 | Trim de padding dos sprites | **Feito** | `sprite-bounds.js` (gerado), `index.html:441` (`frameRect`), `4630` (herói), `5138` (frost), `6018` (`tintedFrame`), `6045` (monstro), `6114` (chefe), `6433` (VFX) | Bboxes por quadro para heróis, monstros, chefes, VFX, hazards, spawn, dragão, stomp, obelisco e demônios. Exemplos: cogumelo 160×160 → 41×60 (10% da célula); glacial 256×256 → 107×120 (20%); orc 160×160 → 44×77 (13%). Âncora/pés preservados via offset. `render()` **6,38 → 1,44 ms**. |
| 4 | Lazy load por time/onda/chefe | **Feito** | `index.html:450` (`ensureImageSrc`/`ensureLoaded`), `850` (`prefetchBoss`), `872` (`ensureSpawnRift`), `2702` (`beginWave`), `795` (CHARS sem src) | Só os 4 heróis do time são carregados (medido `charsOk = crimson,huntress,cyber,orc`); família da onda, chefe da próxima onda e VFX sob demanda. Payload de batalha **42,9 → 7,86 MB**. |
| 5 | Sem `no-store`, sem Google Fonts, áudio após menu | **Feito** | `index.html:5-6` (metas removidas), `ui.css:5` (sem `@import`), `ui.js:133` (`preload`) | HTML cacheável; tipografia cai para a pilha de sistema (mudança visual sutil, permitida pela tarefa); combate é pré-carregado após o primeiro gesto, não no parse. |
| 6 | Chefes/elites sem cópia por frame | **Feito** | `index.html:6018` (`tintedFrame`), `6114` (`drawBoss`), `index.html:6149` (flash cache) | `BOSS_TMP` e tint por entidade removidos; espelhamento por transform; flash/tint cacheados por quadro. `clearRect` offscreen no estresse **10,37 → 1,04**. `imageSmoothingQuality='low'` nos chefes grandes. |
| 7 | Texto de dano 1–2 `fillText` | **Feito** | `index.html:5946` (`drawPops`) | Só o valor, com sombra em 2 chamadas (antes 4, incluindo dado). `fillText` **73,3 → 41,6** no estresse e **31,1 → 11,1** no normal. |
| 8 | HUD sem `innerHTML` | **Feito** | `ui.js:1558` (`renderParty`), `ui.js:1605` (`renderQuickBag`), `ui.js:1765` (`updateHUD`) | Cards/slots criados uma vez e atualizados por `textContent`/`style.width`; `innerHTML` só quando o time/bolsa muda de assinatura. `updateHUD` **1,32 → 0,15 ms**. |
| 9 | Camada estática offscreen | **Não (medido e revertido)** | — | Tentativa com `WORLD_LAYER`/`WORLD_CTX` desenhando fundo+casas+NPC+obelisco 10×/s e blit por frame. No estresse caiu para **30,3 FPS** contra **49,7 FPS** desenhando direto; blit canvas→canvas é caro neste driver. Mantido o desenho direto (fundo/casas/NPC/obelisco) e removido o cache. Próximo passo: batching/WebGL, não canvas 2D. |
| 10 | Warm-up em idle | **Feito com fallback** | `index.html:6633` (`warmNpcFrames`), `6645` (`warmTeamVfx`), `6665` (`warmTeamFrost`), `850` (`prefetchBoss`) | NPC em fatias de 1,5 ms; VFX do time e gelo em idle aos 6 s; chefe da próxima onda e gelo do glacial pré-carregados com uma onda de antecedência. Se uma habilidade for usada antes do warm, o cache é construído sob demanda já recortado (sem `getImageData`). |
| 11 | Pool de partículas/VFX e DMG_POPS | **Feito** | `index.html:500-541` (`poolTake`, `compactPooled`, `push*`), usos em `updateBloodFx`, `updateVoid*`, `updateFrost*`, `updateElf*`, `updateSamurai*`, `drawPops` | Reuso de objetos com teto por tipo: pops 80, void 80, sangue 420, chuva 340, elf 90, frost 48, samurai 40. Reduz GC e picos de alocação. |
| 12 | Responsividade completa | **Feito** | `ui.css:1034` (log clamp 0), `1020/1143/1145` (safe-area), `1187-1197` (paisagem), `1246` (≤380), `1138-1146` (portrait) | 320×568: log 52 px sem sobrepor a cena e DASH inteiro; toques 44/48 px; log 10 px; safe-area em HUD/toques/topbar; paisagem com topbar transparente em `pointer-events:none` e conteúdo nas margens, cena 345×302, HUD 88; `dvh` mantido. |
| 13 | Orçamento de frame + HUD debug | **Feito** | `ui.js:2280` (`perfAuto`), `ui.js:2307` (`updatePerfHud`), `ui.css:80` | Auto-degradação 1,5→1,25→1 após 90 frames lentos e restaura após 360 frames estáveis; HUD de debug desligado por padrão (`?perf=1` ou F9) com FPS, ms de render/update, draws e nós DOM. |
| 14 | Manifesto, código morto e assets | **Feito** | `index.html:6624` (`ASSET_MANIFEST`), remoção de `drawBossBars`/`drawNpcBubble` e `OB_TMP`/`MON_TMP`/`BOSS_TMP`, 9 PNGs não referenciados | Manifesto por herói/família/chefe/cena. Removidos 2,27 MB de PNGs sem referência (`cyber.png`, `assassin.png`, `swordswoman.png`, `monsters.png`, `ui.png` e 4 `sul_*`). |
| 15 | WebGL/atlas/WebP | **Não (estrutural)** | — | Não migrado nesta rodada para não arriscar a branch. Próximo passo exato: atlas por animação (não uma folha de 10 MP), trim automático, WebP/AVIF, textura máx. 2048 e variantes DPR 2; depois reavaliar batching/WebGL. |
| P3a | `alpha:false`/`desynchronized` | **Parcial** | `index.html` (`ctx = canvas.getContext('2d', { alpha: false })`) | `alpha:false` adotado (fundo opaco). `desynchronized:true` foi testado e não trouxe ganho consistente; mantido desligado para evitar tearing. |
| P3b | `willReadFrequently` | **Feito** | `ui.js` `computeSulBox` | Canvas de leitura usa `{ willReadFrequently: true }`; leitura é pontual (menu), não no loop. |
| P3c | Gradientes por frame | **Feito** | `index.html:6490+` (`radialGlowSprite`, `getPeekGlow`, `getDemonGlow`, `getVoidGlow`, `getVoidNovaGlow`) | Caveira, demônio, aura do void e nova do void usam sprites cacheados; `createRadialGradient` por frame eliminado. |
| P3d | Resolução interna | **Mantida 480×420** | `index.html` `setRenderScale` | Ver 9.1: 2× = 640×560 ainda abaixo de DPR 3 e 1,78× mais fill; DPR real custaria ~5,5×. O trim compensa parte, mas a prioridade é FPS. |

### 9.3 Verificação de regressão

Headless 375×812, roteiro: menu → iniciar batalha → 2× → abrir bolsa → fechar → personagem → habilidades → registrar drop → abrir detalhe → voltar. Resultado: **0 erros de console/`unhandledrejection`**, `mode=game`, `RUN_ACTIVE=true`, `SPEED=2`, canvas 480×420, log de drops com linhas e detalhe funcionando. O DOM com painéis abertos chega a ~1.233 nós ocultos; em batalha limpa mediu 628 e com 40 drops 860.

### 9.4 Commits

Branch `leopcgaldino/perf-mobile` (sem PR aberto):

- `4985fe0` — perf: lazy load, trim de sprites e caches de VFX sem overdraw (Fase 1–2)
- `89700bc` — perf: loop 60 Hz com catch-up limitado, log de drops incremental e HUD reutilizado
- `50b3773` — fix: responsividade mobile em 320×568, paisagem e safe-area
- `a2d5404` — docs: registra correções, antes/depois e gerador de sprite bounds
- `3460cde` — docs: ajusta cabeçalho do relatório após as correções
- `2b8c712` — docs: alinha seção 9 com a medição final (60,2 fps, render 1,44 ms, log 1,06 ms)

### 9.5 Pendências estruturais (com próximo passo)

1. **Camada estática/batching**: a camada 2D regrediu; o próximo passo é agrupar sprites estáticos e dinâmicos em um renderer com batching (WebGL/Pixi) ou em um único atlas por cena, medindo o mesmo cenário de estresse.
2. **Atlas/WebP/DPR**: um atlas por animação, trim automático, WebP/AVIF, limite de textura 2048 e variantes pré-escaladas para DPR 2. Isso ataca o 42,9 MB e a memória de bitmap na origem.
3. **Interpolação real a 90 Hz**: hoje o render é capado a 60 Hz (remove trabalho, mas o movimento continua 60 Hz). Para 90 Hz real, interpolar posições entre ticks de lógica e remover o cap.
4. **Fontes self-hosted**: o fallback de sistema removeu o request bloqueante, mas mudou a tipografia; self-host com subset (ex.: só os pesos usados) manteria o visual sem terceiro.
5. **Áudio**: bitrate/streaming e WebAudio; hoje 4,1 MB no Android e 7,3 MB no iPhone.

### 9.6 Merge na main (12/12/2026)

- **Main de origem:** `C:/Users/leona/orca/Dellity`, branch `main`. No início do merge estava **suja** (`M MOBILE-STRUCTURE.md`, `M index.html`, `M items.js`) e com outro agente ativo; por isso a main não foi tocada enquanto estava suja.
- **Commits da main desde o fork `4c23231`:** 65 no momento da primeira integração (topo `1fcc763`), depois `cfca63d`/`327c184` e, por fim, `d38b8ea` (`Remove time limits from boss stages`). Todos foram integrados na `perf-mobile` em três merges:
  - `ed18bda` — integra `1fcc763` (65 commits) preservando gameplay e otimizações.
  - `4f8882f` — integra `327c184` (drops/arma lendária).
  - `a003a22` — integra `d38b8ea` (remoção dos limites de tempo dos estágios).
- **Main final:** fast-forward de `d38b8ea` para **`a003a22`** (merge de código) quando a worktree da main ficou limpa; em seguida o commit de documentação desta seção foi fast-forwardado, deixando `main` e `perf-mobile` no mesmo topo. `git status` limpo nas duas worktrees.
- **Conflitos resolvidos:**
  - `index.html`: mantidos os metas/PWA/manifest/scripts/account da main, mas **sem** os metas `no-store`; lazy `CHARS` + classes `CLASS_DEFS`/`CHAR_CLASS_BY_ID`; caveira com versão da main + `noteAsset`; `drawNpcSerafim(cg)` com o balão morto removido; imagens de evento (`punhos/espinhos/lâmina/raio/olho`) em lazy `__asset`; `updateStomp` com a lógica de 3 golpes da main; `drawStomp` com trim + `cfg`; `spikeHit` com `damagePool/syncPool` + `pushDmgPop`; `drawHazardArt` com `scale` + recorte; `drawBossBars` morto removido; `render` com aviso AOE + barra do obelisco; versões de script atualizadas (`items 3.33`, `i18n 22`, `ui 3.37`).
  - `ui.css`: alertas de evento/`side-log`/`status-chat` da main combinados com o layout compacto de 320/paisagem, safe-area e alvos de toque da perf; em paisagem, palco com HUD de 88 px fora da topbar.
  - `ui.js`: `renderParty` incremental da perf com as traduções `window.tr` da main; loop combinando `stageFailurePause`/`cardPickOpen` da main com `u0`, `MAX_CATCHUP_STEPS=3` e descarte de backlog da perf.
  - `items.js`: merge automático preservou o log incremental e as mudanças de drop/kill da main.
- **Regressão pós-merge:** `0` erros de console/`unhandledrejection` nas duas cópias (perf e main), em **375×812 @DPR3, 320×568 @DPR2 e 844×390 @DPR3**. Roteiro: menu → batalha → 2× → bolsa → personagem → drop; estado final `mode=game`, `RUN_ACTIVE=true`, `SPEED=2`, canvas 480×420, log funcionando.
- **Push/PR:** **não**. O remoto existe e `main` rastreia `origin/main`, mas a main já estava **11 commits à frente** do remoto com trabalho de outro agente; publicar isso junto seria arriscado. Nenhum push/PR foi feito.


