# Auditoria de segurança — Castelo Sombrio (Dellity)

**Data:** 16/12/2026  
**Base:** `main` @ `097d9ae` + alterações de AdMob/limite de Âmbar desta rodada (v3.88, working tree)  
**Escopo:** código do jogo web/PWA (`index.html`, `ui.js`, `items.js`, `auth.js`, `i18n.js`, `cards.js`, `skills.js`, `sfx.js`, `sw.js`, `firebase-config.js`, `firestore.rules`, `admob-config.js`, `ads.js`, `vendor/capacitor-admob.js`, manifest e CSS).  
**Método:** revisão estática manual (sinks de HTML/JS, save/importação/nuvem, PWA, autenticação, configuração AdMob/Firebase) + testes dinâmicos em Chrome headless com servidor local + tentativa de execução do Strix 1.8.1 (resultado na seção 5).

> **Resumo:** nenhuma vulnerabilidade crítica explorável remotamente foi encontrada no jogo em si. Foi encontrada e **corrigida** uma falha relevante de **XSS armazenado via save adulterado** (importado, localStorage ou nuvem), além de reforços de **CSP**, **SRI** no SDK do Firebase e sanitização de saves. Os riscos remanescentes são principalmente de **confiança no cliente** (limite/economia/recompensa de anúncio) e de **configuração/processo** (AdMob/Firebase/Play Store), documentados abaixo.

---

## 1. Achados

| # | Severidade | Achado | Onde | Status |
|---|---|---|---|---|
| 1 | **ALTO** | XSS/HTML injection via save adulterado (ícone, raridade, UID, stats, itemDex) | `items.js` (`iconMarkup`, `loadSave`, `restoreItemDex`) | **Corrigido** |
| 2 | **MÉDIO** | Ausência de Content-Security-Policy / Referrer-Policy | `index.html` | **Corrigido** (meta CSP) |
| 3 | **MÉDIO** | SDK do Firebase carregado de CDN sem Subresource Integrity (SRI) | `auth.js` (`loadScript`) | **Corrigido** (sha384 + `crossorigin`) |
| 4 | **MÉDIO** | Economia, limite mensal de Âmbar e recompensa de anúncio são validados no cliente | `items.js`, `ui.js`, `ads.js` | **Mitigado/documentado** (limitação de design) |
| 5 | **MÉDIO** | AdMob com IDs de teste/`testMode: true` por padrão e obrigações de política/consentimento | `admob-config.js`, `PLAYSTORE-ADMOB.md` | **Documentado** (checklist de release) |
| 6 | **BAIXO** | Regras do Firestore sem validação de formato/tamanho do save | `firestore.rules` | **Recomendação** (não alterado) |
| 7 | **BAIXO** | Service worker ainda cacheia todo GET same-origin sem limite de tamanho | `sw.js` | **Recomendação** (fora do escopo) |
| 8 | **BAIXO/INFO** | `photoURL` do Google usado em `backgroundImage` via CSS | `auth.js` (`setAvatar`) | **Informativo** (mitigado por CSSOM) |
| 9 | **INFO** | Hooks de debug e simulador de anúncio web (`?debug=1`, `?adtest=1`) | `index.html`, `ads.js` | **OK/por design** |

### 1.1 ALTO — XSS via save adulterado (corrigido)

**Descrição.** `iconMarkup()` interpolava `item.icon` cru dentro de `src="${src}"` no `innerHTML`. Um save editado (importação de JSON, `localStorage` ou save da nuvem escrito pelo próprio cliente) com `icon: 'x.png?foo" onerror="..."'` passava por `isImageIcon()` (regex `.png` seguido de `?`) e injetava atributos/event handlers no DOM ao renderizar bolsa, tooltip, mercado, rápido ou catálogo. Da mesma forma, `item.rarity` era interpolado sem validação em `class="rarity-${item.rarity}"`, `item.uid` era aceito cru, `item.stats` aceitava chaves arbitrárias (renderizadas por `statName`) e `restoreItemDex()` aceitava raridades herdadas de `Object.prototype` (`toString` etc.).

