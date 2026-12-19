# Registro de mudanças (para as duas contas do Claude)

O dono usa duas contas do Claude neste projeto (TCG e APP). Toda mudança feita
no TCG ou no APP é anotada aqui, a mais nova no topo, para a outra conta saber
o que mudou sem ler o histórico inteiro do git.

O APP (`almasimpurasofc/Almas-Impuras-APP`) tem um arquivo `MUDANCAS.md` igual.
A mudança vai para o arquivo do repositório que foi alterado. Se mexer nos dois, anote nos dois.

## Regra do dono (13/12/2026)
**Antes de mudar algo que já estava definido (visual, comportamento, efeitos), pergunte ao dono.** Corrigir bug não é tirar coisas do jogo.

## Como anotar
- Data (AAAA-MM-DD), conta/sessão e branch.
- O que mudou e por quê, em poucas linhas, com os arquivos principais.
- O que ficou pendente ou a confirmar com o dono.
- Ao começar, leia as entradas desde a sua última anotação.

---

## 2026-12-19 · Claude (Opus, sessão claude.ai/code) · direto no `main` · Alpha 0.2.3 revisão 3
- **Tela de derrota travada (relatado pelo dono):**
  - **Causa:** em `endScene` (`src/ui.js`), o "tocar para pular" (escuta de `pointerdown`/`keydown` em captura, com `preventDefault`) entrava 0,6 s depois de a cena começar.
  - Quando a cena acabava ou falhava antes disso, a escuta entrava depois do `finish` e nunca saía. Ela engolia todos os toques, e "Jogar de novo"/"Início" não respondiam.
  - **Reproduzido:** com Playwright, uma partida salva à beira da derrota e `Fx.victory` falhando na hora.
  - **Correção:**
    - a escuta só entra se a cena ainda estiver tocando;
    - a espera pelas outras cenas caiu de 15 s para 4 s;
    - há um prazo geral de 12 s para o resultado aparecer;
    - a falha da animação vai para `almas:ultimoErro`.
  - **Conferido:** a derrota normal e a derrota com a animação falhando levam a "Início".
- **Amigo offline sumindo da lista (relatado pelo dono):**
  - **Lista:** o painel mostra amigos offline ("Offline"; conferido com uma lista salva). O amigo sumia porque era apagado.
  - **Sondagem:** antes, quando o aparelho do amigo respondia "não conheço você", o amigo era apagado e marcado como removido em `amigosfora`, inclusive na conta. Isso acontece com jogo reinstalado, outro aparelho ou código trocado ao entrar na conta. Agora o amigo fica, passa a "Pedido enviado" e recebe um pedido novo. A remoção de propósito (`removido`) continua apagando.
  - **Remoções antigas:** cada amigo leva `at` (quando entrou ou mudou). Em `mesclaAmigos`, uma remoção antiga (`amigosfora`) só vale se for mais nova que o `at` do amigo. Antes, uma remoção velha num aparelho escondia para sempre um amigo adicionado de novo em outro.
- `REVISAO=3`; `node test.js` passou.
- **Pendente:** conferir no aparelho do dono que o amigo volta a aparecer. Quem já foi apagado precisa ser adicionado de novo uma vez, pelo código.

---

## 2026-12-14 · Claude (conta Pro) · direto no `main` · Alpha 0.2.3 revisão 2
- **Tutorial** (pedido do dono: a fala no meio escondia o jogo): `.tut-caixa` no canto superior esquerdo, translúcida com `backdrop-filter: blur`,
  toques passam por ela; tocar no rosto (`tutmin`) recolhe/mostra a fala (passo novo reabre). Fim da lição continua no centro. `REVISAO=2`.
- **Instrutor** (pedido do dono: tutorial demorado, bot parado): Alma 8 (`c.alma`; Rüdiguer 14, senão o ataque com Fúria acabava a partida antes
  da subida), baralho de cartas baratas; o roteiro do Instrutor (`jogadaInstrutor`) só vale na rodada 1 da lição; depois (e após o fim) joga o bot Comum.

## 2026-12-14 · Claude (conta Pro) · direto no `main` · Alpha 0.2.3 revisão 1
- **Login infinito** (relatado pelo dono): a nota da 0.2.3 não tinha `cartas`/`balanceamento`/`animacoes`/`correcoes`; ao abrir as novidades
  sozinhas depois do login, `notaHTML` quebrava (`n.cartas.length`) e a tela ficava em "Fazendo login...". Reproduzido com Firebase falso
  (notas não vistas). `notaHTML` agora completa seções que faltam; a nota tem todas. Ao criar nota nova: incluir as 5 listas.
- `REVISAO=1`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.3 "Lições de Campeão"
- **Tutoriais** (pedido do dono): `src/tutorial.js` (também roda no Node) tem as 7 lições (`LICOES`: monta + passos info/espera/ate + fim),
  cada uma numa situação montada (`monta`: mão, campo, mana; o Instrutor com baralho de Gorrions e mana 0, `jogadaInstrutor` bloqueia quando
  a lição pede). O **campeão fala** com o jogador (balão `.tut-caixa` com retrato; textos na voz de cada um). Em `ui.js`: `ui.tut`,
  `tutComeca`, `tutBarra` (barra jogadas fora do roteiro, antes de aplicar), `tutDepois`, `tutCaixa`, `tutDestaca` (`.tut-alvo`),
  `tutPergunta` (primeira visita a Jogar; "Pular tutorial") e `tutLista` (Contra o bot: refazer, ✓ feitos em `tutfeitos`). A partida do
  tutorial não é salva (`save` sai) e o bot dela é o Instrutor (`botWatch`). `test.js` confere que as 7 lições chegam ao fim.
- **Estatísticas por deck**: `contaDeck` no fim da partida (não conta tutorial) guarda em `estatdeck[deckCode]` {v,d,e,cartas}; selo `.dt-est`
  na capa (Decks) e `.deck-est` na montagem (mais jogadas).
- **Desempenho da partida**: medido (CPU 4×): mesa parada ~170 ms/1,6 s, só animações de transform/opacity; o que pesava eram os ícones
  SVG do menu (corrigido na rev16). Nada novo a mudar.
