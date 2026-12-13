# Castelo Sombrio — estrutura mobile-first

## Direção
O jogo passa a ser pensado primeiro para celular em retrato, com melhoria progressiva para tablet/desktop.

Princípios:
- Uma única coluna no celular, sem painéis laterais.
- Área de jogo full-bleed, HUD nas bordas e comandos ao alcance do polegar.
- Menus, conta, bolsa e habilidades em folhas (bottom sheets) ou telas cheias.
- Nenhuma ação essencial depende de hover.
- Toque grande, safe areas e `100dvh`.
- `localStorage` é a fonte imediata; a nuvem é sincronização opcional.

## Fluxo de telas
1. **Abertura / menu**
   - Continuar jornada
   - Novo jogo
   - Testar chefes
   - Opções
   - Créditos
   - Conta no canto superior direito
2. **Seleção de personagens/equipe**
   - Acessível pelo botão **EQUIPE** na ficha do personagem e ao iniciar um novo jogo.
   - Apenas heróis comprados/desbloqueados entram na equipe.
3. **Combate**
   - Palco + HUD inferior
   - Mercado no canto superior direito
   - Registro de drops
   - Faixa de cartas ativas
   - Controles de toque
   - Habilidades pela ficha do personagem (aba Habilidades) ou tecla K
4. **Pausa**
   - Mesmo menu principal, com a conta acessível.
5. **Mercado**
   - Vaskra vende heróis e o Âmbar da Segunda Chama; Ugor vende apenas poções, elixires e o Âmbar. O Mestre da Caravana vende os materiais de reforço e opera o serviço de upgrade.
   - Nenhum NPC vende matérias-primas de forja (osso, gema, ferro, erva e essência arcana).
   - O elenco inicial é Crimson, Lyra, Kaldr e Aurelia. Os demais heróis custam ouro e são permanentes.
6. **Painéis**
   - Personagem, bolsa, habilidades, opções e cartas em telas/folhas responsivas.
   - Nas abas de **Equipamento** e **Habilidades**, os quatro personagens da equipe ativa aparecem sempre no início da lista de retratos; os demais vêm depois.

## Idioma
- O jogo abre em **português** por padrão.
- A opção **Idioma** fica na tela **OPÇÕES**, abaixo de Música de combate, e alterna entre **PORTUGUÊS** e **ENGLISH**.
- A escolha é gravada em `options.language` (`pt` ou `en`) no save local e na nuvem, então acompanha o jogador em outro aparelho.
- Trocar o idioma salva e recarrega a página. Isso mantém menu, HUD, painéis, mercado, cartas, textos de canvas e avisos no idioma escolhido desde o primeiro quadro.
- `i18n.js` concentra o dicionário inglês, os padrões com números/nomes interpolados e a tradução do DOM estático, das mutações dinâmicas e de atributos como `title` e `aria-label`.
- Nomes internos de itens, personagens e inimigos continuam em português nos dados; a camada de idioma traduz apenas a exibição. Assim, saves antigos e a troca PT↔EN não corrompem a bolsa, o equipamento ou a assinatura dos itens.

## Heróis e recrutamento
- Elenco inicial permanente: **Crimson, Lyra, Kaldr e Aurelia**.
- Os outros 15 heróis são recrutados com **Vaskra**, no Mercado Noturno, por **1.000.000 de ouro** cada.
- A compra é permanente: o herói continua desbloqueado ao começar outra jornada.
- A equipe é montada pela tela **EQUIPE**, aberta na ficha do personagem ou ao iniciar um novo jogo.
- Heróis bloqueados aparecem com a marca **RECRUTE/BLOQ.** e não podem ser equipados ou usados em batalha.
- O botão **AUTO-EQUIPAR TODOS** distribui os melhores itens da bolsa apenas entre os personagens da equipe ativa. Heróis fora da equipe mantêm o equipamento atual e não são alterados.
- Na primeira chegada ao **primeiro chefe** (estágio 5) de cada jornada, o jogador recebe uma **arma lendária** para um dos personagens de ataque da equipe. A recompensa é única e fica gravada em `milestones.firstBossWeapon` no save local e na nuvem.
- Em saves antigos que já passaram do estágio 5 sem a flag, a recompensa é entregue no próximo estágio jogado a partir do 5.

