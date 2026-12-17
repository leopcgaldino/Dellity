/* =========================================================================
   ADMOB — ANÚNCIOS RECOMPENSADOS (APP ANDROID / PLAY STORE)

   O jogo web não fala com o AdMob diretamente: na Play Store ele roda dentro
   de um app Capacitor (ver PLAYSTORE-ADMOB.md), e o arquivo
   vendor/capacitor-admob.js expõe o plugin @capacitor-community/admob.
   No navegador comum (sem app nativo) os anúncios não existem e o jogo mantém
   a tentativa grátis após a morte, para não prender o jogador na tela de morte.

   ANTES DE PUBLICAR:
   1. Crie o app e o bloco de anúncio recompensado no painel do AdMob.
   2. Troque androidAppId / iosAppId / rewardedAdUnitId pelos IDs reais.
   3. Coloque testMode: false (com true, o Google entrega anúncios de teste e
      nenhuma impressão é paga).
   Os IDs abaixo são os IDs oficiais de teste do Google (Android e iOS).
   ========================================================================= */
window.ADMOB_CONFIG = {
  // Liga/desliga os anúncios no app nativo.
  enabled: true,
  // true = anúncios de TESTE do Google; false = anúncios reais (produção).
  testMode: true,
  // ID do aplicativo AdMob (formato ca-app-pub-XXXX~YYYY).
  androidAppId: 'ca-app-pub-3940256099942544~3347511713',
  iosAppId: 'ca-app-pub-3940256099942544~1458002511',
  // ID do bloco de anúncio recompensado (formato ca-app-pub-XXXX/YYYY).
  rewardedAdUnitId: {
    android: 'ca-app-pub-3940256099942544/5224354917',
    ios: 'ca-app-pub-3940256099942544/1712485313'
  },
  // ID do bloco de anúncio interstitial (tela cheia). Usado só em pausas naturais,
  // com limite de frequência; recompensas usam o bloco recompensado (política AdMob).
  interstitialAdUnitId: {
    android: 'ca-app-pub-3940256099942544/1033173712',
    ios: 'ca-app-pub-3940256099942544/4411468910'
  },
  // Limites de frequência do interstitial (também usados como referência pelo jogo).
  interstitial: {
    minStagesBetween: 3,
    minSecondsBetween: 180,
    minSessionSeconds: 120,
    skipAfterRewardedSeconds: 45
  },
  // No navegador, força o anúncio simulado de teste (também ativado por ?adtest=1).
  // Não tem efeito dentro do app nativo, que sempre usa o SDK do AdMob.
  forceWebTest: false,
  // true envia sinal de "não personalizado" (npa) ao AdMob, se necessário.
  npa: false
};
