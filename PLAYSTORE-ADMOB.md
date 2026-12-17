# Play Store — AdMob, Recompensas, Loja (Google Play Billing) e Notificações

Documento de operação do app Android do **Castelo Sombrio** (v3.92). Explica o
que foi implementado nas Fases 1, 2 e 3, como configurar AdMob/Billing e como
gerar o AAB assinado para a Play Store.

## 1. O que está implementado no jogo

### Base anterior (mantida)

- **Âmbar da Segunda Chama:** limite de **3 compras por mês** somando Ugor e
  Vaskra (`AMBER_MONTHLY_LIMIT = 3`), contador salvo em `amberPurchases`,
  preservado no "Novo Jogo", com aviso visual `COMPRAS NO MÊS: x/3`, botão
  `LIMITE DO MÊS` e validação também no handler.
- **Morte sem Âmbar (app nativo):** `ASSISTIR ANÚNCIO · TENTAR DE GRAÇA` usando
  anúncio recompensado em tela cheia; a tentativa só é liberada após confirmação
  do SDK. No navegador sem AdMob continua `TENTAR NOVAMENTE` grátis.
- **Sem banners:** o projeto não implementa nem exibe banners.

### Fase 1 — anúncios em tela cheia com limite

- **Baú diário:** 1 baú grátis por dia (2 com o Passe ativo) + **até 3 baús
  extras por dia assistindo anúncio**. Cada baú sorteia: ouro, materiais
  (incluindo Núcleo/Estrela raros), poções (vida, essência, elixir ou Âmbar) ou
  equipamento de raridade aleatória (comum a mítico). O limite de 3 anúncios é
  validado na UI e na lógica (`CHEST_MAX_ADS_PER_DAY = 3`).
- **Dobrar ouro do estágio:** ao concluir um estágio, aparece a oferta
  `ASSISTIR ANÚNCIO · 2× OURO` (o crédito extra é igual ao ouro creditado no
  estágio, totalizando 2×) ou `CONTINUAR`. Se o jogador não interagir, o jogo
  continua sozinho após 7 s; durante o anúncio a transição fica pausada.
- **Bênção do Ourives (10 minutos):** +50% de ouro em todas as fontes por
  10 minutos; até 3 ativações por anúncio/dia; não acumula (precisa terminar
  para ativar outra). O HUD lateral mostra o tempo restante.
- **Trocar cartas:** na escolha de carta pós-estágio, `ASSISTIR ANÚNCIO · TROCAR
  CARTAS` sorteia 3 novas opções uma vez por escolha.
- **Interstitial com limite (tela cheia):** exibido apenas em pausa natural
  (após o fechamento da escolha de cartas do estágio), com limites configuráveis
  em `admob-config.js`: mínimo de 3 estágios, 180 s entre exibições, 120 s de
  sessão e 45 s de intervalo após um anúncio recompensado. Nunca aparece na
  morte/falha, e é desativado por **Remover Anúncios** ou **Passe ativo**.
- **Observação de política AdMob:** ações que dão recompensa (baú, 2× ouro,
  bênção, cartas, tentativa grátis) usam o bloco **Rewarded** (também em tela
  cheia), porque presentear o usuário por um interstitial não é permitido.
  Interstitial é usado só como pausa não recompensada.

### Fase 2 — Loja (Google Play Billing via `capacitor-plugin-cdv-purchase`)

Produtos configurados em `store-config.js` (crie os mesmos IDs na Play Console):

| ID                | Tipo            | Conteúdo |
|-------------------|-----------------|----------|
| `remove_ads`      | Não consumível  | Remove interstitials entre estágios (rewarded continua opcional) |
| `starter_pack`    | Não consumível  | 1 arma lendária + 5.000 de ouro + 2 Âmbares (compra única) |
| `cosmetics_pack`  | Não consumível  | Desbloqueia os temas visuais Carmesim, Glacial e Dourado |
| `gold_pouch`      | Consumível      | +5.000 de ouro |
| `amber_pack`      | Consumível      | +1 Âmbar da Segunda Chama |
| `upgrade_pack`    | Consumível      | +3 Estrelas de Aprimoramento + 2 Núcleos de Forja |
| `recruit_pack`    | Consumível      | +1 Carta de Recrutamento (desbloqueia qualquer herói bloqueado) |
| `pass_30d`        | Consumível      | Passe do Viajante por 30 dias (não renova sozinho; pode adicionar +30 dias) |