- `VERSAO='0.2.3'`, `REVISAO=0`. Notas "Lições de Campeão".

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja 1.2.1
- **Validação ao forjar** (pedido do dono): `ACOES.salvar`, `exportarPNG` e `exportarWebP` passam por `confirmaForjar` (`js/mais.js`): se faltar
  algo (nome, arte, custo, ataque/vida, texto de magia/equipamento, elemento, região, forma evoluída e requisito do campeão, nome repetido),
  pergunta "Forjar a carta?" com a lista; "Forjar assim mesmo" segue. Sem faltas, segue direto. O salvamento automático não pergunta.
- `FORJA='1.2.1'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja 1.2.0
- **Comparar com as cartas do jogo** (`js/mais.js`, seção em Informações `#cmpOficiais`): lê `cartas/oficiais.json` (gerado pelo `build.py`
  do jogo a partir de `src/engine.js`; no app da Forja, do site) e mostra as 6 oficiais mais parecidas e a média de ataque/vida/palavras
  para o custo (forte/ok/fraca).
- **Modelos de texto**: botão "Modelos ▾" na barra de Habilidades (`D.MODELOS` em `js/dados.js`).
- **Impressão por coleção e cópias por carta**: "Coleção…" (agora abre sem marcadas) tem Verso e Imprimir por coleção; a folha lista as
  cartas com cópias de cada uma (`c.copias`, guardado na carta). **Verso por coleção**: imagem no IndexedDB `verso:<nome>` (só no aparelho).
- **Link da carta**: Exportação › "Gerar link" (`#carta=FC1.` + gzip do projeto, artes reduzidas a 900 px); abrir o link importa como cópia.
- "Enviar ao TCG" (cartas da Forja jogáveis na mesa de testes) foi feito e **retirado a pedido do dono**: o TCG não recebe cartas da Forja.
- `FORJA='1.2.0'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 16
- **Desempenho dos menus / Jogar**: os ícones animados do menu e do topo (`ic-respira`, `ic-balanca`, `ic-golpe`, `ic-pula`, `ic-gira`) eram
  animados direto no `<svg>` (com `filter: drop-shadow`): SVG não vai para o compositor, então o celular recalculava estilo e redesenhava
  a cada quadro em todas as telas do menu. Medido (CPU 4×, 1,6 s parado em Jogar): 579 ms de trabalho → 71 ms; com modo escolhido 906 → 183.
  Agora `iconA(k)` em `ui.js` põe o ícone num `<span class="ico-a">` e as animações são nele (mesmo movimento).
- **Cantos do painel do modo (Jogar)**: `.mc-canto` fica a −9 px, mas `.modo-palco` tinha `overflow:auto` e cortava os cantos (sobrava a
  faixa vermelha). A rolagem passou para `.palco-corpo` (o painel é flex em coluna, `overflow:visible`).
- **Corrente da Amalia** (`Fx.chains`): largura mudava a cada quadro (repintura com 2 `drop-shadow`). Agora caixa fixa com `overflow:hidden`
  e os elos (`.fx-chain>i`) deslizam com `transform`.
- `REVISAO=16`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja 1.1.2
- **Selecionar cartas na biblioteca** (pedido do dono, a caixinha era difícil de acertar): segurar a carta 450 ms marca (vibra); com alguma
  marcada, tocar na carta (arte/nome) marca/desmarca em vez de abrir; o botão Abrir continua abrindo. Marcada = borda e véu dourados
  (`.cartao.marcada`), caixinha 24 px, sem seleção de texto/menu ao segurar. "Marcar todas" atualiza o visual. Arquivos: `js/editor.js`
  (`montarBiblioteca`), `js/extras.js`, `css/forja.css`. `FORJA='1.1.2'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja 1.1.1
- **Cartas importadas sem imagem na biblioteca**: projeto/biblioteca .json não levam `miniatura` e só a última importada era salva com uma.
  Agora `importarProjeto` e a importação do Card Conjurer geram a miniatura; `miniatura()` espera `prontoParaExportar` (moldura/arte
  carregadas, antes saía sem arte); `c.minV = 2` marca as boas. Ao abrir a biblioteca, `refazerMiniaturas` refaz, uma por vez, as que faltam
  ou são antigas (enquanto a janela está aberta); cartão sem miniatura mostra um brilho de espera (`img.sem-min`). Planilha também espera.
- **Botão 3D falhava**: o 3D da prévia fica embaixo do "Fechar" da janela; o segundo toque/clique atrasado fechava na hora. `visao3d.js`
  ignora cliques nos primeiros 600 ms (`abertaEm`); fundo só fecha com toque fora da janela; `ACOES.ver3d.ocupado` evita abrir duas vezes.
- `FORJA='1.1.1'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 15
- **Conta salva mais**: `PREFS` em `ui.js` (tapete, tapeteinimigo, hide, fit, desempenho, token, notasvistas, conversas) + volumes (`almas:volsfx/
  volmusic`) e `almas:semfalas` vão em `prefs`/`prefsAt` no documento da conta; na mesclagem vale o `prefsAt` mais novo (conversas se juntam,
  até 100 por amigo). `store.set` dessas chaves marca `almas:prefsAt` e chama `Conta.touch()`. Ficam só no aparelho: partida salva, sala,
  replays recebidos (grandes) e não lidas.
- `REVISAO=15`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja 1.1.0
- `docs/criador/js/extras.js` (novo; usa `window.__forja`, agora com `imagemDa`, `prontoParaExportar`, `baixar`, `montarBiblioteca`, `novaCarta`...;
  evento `forja:pronta`):
  - **Coleções**: `c.colecoes` (array) na carta → vai para a nuvem junto. Biblioteca: filtro `#fColecao`, "Marcar todas", "Coleção…".
  - **Imprimir**: jsPDF (`js/jspdf.umd.min.js`, carregado só ao gerar) — A4/Carta, 63 × 88 mm (Magic), 3 × 3, marcas de corte, cópias, forma
    evoluída, verso (`verso.webp`) espelhado para duplex pela borda longa, opção de 2 mm entre cartas. JPEG 744 px (300 dpi).
  - **Planilha CSV** (`;` ou `,`, cabeçalho em qualquer ordem: nome, tipo, elemento, regiao, custo, ataque, vida, palavras, habilidades, frase,
    velocidade, colecao) + modelo para baixar.
  - **Histórico**: `salvar()` do editor guarda em `c.hist` uma versão (JSON sem miniatura) a cada 3 min de edição ou ao salvar à mão, até 15;
    janela "Histórico" (botão ao lado de Salvar) com prévia e Restaurar. Duplicar não copia o histórico.
