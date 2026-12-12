# Correções da segunda revisão — Dellity 2.93

Branch: `bughunt`, base `4c23231` (`fix: iguala o tamanho visual dos personagens`, v2.99).
Commit de código: **`f77e025`** (`fix: acertos por habilidade, espinhos do Ogro, recargas e nós G/H`).
Observação: o `main` avançou de `cdc9828` (v2.93, 9 chefes) para `4c23231` (v2.99, 13 chefes) durante a implementação. Rebasei a `bughunt` sobre `4c23231` e refiz toda a verificação no código atual; os números “antes” continuam vindo da revisão feita em `cdc9828`.
Escopo: apenas os quatro itens autorizados. Nenhum push, nenhum PR e nenhuma alteração no workspace principal `C:\Users\leona\orca\Dellity`. O formato de save não foi alterado.

## O que mudou

### 1. Acerto do herói usa a habilidade conjurada, não uma tabela global por tag

- `index.html:2618-2624`: removida a tabela `ACT_HIT`, que era preenchida por `ab.tag` e a última personagem com a mesma tag sobrescrevia as anteriores.
- `index.html:2636-2645`: `currentHit()` agora lê `P.act.ab` (a habilidade já gravada no cast em `index.html:6166-6168`) para `box`, `from`, `to`, `dice`, `melee` e `stun`. O caminho de ataque básico (`attackBox`) não mudou.
- IA intocada: `allyHit`/`updateFighter` continuam usando `A.ab.ab` diretamente; o comportamento dos aliados é o mesmo.

As 7 habilidades que divergiam agora usam os valores declarados em `ABIL`. Habilidades corpo a corpo continuam sujeitas ao limite existente de `meleeReach` (24 unidades), que é comportamento antigo, não regressão.

### 2. Espinhos do Ogro ligados ao loop, desenhados, limpos e ferindo o pool

- `index.html:3721`: novo `clearSpikes()`.
- `index.html:3743-3744`: `spikeHit()` trocou `f.hp = ...` por `damagePool(dmg); syncPool();`.
- `index.html:5790`: `updateSpikes()` chamado uma vez por tick de simulação em `updateMonsters()` (roda uma vez por passo interno de 60 Hz, inclusive em 2x).
- `index.html:4099/4108`: `drawHazardArt()` ganhou um parâmetro opcional de escala (as chamadas antigas de hazards continuam com o comportamento anterior).
- `index.html:4143-4153`: novo `drawSpikes()`, desenhando cada espinho com a arte existente `vfx/hazards/earth-spike.png` (sem asset novo), com fade e frames distribuídos pelos 150 ticks de vida.
- `index.html:6402`: `drawSpikes()` no `render()`, no bloco de jogo, junto dos hazards.
- `index.html:1923`: `clearSpikes()` no `initPool()` (início de jornada/reset).
- `ui.js:1420` e `ui.js:1436`: `clearSpikes()` em `clearBossArena()` e `summonBossForTest()`.

A cadência de dano existente foi mantida: cada espinho fere nos marcos de 30/60/90/120 ticks (comentário original “a cada meio segundo”) e é filtrado em 150 ticks; não há dano por quadro nem crescimento infinito do array.

### 3. Recargas por personagem

- `index.html:2335-2340`: `COOLDOWN` ficou apenas com `combo`/`up`/`air`; novo `ABILITY_CD[id][tag] = ab.cd` para cada personagem/habilidade.
- `items.js:705-710`: `cooldownOf(ci, tag)` consulta `ABILITY_CD[CHARS[ci].id]` e mantém a fórmula de CDR (`Math.max(20, round(base * (1 - cdr/100)))`). O fallback para `COOLDOWN[tag] || 90` permanece.
- `ui.js:783`: a tela de seleção passou a mostrar `cooldownOf(SELECTED, ab.tag)` em vez de `COOLDOWN[ab.tag]`; a ficha e a skill detail já usavam `cooldownOf`, e a barra de ações usa o timer real `P.cool`, que agora é gravado com o valor correto.

### 4. Nós G/H da árvore de habilidades

