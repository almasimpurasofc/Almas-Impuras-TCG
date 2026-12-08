# Almas Impuras

TCG do dono do repositório, inspirado em Legends of Runeterra. Responder em português.

## Fluxo de atualização
1. Alterar `src/` ou `assets/`.
2. Se mudou imagem: `python3 assets.py` (usa Pillow).
3. `node test.js`, depois `python3 build.py`.
4. Commit incluindo `docs/` (o GitHub Pages publica `main` / `/docs`).

`node simular.js` roda partidas entre jogadores automáticos simples (ritmo; só indício).
Ao mudar o formato do estado da partida, subir `v` em `createGame` e as checagens em `src/ui.js`.

Carta que cita, cria ou se transforma em outra: incluir em `RELATED` (`src/ui.js`) para aparecer ao deslizar na carta ampliada.

Sons, música e animações ficam em `src/fx.js` (campeão novo: incluir em `LEVEL`). O combate (golpe a golpe) e os efeitos que salvam unidades (Baldric II, Resiliência, Escudo) são animados a partir de `state.replay`, gravado pelo motor (`record` em `src/engine.js`). Diálogos entre personagens: `src/dialogos.js` (só visual; texto surge letra por letra, `typeOut` + `.letra`; aparecem como balões sobre a carta; podem ser desligados nas Configurações). Filtros da montagem: `FILTERS` em `src/ui.js` (elemento ou região nova: incluir lá). Efeitos em `assets/sfx/*.mp3` (o build embute; os `n_*` são CC0, créditos em `CREDITOS.md`; `vary()` sorteia a versão e varia o tom; chave do Freesound NÃO vai para o repositório); músicas em `docs/audio/` (`menu.mp3`, `partida.mp3`).

Palavra-chave nova: ícone em `KEYWORDS` (`src/ui.js`; SVG próprio, preenchido em `currentColor`, desenhado num losango dourado `.kw::before`), nome em `KW_NAMES` (`src/fx.js`) e cor + efeito na carta em `src/style.css` (bloco "palavras-chave: ícones em losango"; toda palavra-chave ativa põe `<span class="aura a-<chave>"><i></i></span>` sobre a arte, como no LoR: Barreira bolha hexagonal, Oculto névoa, Fúria chamas, Temporal relógio rúnico, Ataque Rápido riscos de velocidade, Ataque Duplo cortes em X, Atropelar chão rachado, Roubo de Vida veias pulsando, Elusivo pena flutuando). Decisões durante o combate podem ser ocultadas ("Ver o campo") antes de responder.

Online, o ataque e os bloqueios ainda não confirmados aparecem no outro aparelho (mensagem `preview`, `sharePreview`/`foePreview` em `src/ui.js`; só visual).

Mesa: `hud` (Alma de luz para quem vê, de trevas para o oponente; baralho no canto) e layout horizontal em `src/style.css` (`orientation:landscape`). Chat só online em `src/chat.js` (mensagem `chat`; nada é guardado). Início: d20 em `createGame` (`state.dice`), animado em `diceScene` (`src/fx.js`).

## Recursos recentes (resumo técnico)
- Online: lobby (escolha de deck, chat, "pronto"), tempos (45 s primeira vez, 35 s depois, troca inicial 50 s; host decide), barra dos últimos 10 s. Salas com nome e senha opcional, lista em "Procurar salas": sem servidor, o primeiro anfitrião vira o "quadro de avisos" (`Net.publish`/`Net.list` em `src/net.js`).
- `createGame`: `autoPass:'wait'` (UI passa a vez após ~1,8 s sem jogada) e `swap:true` (campo cheio: escolher unidade a destruir, `replace` em `play`).
- Magia lenta/rápida fica escondida do oponente até "Confirmar magia"; `retract` a devolve. Decks nomeados em "Meus decks" (`lib` no localStorage).
- `state.replay` também grava `cast` (magias/munições), `howl` (Lobo Atroz) e `arrow` (flecha do Filipe); animações em `Fx.cast/howl/arrow/fuse/victory`. O fim de partida só é decidido depois do combate; `endScene` mostra a Alma quebrando e a cena final (`Fx.victory(..., mood)`): derrota = trevas fechando a tela; vitória = luz se abrindo com raios; placa ornamentada com "Você perdeu!"/"Você venceu!" (`endTitle()` em `src/ui.js`). A tela parada (`gameOver()`) usa o mesmo HTML (`Fx.endHTML(mood, título, corpo, anim)`) e o bloco "fim de partida" em `src/style.css`.
- Falas de soldados/Gorrion/Filipe em `groups()` (`src/dialogos.js`). Ícone do app e manifesto são gerados no `build.py`.