- `FORJA = '1.1.0'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 14
- O dono confirmou que as piscadas dos menus acabaram. Restava: no 1º toque numa modalidade de Jogar, o FLIP dos cartões quase não aparecia
  (o celular demorava montando o palco; `animate()` já tinha "andado"). `jogarDesliza` usa `animaPronto` (começa a contar 2 quadros depois,
  parado na posição de saída até lá).
- `REVISAO=14`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 13
- **Ornamentos da Central de Novidades**: os cantos de filigrana (`--o-tl..--o-br`) e o filete estavam no fundo de `.central-box`, cobertos
  por `.pn-menu`/`.pn-corpo` (fundo próprio); só apareciam no 1º quadro ao abrir (antes do conteúdo ser desenhado) e sumiam. Agora vão num
  `.central-box::after` por cima do conteúdo (z 6, sem toque). Fim do `style.css`.
- `REVISAO=13`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 12
- O dono confirmou: depois da rev11 (parallax do giroscópio) só a aba **Decks** ainda piscava (mesmo com o celular parado na mesa).
  Vídeo: ao tocar num deck, capas e ícones de região de outros decks somem por um quadro. Causa: o `:active` (scale .94) e o `:hover`
  grudado do toque animam o `transform` do `.dtile`/`.dt-moldura`, criando camadas novas no mesmo instante em que o painel "Gerenciar deck"
  troca de conteúdo; o WebView mostrava o quadro antes de rasterizar. Correção sem mudar o visual: `will-change:transform` fixo nas cartas
  de deck (fim do `style.css`). Medido: com o painel aberto, trocar de deck não cria camada nova (66→66).
- APK do TCG: `WebSettings.setOffscreenPreRaster(true)` no `MainActivity.java` (rasteriza a tela toda com antecedência; menos quadros
  "meio desenhados" em animações).
- `REVISAO=12`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 11
- **Desfoque das janelas de volta** (pedido do dono): saiu o bloco da 0.2.2 rev1 que zerava `backdrop-filter` em tudo e escurecia os fundos;
  valem de novo os valores originais (`.overlay.tela` blur 4px etc.). `body.leve` continua sem desfoque.
- **Piscadas (hipótese principal agora)**: o parallax da arte do início (`#fundo .arte`) recebia cada leitura do giroscópio (dezenas/s, nunca
  para na mão) como variável CSS no `#fundo` + `transition .7s` reiniciada a cada leitura: os menus ficavam redesenhando/animando sem parar;
  o modo desempenho (que desliga isso) acabava com as piscadas. Agora `par` + `parLaco()` em `ui.js`: um rAF escreve só o `transform` da arte,
  para ao chegar, ignora variações < 0,015 (tremor) e não mexe com janela aberta. CSS da `.arte` sem variável nem transição.
  Também: o filtro de tremor do parallax da tela Jogar comparava escalas diferentes e nunca barrava nada (corrigido).
- `REVISAO=11`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 10
- **"Não usar" do Rüdiguer não respondia**: `.mesa .lado-acao` tem `isolation:isolate`, então o `z-index:3` dos botões ao lado do artefato
  (`.actions.orbecol .secs`, posicionados por cima da arena) só valia dentro da coluna; `.lanes` (z 1) ficava por cima e pegava o toque
  (`elementsFromPoint` confirmou). Fim do `style.css`: `.mesa .lado-acao{z-index:2}`. Testado: o toque chega e a pergunta some.
- `REVISAO=10`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 9: visual da revisão 5 de volta
- **O dono pediu tudo como era antes**: as revisões 6–8 trocaram o visual (moldura vermelha nas janelas, botões forjados em toda a interface,
  sem o fade das janelas, sem o parallax da arte do início no toque) e ele não gostou. `src/style.css` voltou a ser exatamente o da rev5
  (657c396) + um bloco curto no fim ("rev9"): bot escolhido aceso, brilho fixo do elemento nas cartas, `body.leve` com brilho fixo,
  `body.animando` (pausa enfeites durante o combate), `#zoom-solto`. Transições de `ui.js` iguais às da rev5 (fades de volta).
  **Não refazer** a moldura carmesim nas janelas nem o "estilo Jogar em tudo" sem o dono pedir.
- **Piscada de verdade** (vídeo do dono, quadro a quadro): no primeiro quadro da janela/painel novo, a animação de entrada (compositor)
  já rodava e o WebView mostrava a janela sem o fundo escuro (só texto e arte), porque o fundo ainda não estava rasterizado; com o modo
  desempenho (sem animação) o navegador esperava o desenho e não piscava. Correção: `animaPronto(el, quadros, opc)` em `ui.js` deixa o
  elemento parado no 1º quadro da animação por 2 frames e só então chama `animate` (mesma aparência, sem buraco).
- Ficam das rev7/8: workflows com novas tentativas, desempenho automático só com ≤ 3 GB, ler cartas no combate, `seguro()` no render,
  socorro do fim de combate sem cortar a vitória, `.entra` da arte removida no `animationend`.
- Carta da mão erguida sozinha após jogar magia: a rev1 trocou `:has(:focus-visible)` por `:focus-within` (o toque deixa foco). Agora
  `html.teclado` (Tab liga, qualquer toque desliga) é exigido para erguer pelo foco.
- `REVISAO=9`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 8
- **Piscadas (de novo)**: nos vídeos do dono, a "piscada" era a janela abrindo com fade de opacidade (quase invisível nos primeiros
  quadros). O dono notou que o modo desempenho (que desliga transições) acabava com elas. `transicoes()` agora só usa transform nas
  janelas, na central e no palco do Jogar (a translucidez fixa das janelas continua). `body.trocando` (≈420 ms) pausa as animações de
  `#fundo`/`.jg-fundo` durante cada troca. No celular, `#fundo .arte::before` sem a "respiração" (camada maior que a tela).
- **Arte do início recomeçando**: rev7 punha `animation:none` com janela aberta e a classe `.entra` (fade de 1,2 s) ficava na arte; ao
  voltar, a entrada tocava de novo. Agora `body.janela` só pausa e `.entra` sai no `animationend`.
- **Modo desempenho automático**: só com `navigator.deviceMemory <= 3` (pedido do dono). Tirado o "aprende sozinho" por quadros lentos e
  o critério de núcleos; `leveMedido` é apagado ao abrir.
- **Brilho do elemento**: `.mesa .unit` e `.mesa .hcard:not(.on) img` com brilho fixo suave em `var(--el)`; `body.leve .hcard.on::after`
  fica com opacidade fixa (antes sumia sem a pulsação).
