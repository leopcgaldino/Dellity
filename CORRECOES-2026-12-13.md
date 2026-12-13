# Correções aplicadas — auditoria de 13/12/2026

Branch: `fix/auditoria-completa` (base `main` @ `8f08764`, v3.62 → v3.63).
Relatório original: `AUDITORIA-COMPLETA-2026-12-13.md`.

## Como foi validado

- Chrome headless (`--headless`) carregando o jogo por `file://`: **zero** erros de console/`Uncaught`.
- Harness temporário injetado no fim do `index.html` (removido depois) rodou `startRun()` + **900 ticks** de simulação (movimento, monstros, combate, loot, HUD, auto-uso) sem exceções.
- Verificações automatizadas no harness:
  - `keyFromSrc('vfx_magister.png') === 'vfx_magister.png'` e `sul_magister.png` idem.
  - XP de abate: `killMonster()` chamou `addXP(..., 10)` exatamente uma vez.
  - Buff de 120 ticks expirou em **120** passos (antes: 60).
  - Nenhum monstro nasceu ao apertar `3` sem `?debug=1`.
  - Barra rápida com 8 células.
  - UIDs de bolsa/equipamento únicos; `ITEM_UID` restaurado do save.
  - Equipar de uma pilha cria cópia (objeto do equipamento ≠ objeto da pilha).
  - `statTotals()` retorna a mesma instância dentro do mesmo estado (cache).
  - Bounds de monstro da cripta encontrados.
- `git diff --check` limpo.
- Screenshots headless do menu e do jogo (500×900) conferidos visualmente.

## Lote 1 — integridade de dados

- `auth.js`: reconcile compara `savedAt`; progresso local mais novo (margem de 3 s) é enviado para a nuvem em vez de ser sobrescrito.
- `auth.js`: logout só limpa o save local depois de confirmar o envio do `pendingSave`/save atual; se falhar, cancela o logout.
- `auth.js`: troca de conta não grava mais `LAST_UID` antes da leitura da nuvem; guarda cópia do save antigo e restaura se a gravação do novo falhar.
- `auth.js`: retry de nuvem com espera exponencial (máx. 6), parada em erros permanentes e timeout de 15 s no carregamento do SDK.
- `items.js`: `ITEM_UID` é salvo (`itemUid`) e restaurado como `max(uid existente)+1`; fim dos UIDs duplicados.
- `items.js`: equipar de pilha clona o item (equipamento e bolsa não compartilham mais o mesmo objeto); anéis idem.
- `items.js`: falha de `localStorage` (quota) agora avisa uma vez e continua tentando salvar, em vez de parar em silêncio.
- `items.js`: load de save filtra chaves conhecidas de `OPTIONS`/`MILESTONES` (sem `__proto__`).
- `items.js`: `defaultBag()` não quebra se o pacote de acessórios faltar.

## Lote 2 — gameplay

- `index.html`: `KILL_XP` (10) pago dentro de `killMonster()`; a progressão por abate voltou.
- `index.html` + `ui.js`: removida a segunda chamada de `updateFx()`; buffs e regeneração duram o tempo correto (inclusive em 2x).
- `index.html`: `MON_LOOT` ganhou entradas para os 7 monstros da cripta/caverna (incluindo Stonehide Ogre tier 4).
- `index.html`: `keyFromSrc()` exige `/` antes do sufixo; VFX de Magister/Hierofante/Huntress/Santuário e retratos `sul_*` usam os bounds certos.
- `index.html`: removida a tabela `REACH` (ids legacy, valores negativos) que nunca se aplicava.
- `index.html`: `turnT` da Sentinela inicializado; chefes voadores usam `GROUND - hover` (não afundam mais).
- `index.html`: escala de dano de evento contínua entre onda 10 (0,72) e 11 (0,80), sem salto de +43%.
- `index.html`: `acidHit` ignora lutadores mortos como os demais hazards.
- `index.html`: retries de prefetch de gelo limitados a 10 tentativas.
- `cards.js`: peso da carta não é mais aplicado duas vezes (entrada no deck + sorteio).
- `cards.js`: cartas sem recorte medido usam `cover` em vez de esticar a arte.
- `ui.js`: `OPTIONS.auto` não é mais forçado em load/novo run; preferência salva é respeitada.
- `ui.js`: novo jogo preserva o idioma; `resetRuntime()` limpa filtro, seleção, drag, tooltip e caches de HUD.
- `ui.js`: seleção de slot da bolsa só troca a classe/detalhe (não reconstrói a grade).
- `ui.js`: tooltip é escondido ao reconstruir bolsa/ficha/habilidades; log de drops preserva o scroll.
- `ui.js`: mercadorias/upgrades só gastam recursos depois de confirmar que o item existe.
- `ui.js`: fade de música encerra o player anterior; modo automático volta a alternar batalha/caça no castelo.
- `ui.js`: atalhos ignoram Ctrl/Cmd/Alt e campos de texto; soltar arquivo externo não navega para fora.
- `index.html`: teclas de debug (`1–9`, `0`, `, . / ; \ = - \``, `[ ]`, `r`, `b`, `l`, `n`) só com `?debug=1`.
- `index.html`: hooks `window.__perfAssets`/`__assetManifest` só com `?debug=1`.
- `index.html`: `serafim.png` (1,18 MB) deixou de ser baixado no boot (camada de NPC/decor não usada).