- `ui.js:1168`: `activePos` ganhou `g: [80, 190]` e `h: [620, 190]`.
- `ui.js:1171`: `activeMobile` ganhou `g: [14, 34]` e `h: [86, 34]`.
- As linhas de conexão são geradas automaticamente pelo laço existente que usa `activePos`/`activeMobile`; não foi preciso duplicar lógica.
- Skarde (6 habilidades), Sigrun (5) e Drone (5) agora têm G/H fora dos nós a–f; o H não cobre mais o G.

## Verificação (antes → depois)

Probes rodados no worktree, em Chrome 159 headless com perfil temporário fora do repositório. “Antes” vem do `BUG-REPORT-2.md`; “depois” é a execução atual.

### 1. ACT_HIT vs ABIL (7 habilidades divergentes)

Antes, `ACT_HIT` era global por tag; o `currentHit` do herói controlado usava o último herói com a mesma tag. Depois:

| Habilidade | Antes (real) | Depois (real) |
|---|---|---|
| `crimson/melee1` | 1d10, stun 0, caixa até 184 | **1d8, stun 0**, caixa 168–184 (melee, limite 24) |
| `crimson/melee2` | 2d8, stun 30, caixa até 184 | **2d6, stun 0**, caixa 164–184 (melee, limite 24) |
| `samurai/sk_dash` | 2d8, melee, caixa até 184 | **3d8, stun 0**, caixa 148–230 |
| `samurai/sk_rain` | 3d6, stun 0, caixa 100–184 | **2d8, stun 24**, caixa 112–288 |
| `samurai/sk_seal` | 3d8, stun 36, caixa 140–250 | **2d10, stun 36**, caixa 120–280 |
| `samurai/sk_exec` | 4d8, stun 60, caixa 88–312 | **5d10, stun 72**, caixa 88–312 |
| `relampago/sk_rain` | 3d6, melee, caixa 100–184 | **2d6, stun 0**, caixa 116–216 |

Observação: as caixas de `crimson/melee1` e `crimson/melee2` são limitadas a 24 unidades pelo `meleeReach` já existente; os valores declarados (`46`/`48`) servem de teto. O `samurai/sk_rain` — o caso principal — voltou a `2d8`, stun 24 e alcance até 288 com `P.x=160`.

### 2. Espinhos

- **Chamadas:** antes `updateSpikes` = 0 em 240 ticks; depois `updateSpikes` = **5 chamadas em 5 `updateMonsters()`** (uma por tick).
- **Dano:** antes `spikeHit` deixava `TEAM_HP` intacto (234→234); depois um espinho em `P.x` mudou o pool (380→378 no marco de 30 ticks) e a chamada direta de `spikeHit` mudou 366→362.
- **Ciclo de vida:** depois de 150 ticks, `SPIKES` = **0**.
- **Reset:** depois de `startRun()`, `clearBossArena()` e `summonBossForTest(0)`, `SPIKES` = **0/0/0** (antes `clearBossArena` deixava 1).
- **Desenho:** `drawSpikes()` chamou `drawHazardArt` **1 vez** para um espinho, com `HAZARD_ART.earthSpike.img` carregado e sem exceção no `render()`. Nenhum asset novo.

### 3. Recargas

Antes → depois para as seis habilidades divergentes (todas agora iguais ao `cd` declarado e ao mapa por personagem):

| Habilidade | Declarado | Antes | Depois |
|---|---:|---:|---:|
| `crimson/melee1` | 90 | 100 | **90** |
| `crimson/melee2` | 120 | 150 | **120** |
| `samurai/sk_dash` | 110 | 70 | **110** |
| `samurai/sk_rain` | 165 | 150 | **165** |
| `samurai/sk_seal` | 230 | 200 | **230** |
| `samurai/sk_exec` | 340 | 320 | **340** |

- Ficha e seletor do Samurai mostram **1,8s / 2,8s / 3,8s / 5,7s** para A/S/D/F.
- A barra de ações mostrou **1,8** no slot `sk_dash` com `P.cool.sk_dash = cooldownOf(10,'sk_dash')`.
- CDR continua funcionando: `sk_dash` base 110 → **88** com 20% de CDR (esperado 88).

### 4. Árvore de habilidades