- **Durante o combate** (`ui.playing`): toque na mão abre a mão (classe direto no DOM) e toque numa carta/unidade amplia numa camada à
  parte (`zoomSolto`, `#zoom-solto` fora do `#app`); ao fim da animação vira a carta ampliada normal. `carousel(g)` aceita o elemento.
- **Vitória**: o render depois do `paint` roda cada passo em `seguro()` (erro isolado não derruba o render); o socorro do fim de combate
  não chama mais `Fx.reset()` nem desenha o resultado antes da cena (antes cortava a alma estilhaçando e mostrava o estandarte cedo).
- `body.animando` durante a animação pausa os enfeites infinitos da mesa (lista explícita no fim do `style.css`).
- `REVISAO=8`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 7 + Forja 1.0.5
- **Piscadas (TCG)**: no vídeo do dono (celular deitado), por um quadro a janela (Novidades, Meus decks) sumia mostrando o que estava atrás:
  falta de memória de vídeo. Com a Central aberta havia 73 camadas / 62 MP (a 2,6×). Agora `body.janela` vale também fora da partida
  (`render()` em `ui.js`, logo depois do `paint`): qualquer `.overlay` que não seja zoom para as animações de `#fundo`, `main.lor` e
  `#notificacoes` (`animation:none; will-change:auto`, fim do `style.css`). Também: `.overlay .novidade` parado (o pontinho animado
  fazia o texto rolável virar camada de 14 MP) e `.overlay.central-tela{overflow:hidden}`. Medido: 21 camadas / 45 MP.
- **Dificuldade do bot**: `.jogar .modo-palco .nivel.on` aceso (moldura de ouro clara, recheio carmesim vivo, selo "Escolhido" no
  `b::after`); as outras apagadas (opacidade .6). Antes a escolhida ficava mais escura que as outras (o botão forjado cobria o `.on`).
- **APK falhou na rev6**: Maven Central respondeu 429 (Too Many Requests). `aplicativos.yml` agora com `cache: gradle` e até 4 tentativas
  do `gradlew` (espera 45/90/135 s); `forja.yml` também tenta de novo.
- **Forja 1.0.5**: abertura com martelo batendo numa carta sobre a bigorna (SVG em `index.html`, CSS `.ab-*` no fim do `forja.css`; só
  transform/opacity), faíscas e brilho no golpe. Enquanto a abertura está na frente nada rola nem recebe toque/tecla (`js/travar.js`:
  `ForjaTrava`, bloqueio de `touchmove`/`wheel`/`keydown`; `#abertura{touch-action:none}`). Abas (`.abas`) com `overflow-y:hidden` (rolavam
  1 px na vertical e prendiam o dedo). Barra de rolagem: no aplicativo Android a nativa foi desligada (`MainActivity.java`); no celular, um fio
  de ouro próprio aparece só enquanto rola (`js/rolagem.js`, `#rolagem`). No PC fica a barra dourada de antes.
- `REVISAO=7`, `FORJA = '1.0.5'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 6 + Forja 1.0.4
- **Piscar em várias telas (TCG)**: camadas de vídeo demais (≈13× a área da tela no celular de alta densidade). `#fundo`: a vinheta foi para
  o próprio `.arte::before` (uma camada a menos de tela inteira), `.brilho` menor e sem `mix-blend-mode`, `.arte` sem `translate3d` no toque;
  `.jg-fundo` sem o `::after` de vinheta (foi para o fundo) e névoa mais baixa. Medido (CPU sem GPU, DPR 2,6): Decks 31,4→23,9 MP de camadas.
- **Estilo da tela Jogar em toda a interface** (fim do `style.css`): botões genéricos (`.main`, sem classe, `.grow`, `.perigo`) em `main.lor` e
  janelas viram "forjados" em 3 camadas com o mesmo chanfro (ouro, filete escuro, carmesim/ouro) — o traçado não é mais cortado como
  com `clip-path` + `box-shadow`; janelas (`.moldurado/.moldurada/.painel-ornado` e `.overlay.tela`) com moldura carmesim e fios de ouro;
  campos e chips no mesmo estilo. Só fora da partida (`body:not(.jogo)`).
- **Forja 1.0.4**: sem barras de rolagem no celular (e sem o quadradinho branco da junção); "X" das palavras-chave centralizado; página de
  trás travada com qualquer janela aberta (`js/travar.js`, classe `html.travado`); tela cheia com botão "Sair" (e Esc / voltar do Android).
- `REVISAO=6`, `FORJA = '1.0.4'`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 5: tela Jogar sem piscar e mais leve
- **Piscar ao trocar Decks/Jogar**: o `.jg-fundo` (position:fixed) ficava dentro do painel que desliza com `transform` na troca de aba;
  durante a animação ele virava um retângulo preso ao painel e a arte da tela inicial aparecia em volta. Agora é montado em `shell()`,
  no **fim** do `<main>` (no começo mudaria a posição de todos os filhos e o patch do DOM remontaria a tela).
- **Lentidão**: o fundo do campeão (`#fundo`: 24 partículas + assinatura animada) seguia animando coberto pela tela Jogar → `#fundo.coberto`
  com `display:none`. Brasas 18→10, névoa 3→2, sem a "respiração" da arte, cartões sem `border-radius`/`isolation` (recorte de camadas).
  Medido com CPU 4×: recálculo de estilo 0,54 s→0,28 s por 5 s parada; elementos por quadro 52→15.
- **Giroscópio**: antes gravava variáveis CSS no `.jogar` a cada leitura (recalculava a tela inteira) e brigava com uma transição de 0,35 s.
  Agora um rAF aproxima o alvo e escreve só o `transform` das 3 imagens; a inclinação conta a partir de uma média lenta (como a pessoa
  segura) e usa `screen.orientation.angle` para os eixos com a tela deitada. `REVISAO=5`. `node test.js` ok.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · TCG 0.2.2 revisão 4 + Forja 1.0.3
- **Logo do TCG**: as duas cartas em leque atrás do olho mostram o verso real das cartas (imagem do dono, `assets/marca/verso-carta.png`,
  sem a borda preta). Desenho atualizado em `assets/marca/icone-tcg-desenho.js`; ícones regerados. `REVISAO=4`.