- **Passe do Viajante:** sem interstitial, recompensa diária de login dobrada
  automaticamente, +1 baú grátis por dia (2 grátis) e 1 Bênção do Ourives grátis
  por dia.
- **Entrega e idempotência:** `store.js` entrega via `CasteloStore.onDelivered`
  e o `meta.js` registra o `txId` em `META.purchases` (máx. 100) para não
  entregar duas vezes; `finish()` confirma/consome a transação no Billing.
- **Restauração:** `RESTAURAR COMPRAS` chama `restorePurchases()` e sincroniza
  os não consumíveis (`onOwnedSync`). Entitlements ficam no save (`meta`) e
  acompanham o save na nuvem quando o login Google está ativo.
- **Teste no navegador:** `?storetest=1` simula compras aprovadas (nenhuma
  cobrança real) para testar toda a entrega. No app nativo esse modo é ignorado.
- **Teste real de IAP:** publique um build assinado na faixa de **teste
  interno/fechado** da Play Console com sua conta de testador de licenças; APK
  debug instalado por sideload não processa cobrança real.

### Fase 3 — Retenção e recompensas sem exigir pensar

- **Recompensa diária (login):** sequência de 7 dias (200/300 ouro, Estrela,
  500 ouro, Núcleo, Elixir, Âmbar no dia 7). Pode **dobrar assistindo anúncio**
  no mesmo dia; o Passe já entrega dobrado.
- **Missões diárias automáticas:** derrote 100 monstros (300 ouro), conclua 3
  estágios (1 Estrela) e visite o Mercado Noturno (150 ouro). Progresso e
  premiação são automáticos; reiniciam todo dia.
- **Baú de ausência:** acumula ouro pelo tempo offline (mínimo 1 h, teto 8 h);
  pode coletar direto ou **2× assistindo anúncio**.
- **Eventos rotativos por dia da semana:**
  - Seg/Ter: **Maré de Ouro** (+25% ouro);
  - Qua/Qui: **Fúria dos Heróis** (+15% dano dos heróis);
  - Sex: **Sexta do Loot** (+25% chance de itens);
  - Sáb/Dom: **Fim de Semana Dourado** (2× ouro).
  O evento do dia aparece no card de Recompensas, no HUD lateral e em toast ao
  iniciar a jornada.
- **Recompensas de coleção:** prêmios por 5, 10, 20, 40, 80 e 150 descobertas
  na Enciclopédia, com botão de resgate no painel de Recompensas.
- **Notificações locais (`@capacitor/local-notifications`):** botão liga/desliga
  na aba Missões; agenda lembrete diário às 20h e lembrete do baú de ausência
  ~65 min após o app ir para segundo plano. No navegador fica indisponível.
- **Fluxo passatempo:** a oferta de dobrar estágio tem continuar automático em
  7 s, a escolha de carta já tinha seleção automática em 20 s e o jogo mantém
  auto-equipar/auto-consumo — nenhuma tela nova obriga o jogador a decidir.

### Arquivos novos/alterados (v3.89–v3.90)

| Arquivo | Papel |
|---|---|
| `items.js` | Save/load de `META` normalizado (baús, bênção, login, missões, offline, coleção, entitlements, compras), hooks de multiplicador de ouro/dano/drop, `logGold(amount, {skipMultiplier})`, `onWaveComplete` com ouro creditado |
| `meta.js` | Toda a lógica e UI das Fases 1–3 (`window.CasteloMeta`) |
| `meta.css` | Estilos do painel de Recompensas/Loja e temas visuais |
| `ads.js` / `admob-config.js` | Rewarded + **interstitial** e limites; `interstitialAdUnitId` (teste) |
| `store.js` / `store-config.js` | Ponte `window.CasteloStore` (Billing) e catálogo de produtos |
| `vendor/capacitor-purchase.js` | Bundle JS de `capacitor-plugin-cdv-purchase@13.20.1` (MIT) |
| `notifications.js` / `vendor/capacitor-notifications.js` | Ponte e bundle de `@capacitor/local-notifications@9.0.0` (MIT) |
| `cards.js` / `ui.js` / `index.html` | Botão de trocar cartas, oferta de dobrar estágio no aviso, botões de Recompensas, HUD de evento/bênção, hooks de missões/eventos |
| `tools/build-admob-bundle.ps1` | Regenera os 3 bundles em `vendor/` |
| `sw.js` / `i18n.js` / `ui.css` | Cache PWA v4.02, textos e estilos |