- Bots: `src/bot.js` (`Bot.think` é gerador, a tela o roda em fatias em `botWatch` de `src/ui.js`; `ui.bot`, `solo()` = lugar fixo do humano). Níveis Fácil/Mediano/Difícil/Divino/Profano em `LEVELS` (`min` = tempo mínimo de "pensando"). O deck do bot é o do segundo jogador da tela inicial. `node arena.js [partidas] [nivelA] [nivelB]` mede um nível contra o outro (só indício; diferença entre Difícil, Divino e Profano é pequena).

- Tela inicial estilo LoR (`home()` em `src/ui.js`): menu lateral Início/Decks/Jogar (`ui.tab`), modos em Jogar (`ui.mode`: local, online, bot; bot com descrição de cada nível em `Bot.LEVELS[].desc`), música/configurações/conta no topo direito. Arte do herói ao fundo em `#fundo` (fora de `#app`; `HEROES`, artes em `assets/arte/*.jpg`, `python3 assets.py` gera `docs/arte/`), segue o ponteiro e tem partículas. Herói escolhido em `ui.hero` ('random' sorteia a cada visita). Decks: capa por deck em `ui.covers` (`coverOf`). Conta: `src/conta.js` (Firebase; só liga quando `FIREBASE` tiver a configuração; passo a passo em `CONTA.md`; sincroniza as chaves de `SYNC` em `src/ui.js`). Ao tocar em "Toque para entrar" o jogo tenta tela cheia e paisagem.