**Impacto.** Execução de JavaScript no contexto do jogo (origem do site/app) ao abrir um save manipulado — incluindo saves sincronizados via conta Google/Firestore (o Firestore aceita o objeto `save` enviado pelo cliente; as regras atuais só verificam o UID). No app Capacitor, isso alcançaria a ponte nativa exposta pelo WebView.

**Correção aplicada (`items.js`).**
- `safeIconSrc()`: só aceita caminho relativo (`[A-Za-z0-9_\-./?=&%]+`), sem esquema (`javascript:`, `data:`, etc.), sem `..`/`\` e sem aspas/espaços; `iconMarkup()` escapa o atributo e cai para ícone SVG seguro quando inválido; `iconImage()` idem.
- `iconSvg()` usa `hasOwnProperty` em `ICONS` (evita chaves herdadas como `constructor`/`toString`).
- `sanitizeLoadedItem()` em `loadSave()`: valida `rarity` contra a lista conhecida, `icon` como caminho seguro, `uid` contra `^[A-Za-z0-9_-]{1,64}$`, limpa `stats`/`baseStats` apenas com stats conhecidos e valores numéricos limitados, normaliza `ilvl`/`xp`/`value`.
- `loadSave()` reconstrói `BAG` e `EQUIP` apenas com slots/itens sanitizados, limita a leitura da bolsa a 5000 slots (evita DoS de carregamento), valida `gold` como número finito não negativo, filtra `restoreItemDex()` com `hasOwnProperty`, e valida `amberPurchases`.
- Testado com save malicioso (ícone com `onerror`, raridade com `onmouseover`, UID inválido, `stats` com chave estranha, `itemDex` com `toString`, `amberPurchases.count = 99`): `window.__xss` permaneceu `0`, nenhum nó com `onerror`/`onmouseover` foi criado e os campos foram normalizados.

### 1.2 MÉDIO — CSP e Referrer-Policy (corrigido)

Não havia `Content-Security-Policy` nem política de referrer. Foi adicionada meta CSP em `index.html` restringindo:
- scripts a `'self'`, `'unsafe-inline'` (necessário pelo script inline e handler `onload` do link de fontes), `www.gstatic.com`, `*.googleapis.com`, `apis.google.com`;
- estilos a `'self'`, `'unsafe-inline'`, `fonts.googleapis.com`;
- fontes a `'self'`, `fonts.gstatic.com`, `data:`;
- imagens a `'self'`, `data:`, `blob:`, `*.googleusercontent.com`, `*.googleapis.com`, `www.gstatic.com`;
- mídia a `'self'`, `blob:`; conexões a `'self'`, `*.googleapis.com`, `*.google.com`, `*.firebaseio.com`/`wss://*.firebaseio.com`;
- frames a `*.firebaseapp.com`, `accounts.google.com`, `*.google.com`;
- `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `worker-src 'self'`, `manifest-src 'self'`.

Também foi adicionado `<meta name="referrer" content="strict-origin-when-cross-origin">`.

**Limitação:** `'unsafe-inline'` em `script-src` é exigido pela arquitetura atual (script inline grande em `index.html`); a CSP reduz superfície (bloqueia scripts/objetos externos não autorizados e plugins), mas não substitui a sanitização de HTML. Em produção (GitHub Pages/Play Store), o ideal é também enviar headers HTTP equivalentes e `frame-ancestors 'none'` (não funciona via `<meta>`). Testado em Chrome headless: jogo carregou e rodou sem nenhuma violação de CSP/console.

### 1.3 MÉDIO — Firebase SDK sem SRI (corrigido)

`auth.js` carregava `firebase-app/auth/firestore-compat.js` da versão fixa `10.12.2` do `gstatic.com` sem integridade. Foi adicionado `integrity: sha384-...` + `crossOrigin = 'anonymous'` para os três arquivos (hashes conferidos via duas fontes e teste de carregamento com SRI no Chrome). Se o CDN comprometido devolver outro conteúdo, o navegador recusa o script.

### 1.4 MÉDIO — Limite de Âmbar, economia e recompensa de anúncio no cliente

O limite de 3 compras/mês do Âmbar (`items.js`/`ui.js`), o ouro, itens e a concessão da tentativa grátis após anúncio (`ads.js`/`ui.js`) vivem no cliente (save local/nuvem e evento de recompensa do SDK). Um jogador com acesso ao armazenamento/WebView ou alterando o relógio do aparelho pode contornar o limite mensal ou editar o save; o simulador web `?adtest=1` também libera a recompensa, mas **apenas no navegador** (`webTestSimulation()` retorna `false` quando há plataforma nativa — no app o SDK real é obrigatório).

**Mitigações já aplicadas:**
- O limite é validado tanto na renderização da loja (`marketShopRow`: `COMPRAS NO MÊS: x/3`, botão desabilitado) quanto no handler (`marketBuyPotion`), com rollback se o registro falhar; é preservado em "Novo Jogo" e sincronizado no save.
- A recompensa só é liberada após evento/promessa de recompensa do SDK do AdMob (ou botão explícito do simulador de teste); cancelar/fechar antes não concede nada; o jogo pausa enquanto o anúncio carrega/exibe; dupla execução é bloqueada por estado `busy`/`showing`.
- A simulação de teste não roda quando o app nativo está presente.
- Saves adulterados são sanitizados (item 1.1).

**Recomendação para antifraude forte (se necessário no futuro):** ativar Server-Side Verification (SSV) do AdMob para validar recompensas em backend e, se o limite mensal for regra comercial crítica, mover a contagem para Firestore/Cloud Function com validação no servidor. Para um jogo offline de moeda virtual, o risco residual é aceitável e está documentado.

### 1.5 MÉDIO — AdMob: configuração de produção e políticas

- `admob-config.js` vem com os **IDs oficiais de teste do Google** e `testMode: true` — ótimo para validar o fluxo, mas **não gera receita** e não deve ir assim para produção. Antes de publicar: trocar `androidAppId`, `rewardedAdUnitId.android`, colocar `testMode: false`.
- O app Android precisa do plugin nativo `@capacitor-community/admob` instalado no wrapper (ver `PLAYSTORE-ADMOB.md`); sem ele, `ads.js` detecta ausência do plugin (`Capacitor.isPluginAvailable('AdMob')`) e mantém o fallback de tentativa grátis em vez de travar a tela de morte.
- Consentimento UMP/GDPR: `ads.js` chama `requestConsentInfo()`/`showConsentForm()` quando disponíveis e respeita `canRequestAds === false`; é preciso configurar a mensagem de consentimento no painel do AdMob para EEA/UK.
- Play Store: declarar "Contém anúncios", política de privacidade e Data safety (SDK do AdMob coleta identificador de publicidade/dados de uso). Checklist completo em `PLAYSTORE-ADMOB.md`.
- Não há chaves secretas no cliente; IDs do AdMob e config web do Firebase são públicos por natureza. `vendor/capacitor-admob.js` é apenas o wrapper JS open-source (MIT), sem segredos.

### 1.6 BAIXO — Regras do Firestore (recomendação)

`firestore.rules` atual:
```
match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
```
O isolamento por usuário está correto (não há leitura/escrita entre contas). Como defesa em profundidade, pode-se restringir formato/tamanho e impedir exclusão, por exemplo (validar no emulador antes de publicar):
```
allow read: if request.auth != null && request.auth.uid == uid;
allow create, update: if request.auth != null && request.auth.uid == uid
  && request.resource.data.keys().hasOnly(['profile','save','savedAt','schema','updatedAt'])
  && (!('save' in request.resource.data)
      || (request.resource.data.save is map && request.resource.data.save.version == 3));