- **Forja: carta impressa em 3D** (`docs/criador/js/visao3d.js`, botão "3D" ao lado do PNG, estilos `.v3d-*` em `forja.css`): frente desenhada
  (cantos arredondados, 900×1260), verso real (`docs/criador/verso.webp`), espessura de papelão em camadas, brilho de laminação que acompanha
  o ângulo, sombra; arrastar gira com inércia, toque duplo/"Virar" vira, balança sozinha; campeões trocam Base/Evoluída. rAF só com a janela aberta.
- `FORJA = '1.0.3'`. Novidade da Forja na central do jogo menciona o 3D.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja de Cartas 1.0.2: abertura e logo inspirada na original
- **"Procurando atualizações..."** (`docs/criador/js/abertura.js`, `#abertura` no `index.html`, estilos `.ab-*` no fim de `forja.css`):
  logotipo, anel girando e o status. Aplicativos: versão maior no site → "Baixar atualização" (.apk/.exe) ou "Continuar". Site: se o
  `<meta name="forja-build">` da página difere do `versao.json`, recarrega uma vez (cache velho). Sem internet, segue sozinho.
  `forja/montar.py` grava o mesmo build nos dois (o hash ignora o próprio meta e o versao.json). A verificação antiga saiu de `aplicativo.js`.
- **Logo refeita, inspirada na original** (pedido do dono): o olho de dragão da marca em tons de brasa com aro de ouro, dois martelos cruzados,
  bigorna e a faixa "FORJA" (mesma família da faixa "TCG"). Desenho em `forja/logo-forja-desenho.js`; `logo-forja.svg` (a do medalhão) saiu.
- `FORJA = '1.0.2'`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 3: logo nova do TCG
- Ícone novo (pedido do dono, para diferenciar da Ficha/APP, que usa o olho de dragão redondo): o olho numa carta com moldura de ouro e
  losango de mana, duas cartas vermelhas em leque atrás e a faixa "TCG". `build.py` (`app_icon`) passou a usar `assets/marca/icone-tcg.png`
  (desenho em `assets/marca/icone-tcg-desenho.js`); `app/recursos.py` regerou os ícones do Android e do Windows. `REVISAO=3`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja de Cartas 1.0.1: logo própria
- Logo nova da Forja (pedido do dono): medalhão carmesim com aro de ouro, carta sobre a bigorna, martelo batendo e faíscas.
  Fonte em `forja/logo-forja.svg`; imagens `docs/criador/logo-forja.png` (512) e `docs/criador/icone-192.png` (aba do navegador e cabeçalho).
  `forja/recursos.py` gera os ícones do Android/Windows a partir dela. A Forja não usa mais `../icon-192.png`.
- `FORJA = '1.0.1'` em `forja/montar.py`, para os aplicativos já instalados oferecerem a atualização com o ícone novo.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja de Cartas 1.0.0 como aplicativo (Android e Windows)
- `forja/montar.py` copia `docs/criador` para `forja/site` (ignorado) com as fontes e o ícone de `docs/` (a página usa `../fontes`, `../icon-192.png`)
  e grava `docs/criador/versao.json` ({numero, build, apk, exe}). **Suba `FORJA` em `montar.py` a cada mudança publicada** da Forja para os
  aplicativos avisarem da versão nova.
- `forja/android`: Capacitor 8, `com.almasimpuras.forja`, webDir `../site`, plugins Filesystem e Share; chave `forja/android/assinatura-forja.keystore`
  (senha `almasimpuras`, alias `forja`; segredos `FORJA_KEYSTORE_*` têm prioridade). `forja/windows`: Electron 45 servindo `app://forja/`.
  Ícone: o do jogo com selo de bigorna (`forja/recursos.py`).
- `docs/criador/js/aplicativo.js` (só age dentro dos aplicativos): salvar no Android = Documentos/Forja de Cartas + janela de compartilhar;
  aviso de versão nova; voltar do Android fecha o diálogo aberto. `editor.js`: `baixar()` passa por `ForjaApp.salvar`; sem botão Google nos apps.
- `.github/workflows/forja.yml`: monta .apk e .exe (instalador + portátil) e publica a release `forja-v<versão>` com `make_latest: false`
  (a "mais recente" continua sendo a do jogo, usada pelos links de download do jogo).
- Testado aqui: a Forja abre no Electron (Linux) com fontes, ícone e modo aplicativo. Não testado: o .apk no celular (exportar/compartilhar).

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 2
- **Tela Jogar refeita** (`jogarView`, `modoCard`, `brasao`, `RUNAS_SVG` em `src/ui.js`; bloco "TELA JOGAR" no fim de `src/style.css`):
  estandartes com moldura no vermelho clássico e ouro (pedido do dono: vermelho em vez do ferro prateado), arte por modo
  (Mesmo aparelho = rudiguer, Contra um jogador = amalia, Contra o bot = gorrion; recortes com os rostos à vista), brasões SVG,
  runas desenhadas (sem fonte) que acendem no hover e no modo escolhido, parallax (mouse; inclinação no celular), névoa e brasas
  (só transform/opacity, somem no modo desempenho), sons `metal`/`metalpasso` sintetizados em `fx.js`.
  Escolher o modo: FLIP dos cartões para a coluna (`jogarFlip`/`jogarDesliza`) e painel `.modo-palco` com a preparação;
  botão "‹ Modalidades" (`modevolta`). O modo não desmarca mais ao tocar de novo e nada é apagado ao trocar.
- **Decks/abas**: a transição entre abas anima só `transform` (antes opacidade de painéis cheios de artes: vermelho transparente e lento).
- **Partida**: música fora do Web Audio (`tap()` desligado; `latencyHint: 'playback'`). Sem `filter` animado em pousar/entrar/estilhaços,
  mas com o mesmo visual (o dono pediu para não perder qualidade): sombra no chão `sombraPouso`, cores dos estilhaços por camadas
  `tinge()` (opacidade + mix-blend, peças com `isolation`), Percepção com véu `mix-blend-mode:saturation` em vez de filtro na tela inteira.
  Brilhos pulsantes continuam pelas camadas `::after` que já existiam. A descrição do bot conta as dificuldades de `Bot.LEVELS` (6).
  Rastro com CPU 4×: o recálculo de estilos continua sendo o maior custo (animações sem fim da mesa); próximo passo, se ainda pesar, é
  reduzir as animações contínuas da mesa (gemas de mana, orbe, essência).