- Paisagem obrigatória: `#girar` (aviso em retrato, `pointer:coarse`). Início maior ("Escolher campeão"). Abertura da partida em `ui.intro` (`introTick`, `introView`, `arenaIntro`, `introFly` em `src/ui.js`): carregamento (mín. 3 s, espera `ui.net.status==='on'`, "Cancelar"), VS, campeões voando ao baralho; chave `state.seed`. Troca inicial (`mulligan()`) sobre a arena. Sem cena de "Embaralhando": as cartas da troca saem do baralho uma a uma de costas e giram (`Fx.dealIn`, `ui.dealing`/`ui.dealtSet`, espera o dado acabar); as devolvidas giram de costas e voltam ao baralho (`Fx.dealOut`). Compra: carta vem de costas, gira no centro com brilho e desce à mão (`drawCard`). Mesa: bloco "a mesa na horizontal (celular, tablet e PC)" em `src/style.css` — `--uh` (carta do banco, 19% da altura, limitada pela largura), `--hc` (carta da mão), linhas da grade medidas por elas; a arena é `container-type:size` e as faixas de combate/ataque usam meia arena (`--lh`/`--lw`), sempre no lado certo da linha central; testar em 844×390, 1366×768 e 1920×1080. Como no LoR: minha mão em leque no canto de baixo à direita (`.hand` absoluta, `--i`/`--n`/`--step`), mão do oponente no canto de cima à esquerda sobre o painel dele (tocar abre um leque grande no alto com a contagem, `ui.foeOpen`; tocar fora fecha); bancos e arena deixam a faixa direita livre para a mão; bancos são faixas centrais menores sem casas vazias (as cartas abrem para os lados), arena maior; faixas de combate com `--n` = nº real de faixas (poucas faixas = cartas maiores); cartas de combate sempre com a largura de 5 faixas, centralizadas; animação de entrada só na 1ª vez (`ui.knownUnits`, classe `.novo`) para não piscar; mão: 1º toque abre (`ui.handOpen`, mão cresce e centraliza), com a mão aberta, tocar numa carta já amplia (passar o dedo/mouse só ergue); carta ampliada: relacionadas num carrossel deslizável (`gallery`, `carousel`, `.carrossel`; dedo, arrastar com o mouse, roda, setas); seta de nível dos campeões em `lvlBadge`/`levelProg` (`src/ui.js`; campeão novo: incluir lá); unidades em retrato, em batalha (`.lanes:not(.staged)`) em paisagem; contorno `--el` nas cartas jogáveis.
- Magias da pilha são ícones no centro (`.centro .feitico`; magia não confirmada do outro jogador aparece só de verso, sem alvo: `seenSpell`); montagem: tocar amplia, arrastar adiciona/remove (`deckadd`/`deckdel` em `grab`); a sua, ainda não confirmada, arrasta-se de volta à mão ou ao seu banco (`retract`; área de toque ampliada). Alvo da magia visível ganha `.alvo`. Histórico lateral (`state.hist`, `noteHist` no motor, `histPanel`). Opções em abas (`SETTABS`). Volume por barra (Opções › Áudio: `Fx.setVolume/volume`, `almas:volsfx`/`almas:volmusic`; efeitos passam por um ganho mestre `master()`). Atacar só arrastando (tocar numa unidade a amplia); cartas em campo sem botão "i" e sem nome. Tocador com barra de tempo/pausa/repetir (`Fx.clock/seek/pauseMusic/toggleRepeat`). Decisões (`prompt()`) usam fundo desfocado. Carta ampliada sem botões Jogar/Fechar (jogar = arrastar; fechar = tocar fora, overlay `.zoomtela`); todas no mesmo tamanho. Dado: dois d20 3D (`ICO`/`d20html` em `src/fx.js`, luz para quem vê, trevas para o oponente) sobre fundo transparente. Campeões na entrada da arena ficam ~3 s antes de voar. Sem compras animadas durante a troca inicial. Carta criada na mão surge do nada com brilho (`conjure`; o que não saiu do baralho é criado). Carta criada no baralho (`insertInDeck` grava `s.toDeck`/`s.toDeckN`): aparece no centro, vira de costas, voa ao baralho certo e ele treme embaralhando (`intoDeck`). Sem mensagens no centro (ticker removido; o registro fica nas Opções). Mana, reserva e ficha de ataque ficam à direita junto do botão (`recursos(p)` dentro de `.lado-acao`: do oponente em cima, os meus embaixo); o painel da esquerda tem só Alma, nome e o meu baralho; o baralho do oponente fica no alto à direita. Botão de ação redondo como no LoR (`actions()` embrulha `actions0()`: botão `main` vira `.orbe.ativo` azul; sem ação vira `.orbe.apagado` com o que está acontecendo, ex. "Turno do bot"; demais botões pequenos em `.secs`). Início de rodada: "RODADA N" grande por 1,5 s (`bigBanner`, compra espera ele). Escolha de carta criada: só as cartas e a frase (overlay `.escolha`).
- Ataque em grupo como no LoR: tocar nas próprias unidades (fase principal, com ficha) as seleciona em ordem (`ui.pick`, classe `.escolhida`); arrastar uma delas leva o grupo todo, na ordem dos toques (`grab` → `group`; cópias `.seguidora` no fantasma do arraste). Montagem: linhas do deck com custo em losango vermelho, nome na fonte de título, `x3` dourado e X vermelho (`.linha .custo`, `.tirar`); tocar na linha só amplia (`zoomdeck`), tirar só arrastando para o catálogo. `.overlay .box.moldurada` tem padding/rolagem próprios (`.overlay.tela .box` zerava o padding).
- Amalia: ao escolher o alvo, o motor abre um combate de verdade só com ela (`s.combat` com `duel: {uid, prev}`, faixa `{a: Amalia, b: alvo, blocked: true}`, passo `respond`, prioridade do oponente; não gasta a ficha; `endCombat` tira a Barreira 2). Frame `chain` (`Fx.chains(app, f, hidden, land)`): ela vai ao meio da arena do lado dela, a corrente puxa o alvo para o lado oposto (`duelGoal`), `land` mostra o combate e os dois assentam nas faixas; o golpe é o do combate normal. Campeão que sobe fora da mão/campo: frame `{type:'progress', id, p, from, to, max}` toca `Fx.corner` (o motor ainda não grava; pronto para os próximos campeões).

