/* =========================================================================
   LOJA — PRODUTOS DO GOOGLE PLAY BILLING
   Crie estes mesmos IDs em Play Console > Monetizar > Produtos > Produtos no app
   (todos como "Produto no app" consumível/não consumível; o passe é um produto
   consumível de 30 dias, não uma assinatura recorrente).
   Os preços abaixo são apenas rótulos de fallback; no app nativo o preço
   localizado vem da Play Store.
   Os `icon`/`extraIcon` usam caminhos de arte do próprio jogo (itens, poções,
   relíquias e heróis) para identificar visualmente o que cada produto entrega.
   ========================================================================= */
window.STORE_CONFIG = {
  enabled: true,
  // No navegador, ?storetest=1 (ou forceWebTest: true) simula compras aprovadas
  // para testar a entrega. Nunca tem efeito dentro do app nativo.
  forceWebTest: false,
  products: [
    {
      id: 'remove_ads', type: 'non_consumable', icon: 'icons/legendary/aegis.png',
      title: 'Remover Anúncios', priceLabel: 'R$ 14,90',
      desc: 'Remove os anúncios interstitial entre estágios. Os anúncios recompensados continuam opcionais.'
    },
    {
      id: 'starter_pack', type: 'non_consumable', icon: 'icons/legendary/excalibur.png',
      title: 'Pacote Inicial', priceLabel: 'R$ 19,90',
      desc: 'Compra única: 1 arma lendária, 5.000 de ouro e 2 Âmbares da Segunda Chama.'
    },
    {
      id: 'cosmetics_pack', type: 'non_consumable', icon: 'icons/accessories/03_gilded_half_cape.png',
      title: 'Pacote de Aparências', priceLabel: 'R$ 12,90',
      desc: 'Desbloqueia os temas visuais Carmesim, Glacial e Dourado.'
    },
    {
      id: 'gold_pouch', type: 'consumable', icon: 'icons/relics/03_golden_chalice.png',
      title: 'Bolsa de Ouro', priceLabel: 'R$ 4,90',
      desc: '+5.000 de ouro direto no seu tesouro.'
    },
    {
      id: 'amber_pack', type: 'consumable', icon: 'icons/potions/eternal_potion.png',
      title: 'Âmbar da Segunda Chama', priceLabel: 'R$ 4,90',
      desc: '+1 Âmbar da Segunda Chama (revive a equipe com 30% de vida).'
    },
    {
      id: 'upgrade_pack', type: 'consumable', icon: 'icons/material_gem_blue.png?v=2.55', extraIcon: 'star',
      title: 'Kit de Forja', priceLabel: 'R$ 9,90',
      desc: '+3 Estrelas de Aprimoramento e +2 Núcleos de Forja.'
    },
    {
      id: 'recruit_pack', type: 'consumable', icon: 'sul_guardiao.png',
      title: 'Carta de Recrutamento', priceLabel: 'R$ 9,90',
      desc: '+1 Carta de Recrutamento para desbloquear qualquer herói bloqueado.'
    },
    {
      id: 'pass_30d', type: 'consumable', icon: 'icons/relics/13_sun_medallion.png',
      title: 'Passe do Viajante (30 dias)', priceLabel: 'R$ 19,90',
      desc: 'Sem interstitial, recompensa diária dobrada, +1 baú grátis por dia e bênção grátis diária.'
    }
  ]
};