### Classes de RPG
O elenco é dividido em cinco classes clássicas:
- **Dano** — golpes concentrados, execução e mobilidade.
- **Tanque** — AGRO por 5 segundos, mitigação e controle. Enquanto o AGRO está ativo, monstros e chefes perseguem o tanque em vez do obelisco.
- **Guerreiro** — equilíbrio entre ataque e defesa.
- **Mago** — dano massivo em área.
- **Curandeiro** — cura, regeneração e suporte da equipe.

### Armas e classes
- As armas do jogo agora usam o pacote **Legendary Weapons Mania** (192 ícones). As antigas bases de arma foram substituídas; saves antigos continuam abrindo os itens que já possuem.
- A classe limita a família da arma:
  - **DANO** — adagas, espadas, arcos e aljavas.
  - **TANQUE** — machados, maças, lanças e escudos.
  - **GUERREIRO** — espadas, machados, maças, lanças e escudos.
  - **MAGO** — cajados e relíquias.
  - **CURANDEIRO** — cajados, maças, relíquias e escudos.
- Escudos, aljavas e relíquias também são restritos por classe. Armaduras e acessórios continuam livres.
- O auto-equipar ignora armas incompatíveis. Armas fora da classe em saves antigos voltam para a bolsa ao carregar.
- O **Recon Drone** usa cajado e, para a regra de armas, conta como **MAGO**.
- O primeiro chefe entrega uma arma lendária compatível com a classe do herói escolhido.
- Nas raridades Comum/Mágica/Rara a arma usa o nome genérico da família (ex.: **Espada Antiga**); o nome lendário do pacote aparece nas raridades Lendária e Mítica.
- As relíquias forjadas pelo Serafim também seguem a família da receita (cetro, espada, machado, adaga ou arco).
- Créditos e licença do pacote em `licenses/legendary-weapons.txt` e `ASSET-CREDITS.txt`.

O AGRO é aplicado por uma habilidade de cada tanque: **Santuário de Ferro** (Malachar), **Blindagem Reativa** (Walker) e **Cidadela de Gelo** (Sigrun). A duração é de 300 ticks (5 segundos) e a recarga impede mantê-lo permanentemente.

O painel **STATUS** registra tudo que altera a luta: cartas ativas, buffs de dano/agilidade/defesa/regeneração, cura, essência, recarga, invocações, AGRO e os efeitos negativos dos chefes. Os efeitos e avisos de status das habilidades não sobem mais como texto flutuante no palco de combate.

A IA de combate também respeita a classe: tanques abrem com AGRO, curandeiros priorizam cura, guerreiros alternam reforço e ataque, personagens de dano gastam a recarga em golpes e magos preferem a maior habilidade de área quando há dois ou mais monstros. As magias de área dos magos usam caixas de acerto mais largas e dados maiores (até 4d10).

## Forja de relíquias
- **Serafim, o Forjador** troca as poções pela forja das melhores armas do jogo.
- São cinco receitas, uma para cada matéria-prima: **Osso Antigo**, **Gema Infernal**, **Minério de Ferro**, **Erva Sombria** e **Essência Arcana**.
- Cada relíquia é uma arma mítica com atributos próprios: **Cetro do Ossuário Eterno** (osso), **Lâmina do Eclipse Rubro** (gema), **Carrasco da Forja Negra** (ferro), **Presa da Última Primavera** (erva) e **Arco da Estrela Morta** (essência).
- O nível da arma forjada acompanha a onda atual, até o teto mítico de 50: forjar mais tarde produz uma versão mais forte. Relíquias de níveis diferentes não se misturam na bolsa.
- As cinco matérias-primas **não são vendidas por NPCs**: só caem de monstros e do loot de combate.
- **Ugor** vende somente poções, elixires e o Âmbar da Segunda Chama.
- Cada receita exige **200 unidades** da matéria-prima correspondente e **1.000.000 de ouro**. A linha fica desabilitada até os dois requisitos serem atendidos.
- O **Mestre da Caravana** não vende matérias-primas; ele vende os itens especiais de reforço e opera a bancada de upgrade.