## 2. Configurar o AdMob

1. Crie o app Android no [AdMob](https://admob.google.com/) e anote o **App ID**
   (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`).
2. Crie dois blocos de anúncio para Android:
   - **Recompensado (Rewarded)** → `rewardedAdUnitId.android`;
   - **Interstitial** → `interstitialAdUnitId.android`.
3. Edite `admob-config.js`:
   - `androidAppId`: seu App ID Android;
   - `rewardedAdUnitId.android` e `interstitialAdUnitId.android`: seus blocos;
   - `testMode: false` **somente no build de produção** (com `true` o Google
     entrega anúncios de teste e não paga impressão);
   - `enabled: true`; opcionalmente ajuste `interstitial` (limites);
   - `forceWebTest` deve ficar `false` em produção.
4. Atualize `playstore/android/app/src/main/res/values/strings.xml`
   (`admob_app_id`) com o mesmo App ID.
5. (Opcional, iOS) preencha `iosAppId`, `rewardedAdUnitId.ios` e
   `interstitialAdUnitId.ios`.

Os IDs atuais são os **IDs oficiais de teste do Google**. Use-os para validar
tudo antes de trocar pelos IDs reais.

## 3. Projeto Android (Capacitor) já criado

O wrapper Android **já está montado em `playstore/`** com:
- `playstore/package.json`: Capacitor 9.2.0, `@capacitor-community/admob@9.1.0`,
  `capacitor-plugin-cdv-purchase@13.20.1`,
  `@capacitor/local-notifications@9.0.0`;
- `playstore/capacitor.config.json` (`appId: com.dellity.castelosombrio`,
  `webDir: www`);
- `playstore/android/`: projeto Android completo, com `admob_app_id` de teste em
  `strings.xml`, meta-data `APPLICATION_ID` no `AndroidManifest.xml`,
  `versionName 3.92.0` / `versionCode 5`, `INTERNET` e permissões mescladas de
  Billing (`com.android.vending.BILLING`) e notificações
  (`POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM`);
- `playstore/www/`: cópia gerada dos arquivos web (ignorada no Git).

Pré-requisitos para compilar/abrir: **Node.js 24 LTS**, **JDK 21** e **Android
Studio** (SDK API 37 / Build-Tools 37.0.0). O applicationId
`com.dellity.castelosombrio` pode ser trocado antes do primeiro envio (em
`capacitor.config.json`, `android/app/build.gradle` e `strings.xml`); depois do
primeiro upload não muda mais.

```powershell
# 1. copia os arquivos web do jogo para playstore/www
powershell -ExecutionPolicy Bypass -File .\tools\build-playstore.ps1
# 2. sincroniza arquivos web e plugins no projeto Android
cd playstore
npx cap sync android
# 3. abre no Android Studio (ou compile por linha de comando)
npx cap open android
# alternativa: .\gradlew.bat assembleDebug / bundleRelease
```

### Configuração nativa do AdMob (já aplicada com IDs de teste)

- `strings.xml`: `<string name="admob_app_id">ca-app-pub-3940256099942544~3347511713</string>` (troque pelo App ID real).
- `AndroidManifest.xml`: `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="@string/admob_app_id" />`.
- Consentimento UMP: configure a mensagem de privacidade no AdMob
  (**Privacidade e mensagens**). O `ads.js` chama `requestConsentInfo()` e
  `showConsentForm()` antes de inicializar o SDK e respeita `canRequestAds`.

### Produtos da Play Console (Google Play Billing)

Crie em **Monetizar → Produtos → Produtos no app** os 8 IDs da tabela da seção
1 (todos como produto no app; `pass_30d` é consumível de 30 dias, não assinatura
recorrente). Os preços exibidos no `store-config.js` são fallback; no aparelho o
preço localizado vem da Play Store. Teste com uma faixa de teste interno e
contas de testador de licenças.

### Gerar o AAB assinado

No Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle**,
crie/use sua keystore, gere o `.aab` em release e envie à Play Console. Guarde a
keystore e senhas fora do repositório (`.gitignore` bloqueia `*.jks`/`*.keystore`).

### Build já validado neste ambiente (v3.92)

Compilado com JDK 21 + Android SDK 37.0 + Build-Tools 37.0.0:

- `playstore/android/app/build/outputs/apk/debug/app-debug.apk` — APK debug
  assinado com chave debug, com os 3 plugins nativos e anúncios de **teste**;
  serve para instalar em aparelho Android e testar o fluxo real de anúncio.
- `playstore/android/app/build/outputs/bundle/release/app-release.aab` — AAB de
  release com R8, **sem assinatura**; assine com sua upload key antes do upload.
- Verificação do APK/AAB (v3.92): `versionName 3.92.0` / `versionCode 5`,
  `INTERNET`, `com.android.vending.BILLING`, `POST_NOTIFICATIONS`,
  `com.google.android.gms.ads.APPLICATION_ID` (teste), assets `meta.js`,
  `store.js`, `notifications.js`, `golem_sheet.png`, `bebe_abissal_sheet.png`,
  bundles vendor e service worker `dellity-shell-v4.06` presentes nos dois
  pacotes.

### Sempre que alterar o jogo web

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\build-playstore.ps1
cd playstore
npx cap sync android
```

Suba as versões `?v=` em `index.html`/`sw.js` quando mudar JS/CSS.

## 4. Checklist da Play Store

- [ ] Substituir IDs de teste do AdMob (App ID, rewarded e interstitial) em
      `admob-config.js` e `strings.xml`.
- [ ] `testMode: false` e `forceWebTest: false`; `storetest` não é usado no app.
- [ ] Criar os 8 produtos de IAP na Play Console com os IDs de `store-config.js`.
- [ ] Testar IAP pela faixa de teste interno/fechado (não por sideload).
- [ ] Declarar **"Contém anúncios"** e **"Compras no app"** na Play Console.
- [ ] Ter **Política de Privacidade** publicada e preencher **Data safety**
      (AdMob coleta ID de publicidade/dados de uso; Billing e notificações
      locais conforme o uso real).
- [ ] Configurar mensagem de consentimento UMP/GDPR no AdMob.
- [ ] Público-alvo/classificação de conteúdo (tema gótico/sangue; responder o
      questionário corretamente; não marcar como infantil se não for).
- [ ] Testar anúncios de **teste** em aparelho real; nunca clicar nos próprios
      anúncios de produção.
- [ ] No Android 13+, o app pedirá permissão de notificações apenas quando o
      jogador ligar o lembrete na aba Missões.

## 5. Observações técnicas / segurança

- Recompensas de anúncio são validadas no cliente pelo evento/promessa do SDK.
  Para antifraude forte em produção, ative **SSV (Server-Side Verification)** do
  AdMob (o plugin aceita `ssv` em `prepareRewardVideoAd`).
- Limite mensal, passe e entitlements ficam no save local/nuvem (regra de
  cliente, como ouro/itens). Para validação de recibos em backend, integre um
  servidor/Cloud Function com a Play Developer API; o `store.js` já concentra a
  entrega em `onDelivered(productId, tx)` para plugar verificação.
- Em compras nativas, `finish()` confirma/consome a transação; o `txId` fica em
  `META.purchases` para evitar entrega duplicada e o `restorePurchases()`
  sincroniza não consumíveis.
- Bundles em `vendor/` são apenas wrappers JS open-source (MIT), sem segredos.
  Regeneração: `tools/build-admob-bundle.ps1`.
- Testes no navegador: `index.html?adtest=1&storetest=1` simula anúncios
  (rewarded/interstitial) e compras aprovadas; nunca tem efeito no app nativo.