```
Não foi alterado nesta rodada para não haver risco de quebrar a sincronização sem teste no emulador Firebase.

### 1.7 BAIXO — Service worker

`sw.js` ainda cacheia respostas `ok` de qualquer GET same-origin (exceto áudio/Range) sem whitelist/expiração, o que pode crescer e consumir cota (DoS de armazenamento local, não XSS). Já existem `res.ok`/`status !== 206` e exclusão de áudio; recomendação: limitar a assets versionados do shell e aplicar poda por LRU/tamanho. Fora do escopo das mudanças de AdMob.

### 1.8 BAIXO/INFO — `photoURL` no avatar

`auth.js` aplica `user.photoURL` (vindo do provedor Google) em `style.backgroundImage`. A atribuição via CSSOM não executa JS e as aspas são removidas; ainda assim, se quiser restringir, aceite apenas URLs `https://*.googleusercontent.com/...`. Baixo risco.

### 1.9 INFO — Debug e simulador web

- Teclas de debug e hooks (`__perfAssets`, `__assetManifest`) já estavam atrás de `?debug=1`/`?dev=1`.
- `?adtest=1`/`forceWebTest` ativa o overlay de anúncio simulado **somente** quando não há plataforma nativa (`webTestSimulation()` exige `nativeKind() === null`); no app Capacitor o SDK real é usado. No navegador comum a tentativa grátis já é liberada de qualquer forma (fallback), então o simulador não aumenta privilégio.