## Lote 3 — desempenho

- `index.html`: `cryptSheet()` usa `__asset` (lazy); ~42 PNGs da cripta não baixam mais no primeiro paint.
- `index.html`: `ART_FRAME_CACHE` com limite de 14 quadros (antes podia passar de 50 MB).
- `index.html`: `poolTake()` zera campos em vez de `delete` (preserva hidden class).
- `index.html`: `activeTorches()` usa array constante; sem alocação 2×/frame.
- `index.html`: `updateHUD` só escreve texto/largura quando o valor muda.
- `ui.js`: render da cena do jogo é pulado na tela do mercado (que tem canvas próprio) e o loop do mercado roda a 30 fps.
- `ui.js`: barra rápida corrigida (8 células, sem rebuild a cada 500 ms com bolsa pequena).
- `ui.js`: compras no mercado não reconstroem mais a bolsa oculta.
- `items.js`: `statTotals()` cacheado por personagem, invalidado em `refreshStats()`/load/reset.
- `skills.js`: painel STATUS roda 6×/s (antes 10×/s) e só escreve no DOM quando o HTML muda.
- `sw.js`: áudio e respostas parciais (Range) não entram no cache; só respostas `ok` são cacheadas.
- `sw.js`: `sprite-bounds.js` e `ui-skull.svg` adicionados ao CORE.
- `tools/gen-sprite-bounds.ps1`: passa a gerar bounds para os monstros da cripta/caverna (235 entradas).

## Lote 4 — PWA, i18n, UI e acessibilidade

- i18n: título do menu (`CASTELO`/`SOMBRIO`) e strings principais do `ui.js` traduzidas.
- `showToast()` renderiza o `sub` (mensagens explicativas/erros voltaram a aparecer); `.toast-sub` deixou de ser CSS morto.
- Fontes `Cinzel`/`Cormorant Garamond` carregadas (não bloqueantes, `display=swap`).
- `#toasts` virou `role="status" aria-live="polite"`.
- 55 botões ganharam `type="button"`; meta description adicionada.
- Diálogo de conta: foco vai para o botão fechar, Escape fecha, foco volta ao chip.
- `body.account-open` trava o scroll do fundo.
- `prefers-reduced-motion` desliga brasas e pulso de alerta.
- Versões de cache atualizadas: `ui.css 3.35`, `account.css 3`, `sprite-bounds 3.01`, `items 3.42`, `cards 16`, `skills 3`, `i18n 34`, `ui 3.47`, `auth 5`, `CACHE dellity-shell-v3.72`.

## Não alterado de propósito

- **Economia de drops** (`normalItemChance` com teto de 2%): é ajuste de balanceamento, não bug; precisa de playtest antes.
- **Limite da bolsa**: o aviso de quota foi adicionado, mas impor limite mudaria a progressão; `marketCraft` precisaria de checagem de espaço.
- **Remoção de assets órfãos** (~4,5 MB): decisão de produto (as cartas/ícones podem ser reaproveitados).
- **Sentinela (.webp)**: o gerador usa `System.Drawing`, que não lê WebP; ela continua sem bounds (só perde o recorte fino).
- **MutationObserver global do i18n** e limpeza ampla de código morto de cenas: exigem validação visual/refatoração maior.
- **`syncPool()` por hit**: batching mexeria na ordem de atualização de HP/IA; precisa de teste dedicado.

## Arquivos tocados

`auth.js`, `items.js`, `index.html`, `ui.js`, `cards.js`, `skills.js`, `i18n.js`, `sw.js`, `ui.css`, `account.css`, `sprite-bounds.js`, `tools/gen-sprite-bounds.ps1`.