## Reforço de equipamentos
- **Núcleo de Forja** (900 ouro) sobe **+1 nível** de uma arma equipada ou da bolsa. O custo é `1 + floor((nível - 1) / 10)` núcleos e `100 + 40 × nível` de ouro.
- **Estrela de Aprimoramento** (1.000 ouro) concede **25% do XP** necessário para o próximo nível de qualquer arma, armadura ou acessório. Ao completar o XP, o item sobe de nível automaticamente.
- O reforço direto com núcleos é exclusivo para armas. A Estrela de Aprimoramento serve para todos os equipamentos.
- Tetos por raridade: **Comum 5**, **Mágico 10**, **Raro 20**, **Lendário 35**, **Mítico 50**. Novos drops já nascem dentro desse teto. Um item no teto não consome mais materiais e o painel mostra o aviso de nível máximo.
- O painel da Caravana lista equipamentos da **equipe ativa** e da **bolsa**. Armas e itens reforçados guardam nível e XP na pilha, sem se misturar com versões não reforçadas.
- Os stats sobem junto com o nível. Relíquias forjadas usam a curva da própria receita e também param no nível 50.
- Itens de saves antigos que já estavam acima do teto da raridade continuam válidos, aparecem como nível máximo e não sobem mais.
- O **Âmbar da Segunda Chama** agora usa a arte de poção eterna do pacote de poções.

## Poções
- As quatro poções do jogo usam o pacote **20 Classic Fantasy Potions Vol.01** (M-Xing Studio):
  - **Poção de Vida** — frasco vermelho de cura.
  - **Elixir de Essência** — frasco azul de mana.
  - **Elixir do Rei Caído** — elixir dourado de vitalidade.
  - **Âmbar da Segunda Chama** — poção eterna, exclusiva da ressurreição.
- Os efeitos, preços, recargas e a regra do Âmbar continuam os mesmos.
- Saves antigos trocam automaticamente os ícones antigos pelos novos.
- Créditos e licença em `licenses/potions-mxing.txt` e `ASSET-CREDITS.txt`.

## Acessórios
- Os acessórios usam os pacotes **Vol33 Cloaks, Pauldrons, Utility Belts** e **Vol34 Rings, Amulets, Trinkets** (M-Xing Studio), com 40 peças.
- Foram adicionados quatro slots novos, exibidos numa faixa própria na ficha, acima da lista de habilidades: **Capa**, **Ombreira**, **Cinto** e **Adorno**.
- Os slots existentes de **Anel I/II**, **Amuleto**, **Brinco** e **Bracelete** também usam as novas artes; braceletes e tornozeleiras ocupam o slot de bracelete.
- O catálogo antigo de acessórios foi retirado dos novos drops. Itens antigos de saves continuam válidos e equipáveis.
- Auto-equipar, comparação de atributos, filtros da bolsa e o sistema de reforço da Caravana reconhecem os novos slots.
- Créditos e licenças em `licenses/accessories-vol33.txt`, `licenses/accessories-vol34.txt` e `ASSET-CREDITS.txt`.

## Relíquias sagradas
- O pacote **Vol17 Holy Relics & Divine Prayers** (M-Xing Studio) adiciona 20 relíquias sagradas como acessórios.
- Foi criado o slot **Relíquia** na faixa de acessórios da ficha, ao lado de Capa, Ombreira, Cinto e Adorno.
- São itens diferentes das **armas forjadas pelo Serafim**: aqui são incenso, cruz, cálice, reliquário, halo, crucifixo, água benta, evangelho, selo, pergaminho, sudário, sino, medalhão, óleo, contas, pluma, ostensório, martelo, açoite e sigilo.
- As relíquias são livres para todas as classes, entram nos drops, no auto-equipar, na comparação de atributos, na bolsa e no sistema de reforço da Caravana.
- Créditos e licença em `licenses/relics-vol17.txt` e `ASSET-CREDITS.txt`.

## Estágios e farm
- Cada estágio tem um **tempo limite** e uma **meta de abates**. Exemplo: 40 abates em 1 minuto no primeiro estágio; depois a meta e o tempo crescem.
- Concluir a meta dentro do tempo avança para o próximo estágio. O tempo esgotado não concede recompensa e deixa uma janela aberta até o jogador escolher **tentar novamente do zero** ou **selecionar outro andar**.
- Chefes contam como objetivo extra: o estágio com chefe só termina quando a meta é cumprida e o chefe cai.
- O botão do estágio no topo (ou **ESCOLHER ESTÁGIO** no painel lateral) abre o seletor.
- É possível voltar no máximo **3 estágios** em relação ao estágio mais alto já liberado. Ao concluir um estágio anterior selecionado, a jornada avança normalmente para o próximo, sem repetir aquele andar em loop.
- A fronteira e o estágio ativo ficam salvos no `localStorage` e na nuvem.
- Os eventos de cenário **Pé Gigante** e **Dragão do Portal** começam já no estágio 1, com dano moderado até o estágio 10. Do estágio 11 em diante o dano aumenta a cada estágio.
- Estágios de **chefe** não têm limite de tempo nem meta de abates: a fase só termina quando o chefe é derrotado.