---

## 2. O que foi verificado e está OK

- **Sem `eval`, `new Function`, `document.write`, `postMessage` ou `javascript:`** em código de produção (apenas SVG/data URLs internas e CSS).
- **Sinks de `innerHTML`** auditados em `ui.js`, `items.js`, `cards.js`, `skills.js`, `auth.js`: dados dinâmicos usam `esc()`/`textContent`; os casos de save controlado por usuário foram fechados no item 1.1.
- **`OPTIONS`/`MILESTONES`** no load copiam apenas chaves conhecidas (sem poluição de protótipo); `restoreItemDex` agora também filtra chaves herdadas; teste com `__proto__` no save não poluiu `Object.prototype`.
- **Auth/nuvem:** reconcile por `savedAt`, logout com flush antes de apagar, troca de conta com backup, retry limitado e timeout do SDK (correções anteriores preservadas); `auth.js` não usa `innerHTML` com dados do usuário (avatar/nome via `textContent`, exceto SVG fixo).
- **Firestore:** regras exigem autenticação e `uid` igual ao do documento; não há endpoint público de escrita.
- **Segredos:** `firebase-config.js` está vazio (sem credenciais); nenhuma chave privada/API key no repositório; `vendor/capacitor-admob.js` é bundle MIT sem segredos.
- **CSP/SRI:** carregamento do jogo e do script Firebase com SRI testados em Chrome headless, sem erros de console.
- **AdMob/Capacitor:** bundle do plugin expõe `initialize`, `requestConsentInfo`, `showConsentForm`, `prepareRewardVideoAd`, `showRewardVideoAd`, `addListener`; detecção nativa + fallback web testados.
- **Fluxo funcional:** compras do Âmbar, limite mensal, virada de mês, persistência no save, "Novo Jogo" preservando o limite, tela de morte com/sem Âmbar, anúncio de teste (cancelar não dá prêmio; concluir dá tentativa grátis), traduções EN e fallback web — todos passaram com **zero erros de console** (ver seção 3).

---

## 3. Evidências dos testes dinâmicos (Chrome headless)

Harness local servindo o projeto em HTTP e conectado via CDP (Chrome 430×900, perfil limpo):

- Boot web: `CasteloAds.hasRewardedSupport() === false`, `isNative() === false`, plugin bundle carregado (`object`), sem exceções.
- Âmbar: 3 compras de 3500 = 10500 de ouro; 4ª compra bloqueada (0 de ouro, bolsa continua 3, `usado=3/3`); linha da loja `COMPRAS NO MÊS: 0/3 → 3/3`; botão vira `LIMITE DO MÊS` desabilitado em Ugor e Vaskra; save grava `{ month: "2026-12", count: 3 }`.
- Virada de mês: `{ month: "2000-01", count: 3 }` → `left=3`, mês atual, `count=0`. Load/save preserva `count=2`; `resetProgress()` ("Novo Jogo") preserva `count=2`.
- UI real do mercado: 3 cliques no botão do Âmbar → `LIMITE DO MÊS` desabilitado; 4º clique não desconta ouro nem adiciona item.
- Save malicioso: XSS não executou (`__xss=0`), nenhum nó com handler injetado, campos normalizados, `itemDex` só com `common`, `amberPurchases.count=99` limitado a 3.
- Morte no navegador (sem `adtest`): mostra `TENTAR NOVAMENTE` + `IR AO MERCADOR`; clique reinicia e tira `P.dead`.
- Morte com 1 Âmbar: mostra `USAR ÂMBAR (1)` + `TENTAR NOVAMENTE` + mercado, sem botão de anúncio; usar o Âmbar revive com 30% de vida e zera o Âmbar.
- Morte com `?adtest=1`: mostra `ASSISTIR ANÚNCIO · TENTAR DE GRAÇA` (sem `TENTAR NOVAMENTE`); overlay de teste bloqueia o loop; cancelar não revive e mostra aviso; concluir após 5s chama `retryStage()` e tira `P.dead`.
- i18n EN: `tr('ASSISTIR ANÚNCIO · TENTAR DE GRAÇA') = 'WATCH AD · FREE RETRY'`, `tr('COMPRAS NO MÊS') = 'PURCHASES THIS MONTH'`, reações e textos de limite traduzidos.
- CSP/SRI: nenhuma violação de CSP; script `firebase-app-compat.js` com `integrity` sha384 carregou (`loaded`).

