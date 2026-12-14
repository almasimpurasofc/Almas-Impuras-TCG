/* Central de novidades: notas de atualização, novidades, eventos, anúncios e conteúdos futuros.
   Só dados: a tela (centralView em src/ui.js) monta tudo a partir daqui. Para publicar uma versão nova,
   acrescente a entrada dela no topo de "notas" com as seções na ordem: cartas novas, balanceamento,
   melhorias, animações, correções (seções vazias não aparecem).
   - cartas: [{id, texto}] (o id é o de Engine.CARDS; a arte, o custo, os atributos, as palavras-chave
     e a forma evoluída vêm da própria carta)
   - balanceamento: [{id, antes, depois, porque?}]
   - melhorias / animacoes / correcoes: [[título, [itens]]]
   - novidades / eventos / anuncios / futuro: [{titulo, data, arte?, texto, link?: [rótulo, url]}] */
window.CENTRAL = {
 "categorias": [
  [
   "notas",
   "Notas de atualização"
  ],
  [
   "novidades",
   "Novidades"
  ],
  [
   "eventos",
   "Eventos"
  ],
  [
   "anuncios",
   "Anúncios"
  ],
  [
   "futuro",
   "Em breve"
  ]
 ],
 "notas": [
  {
   "versao": "Alpha 0.2.3",
   "numero": "0.2.3",
   "titulo": "Lições de Campeão",
   "data": "2026-12-13",
   "arte": "baldric",
   "intro": "Cada campeão agora ensina pessoalmente: tutoriais curtos contra o Instrutor, em situações montadas, em que o próprio campeão conversa com você e mostra como ele joga. E cada deck passa a contar as suas vitórias.",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Tutoriais",
     [
      "Na primeira visita a Jogar, o jogo oferece os tutoriais. Dá para pular, e para refazer quando quiser em Jogar › Contra o bot.",
      "Um tutorial para cada campeão: Baldric (munições e abates), Amalia (ataque ao ser invocada e Atropelar), Timur (equipamentos), Marko (magias para se libertar), Rüdiguer (troca de posição e mana máxima), Cleiton (Disparos de Magma) e Maya (compras). Em todos você chega a subir o campeão de nível.",
      "O campeão fala com você num balão, com o retrato dele, e destaca a carta da vez. No fim, dá para continuar a partida contra o bot ou sair. O ✓ marca os tutoriais já feitos."
     ]
    ],
    [
     "Estatísticas por deck",
     [
      "Cada deck conta as partidas, vitórias e derrotas (aparece na capa do deck, em Decks) e, na montagem, quais cartas você mais jogou com ele."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": [
    [
     "Correções (revisão 1)",
     [
      "Ao entrar com conta, o jogo ficava preso em \"Fazendo login...\" quando as novidades da 0.2.3 abriam. Corrigido."
     ]
    ],
    [
     "Correções (revisão 2)",
     [
      "Tutoriais: a fala do campeão saiu do meio da mesa e foi para o canto superior esquerdo, com fundo translúcido; tocar no rosto dele esconde ou mostra a fala.",
      "Tutoriais mais rápidos: a Alma do Instrutor começa com 8. Depois da primeira rodada (e ao continuar depois da lição), ele passa a jogar de verdade, com cartas baratas."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.2.2",
   "numero": "0.2.2",
   "titulo": "Laços de Alma",
   "data": "2026-12-13",
   "arte": "rudiguer",
   "intro": "Todas as cartas ganharam a moldura nova do Almas Impuras. E agora dá para conversar com os amigos, receber avisos de mensagens e pedidos de amizade, rever as suas últimas partidas e mandar o replay para um amigo assistir. E os campeões passam a chamar você de volta para a batalha.",
   "cartas": [],
   "balanceamento": [
    {
     "id": "frederick",
     "antes": "Frederick Conrad com 1 de poder e 4 de vida",
     "depois": "Frederick Conrad com 1 de poder e 5 de vida",
     "porque": "Frederick existe para proteger os aliados (ele pode receber o dano no lugar deles). Com mais vida, ele aguenta cumprir esse papel por mais tempo."
    }
   ],
   "melhorias": [
    [
     "Cartas com a moldura nova",
     [
      "Todas as cartas foram refeitas na moldura nova do Almas Impuras: caixa de texto maior (mais fácil de ler no celular), números na espada e no escudo e rostos sempre à vista.",
      "As magias de campeão ganharam uma moldura dourada própria, com a coroa do campeão."
     ]
    ],
    [
     "Mensagens entre amigos",
     [
      "Na lista de Amigos, o botão de mensagem abre uma conversa com cada amigo.",
      "Com o amigo offline, a mensagem fica guardada e chega quando ele abrir o jogo.",
      "Também dá para mandar um replay direto pela conversa."
     ]
    ],
    [
     "Avisos",
     [
      "Chegam avisos de mensagem nova, de replay recebido, de pedido de amizade e de pedido aceito; tocar no aviso abre a conversa ou a lista de amigos.",
      "O ícone de Amigos mostra quantas mensagens e pedidos estão esperando.",
      "Com o jogo em segundo plano, os avisos também aparecem no sistema (é só permitir em Amigos)."
     ]
    ],
    [
     "Replays",
     [
      "Nova aba Replays no perfil: as suas 5 partidas mais recentes, prontas para assistir de novo.",
      "Envie qualquer uma delas a um amigo; os replays que você recebe ficam guardados em \"Recebidos de amigos\".",
      "Os replays das 5 partidas mais recentes também ficam na sua conta."
     ]
    ],
    [
     "Lembretes dos campeões",
     [
      "A cada 8 horas, um campeão manda uma frase chamando você de volta para a batalha.",
      "No aplicativo de Android, chegam mesmo com o jogo fechado; no PC e no navegador, enquanto o jogo estiver aberto.",
      "Dá para desligar em Configurações › Lembretes."
     ]
    ],
    [
     "Correções (revisão 1)",
     [
      "Carta ampliada: toque em qualquer lugar fora da carta para fechar, como no LoR (as relacionadas ao lado não seguram mais o toque). Tocar numa relacionada traz ela para a frente.",
      "Montagem de deck: saíram os botões Adicionar e Tirar uma da carta ampliada; é só arrastar a carta para o deck ou para fora dele.",
      "Maya: ao ampliar a carta (em campo ou na mão), aparece quantas cartas você já comprou para ela subir de nível.",
      "Ficha de ataque nova: medalhão sombrio com espinhos, filigrana e espadas serrilhadas. Ela não some mais antes de virar: espera no lugar e gira como uma moeda de verdade, com espessura, sombra e brilho ao pousar.",
      "Desempenho no celular: as janelas não desfocam mais o fundo (era o que mais pesava), a mesa para as animações enquanto uma janela está aberta e o modo desempenho automático liga sozinho se o aparelho estiver ficando lento.",
      "Ícones da tela inicial levemente animados."
     ]
    ],
    [
     "Correções (revisão 2)",
     [
      "Contra o bot: a descrição agora diz seis dificuldades (eram seis, a tela dizia cinco).",
      "Tela Jogar refeita: as modalidades viram estandartes com moldura vermelha e ouro, a arte de um personagem para cada modo (com profundidade ao mover o mouse ou inclinar o celular), brasão de metal, runas gravadas que acendem, névoa e brasas ao fundo e um tinido de metal ao escolher.",
      "Escolher a modalidade leva o estandarte para o lado e abre a preparação (deck, dificuldade, sala) com uma transição suave. Trocar de modo não apaga mais o que você já preencheu, e tocar de novo no mesmo modo não fecha a escolha.",
      "Decks: trocar de aba não deixa mais o painel transparente nem pesa no celular.",
      "Partida mais leve sem perder nada do visual: a música não engasga mais quando a tela pesa, e as animações de invocar, pousar e destruir (sombra, clarão, brasa e o brilho roxo dos estilhaços) e o cinza da Percepção Divina foram refeitos para o celular desenhar pela placa de vídeo."
     ]
    ],
    [
     "Correções (revisão 3)",
     [
      "Ícone novo do jogo: o olho de dragão agora numa carta, com duas cartas em leque e a faixa TCG, para não se confundir com o ícone da Ficha."
     ]
    ],
    [
     "Correções (revisão 4)",
     [
      "As cartas atrás do ícone agora mostram o verso de verdade das cartas do Almas Impuras."
     ]
    ],
    [
     "Correções (revisão 5)",
     [
      "Decks e Jogar não piscam mais ao trocar de aba (o fundo da tela Jogar perdia a posição enquanto o painel deslizava).",
      "Tela Jogar mais leve: o fundo do campeão da tela inicial, que continuava animando escondido atrás dela, agora para; menos partículas e sem recortes pesados nos estandartes.",
      "Inclinar o celular na tela Jogar move as artes de forma suave, a partir de como você está segurando o aparelho (antes tremia e às vezes ia para o lado errado com a tela deitada)."
     ]
    ],
    [
     "Correções (revisão 6)",
     [
      "Menos piscadas e mais leveza no celular: o fundo do campeão e a tela Jogar usam bem menos memória de vídeo (era o que fazia partes da tela piscarem ao abrir Decks, Meus decks, Tapetes de duelo e outras).",
      "O estilo da tela Jogar agora vale para o resto: botões forjados em carmesim e ouro, janelas com moldura vermelha e fios de ouro, campos gravados e filtros em plaquinhas.",
      "O contorno dourado dos botões acompanha o chanfro inteiro (antes parecia cortado nas pontas)."
     ]
    ],
    [
     "Correções (revisão 7)",
     [
      "Janelas não piscam mais: com Novidades, Meus decks ou outra janela aberta, o fundo animado embaixo dela para (ninguém via o movimento, e ele fazia a janela sumir por um instante no celular).",
      "A dificuldade do bot escolhida agora fica acesa em carmesim e ouro, com a marca \"Escolhido\"; as outras ficam apagadas.",
      "O aplicativo para Android volta a ser montado mesmo quando o servidor de bibliotecas do Google demora a responder."
     ]
    ],
    [
     "Correções (revisão 8)",
     [
      "Fim das piscadas nos menus: as janelas não \"aparecem aos poucos\" mais (nos primeiros quadros ficavam quase invisíveis e mostravam a tela de trás); continuam translúcidas como sempre. Durante a troca de tela, o fundo animado pausa por um instante.",
      "A arte do campeão no início não recomeça mais do zero ao fechar uma janela ou voltar da tela Jogar.",
      "O modo desempenho só liga sozinho em aparelhos com 3 GB de RAM ou menos (antes ligava sozinho também em outros celulares e tirava brilhos e animações).",
      "Brilho suave na cor do elemento em volta das cartas da mesa e da mão; no modo desempenho o brilho fica fixo em vez de sumir.",
      "Durante o combate dá para abrir a mão e ampliar cartas (da mão, da mesa ou das relacionadas).",
      "Vitória: a última alma volta a se estilhaçar e o estandarte se monta antes de aparecer o resultado.",
      "Combate e efeitos mais leves: os enfeites que pulsam na mesa pausam enquanto a animação toca."
     ]
    ],
    [
     "Correções (revisão 9)",
     [
      "O visual dos menus voltou a ser o de antes: janelas sem a moldura vermelha, com os ornamentos, a transparência e o efeito de abrir; a arte do início volta a acompanhar o dedo, o mouse e a inclinação do celular.",
      "Ao abrir uma janela (Novidades, Decks...) ela não aparece mais por um instante sem o fundo escuro: a animação só começa quando a janela já está desenhada.",
      "Ao jogar uma magia, nenhuma carta da mão fica mais levantada sozinha."
     ]
    ],
    [
     "Correções (revisão 10)",
     [
      "Rüdiguer: o botão \"Não usar\" volta a funcionar (as cartas em combate ficavam por cima dele e pegavam o toque). Vale também para os outros botões que aparecem ao lado do botão de ação."
     ]
    ],
    [
     "Correções (revisão 11)",
     [
      "As janelas voltam a desfocar o fundo, como antes.",
      "A arte do início segue o dedo, o mouse e a inclinação do celular sem deixar os menus se redesenhando o tempo todo (o tremor da mão é ignorado e a arte para quando chega na posição). Era o que provocava as piscadas ao abrir janelas e trocar de tela."
     ]
    ],
    [
     "Correções (revisão 12)",
     [
      "Decks: tocar num deck não faz mais as outras capas e os ícones de região sumirem por um instante.",
      "No aplicativo para Android, a tela é desenhada com antecedência, evitando quadros com pedaços faltando durante as animações."
     ]
    ],
    [
     "Correções (revisão 13)",
     [
      "Novidades: os ornamentos de ouro em volta da janela voltaram e ficam o tempo todo (antes apareciam por um instante ao abrir e sumiam)."
     ]
    ],
    [
     "Correções (revisão 14)",
     [
      "Jogar: no primeiro toque numa modalidade, os cartões voltam a deslizar inteiros até o lugar novo (antes a animação já tinha passado quando a tela aparecia)."
     ]
    ],
    [
     "Correções (revisão 15)",
     [
      "A conta guarda mais coisas: tapete de duelo, modo desempenho, ajuste de tela, ficha de ataque, volumes, falas dos campeões, notas já vistas e as conversas com os amigos. Em outro aparelho, ao entrar, tudo volta como você deixou."
     ]
    ],
    [
     "Correções (revisão 16)",
     [
      "Menus mais leves: os ícones animados (Início, Decks, Jogar, amigos, música, configurações e conta) agora se movem na placa de vídeo. Antes o celular redesenhava cada um a cada quadro, o tempo todo, e isso pesava principalmente ao escolher uma opção em Jogar.",
      "Jogar: os cantos dourados do painel da modalidade voltaram a aparecer (estavam sendo cortados pela rolagem do painel).",
      "A corrente da Amalia ficou mais leve: é desenhada uma vez e só desliza, em vez de ser redesenhada a cada quadro."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  },
  {
   "versao": "Alpha 0.2.1",
   "numero": "0.2.1",
   "titulo": "Cristal e Metal",
   "data": "2026-12-12",
   "arte": "maya_up",
   "intro": "O botão de ação virou um artefato de metal trabalhado, com runas de mana gravadas que se apagam e reacendem, a reserva em um espaço próprio e a ficha de ataque num encaixe fixo. As Almas ganharam um visual novo e uma quebra em etapas, e a Maya ganhou fios que acompanham as cartas e uma evolução nova.",
   "cartas": [],
   "balanceamento": [
    {
     "id": "maya",
     "antes": "Maya Lazaya (nível 1) com 3 de poder e 3 de vida, iguais aos da forma evoluída",
     "depois": "Maya Lazaya (nível 1) com 2 de poder e 2 de vida; a Imperatriz de Kurogane continua 3/3",
     "porque": "Correção da carta: no nível 1 ela é 2/2, e a imagem da carta também foi corrigida."
    }
   ],
   "melhorias": [
    [
     "Artefato do botão de ação",
     [
      "O botão de ação agora fica num anel de metal ornamentado, preso a uma coluna de bronze.",
      "As runas de mana parecem gravadas no metal: brilham quando estão disponíveis, se esvaziam quando são gastas, ficam apagadas quando vazias e reacendem devagar quando voltam.",
      "A reserva de mana tem um espaço próprio, com runas diferentes e um selo violeta.",
      "A ficha de ataque tem um encaixe fixo: quando passa de um lado para o outro, nada na tela se mexe.",
      "Ajustado para PC e celular. As regras de mana não mudaram."
     ]
    ],
    [
     "Almas",
     [
      "As Almas viraram esferas de uma cor só (ouro para você, violeta para o oponente), com brilho e sombra que dão profundidade e um núcleo que pulsa devagar.",
      "As rachaduras agora brilham."
     ]
    ]
   ],
   "animacoes": [
    [
     "Quebra das Almas",
     [
      "Dano na Alma: o cristal encolhe com o impacto, a rachadura nova acende, lascas saltam e fios de energia sobem, com um som de cristal trincando e de espírito escapando.",
      "A última Alma se quebra em quatro tempos: impacto, fratura luminosa, ruptura em pedaços irregulares que liberam energia e dissipação em partículas e rastros. Sem clarões nem tremor exagerado."
     ]
    ],
    [
     "Maya Lazaya",
     [
      "O fio dourado acompanha a carta: preso nela durante a compra, preso nela na volta para o baralho, enquanto o baralho embaralha no canto da mesa e quando se rompe (as pontas soltas caem e balançam).",
      "Percepção Divina: a carta escolhida sobe da mão do oponente presa ao fio, volta ao baralho dele, que embaralha no canto, e o fio puxa a sua carta nova.",
      "Evolução nova: sons japoneses da corte (koto, shakuhachi, shō e a tigela de templo), uma rajada de folhas de outono atravessa a carta e, quando as folhas passam, ela já é a Imperatriz."
     ]
    ]
   ],
   "correcoes": [
    [
     "Correções",
     [
      "Ao tocar nos botões das notas de atualização, um ornamento piscava no meio da tela: corrigido.",
      "Ao trocar de aba na tela inicial, o fundo sumia e reaparecia: agora só o conteúdo da aba faz a transição.",
      "Revisão 1: na troca da Maya, a carta nova aparecia sendo puxada duas vezes, como se ela comprasse duas cartas: agora é uma só.",
      "Revisão 1: a cena de vitória ou derrota não começa mais por cima de uma evolução de campeão; ela espera a cena terminar.",
      "Revisão 2: o fim da partida podia travar mostrando só o fundo da mesa; agora, mesmo se algo falhar, a mesa e os botões Jogar de novo/Início aparecem.",
      "Revisão 2: a carta ampliada de campeões (Rüdiguer, Maya…) abria sozinha logo depois de arrastar a carta para atacar.",
      "Revisão 2: o brilho da ficha de ataque voltou a ficar em volta dela."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.2.0",
   "numero": "0.2.0",
   "titulo": "Imperatriz de Kurogane",
   "data": "2026-12-12",
   "arte": "maya_up",
   "intro": "Maya Lazaya, a primeira campeã de Kurogane, chega com os fios dourados da percepção: ela vê o que vem do baralho e muda o futuro dos dois lados da mesa. Também nesta versão: cada campeão ganhou uma animação própria na tela inicial, as magias passam a ser canceladas arrastando de volta para a mão e o Escudo Pétreo recebeu a carta corrigida.",
   "cartas": [
    {
     "id": "maya",
     "texto": "Elusivo. No início da rodada, ao comprar sua primeira carta, você pode mantê-la ou embaralhá-la de volta no baralho e comprar outra. Subir de Nível: você comprou 10 ou mais cartas (a mão inicial e a troca do início não contam).",
     "textoUp": "Elusivo. Continua podendo trocar a primeira carta comprada na rodada. Além disso, no início da rodada, quando o oponente compra a primeira carta dele, ela é revelada e você pode obrigá-lo a embaralhá-la de volta no baralho e comprar outra."
    },
    {
     "id": "percepcao",
     "texto": "Magia de campeão da Maya (Lenta). Revele a mão do seu oponente. Escolha uma das cartas reveladas para que ele a embaralhe de volta no baralho. Em seguida, compre uma carta."
    }
   ],
   "balanceamento": [
    {
     "id": "escudo_petreo",
     "antes": "Carta com erros de texto: \"criatua\" no efeito",
     "depois": "Carta corrigida, com \"criatura\" e o título \"Escudo Pétreo\"",
     "porque": "Só a carta mudou: o efeito continua o mesmo (Esquiva 2 num aliado até o início da próxima rodada). Os decks salvos com ela não mudam."
    }
   ],
   "melhorias": [
    [
     "Liberação temporária de região",
     [
      "Temporariamente, a Maya Lazaya pode ser adicionada a qualquer deck, independentemente de sua região, e não conta no limite de 2 regiões por deck.",
      "Um aviso ao lado da carta ampliada lembra que a liberação é temporária. As demais cartas continuam com o limite de regiões de sempre."
     ]
    ],
    [
     "Nova região: Kurogane",
     [
      "Kurogane ganhou brasão próprio, com a árvore dourada dos estandartes da Maya, nos filtros da montagem e nas capas dos decks."
     ]
    ],
    [
     "Magias",
     [
      "Para cancelar uma magia, arraste-a de volta para a mão, em qualquer etapa antes de confirmar: antes do primeiro alvo, escolhendo alvos ou já posicionada no centro. Os botões Cancelar e Retirar magia saíram do botão de ação.",
      "As instruções da magia aparecem num guia ao lado dela, como no LoR, em vez de acima do botão de ação."
     ]
    ],
    [
     "Tela inicial e tapetes",
     [
      "A Maya Lazaya (níveis 1 e 2) pode ser escolhida como campeão da tela inicial.",
      "Tapetes novos: Bosque de Kurogane, Trono de Kurogane e Percepção Divina."
     ]
    ],
    [
     "Interface",
     [
      "Sem barras de rolagem do navegador nas telas do jogo; a rolagem continua com a roda, o touchpad e o dedo.",
      "No celular, tocar em botões e cartas não mostra mais o destaque azul do navegador nem seleciona texto sem querer.",
      "A carta ampliada mostra só cartas realmente relacionadas a ela."
     ]
    ]
   ],
   "animacoes": [
    [
     "Maya Lazaya",
     [
      "Evolução: o tabuleiro escurece, folhas e partículas douradas giram em volta dela, dez cartas orbitam ligadas por fios dourados, as folhas viram de outono e a Imperatriz de Kurogane se revela.",
      "Percepção Divina: uma onda dourada atravessa a mesa e tira a cor do ambiente; a mão inimiga aparece ligada por fios; o fio da carta escolhida se rompe, ela volta ao baralho inimigo, que é embaralhado, e um fio liga o seu baralho à sua mão.",
      "Compra: um fio dourado liga a Maya à carta comprada, e ela absorve uma partícula dourada a cada compra até evoluir. Troca: o fio se rompe e uma nova ligação se forma. Revelação: um olho dourado aparece sobre a carta do oponente.",
      "Sons de vento, sinos suaves e cordas orientais."
     ]
    ],
    [
     "Campeões na tela inicial",
     [
      "Cada campeão ganhou uma animação própria e sutil: o escudo e os relâmpagos do Timur, os corvos e a aura do Baldric, as flechas e a cúpula da Amalia, as correntes do Marko, o relógio do Rüdiguer, o magma do Cleiton e os fios e folhas da Maya."
     ]
    ]
   ],
   "correcoes": [
    [
     "Correções",
     [
      "A faixa das notas de atualização usa a arte do campeão em alta resolução (a do Rüdiguer aparecia borrada)."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.9",
   "numero": "0.1.9",
   "titulo": "Conta Unificada",
   "data": "2026-12-12",
   "arte": "rudiguer",
   "intro": "A conta agora guarda tudo: histórico de partidas, maestria, perfil e amigos seguem você em qualquer aparelho. A mana ganhou o losango de grimório em todo o jogo, as habilidades que faltavam ganharam animação própria e esta central de novidades chega ao Almas Impuras.",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Conta",
     [
      "O histórico de partidas, a maestria, o perfil e a lista de amigos agora ficam salvos na sua conta e voltam quando você entra em outro aparelho.",
      "Seu código de amigo passa a ser o da conta: em qualquer aparelho, os amigos encontram você pelo mesmo código (e são avisados sozinhos se o código mudar).",
      "Amigo removido em um aparelho também sai dos outros."
     ]
    ],
    [
     "Central de novidades",
     [
      "Notas de atualização, novidades, eventos, anúncios e conteúdos futuros num só lugar, com as cartas novas em destaque.",
      "Ela abre sozinha quando o jogo é atualizado e fica no botão Novidades da tela inicial, com o histórico de todas as versões."
     ]
    ],
    [
     "Interface",
     [
      "Transições suaves ao trocar de menu e ao abrir janelas.",
      "Ícones e botões reagem ao passar o mouse, ao tocar e ao selecionar.",
      "Telas de Amigos e Conta redesenhadas, com brasão, molduras e seções."
     ]
    ],
    [
     "Mana",
     [
      "O custo de mana usa o losango ornamentado em toda parte: montagem do deck, curva de mana, filtros e cartas na mão.",
      "Na mão, o losango fica aceso quando há mana para jogar a carta e apagado quando não há. As runas de mana e de reserva ao lado do botão de ação continuam como eram."
     ]
    ],
    [
     "Magias",
     [
      "A magia que ainda está escolhendo os alvos pode ser cancelada arrastando-a de volta para a mão; o botão Desfazer continua valendo.",
      "Um selo com a seta de volta mostra quais magias ainda podem voltar à mão."
     ]
    ]
   ],
   "animacoes": [
    [
     "Habilidades",
     [
      "Marcus Willians e Timur (nível 2): o alvo paralisado é envolvido por correntes de raio.",
      "Timur: a Barreira concedida aparece como uma cúpula sobre o aliado.",
      "Carlos Martel e Marko: uma mira vermelha marca quem fica obrigado a bloquear.",
      "Rüdiguer (nível 2): uma ampulheta mostra o Temporal emprestado ao aliado.",
      "Victor: uma lâmina em chamas mostra o ataque ganho ao entrar em campo.",
      "Frederick: um escudo de luz mostra o +0/+1 concedido ao aliado."
     ]
    ],
    [
     "Cura do Dante",
     [
      "A luz da cura ficou mais suave e concentrada no alvo, sem clarear a mesa inteira."
     ]
    ],
    [
     "Evolução dos campeões",
     [
      "A cena de subida de nível agora toca inteira: não dá mais para pulá-la.",
      "Online, o tempo da vez para nos dois aparelhos enquanto ela toca."
     ]
    ],
    [
     "Música",
     [
      "A música não abaixa mais na vitória ou na derrota: segue no volume escolhido nas Opções."
     ]
    ]
   ],
   "correcoes": [
    [
     "Correções",
     [
      "Pular a animação do combate não corta mais a subida de nível de um campeão que acontece em seguida."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.8",
   "numero": "0.1.8",
   "titulo": "Templários de Lúmen",
   "data": "2026-12-10",
   "arte": "dante",
   "intro": "Garia recebe os Templários de Lúmen e a palavra-chave Esquiva; Fordoho ganha Marcus Willians e os Soldados de Fordoho.",
   "cartas": [
    {
     "id": "escudo_petreo",
     "texto": "Um aliado recebe Esquiva 2 até o início da próxima rodada."
    },
    {
     "id": "marcus",
     "texto": "Ao ser invocado, paralisa um inimigo até o fim da rodada."
    },
    {
     "id": "sold_fordoho",
     "texto": "Ataque Rápido."
    },
    {
     "id": "dante",
     "texto": "Fúria. Ao ser invocado, cura 2 de uma Alma ou de uma unidade."
    },
    {
     "id": "templarios",
     "texto": "Ao ser invocado, compra duas cartas e depois descarta uma."
    }
   ],
   "balanceamento": [
    {
     "id": "cleiton",
     "antes": "Custo 4 (níveis 1 e 2)",
     "depois": "Custo 3 (níveis 1 e 2)",
     "porque": "O custo segue a carta nova do Cleiton."
    }
   ],
   "melhorias": [
    [
     "Esquiva (palavra-chave nova)",
     [
      "Ao atacar, a unidade não recebe dano de unidades com poder igual ou menor que o número da Esquiva: ela sai de lado e o golpe passa pelo vazio. Magias ainda a atingem."
     ]
    ],
    [
     "Deck pronto",
     [
      "Deck do Rüdiguer e Cleiton (Fordoho e Garia): Disparos de Magma e Lanças tiram os bloqueadores, Marcus paralisa o que sobra, Escudo Pétreo e Ritmo Acelerado fazem o Cleiton atacar sem levar dano e duas vezes; Fissura no Ar aproveita o ataque alto do Rüdiguer."
     ]
    ],
    [
     "Tapete e abertura",
     [
      "Tapete novo: Marcha de Lúmen (Templários de Lúmen).",
      "As cartas novas aparecem na tela de verificar atualizações com a arte e a frase delas."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": [
    [
     "Cartas corrigidas",
     [
      "Disparo de Magma com o texto corrigido na carta.",
      "Fissura no Ar com o texto corrigido na carta."
     ]
    ],
    [
     "Correções (revisão 2)",
     [
      "Lanças de Terra durante o combate: o marcador de quantas lanças cada inimigo vai receber agora aparece também nas unidades que estão nas faixas de combate.",
      "Como no LoR: enquanto você escolhe os alvos de uma magia, ela aparece no círculo do centro; online, o oponente vê a magia de verso no círculo e o aviso de que você está preparando uma magia.",
      "Celular deitado: abrir a mão não empurra mais a mesa para cima, e a coluna da direita (dica, Desfazer e Cancelar) não cobre mais a barra do alto."
     ]
    ],
    [
     "Correções (revisão 3)",
     [
      "Fim de partida: no celular deitado, o ganho de maestria empurrava \"Jogar de novo\" e \"Início\" para fora da tela; agora tudo cabe.",
      "A cena de vitória ou derrota não pode mais recomeçar sem parar: ela toca uma vez por partida e o resultado aparece em seguida.",
      "Toque ou aperte uma tecla durante a cena de vitória ou derrota para ver o resultado na hora."
     ]
    ],
    [
     "Correções (revisão 4)",
     [
      "A magia que o oponente posiciona não aparece mais ampliada no centro antes de ser confirmada: até a confirmação, você vê só o verso no círculo."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.7",
   "numero": "0.1.7",
   "titulo": "Senhores do Tempo e do Magma",
   "data": "2026-12-10",
   "arte": "cleiton",
   "intro": "Chegam Rüdiguer Beenfrost e Cleiton, com as magias Lanças de Terra e Fissura no Ar, e a previsão do combate como no LoR.",
   "cartas": [
    {
     "id": "rudiguer",
     "texto": "Fúria. Antes do ataque se resolver, pode trocar de posição com outro aliado. Sobe ao atingir 9 de mana. No nível 2 tem Temporal e pode emprestá-lo a um aliado a cada rodada. Magia de campeão: Remanejo Temporal, que traz de volta os aliados abatidos na rodada e dá a ficha de ataque."
    },
    {
     "id": "cleiton",
     "texto": "Ataque Rápido. Cria um Disparo de Magma (2 de dano num inimigo) no início de cada rodada. Sobe depois de 3 disparos e passa a criá-los com custo 0."
    },
    {
     "id": "lancas",
     "texto": "Até 3 lanças de 1 de dano, podendo repetir o alvo."
    },
    {
     "id": "fissura",
     "texto": "Causa a um inimigo dano igual ao ataque de um aliado."
    }
   ],
   "balanceamento": [
    {
     "id": "transfiguracao",
     "antes": "Custo 7",
     "depois": "Custo 6 e coloca um Marko no baralho"
    }
   ],
   "melhorias": [
    [
     "Previsão do combate",
     [
      "Como no LoR: com um ataque ou um bloqueio montado, cada Alma mostra quanto vai perder (selo vermelho) ou ganhar (verde).",
      "Segure o olho na borda do painel da esquerda, sobre a linha central, para ver o resultado do combate na mesa (ao soltar, ele fecha): quem cai aparece rachado, com fragmentos flutuando, e ataque e vida mostram como ficam depois do combate."
     ]
    ],
    [
     "Música",
     [
      "As músicas da tela inicial agora também estão na lista da batalha: escolha pelo tocador."
     ]
    ],
    [
     "Celular",
     [
      "A carta ampliada durante a partida ficou bem maior no celular.",
      "A tela tremendo quando sua Alma é atingida não pesa mais: antes a mesa inteira era redesenhada."
     ]
    ],
    [
     "Tapetes de duelo",
     [
      "Tapetes novos: Correntes Partidas (Marko nível 2), Lar de Fordoho e Inverno do Tempo (Rüdiguer), Campos de Garia e Fúria do Magma (Cleiton).",
      "Rüdiguer e Cleiton (níveis 1 e 2) também podem ser escolhidos como campeão da tela inicial, e o Aleatório agora sorteia entre todos os campeões.",
      "Artes da tela inicial e dos tapetes reenquadradas para não cortar o rosto dos campeões no celular."
     ]
    ],
    [
     "Ajustes",
     [
      "O ataque e os bloqueios montados continuam no lugar depois de lançar uma magia, e quem o Marko desafia já aparece na frente dele ao confirmar o ataque."
     ]
    ]
   ],
   "animacoes": [
    [
     "Fim de partida",
     [
      "Vitória e derrota agora aparecem num estandarte sobre a própria mesa: coroa com a gema, haste com pontas de lança, pano de couro e chamas atrás (douradas na vitória; violeta, com a coroa rachando, na derrota).",
      "O fim de partida ficou sem som: só a animação."
     ]
    ],
    [
     "Carta fugaz",
     [
      "Carta fugaz que sobra na mão no fim da rodada agora brilha em violeta e se desfaz em fragmentos, em vez de sumir de repente."
     ]
    ],
    [
     "Animações e sons",
     [
      "Subida de nível do Rüdiguer: um relógio rúnico gira para trás e a carta volta no tempo. Subida do Cleiton: uma explosão de fogo.",
      "Disparo de Magma sai do Cleiton e explode no alvo; cada Lança de Terra voa até o inimigo escolhido; a Fissura no Ar é uma lâmina de vento que sai do aliado e corta o inimigo.",
      "Quando o Temporal cura uma unidade, a carta volta no tempo, com som de relógio.",
      "Fúria: as chamas sobem da base da carta, com brasas.",
      "Cartas fugazes na mão brilham em violeta e soltam partículas, lembrando que somem no fim da rodada."
     ]
    ]
   ],
   "correcoes": [
    [
     "Correções",
     [
      "O olho de exemplo nas Regras (Mesa e símbolos) não cobre mais a tela com um anel gigante.",
      "Pular uma animação (como a cura da poção) não faz mais as cartas da mão parecerem compradas de novo.",
      "Carta que tem fala ao ser abatida em combate termina a frase antes de se despedaçar."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.6",
   "numero": "0.1.6",
   "titulo": "",
   "data": "2026-12-09",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Cartas explicadas",
     [
      "Na carta ampliada, passe o mouse ou o dedo sobre uma palavra-chave (Ataque Rápido, Barreira, Fugaz, Subir de Nível…) para ler o que ela faz, como no LoR.",
      "Cartas citadas no texto (como Escudo da Ignorância na carta do Timur) mostram a própria carta."
     ]
    ],
    [
     "Maestria na montagem",
     [
      "Ao ampliar um campeão na montagem do deck, a maestria dele aparece logo abaixo da carta, com a barra até o próximo nível."
     ]
    ],
    [
     "Arte em tela cheia",
     [
      "Campeões e magias de campeão têm o botão \"Ver arte\" na carta ampliada: a arte ocupa a tela toda, com o nome e a frase da carta."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  },
  {
   "versao": "Alpha 0.1.5",
   "numero": "0.1.5",
   "titulo": "",
   "data": "2026-12-09",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Bots mais fortes",
     [
      "Os bots aprenderam a avaliar a mesa com milhares de partidas: em vez de uma conta feita à mão, cada posição recebe a chance real de vitória (vida das Almas, campo, mão, baralho, campeões, Elusivo, ameaça de ataque letal e muito mais).",
      "Sagrado, Lendário, Divino e Profano agora pensam em paralelo, usando todos os núcleos do processador: no mesmo tempo de \"pensando\", simulam várias vezes mais futuros (o Divino passa de 60 mil por jogada no PC).",
      "A tela não trava mais enquanto o bot pensa.",
      "O Divino novo vence o antigo em cerca de 2 de cada 3 partidas, com o mesmo tempo para pensar."
     ]
    ],
    [
     "Jogadas mais espertas",
     [
      "Os bots agora usam equipamentos (Machado do Colosso, Espadas Luminosas) na unidade que mais aproveita; antes podiam ficar com eles na mão a partida toda.",
      "Poção de Cura pode ir numa unidade valiosa ferida, não só na Alma.",
      "Sem desperdício: Poção de Mana com a reserva cheia, Comprar Equipamento sem equipamento no baralho e Transfiguração sem o Marko em campo ficam na mão.",
      "Incomum joga a carta de mais valor (não só a mais cara)."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  },
  {
   "versao": "Alpha 0.1.4",
   "numero": "0.1.4",
   "titulo": "",
   "data": "2026-12-09",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Cartas na mesa",
     [
      "A carta ampliada continua aberta quando a vez passa ou algo acontece na mesa; ela só fecha quando você toca fora dela.",
      "Segure o dedo (ou o botão do mouse) numa unidade em campo para ampliá-la, mesmo enquanto escolhe atacantes ou bloqueios.",
      "Efeitos com alvo (como Amalia, Filipe, Timur e Faelin): a carta que vai agir se ergue para você ver, e o alvo escolhido fica marcado com a carta no centro, como uma magia, até você tocar em Confirmar alvo. Tocar em outro troca o alvo."
     ]
    ],
    [
     "Músicas",
     [
      "Novos temas de batalha: Tema do Timur, Tema de Kairos e Tema de Kanzai.",
      "O menu agora tem a sua própria lista de músicas: começa numa faixa sorteada e você escolhe pelo tocador.",
      "O tocador mostra a lista de onde você está (menu ou partida). Antes, na tela inicial, ele mostrava as músicas da partida e parecia tocar sem emitir som.",
      "Windows: mexer na barra de tempo da música não volta mais ao início.",
      "A música do menu continua tocando durante o carregamento e a abertura da partida; a música da arena começa só ao entrar na mesa.",
      "Músicas novas de vitória (fanfarra de trompetes e tímpanos) e de derrota (orquestra fúnebre com sino); a música da arena abaixa enquanto elas tocam."
     ]
    ],
    [
     "Mão",
     [
      "Mudou de ideia? Arraste a carta de volta para cima das outras na mão e ela não é jogada (vale com a mão aberta ou fechada).",
      "A sua mão e a do oponente agora deslizam suavemente ao abrir e ao fechar, em vez de pularem para o centro."
     ]
    ],
    [
     "Bots",
     [
      "Lendário, Divino e Profano agora pensam com uma árvore de jogadas (MCTS): imaginam as respostas do oponente várias jogadas à frente, em muitos futuros possíveis.",
      "Os bots não usam mais cartas de ajuda (como Ritmo Acelerado) em unidades suas, nem munições e a flecha do Faelin nas próprias unidades.",
      "Os bots preveem truques no meio do combate (como Ritmo Acelerado) antes de decidir bloquear.",
      "Com o seu campo vazio, o bot ataca com todas as unidades."
     ]
    ],
    [
     "Combate",
     [
      "Recolher como no LoR: arrastando uma unidade, passe por cima de outras aliadas para juntá-las; todas vão juntas ao ataque ou de volta ao banco.",
      "Marko: escolha quem desafiar arrastando o inimigo para a casa em frente a ele, ainda no posicionamento do ataque (online, o oponente vê na hora).",
      "Bloquear agora é só arrastando, como no LoR: tocar numa unidade durante o bloqueio amplia a carta.",
      "Marko: nova animação de subida de nível, com as correntes se enrolando nele e ele quebrando uma e depois a outra, com sons novos.",
      "Marko: animações dele queimando uma runa de mana do oponente a cada rodada e destruindo para sempre a reserva de mana (a reserva fica em brasa)."
     ]
    ],
    [
     "Magias",
     [
      "As magias agora saem do centro da mesa: o círculo com a arte da carta aparece e lança o efeito no alvo.",
      "Munições saem desse círculo; com Baldric em campo, ele mesmo dispara a munição contra o alvo.",
      "Poções, Criar Munição, Comprar Equipamento e Escudo Rochoso também ganharam animações próprias."
     ]
    ],
    [
     "Tapetes de Duelo (teste)",
     [
      "Novo: escolha um tapete de duelo para a mesa, com a arte de uma carta ao fundo (Jogar › Tapete de duelo, ou Opções › Vídeo › Mesa).",
      "15 tapetes, mais a Mesa clássica e o Aleatório (um diferente a cada partida).",
      "Ver tapete inimigo: online, a mesa se divide ao meio, com o seu tapete embaixo e o do oponente em cima (enquadrados para mostrar o rosto de cada arte). Tapetes iguais não dividem a mesa. Liga e desliga na escolha do tapete ou em Opções › Vídeo › Mesa.",
      "É uma opção em teste: pode mudar nas próximas versões."
     ]
    ],
    [
     "Cartas",
     [
      "Nova carta de Garia: Bárbaros do Deserto (1 de mana, 2/1, Fúria).",
      "Fúria mudou: a unidade recebe +1/+1 enquanto ataca. No fim do combate o bônus some sem matar a unidade.",
      "Bênção de Lúmen foi tirada do jogo (decks salvos com ela perdem a carta).",
      "Soldados de Valandur com arte nova.",
      "Carlos Martel: obrigar um inimigo a bloqueá-lo agora é opcional (dá para escolher Não usar), e a carta tem arte nova.",
      "Fúria: o ícone fica sempre na carta; as chamas aparecem só enquanto a unidade ataca.",
      "Unidade obrigada a bloquear (Carlos Martel ou desafio do Marko) ganha uma mira vermelha no canto.",
      "Machado do Colosso e Espadas Luminosas agora aparecem como ícones na unidade equipada.",
      "Artes de fundo em alta resolução para várias cartas (abertura e tela inicial)."
     ]
    ],
    [
     "Desempenho",
     [
      "Arrastar cartas e unidades no celular ficou muito mais leve: animações que redesenhavam a mesa inteira a cada quadro foram corrigidas.",
      "Todas as animações contínuas (brilhos, auras das palavras-chave, ficha de ataque, botão de ação, relógio) foram refeitas para não redesenhar a mesa: menos uso do processador e da bateria.",
      "Enquanto o bot pensa, a tela não trava."
     ]
    ]
   ],
   "animacoes": [
    [
     "Sons e dados",
     [
      "Efeitos sonoros novos: dado, embaralhar, início de rodada, decisão, jogada inválida, dano na Alma, cura, trovão, choque, terremoto, flecha, fusão, subida de nível e vitória.",
      "Equipar (Espada, Machado) tem som próprio.",
      "Os dados agora são arremessados de verdade: quicam cada vez mais baixo, perdem o giro a cada batida, balançam antes de parar e o vencedor ganha um anel de luz."
     ]
    ]
   ],
   "correcoes": [
    [
     "Correções",
     [
      "PC: a tela não mostra mais barras de rolagem quando treme ao acertar a Alma.",
      "Windows: a resolução 1920 × 1080 (Full HD) aparece na lista, mesmo com a escala do Windows em 125% ou 150%.",
      "Celular: agora dá para arrastar o inimigo até a casa de desafio do Marko.",
      "Equipamentos (Espada e Escudo do Timur) aparecem como ícones pequenos no canto da carta, sem cobrir a arte.",
      "Mão: ao abrir a mão no celular, a carta não fica mais erguida tapando a mesa.",
      "Montagem: o X tira uma cópia da carta; o botão \"i\" do catálogo foi removido.",
      "Poções (região Neutra) entram em qualquer deck, mesmo com duas regiões."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.3",
   "numero": "0.1.3",
   "titulo": "",
   "data": "2026-12-08",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Abertura",
     [
      "A tela de \"Verificando atualizações\" agora mostra a arte e a frase de todas as cartas que têm frase, não só dos campeões."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": [
    [
     "Correção de bug emergencial",
     [
      "Nos aplicativos (Android e Windows), o jogo ficava preso para sempre na tela \"Fazendo login...\" logo depois da abertura e não chegava à tela inicial. Agora o login termina normalmente.",
      "Proteção extra: se o login demorar, o jogo segue depois de alguns segundos e avisa que o progresso fica salvo só no aparelho.",
      "A tela de login não sai mais da moldura em celulares: em telas baixas ela se divide em duas colunas."
     ]
    ]
   ]
  },
  {
   "versao": "Alpha 0.1.2",
   "numero": "0.1.2",
   "titulo": "",
   "data": "2026-12-08",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Login",
     [
      "Ao abrir o jogo, a tela \"Fazendo login...\" confere sua conta e sincroniza o progresso.",
      "Sem conta conectada: tela para entrar, criar conta ou entrar como convidado (convidado salva só neste aparelho).",
      "Avisos quando o login falha ou não há internet."
     ]
    ],
    [
     "Bots",
     [
      "Novos níveis: Comum, Incomum, Sagrado, Lendário, Divino e Profano, cada um com uma descrição da sua força.",
      "Bots mais fortes: leem as palavras-chave e o efeito de cada carta antes de jogar, comparam mais grupos de ataque e jeitos de bloquear e simulam mais futuros possíveis."
     ]
    ],
    [
     "Perfil",
     [
      "Seu perfil no canto superior esquerdo da tela inicial (no lugar do logotipo).",
      "Foto de perfil com qualquer arte do jogo, separada do campeão da tela inicial (que agora se escolhe no perfil).",
      "Carta favorita e deck favorito.",
      "Histórico das partidas: contra quem, vitória ou derrota, campeões e replay das 12 mais recentes.",
      "Maestria dos campeões: Comum, Incomum, Sagrado, Lendário, Divino e Profano. Vitória dá 100 pontos, derrota só 10 (contra o bot e online): Incomum pede 10 vitórias, Sagrado 40, Lendário 100, Divino 250 e Profano 500.",
      "Amigos e oponentes da sala veem seu perfil; o histórico pode ser ocultado."
     ]
    ],
    [
     "Amigos",
     [
      "Novo ícone de amigos no alto da tela inicial: cada jogador tem um código de amigo de 6 letras.",
      "Adicione pelo código; o amigo aceita ou recusa o pedido.",
      "Veja quem está Online, Offline ou Em partida.",
      "Desafiar: o amigo vê quem o desafia e escolhe Aceitar ou Recusar; aceitando, os dois vão para uma sala fechada.",
      "Adicionar pelo e-mail: cadastre o seu em Amigos e seus amigos o encontram digitando o mesmo e-mail."
     ]
    ],
    [
     "Assistir",
     [
      "Partidas em andamento aparecem em Procurar salas com o botão Assistir.",
      "Assista o seu amigo: com ele Em partida online, toque em Assistir na lista de amigos.",
      "Quem cria a sala escolhe se permite espectadores e vê quantos estão assistindo."
     ]
    ],
    [
     "Opções organizadas",
     [
      "As abas Geral, Vídeo, Áudio e Partida agora têm seções.",
      "Windows: escolha entre Tela cheia, Tela cheia em janela e Janela, e a resolução da janela.",
      "F11 entra e sai da tela cheia; Esc fica só para voltar."
     ]
    ],
    [
     "Desempenho",
     [
      "As cartas agora são arquivos separados: o jogo abre mais rápido e usa menos memória."
     ]
    ],
    [
     "Cartas",
     [
      "Transfiguração Divina: arte com o texto corrigido e a velocidade Lenta."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  },
  {
   "versao": "Alpha 0.1.1",
   "numero": "0.1.1",
   "titulo": "",
   "data": "",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Cartas novas",
     [
      "Faelin Arwen (Panko): Elusivo; no início de cada rodada causa 1 de dano a qualquer unidade ou Alma.",
      "Machado do Colosso (Panko): equipamento, +1/+0 e Atropelar.",
      "Poção de Mana: recupera toda a reserva de mana.",
      "Poção de Cura agora entra na montagem de deck.",
      "Marko, Avatar de Clock: o primeiro campeão de Garia, com Desafiador e Escudo de Feitiço. O oponente perde 1 runa de mana a cada rodada; sobe de nível depois de ver 3 magias e, no nível 2, destrói para sempre a reserva de mana do oponente.",
      "Transfiguração Divina: a magia do Marko. +2/+2, Atropelar, Barreira 2 e imunidade a magias de custo 3 ou menor até o fim da rodada, com arte própria enquanto dura."
     ]
    ],
    [
     "Palavras-chave e região",
     [
      "Desafiador: ao atacar, escolha o inimigo obrigado a bloquear.",
      "Escudo de Feitiço: anula a primeira magia ou efeito inimigo que o mirar.",
      "Nova região: Garia."
     ]
    ],
    [
     "Balanceamento",
     [
      "Frederick: o +0/+1 agora também é concedido ao bloquear.",
      "Deck do Timur: entram 2 Faelin e 2 Machados do Colosso; saem 1 Victor, 1 Comprar Equipamento, 1 Filipe e 1 Carlos."
     ]
    ],
    [
     "Melhorias",
     [
      "Quem fala ao morrer termina a frase antes de a carta ser destruída.",
      "Novos sons para os corvos do Baldric e para o uivo do Lobo Atroz.",
      "Os dados do início da partida não piscam mais no Windows.",
      "Tela de notas de atualização."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  },
  {
   "versao": "Alpha 0.1.0",
   "numero": "0.1.0",
   "titulo": "",
   "data": "",
   "cartas": [],
   "balanceamento": [],
   "melhorias": [
    [
     "Aplicativos",
     [
      "Primeira versão para Android (APK) e Windows (.exe).",
      "Abertura com o logotipo e a tela \"Verificando atualizações\" com a arte e a frase de um campeão.",
      "Opção Desempenho para celulares mais fracos.",
      "Botão Voltar do Android e a tecla Esc fecham o que estiver aberto."
     ]
    ]
   ],
   "animacoes": [],
   "correcoes": []
  }
 ],
 "novidades": [
  {
   "titulo": "Forja de Cartas: crie as suas cartas",
   "data": "2026-12-13",
   "arte": "maya_up",
   "texto": "Existe uma Forja de Cartas do Almas Impuras: um editor com as molduras do jogo, onde você escolhe o tipo, o elemento e a região, coloca a arte e o texto, e exporta a carta pronta. Campeões com a forma evoluída, magias de campeão, palavras-chave e importação de cartas do Card Conjurer. Entre com a mesma conta do jogo para guardar as cartas na nuvem e não perder nada. Agora a Forja também é aplicativo: Android (.apk) e Windows (.exe), na página de downloads do jogo no GitHub (versão forja-v1.0.0). Novo: o botão 3D mostra a sua carta como ficaria impressa, com o verso de verdade, para girar e virar.",
   "link": [
    "Abrir a Forja de Cartas",
    "https://almasimpurasofc.github.io/Almas-Impuras-TCG/criador/"
   ]
  },
  {
   "titulo": "A ficha do RPG ganhou um aplicativo",
   "data": "2026-12-12",
   "arte": "baldric",
   "texto": "Almas Impuras também é um RPG de mesa. A ficha de personagem da 2ª edição agora tem um aplicativo próprio, com os cálculos automáticos da ficha e vários personagens. Ele usa a mesma conta do TCG: entre com o mesmo e-mail para guardar as fichas na nuvem.",
   "link": [
    "Abrir a ficha",
    "https://almasimpurasofc.github.io/Almas-Impuras-APP/"
   ]
  }
 ],
 "eventos": [],
 "anuncios": [
  {
   "titulo": "Uma conta para tudo",
   "data": "2026-12-12",
   "arte": "amalia",
   "texto": "Decks, capas, campeão da tela inicial, histórico, maestria, perfil e amigos agora seguem a sua conta. Entre com e-mail (ou Google, no site) para não perder nada ao trocar de aparelho. Como convidado, tudo fica só neste aparelho."
  }
 ],
 "futuro": []
};