## Cartas de estágio
- São **18 cartas únicas**: sete positivas, seis medianas e cinco negativas.
- Nenhuma carta repete a habilidade de outra na mesma oferta: os efeitos são dano, defesa, agilidade, cura, ouro, item, essência, recarga, ponto de habilidade, regeneração de vida, regeneração de essência, sorte de drop, restauração combinada, perda de vida e perda de essência.
- O baralho gira sem repetir as **três cartas oferecidas** (escolhidas ou recusadas) e seus efeitos por duas rodadas. Assim é raro o mesmo efeito aparecer em estágios consecutivos.
- A carta **Balança** (item aleatório) tem peso menor na oferta e usa uma tabela de raridade própria, bem mais conservadora que os drops normais: a maioria dos itens é comum, e lendários/míticos são excepcionais. O foco continua sendo farmar abates para dropar equipamento.
- A carta **Baú do Tesouro** aumenta a chance de drop de equipamento por dois estágios, com teto de 6% por abate.

## Morte, revive e comida
- Ao cair, o jogador escolhe **TENTAR NOVAMENTE** (reinicia o estágio com vida cheia, perdendo o progresso da tentativa) ou usar o **Âmbar da Segunda Chama**.
- O Âmbar revive no mesmo combate com **30% da vida máxima**. Ele é consumível, mítico e extremamente caro: **3.500 ouro** com Ugor e **4.000 ouro** com Vaskra.
- O renascer gratuito foi removido.
- Comidas não curam mais: todas concedem apenas buffs temporários. As poções continuam sendo a fonte de cura.

## Drops de equipamento
- Os drops normais estão **2× mais generosos**: ouro, equipamentos, materiais e consumíveis.
- Equipamentos: a chance por abate começa em cerca de **1,3%** no estágio 1, chega a **2,2%** no estágio 10, **3,2%** no estágio 20 e tem teto de **4%** sem carta de sorte.
- Cada monstro da onda conta **uma única vez** na meta de abates, independentemente da fonte do dano. Invocações não contam; chefes continuam como objetivo extra.
- A maior parte dos equipamentos que caem é **comum**; mágicos, raros, lendários e míticos ficam progressivamente mais improváveis.
- O nível do item acompanha a onda atual, então o drop é básico para o momento. Chefes continuam com o tesouro próprio, mais forte.
- Materiais e consumíveis mantêm as chances atuais para sustentar a forja e a sobrevivência.

## Conta e autenticação
- Login **opcional** com Google.
- Convidado: joga e salva em `localStorage` normalmente.
- Autenticado: além do save local, mantém uma cópia no Firestore em `users/{uid}`.
- Provedor: **Firebase Authentication (Google)**.
- Banco: **Cloud Firestore**.
- SDK compat carregado sob demanda apenas quando necessário; o modo convidado não depende de rede.
- Em celular, o login usa redirecionamento; em desktop, popup com fallback.
- Sair da conta descarta o progresso local para não misturar contas e recarrega como convidado. O progresso da conta permanece na nuvem.
- Ao trocar de conta no mesmo aparelho, o save local da conta anterior é descartado; a nuvem da conta nova é a fonte da verdade.

### Migração e conflitos
- No primeiro login, se a conta **não** tem save na nuvem, o save local/guest é enviado.
- Se a conta **já tem** save na nuvem, ele é carregado e substitui o local, mesmo que o local seja mais recente.
- Um save **importado manualmente** tem prioridade e é enviado à nuvem no próximo login.
- O save tem `savedAt` em milissegundos para exibição/diagnóstico; a política atual é “nuvem existente vence”.
- Exportar/Importar JSON permite levar o save de `file://` para o site publicado, porque origens diferentes não compartilham `localStorage`.
- Uma recarga de conta/importação usa `CASTELO_SUPPRESS_SAVE` para o jogo não gravar o estado antigo por cima do save recém-aplicado.

## Estrutura de arquivos
```
index.html             shell do jogo e telas
ui.css                 HUD, menu, mercado e painéis
account.css            chip/painel de conta
cards.css              cartas de onda
items.js               save, bolsa, itens e gancho CASTELO_ON_SAVE
cards.js               cartas, HUD e baralho rotativo
i18n.js                dicionário inglês, padrões e tradução de DOM/canvas
ui.js                  interface, mercado, loop e telas
monsters/forest/       monstros da floresta (elie automata)
monsters/crypt/        monstros da cripta e caverna (elie automata)
firebase-config.js     credenciais do Firebase (preencher)
auth.js                login Google, perfil e sincronização
firestore.rules        regras de segurança
manifest.webmanifest   instalação PWA
sw.js                  cache offline de produção
favicon.png            ícone da aba
apple-touch-icon.png   ícone iOS (fundo escuro)
pwa-192/512.png        ícones instaláveis (fundo transparente)
pwa-maskable-512.png   ícone maskable Android (fundo escuro)
ui-logo.png            emblema do canto superior esquerdo (recorte do ícone)
```