- **Desktop (viewport 1400×900):** G em `left:80px; top:190px` e H em `left:620px; top:190px`; retângulos G `[322,634,416,735]` e H `[860,634,953,735]`, sem sobreposição; **12 linhas** no desktop (`6 habilidades + 6 passivas`). Antes ambos caíam em `350/110`.
- **Mobile (viewport 390×844):** G em `left:14%; top:34%` (retângulo `[18,711,107,801]`) e H em `left:86%; top:34%` (`[283,711,372,801]`), sem sobreposição; **12 linhas** mobile.
- **Sigrun/Drone:** G em `left:80px; top:190px` (antes `350/110`), distinto do nó S em `350/62`; 11 linhas (5 habilidades + 6 passivas).
- **Clique/seleção:** clicar em G selecionou `active:wc_oath` (detalhe “Juramento de Sangue do Lobo”); clicar em H passou a selecionar `active:wc_crown` (“Coroa do Inverno Eterno”), com as classes `selected` trocando corretamente.

### Regressão

- **Startup:** `--dump-dom` → exit 0, DOM de 314.606 bytes, `body.mode-menu`, 26 embers, stderr vazio; boot via DevTools com `__errs=[]`, 19 heróis e 13 chefes no código atual (main 2.99).
- **UI smoke:** todas as 19 fichas, seletor, opções, chefes, bolsa, mercado, árvore de habilidades (as 19) e loot → **0 exceções**.
- **Soak dos 9 chefes:** 4.500 ticks + 90 renders em 1.678 ms, **0 erros**; máximos `FROST=0, ELF=0, WOLVES=0, GLACIAL_BOLTS=2, GLACIAL_FX=3, SPIKES=5`; ao final `SPIKES=0`, `GLACIAL_FX=1` (efeito ainda expirando), os demais 0.
- **Soak de todos os 13 chefes atuais:** 5.200 ticks + 104 renders em 520 ms, **0 erros**; arrays finais todos **0**.
- **Auto-play longo:** 22.436 ticks (ondas 1→5; 112 renders) em 8.049 ms, **0 erros**; máximos `FROST=0, ELF=0, WOLVES=0, GLACIAL=0, SPIKES=0`, `MONSTERS=18`; arrays finais `FROST=0, ELF=0, WOLVES=0, GLACIAL_BOLTS=0, GLACIAL_FX=0, SPIKES=0`.
- Nenhum vazamento novo: os arrays novos continuam limitados por duração; o antigo `SPIKES` agora também expira e é limpo nos resets.

## O que não foi feito e por quê

- Os outros oito bugs confirmados do `BUG-REPORT-2.md` continuam abertos: `waveSpawned=99999` do teste de chefes, dragão não resetado no teste, efeitos antigos entre partidas, save legado, duplicatas/CONTROLAR, loot da floresta, `clearHazards` reentrante e o `showToast` no-op. Não foram tocados por estarem fora do escopo autorizado.
- Não alterei a cadência de 30 ticks dos espinhos: o código original documenta “a cada meio segundo” e o problema era a ausência de chamada/desenho e o dano fora do pool; o array agora termina em 150 ticks e não fica ferindo para sempre.
- Não mudei o formato de save. As recargas são derivadas de `ABIL` em runtime; a árvore é só posicionamento; o acerto usa o cast atual; os espinhos são estado de partida. Saves existentes continuam compatíveis.
- Não adicionei bibliotecas, build, minificação, assets ou reformatação de código não tocado.

## Commands to merge and revert

No workspace do dono (`C:\Users\leona\orca\Dellity`), com a árvore limpa:

```sh
cd C:\Users\leona\orca\Dellity
git status --short          # deve estar vazio; se não, commit/stash antes
git switch main
git merge --no-ff bughunt
```

Para desfazer as correções depois do merge (mantendo o relatório):

```sh
cd C:\Users\leona\orca\Dellity
git revert --no-edit f77e025
```

Para desfazer tudo o que a branch adiciona (correções + este relatório):

```sh
cd C:\Users\leona\orca\Dellity
git revert --no-edit 4c23231..bughunt
```

## Commits

- `f77e025` — `fix: acertos por habilidade, espinhos do Ogro, recargas e nós G/H` (código).
- commit de documentação seguinte — este `FIXES.md` (SHA informado no relatório de entrega).

O código está em `bughunt` sobre `4c23231`; os relatórios `BUG-REPORT.md` e `BUG-REPORT-2.md` continuam não rastreados no worktree de revisão. Nada foi enviado ao remoto.