- Identidade visual "grimório" (dark fantasy medieval em vermelho e ouro; referência: livro do RPG Almas Impuras): bloco GRIMÓRIO no fim de `src/style.css` — cantos de filigrana em SVG (`--o-tl/tr/bl/br`), divisor `--divisor`, couro carmesim, botões de metal e `.main` dourado. Caixas de diálogo com moldura usam a classe `moldurada` (3º argumento de `overlay`). Telas fora da partida usam `shell(body, classe, abaAtiva, comLogo)` (`src/ui.js`): início, salas (`roomsScreen`) e sala de espera (`lobby`, vaga do oponente pulsando até ele entrar; trocar de aba dentro da sala pede confirmação `ui.leaveAsk`). Logo só na aba Início. Regras em capítulos (`RULE_TABS`, `ui.ruleTab`; "Mesa e símbolos" explica cada ícone; `KW_DESC`). Almas encostadas na linha central como os cristais do LoR. Moldura das unidades em campo: bloco "moldura das unidades em campo" no fim de `src/style.css` (`.unit::after` filigrana dourada nos 4 cantos + filete da cor do elemento por dentro; `.unit::before` joia do elemento no alto; atributos numa faixa de couro com losango dourado entre os números; campeão com borda dupla de ouro; unidade que pode agir (`.can`) acende a filigrana em vez de um contorno colorido). Teste online sem internet: simular o PeerJS com BroadcastChannel entre duas abas (rota para `unpkg.com/peerjs`).

## Regras definidas pelo dono
- 20 Pontos de Alma; baralho de 30; mão inicial 4 com uma troca; mana até 9, até 3 reservada para magias.
- Ficha de ataque alterna; ações alternadas com resposta; até 5 unidades por lado.
- Tipos: campeão, criatura, magia, equipamento. Velocidades de magia como no LoR.
- Até 3 cópias, até 6 campeões; mão máxima 9; comprar com baralho vazio é derrota.
- Cartas criadas por efeito e campeão de nível 2 não entram na montagem do baralho.
- Cópia de campeão em mãos vira a magia dele enquanto há um em campo.
- Barreira: vida temporária, não soma, vale a maior. Fúria: +1/+1 abaixo de metade da vida.
- Temporal: recupera a vida no início do turno. Poções somem ao usar; outros equipamentos persistem.
- Equipar é como invocar unidade: passa a vez. Unidade abatida devolve os equipamentos para a mão.
- Magia de campeão do Timur: "Espada da Honra e Escudo da Ignorância" (não entra na montagem).
- Frederick: o +0/+1 é concedido só quando ele ataca e é permanente. Poção de Cura não é equipável e não passa a vez. Lobo destruído não conta para o Baldric.
- Luxan: ganha ficha de ataque sem tirar a do oponente.
- Oculto: não pode ser alvo de magias durante a fase de combate.
- Jogadores automáticos só usam Espada e Escudo no Timur; sem ele, guardam na mão.
- Lobo Atroz sem espaço no ataque é destruído.
- Amalia: ao invocar, escolhe criatura ou campeão inimigo e o desafia.
- Baralho com no máximo 2 regiões: Fordoho, Valandur, Crimson, Panko, Artemísia.
- Elementos: Ar, Fogo, Terra, Água, Eletricidade, Trevas, Criação, Maldição de Mana (sem elemento, conta como Neutro: não tem filtro próprio); cartas também usam Luz e Neutro.

- Munição à escolha: Ava, Arthon, Criar Munição, Baldric II (Baldric I sorteia).
- Comprar Equipamento compra qualquer equipamento do baralho (sem listar na carta ampliada); sem nenhum, não compra.
- Espadas Luminosas e Bênção de Lúmen não fazem parte de deck pronto. Helena (2 cópias) está no deck pronto do Baldric, a pedido do dono.

## Decks prontos
`E.PRESETS` (`src/engine.js`): Baldric (Valandur e Crimson) e Timur (Panko e Fordoho). Subida de nível: `LEVEL` em `src/engine.js` e em `src/fx.js`.

## Ainda não implementado
- Nada pendente das cartas atuais. Campeão novo: incluir em `LEVEL` e `CHAMPION_SPELL` (`src/engine.js`).

## Interpretações a confirmar com o dono
Estão na tela "Regras" do jogo, seção "Como o jogo interpreta as cartas".