---

## 4. Riscos remanescentes / recomendações

1. **Antes de publicar na Play Store:** trocar os IDs de teste em `admob-config.js`, definir `testMode: false`, configurar UMP/consentimento e privacidade/Data safety; seguir `PLAYSTORE-ADMOB.md`.
2. **SSV do AdMob** se quiser impedir fraude de recompensa; **validação no servidor** se o limite mensal de Âmbar for regra comercial crítica.
3. **Headers HTTP** de produção (`Content-Security-Policy` completo com `frame-ancestors`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS) no host/CDN ou configuração do WebView; a meta CSP cobre o essencial no arquivo estático.
4. **Regras do Firestore** com validação de schema/tamanho e bloqueio de `delete` (testar no emulador antes).
5. **Service worker** com whitelist/poda de cache para evitar crescimento ilimitado.
6. Manter o `?debug=1` fora de builds de produção (já é opt-in por URL; o app Capacitor não inclui query string).

---

## 5. Strix — execução e bloqueio neste ambiente

**O que foi feito.** Baixado o binário oficial `strix-1.8.1-windows-x86_64.exe` (release `v1.8.1` do repositório `usestrix/strix`), copiado o projeto para um diretório temporário (para o Strix não alterar o working tree, já que ele monta o alvo como leitura/escrita) e executado:

```powershell
strix-1.8.1-windows-x86_64.exe -n --target C:\Users\leona\AppData\Local\Temp\opencode\dellity-strix-target --scan-mode quick
```

**Resultado (exit code 1):**

```
┌─ STRIX ─────────────────────────────────────────────────────────────────────┐
│  DOCKER NOT INSTALLED                                                       │
│  The 'docker' CLI was not found in your PATH.                              │
│  Please install Docker and ensure the 'docker' command is available.        │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Motivo:** o Strix 1.8.1 exige **Docker rodando** (sandbox Kali Linux) e uma **chave de LLM** (`STRIX_LLM` + `LLM_API_KEY`). Este ambiente não tem Docker/Podman/WSL instalado, nem variáveis/chaves de LLM configuradas, nem configuração `~/.strix`. A alternativa `strix cloud` exige login em conta e upload do código para a nuvem (não fiz sem autorização). Portanto **o pentest automatizado do Strix não pôde ser concluído aqui**; a auditoria acima é a análise manual + testes dinâmicos realizados nesta rodada.

**Como rodar o Strix quando o ambiente estiver pronto:**
1. Instale e inicie o Docker Desktop (WSL2) — ou rode em Linux/macOS — e baixe a imagem: `docker pull ghcr.io/usestrix/strix-sandbox:1.4.2`.
2. Instale o Strix (`https://strix.ai/install` ou binário oficial) e defina o provedor LLM, por exemplo:
   ```powershell
   $env:STRIX_LLM = "openrouter/z-ai/glm-5.3"
   $env:LLM_API_KEY = "sua-chave"
   ```