## Contrato de save
`saveGame()` grava:
```json
{
  "version": 3,
  "started": true,
  "savedAt": 1790000000000,
  "gold": 0,
  "bag": [],
  "equip": {},
  "levels": [],
  "levelsById": {},
  "skillPoints": [],
  "skillPointsById": {},
  "skillRanks": {},
  "team": [],
  "teamIds": [],
  "selected": 0,
  "selectedId": "crimson",
  "ownedChars": ["crimson", "huntress", "glacierbreaker", "santuario"],
  "milestones": { "firstBossWeapon": false },
  "options": { "language": "pt" }
}
```
O gancho `window.CASTELO_ON_SAVE(data)` é chamado depois de cada gravação local.
`auth.js` usa esse gancho para enfileirar a gravação na nuvem com debounce.

Documento na nuvem:
```
users/{uid}
  profile: { uid, name, email, photoURL, provider }
  save: <save completo>
  savedAt: <número>
  schema: 1
  updatedAt: <serverTimestamp>
```

## Configuração do Firebase (obrigatória para o login)
1. Crie um projeto em <https://console.firebase.google.com>.
2. Adicione um app **Web**.
3. Copie o objeto de configuração para `firebase-config.js`:
   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
4. Em **Authentication > Sign-in method**, ative **Google**.
5. Em **Authentication > Settings > Authorized domains**, adicione o domínio de produção (ex.: `leopcgaldino.github.io`). `localhost` já costuma estar liberado para desenvolvimento.
6. Crie o **Cloud Firestore** e publique `firestore.rules`.
7. Publique o jogo em HTTPS. GitHub Pages, Firebase Hosting, Netlify ou Vercel servem, pois o jogo é estático.
   - GitHub Pages: ative Pages para o repositório e use a URL publicada.
   - Firebase Hosting: `firebase init hosting` e `firebase deploy` (o SDK já está configurado no cliente).
8. Abra o jogo publicado, toque em **Convidado** no canto superior direito e entre com Google.

Sem esses passos, o botão de login exibe “Login Google ainda não configurado” e o jogo continua como convidado.

## PWA / mobile
- `manifest.webmanifest` declara nome, ícone, tema e `display: standalone` em retrato.
- Ícones: `pwa-192.png`, `pwa-512.png` (transparentes), `pwa-maskable-512.png` (fundo escuro, área segura) e `apple-touch-icon.png` (opaco para iOS).
- `sw.js` guarda o shell e os assets visitados para abrir offline em produção.
- O service worker **não** é registrado em localhost/127.0.0.1.
- Ao publicar uma nova versão, atualize o `CACHE` do `sw.js` e as versões de CSS/JS no `index.html`.
- Meta tags `viewport-fit=cover`, `theme-color` e Apple mobile web app já estão no HTML.
- O menu rola em telas baixas e usa margens automáticas para continuar centralizado quando cabe.
- HUD, controles de toque, registro de drops, menu, seleção de personagens e painéis respeitam `env(safe-area-inset-*)`.
- O registro de drops preenche o vão entre o palco e os controles no retrato, sem área morta.
- O elenco de habilidades vira uma faixa horizontal rolável no retrato para a árvore aparecer primeiro.

## Próximas fases recomendadas
1. Revisar o HUD em iPhones/Androids com gesto usando aparelhos reais.
2. Adicionar feedback tátil (`navigator.vibrate`) opcional nos botões de combate.
3. Criar tela de perfil com histórico de jornadas/conquistas.
4. Sincronização em tempo real/estado de presença se o jogo ganhar recursos sociais.
5. Se o save crescer muito (bolsa sem limite), migrar o blob para Cloud Storage e deixar no Firestore apenas metadados.
6. Pré-cachear mais assets do jogo se o modo offline completo for um requisito.

## Segurança
- `firestore.rules` permite que cada usuário leia/escreva apenas `users/{uid}`.
- A configuração Web do Firebase é pública por design; a proteção real vem das regras e do Auth.
- Nunca coloque service account keys/chaves privadas no cliente.