- `node test.js` ok. Celular em pé mostra o aviso de girar (o jogo é deitado), por isso o layout em pé da tela Jogar é só reserva.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 revisão 1
- **Carta ampliada** (`src/ui.js`, clique em `.overlay.zoomtela`): fecha ao tocar em qualquer lugar fora da carta da frente, inclusive na
  área do carrossel das relacionadas; tocar numa relacionada a traz para a frente (`slideTo`). Saíram os botões Adicionar/Tirar uma do zoom
  na montagem (arrastar já faz isso).
- **Maya**: o zoom (campo e mão) mostra "Cartas compradas: x/10".
- **Ficha de ataque** (`src/fx.js`): desenho dark fantasy novo em `tokenIcon` (espinhos, filigrana, espadas serrilhadas; ids dos gradientes
  por tipo, antes repetidos). `flyToken` cria a moeda 3D (`moeda`: duas faces + 7 camadas de borda, sombra, anel ao pousar) já parada no
  lugar antigo enquanto espera as cenas do centro; antes ela ficava invisível (opacidade 0) e a ficha "sumia". Pousa no centro do ícone real.
- **Desempenho no celular** (medido com CPU 4× mais lenta: o recálculo de estilos era a maior parte do tempo):
  sem `backdrop-filter` em lugar nenhum (fundo sólido no lugar); `body.janela` pausa as animações sem fim da mesa com uma janela aberta;
  os 7 seletores `:has()` viraram classes montadas no HTML (`tem-on`, `com-plano`, `com-ganho`, `html.jogo`, `:focus-within`);
  `orb` sem `filter`; modo desempenho automático mede os quadros na partida e liga sozinho se o aparelho ficar lento
  (`store leveMedido`). Não voltar a usar `backdrop-filter` nem `:has()` na mesa.
- **Ícones do início** com animações leves (só transform), valem também no modo desempenho.
- `node test.js` ok (95 + 2000). Notas: "Correções (revisão 1)" na 0.2.2. `REVISAO=1`.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Alpha 0.2.2 "Laços de Alma"
- Todas as cartas do jogo trocadas pelas da moldura nova (pacote da Forja), incluindo Frederick **1/5** (balanceamento publicado).
  `assets.py` e `termos.py` adaptados à moldura nova (recorte da arte e caixa/OCR do texto escuro); `termos.js` regerado (141 marcações).
- Mensagens entre amigos, caixa de saída e caixa de entrada no Firebase; avisos de mensagem, replay, pedido e aceite de amizade (no jogo e
  do sistema); aba Replays no perfil (5 últimas), enviar replay a amigo, recebidos. Teste com dois navegadores e PeerJS falso (roteador no script).
- Lembretes a cada 8 h com frase de campeão (`src/lembretes.js`, plugin `@capacitor/local-notifications` no app Android).
- Forja: conta/nuvem (`docs/criador/js/nuvem.js`) e notícia da Forja com link na central (Novidades).
- Regras novas do Firestore (CONTA.md, seção 0.2.2) **publicadas pelo dono em 2026-12-13**: caixa de entrada dos amigos e nuvem da Forja liberadas.
  Não testado aqui: login real (sem acesso ao Firebase), notificações agendadas no Android (só no aparelho).

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Frederick 1/5 (NÃO publicado) + moldura de magia de campeão
- Frederick Conrad: 1/4 → **1/5** (pedido do dono) em `src/engine.js` e no teste de stats (`test.js`); `node test.js` ok (95).
  **Ainda não publicado**: `docs/` não foi remontado e a imagem do jogo (`assets/cartas/frederick.jpg`) ainda mostra 4.
  Na próxima publicação: subir a versão, nota de balanceamento e trocar a imagem (a nova está no pacote da Forja).
- Forja: variante de moldura `magiacampeao` (magia de campeão: caixa da magia + ouro e coroa do campeão), 9 elementos,
  gerada por `node criador/gerar_molduras.js <pasta> magiacampeao`; opção "Magia de campeão" (`dados.magiaCampeao`) e galeria. Publicada.
- Pacote das cartas para o dono refeito: artes originais enviadas por ele (alfred — ornamento da capa removido —, arthon, timur,
  timur_up, helena, isabel — sem as faixas de cinema —, ava, amanda, frederick, filipe) e rostos enquadrados abaixo da faixa do nome
  também em marcus, rudiguer, rudiguer_up; poção de mana centralizada; 7 magias de campeão na moldura dourada.

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Forja: prioridade dos rostos
- Pedido do dono: "Priorize sempre mostrar os rostos na arte". A faixa do nome cobre os ~90 px de cima da janela da arte
  (a do Angular ficava acima). Forja: `arte.rosto` (fração da imagem), botões "Marcar rosto" (clique na prévia) e "Ajustar ao rosto"
  (`AIRender.ajustarAoRosto`: cobre a janela e põe o rosto na parte livre `AIDados.LIVRE` = y 214–1078), detecção automática
  ao importar quando o navegador tem `FaceDetector`, círculo do rosto na aba Arte e aviso quando o rosto fica sob a faixa/cortado.
- Conversão das cartas refeita: com arte original alinhada (SIFT), o que a carta antiga mostrava fica inteiro abaixo da faixa do nome
  (dante, faelin, helena, maya, maya_up, percepcao, timur_up, espadas, fissura, lobo, magma, rudiguer, amalia, amalia_up, baldric_up,
  cleiton, lancas, marko, pocao, sold_fordoho, templarios). Sem original com margem, rosto ainda sob a faixa: alfred, arthon, amanda,
  ava, isabel, frederick, timur (pedir as artes originais ao dono).

## 2026-12-13 · Claude (conta Pro) · direto no `main` · Cartas atuais na moldura nova (Forja)
- As 64 imagens de carta atuais (56 projetos: campeões com as duas formas; Marko transfigurado à parte) foram refeitas na Forja.
  Textos transcritos das imagens (assets/cartas) com os códigos {bold}/{i}; números e tipos do motor; nomes das imagens (sem "nível 2").
  Arte: recorte interno da carta atual (1360 × 1000, sem a borda do Angular) ou a original de assets/arte quando o SIFT alinhou
  (amalia, amalia_up, baldric_up, cleiton, lancas, marko, pocao, sold_fordoho, templarios). Vínculos campeão ↔ magia preenchidos.
- Entregues ao dono: `cartas-almas-impuras.forja.json` (biblioteca para importar na Forja) e ZIP com as imagens WebP + dados.json.
  Os arquivos não estão no repositório (23 MB + 28 MB); o jogo continua usando as cartas antigas até o dono decidir trocar.