3. Na raiz do repositório, rode o helper (copia o projeto para um temp e executa contra a cópia):
   ```powershell
   .\tools\run-strix.ps1
   ```
   Ou diretamente:
   ```powershell
   strix -n --target ./ --scan-mode quick --instruction "Audite o jogo web estatico Castelo Sombrio (HTML/JS/CSS/PWA + Capacitor/AdMob): XSS em saves importados/nuvem, CSP/SRI, service worker, Firestore, limite mensal de Ambar e recompensa de anuncio."
   ```
   Os relatórios ficam em `strix_runs/`. Faça commit/stash antes se apontar `--target` para o próprio repositório (o Strix pode editar arquivos do alvo).

---

## 6. Arquivos alterados/criados nesta rodada

**Alterados:** `items.js`, `ui.js`, `i18n.js`, `ui.css`, `index.html`, `sw.js`, `auth.js`, `.gitignore`.  
**Novos:** `admob-config.js`, `ads.js`, `vendor/capacitor-admob.js`, `playstore/` (wrapper Capacitor + projeto Android com AdMob nativo configurado com IDs de teste), `PLAYSTORE-ADMOB.md`, `AUDITORIA-SEGURANCA-2026-12-16.md`, `tools/build-admob-bundle.ps1`, `tools/build-playstore.ps1`, `tools/run-strix.ps1`.

**Validação do build Android (16/12/2026):** `gradlew assembleDebug` e `gradlew bundleRelease` concluíram com sucesso usando JDK 21 + Android SDK 37.0 + Build-Tools 37.0.0. O APK debug contém `ads.js`, `admob-config.js`, `vendor/capacitor-admob.js`, permissão `INTERNET` e `com.google.android.gms.ads.APPLICATION_ID` = `ca-app-pub-3940256099942544~3347511713` (teste). O AAB de release foi gerado com R8, mas está **sem assinatura** (assinar com a upload key antes da Play Console). `npm audit --omit=dev` em `playstore/`: 0 vulnerabilidades.

### Atualização — Fases 1, 2 e 3 (v3.89)

- **Novos plugins nativos:** `capacitor-plugin-cdv-purchase@13.20.1` (Google Play Billing 9.0.0) e `@capacitor/local-notifications@9.0.0`; bundles vendorizados em `vendor/capacitor-purchase.js` e `vendor/capacitor-notifications.js` (código open-source MIT, sem segredos).
- **Manifesto Android validado no APK:** além de `INTERNET` e do `APPLICATION_ID` de teste do AdMob, o APK inclui `com.android.vending.BILLING`, `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM`, `AD_ID` e `ACCESS_NETWORK_STATE` (merge dos plugins/SDKs). Nenhum banner foi adicionado.
- **Anúncios:** recompensas opt-in usam o bloco **rewarded em tela cheia** (exigência de política do AdMob: não se concede prêmio por interstitial); foi adicionado **interstitial** próprio com limite de frequência (mín. 3 estágios, 180 s entre exibições, 120 s de sessão, 45 s após rewarded), desativado por "Remover Anúncios" ou Passe ativo. No navegador de teste, `?adtest=1` simula ambos.
- **Metadados de save:** `META` é normalizado por allowlist (`normalizeMetaState`) — tema, entitlements, passe (limitado a no máx. ~2 anos), contadores de baú (0..3 anúncios), coleção, compras (txId/productId truncados); testado com save adulterado. Contadores de anúncio/baú e limite mensal continuam sendo regras de cliente (não há backend de validação de recibo nesta entrega; para antifraude forte, usar validação de recibo/SSV em backend).
- **Testes headless (v3.89):** baú grátis + 3 baús por anúncio com bloqueio no 4º, bênção 10 min (×1,5 de ouro), dobrar ouro de estágio (crédito extra igual ao base), trocar cartas, interstitial com limites e bloqueio por "Remover Anúncios", login diário + dobrar, missões diárias automáticas, compras simuladas (`?storetest=1`) de todos os 8 produtos, temas, recrutamento por carta, passe (2 baús grátis/dia, login dobrado, bênção grátis, sem interstitial), baú de ausência após 2h (432 de ouro), sanitização de meta, regressão da tentativa grátis por anúncio na morte; **0 erros de console**.
- **Build Android 3.89:** `assembleDebug` concluído com os 3 plugins nativos; APK contém `meta.js`, `meta.css`, `store.js`, `store-config.js`, `notifications.js` e os bundles vendorizados.
