/* =========================================================================
   LOJA — PRODUTOS DO GOOGLE PLAY BILLING
   Crie estes mesmos IDs em Play Console > Monetizar > Produtos > Produtos no app
   (todos como "Produto no app" consumível/não consumível; o passe é um produto
   consumível de 30 dias, não uma assinatura recorrente).
   Os preços abaixo são apenas rótulos de fallback; no app nativo o preço
   localizado vem da Play Store.
   ========================================================================= */
window.STORE_CONFIG = {
  enabled: true,
  // No navegador, ?storetest=1 (ou forceWebTest: true) simula compras aprovadas
  // para testar a entrega. Nunca tem efeito dentro do app nativo.
  forceWebTest: false,
  products: [
    {
      id: 'remove_ads', type: 'non_consumable', icon: 'shield',
      title: 'Remover Anúncios', priceLabel: 'R$ 14,90',
      desc: 'Remove os anúncios interstitial entre estágios. Os anúncios recompensados continuam opcionais.'
    },
    {
      id: 'starter_pack', type: 'non_consumable', icon: 'star',
      title: 'Pacote Inicial', priceLabel: 'R$ 19,90',
      desc: 'Compra única: 1 arma lendária, 5.000 de ouro e 2 Âmbares da Segunda Chama.'
    },
    {
      id: 'cosmetics_pack', type: 'non_consumable', icon: 'wing',
      title: 'Pacote de Aparências', priceLabel: 'R$ 12,90',
      desc: 'Desbloqueia os temas visuais Carmesim, Glacial e Dourado.'
    },
    {
      id: 'gold_pouch', type: 'consumable', icon: 'coin',
      title: 'Bolsa de Ouro', priceLabel: 'R$ 4,90',
      desc: '+5.000 de ouro direto no seu tesouro.'
    },
    {
      id: 'amber_pack', type: 'consumable', icon: 'flame',
      title: 'Âmbar da Segunda Chama', priceLabel: 'R$ 4,90',
      desc: '+1 Âmbar da Segunda Chama (revive a equipe com 30% de vida).'
    },
    {
      id: 'upgrade_pack', type: 'consumable', icon: 'hourglass',
      title: 'Kit de Forja', priceLabel: 'R$ 9,90',
      desc: '+3 Estrelas de Aprimoramento e +2 Núcleos de Forja.'
    },
    {
      id: 'recruit_pack', type: 'consumable', icon: 'scroll',
      title: 'Carta de Recrutamento', priceLabel: 'R$ 9,90',
      desc: '+1 Carta de Recrutamento para desbloquear qualquer herói bloqueado.'
    },
    {
      id: 'pass_30d', type: 'consumable', icon: 'star',
      title: 'Passe do Viajante (30 dias)', priceLabel: 'R$ 19,90',
      desc: 'Sem interstitial, recompensa diária dobrada, +1 baú grátis por dia e bênção grátis diária.'
    }
  ]
};