- Forja: nome dos arquivos exportados usa o ID da carta quando há (`magma-campeao`), e projetos no ZIP do lote não repetem nome.

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Alpha 0.2.1 revisão 2 (`REVISAO=2`)
- Fim de partida travado (vídeo do dono, online): se o redesenho final da reprodução falhasse, a saída de emergência punha só
  `gameOver()` em `#app` (sem mesa: fundo e estandarte fora da tela, sem botões). Agora: `Fx.table`/`almaFere`/`fimDePartida`
  isolados em try/catch, emergência = `board() + gameOver()` e novo `render()` 400 ms depois; o erro fica em
  `localStorage['almas:ultimoErro']` (onde, mensagem, pilha, build) para diagnosticar. A causa exata não foi reproduzida aqui (só online).
- Carta ampliada abrindo sozinha (Rüdiguer, Maya): o "segurar para ampliar" (480 ms) só era cancelado por eventos dentro de `#app`;
  o arrasto para atacar solta fora (fantasma no body) e a carta abria. Ouvintes passaram para `window`; não amplia durante reprodução.
- Brilho da ficha de ataque centrado no encaixe novo (`--tk` .47 e `translate:-50% -50%`).

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Forja: caixa de texto maior
- Pedido do dono (texto difícil de ler no celular): janela da arte de 1220 para 1000 px de altura; caixa de texto sobe 220 px
  (criatura/campeão 545 → 765, magia 650 → 870). Texto começa em 64 px (era 58) e encolhe até 38 (era 30).
  `molduras/molde.html`, `docs/criador/js/dados.js`, molduras regeneradas (`python3 criador/gerar_molduras.py`) e exemplos
  (`node molduras/molduras.js exemplos`). Projetos já salvos se ajustam sozinhos (a arte é relativa ao centro da janela).

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Forja de Cartas (Card Creator)
- Site novo e separado do jogo em `docs/criador/` (https://almasimpurasofc.github.io/Almas-Impuras-TCG/criador/): editor de cartas com
  as molduras do Almas Impuras (`molduras/molde.html`, 9 elementos × criatura/campeão/magia + espada, escudo e aro do brasão em
  camadas, 3000 × 4200), posicionamento automático, arte com arrastar/zoom/rotação/recorte, palavras-chave, códigos do Card Conjurer,
  camadas (reordenar, ocultar, travar, duplicar, grupos), desfazer/refazer, modos simples e avançado, campeão base/evoluída com
  comparação e magia vinculada, biblioteca no IndexedDB (salvamento automático, busca, filtros, duplicar, excluir, ZIP em lote),
  exportação PNG/WebP/JSON/dados para o jogo, importação e exportação do Card Conjurer.
- Magias começam sem espada e escudo; "Mostrar ataque e vida" liga/desliga em qualquer carta.
- `molduras/molde.html` ganhou a opção `parte` (sem mudar o desenho padrão). Workflow dos aplicativos ignora `docs/criador`.
- Testado (Playwright): criar campeão/magia, arte, exportar PNG/WebP, Card Conjurer ida e volta com o "Rüdiguer Beenfrost.json"
  (mesmas camadas e propriedades), projeto JSON reimportado em navegador limpo, biblioteca, ZIP, desfazer, celular 390 px.
- Pendente: abrir os arquivos exportados no site do Card Conjurer (daqui não há acesso a cardconjurer.com); fontes Quango/Amanda do
  Card Conjurer não existem aqui (usa Marcellus/Montserrat).

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Alpha 0.2.1 revisão 1 (`REVISAO=1`)
- Troca da Maya parecia comprar duas cartas: `maya()` (troca) puxava a carta nova e o quadro `compra` seguinte (gravado por `draw`)
  puxava de novo. Agora a troca só devolve e embaralha; puxa aqui só quando a troca é imposta ao oponente (`q !== f.p`).
- A cena de vitória/derrota começava por cima da evolução de campeão: `endScene` (`src/ui.js`) espera `Fx.emCena()` (cena mostrando
  ou na fila; limite de 15 s) antes de `Fx.victory`.
- Notas da 0.2.1 ganharam as duas correções.

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Alpha 0.2.1
- **Artefato do botão de ação**: coluna de bronze, anel de metal, runas de mana gravadas (disponível/consumida/vazia/recuperada com
  animação), reserva em espaço próprio com selo violeta, ficha de ataque num encaixe fixo (nada se move quando ela troca de lado).
  `recursos()`/`runas()` em `src/ui.js`, bloco "ARTEFATO DO BOTÃO DE AÇÃO (0.2.1)" em `src/style.css`. Só visual.
- **Almas**: uma cor só com brilho/sombra (pedido do dono, depois de ver as facetas), núcleo pulsando, rachaduras luminosas; dano com
  impacto/lascas/fios (`almaFere`), última Alma em 4 tempos (`victory`); sons novos `soul`/`almaFinal`.
- **Maya**: nível 1 corrigido para **2/2** (motor, teste e imagem `assets/cartas/maya.jpg` nova do dono). Fios que acompanham as cartas
  (`fioVivo`, `cartaVoa`, `embaralhaCanto`): compra, troca (volta ao baralho, embaralha no canto, fio rompe, compra outra), Percepção
  Divina. Evolução com sons japoneses sintetizados (koto, shakuhachi, shō, rin), rajada de folhas e revelação já como Imperatriz.
- **Correções**: ornamento piscando ao tocar nos botões das notas (cantos da `.central-box` sem tamanho); fundo da tela inicial piscando
  ao trocar de aba (`transicoes()` agora anima só o conteúdo do painel, a partir de .35).
- Notas 0.2.1 na central. Testado: `node test.js`, Playwright (artefato PC/celular com caixas idênticas antes/depois da troca da ficha,
  Alma, quebra, fios da Maya, evolução).
- Pendente/confirmar com o dono: os sons "japoneses" são sintetizados (a rede do ambiente não permite baixar bancos de sons); se ele
  quiser gravações reais, mandar os arquivos para `assets/sfx/`.

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Alpha 0.2.0
- **Maya Lazaya** (Kurogane) níveis 1 e 2 e **Percepção Divina** (magia de campeão): motor, bots, perguntas na tela, olho na carta revelada,
  barra de nível (x/10 compras), relacionadas, abertura (frases), tela inicial e 3 tapetes. Artes em `assets/arte/maya*.jpg` e `percepcao.jpg`
  (enviadas pelo dono); cartas em `assets/cartas/`. Região nova **Kurogane** (brasão em `src/icones.js` e `REGION_ICONS`).
- **Exceção temporária de região** só para a Maya (`REGIAO_LIVRE`), com aviso estilo Gwent na carta ampliada.
- **Escudo Pétreo**: imagem corrigida ("Escudo Pétreo", "criatura"); a lógica já era a da carta.
- **Animações**: evolução (escurece, folhas e brilhos girando, 10 cartas em órbita com fios, outono, Imperatriz), Percepção Divina (onda
  dourada, dessaturação, mão revelada com fios, fio rompido, carta volta ao baralho inimigo embaralhado, fio do baralho à mão), passivas
  (fio na compra + partícula de progresso, troca com fio rompido, olho na revelação); sons sino/cordas/fio.
- Notas da 0.2.0 na central (inclui também o que estava guardado: assinatura dos campeões, magia cancelada só arrastando, sem barras e sem
  destaque de toque, "Combina com" removido). `node test.js`: 95 ok (7 testes novos da Maya, inclusive 3 partidas bot × bot com ela).
- Testado no navegador: Percepção Divina, evolução, perguntas do nível 2, olho, montagem com a exceção e central. Multiplayer: só pelos
  testes do motor (`viewFor` esconde/mostra o certo e a pergunta vai ao jogador certo); não houve partida online de verdade (sem PeerJS aqui).
- Achado: na tela inicial (fora da partida), `Fx.reset()` a cada redesenho apaga cenas; por isso a cena de evolução só se testa em partida.

## 2026-12-12 · Claude (conta Pro) · publicado na 0.2.0 (antes ficou local, sem publicar)
Commit local no `main` da sessão, sem push. Ao publicar: subir `VERSAO` (ou `REVISAO`) no `build.py`, acrescentar a entrada em `src/notas.js` e dar push.
- **Assinatura dos campeões na tela inicial**: efeito próprio por campeão e nível (Timur escudo/relâmpagos, Baldric corvos/aura e penas,
  Amalia flechas/cúpula dourada, Marko correntes/elos partidos, Rüdiguer relógio rúnico com neve/areia, Cleiton magma/fendas de lava).
- **Sem barras de rolagem nativas** em todas as telas; **sem destaque azul de toque** e sem seleção acidental (campos e códigos continuam selecionáveis).
- **Magias**: cancelar só arrastando de volta à mão, em todas as etapas antes da confirmação; botões Cancelar e Retirar magia saíram do
  botão de ação (para magias); guia ao lado da magia (estilo LoR) com a instrução da etapa. Testado com mouse e toque (Playwright):
  escolhendo alvo, com 2 alvos escolhidos, antes do 1º alvo e posicionada (mana volta de 6 para 9).
- **Central**: faixa com a arte grande do campeão (a do Rüdiguer estava borrada: era o recorte de 300 px); painel opaco.
- **Cartas relacionadas**: tiradas as ligações "Combina com" (Espada↔Escudo, Escudo Rochoso→Amalia, Escudo Pétreo→Marko/Cleiton); só relações reais.
- Pendente/opção: Esc e Voltar do Android não cancelam a magia (o dono pediu cancelar "exclusivamente" arrastando).

## 2026-12-12 · Claude (conta Pro) · direto no `main` · Alpha 0.1.9
Pedido grande do dono (8 itens). Resumo técnico (detalhes no `CLAUDE.md`, seção "Recursos recentes"):
1. **Conta**: histórico, maestria, perfil, amigos (+ removidos) e código de amigo sincronizados (`SYNC`, `mesclaPerfil`, `mesclaAmigos`,
   `trocaCodigo`, mensagem `novocod`). `Conta.sync()` em `src/conta.js`. Testado com Firebase simulado em dois "aparelhos".
2. **UI**: transições (`transicoes()` em `src/ui.js`), retorno visual dos ícones/botões, Conta e Amigos redesenhados (`painel-ornado`).
3. **Mana**: losango ornamentado único (`losango()`), na montagem, curva, filtros e mão (aceso/apagado). Runas do botão de ação intactas (pedido do dono).
4. **Animações**: efeitos novos para paralisar, Barreira do Timur, obrigar a bloquear, desafio, Temporal emprestado, Victor e Frederick
   (motor grava `effect`; `marca()` em `src/fx.js`); cura do Dante menor (feixe só no alvo); evolução não pode ser pulada (cenas `fixa`)
   e o relógio online pausa durante ela.
5. **Magia**: arrastar de volta à mão cancela a magia que ainda escolhe alvos (antes só o Desfazer); selo de seta nas que podem voltar.
6. **Áudio**: música não abaixa mais na vitória/derrota.
7. **Central de novidades**: `src/notas.js` (dados) + `notasView()` (estilo das notas do LoR; a página do LoR não abriu daqui, a rede
   bloqueia playruneterra.com, então segui o modelo conhecido delas). Abre sozinha na versão nova; botão "Novidades" no Início.
- `VERSAO` 0.1.9, `REVISAO` 0. `node test.js` ok (87 testes, 2000 partidas). Playwright: central, Conta, Amigos, montagem, partida
  contra o bot (losangos e efeitos), cena de evolução, celular 844×390.
- Pendências: login real não testado (sem acesso ao Firebase daqui); dois aparelhos abertos ao mesmo tempo na mesma conta disputam o
  código de amigo (só um escuta por vez). Eventos e "Em breve" estão vazios (mostram aviso) até o dono ter conteúdo.
  A novidade "A ficha do RPG ganhou um aplicativo" aponta para o APP; o dono pode tirar em `src/notas.js`.

## 2026-12-12 · Claude (conta Pro) · direto no `main` · revisão 5
- `src/conta.js`: a gravação na nuvem agora usa `{merge:true}`. O APP da Ficha (0.2.0) usa a mesma conta Firebase e guarda o campo `ficha`
  no mesmo documento `users/{uid}`; sem o merge, cada salvamento do TCG apagava as fichas da nuvem.
- `REVISAO` 4 → 5 no `build.py` (os apps instalados oferecem a atualização). `node test.js` ok (87 testes, 2000 partidas).

## 2026-12-12 · Claude (conta Pro) · branch `claude/fervent-maxwell-m8e15q`
- Criado este arquivo e a seção "Registro entre contas" no `CLAUDE.md`.
- Nenhuma mudança no jogo. Li o `CLAUDE.md`, o motor (`src/engine.js`), as cartas e as telas
  (início, Jogar › Bot, mesa) para me situar. Versão atual: Alpha 0.1.8, revisão 4.
