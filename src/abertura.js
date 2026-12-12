/* Almas Impuras - abertura do jogo (só visual), como no Legends of Runeterra:
   1. o logotipo sobre fundo preto;
   2. a arte de um campeão ao fundo, um painel com a região, o nome, o custo de mana e a frase da carta,
      e "Verificando atualizações..." com a versão embaixo.
   Também descobre se o jogo roda como aplicativo (Android/Windows) e cuida do botão Voltar do Android. */
(function (root) {
  'use strict';
  const C = root.Engine.CARDS;
  const SITE = 'https://almasimpurasofc.github.io/Almas-Impuras-TCG/';
  const DOWNLOAD = 'https://github.com/almasimpurasofc/Almas-Impuras-TCG/releases/latest';

  /* onde o jogo está rodando */
  const cap = root.Capacitor;
  const android = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const windows = !!root.almasApp;
  root.APP = { nativo: android || windows, android, windows, plataforma: android ? 'Android' : windows ? 'Windows' : 'Navegador' };
  document.documentElement.classList.toggle('app-nativo', root.APP.nativo);

  /* ícones das regiões (desenhos próprios, 24x24) */
  const REGION_ICONS = {
    Valandur: 'M4 22V10L2.5 8.5V3h3v2h2.5V3h3v2h2V3h3v2H19V3h3v5.5L20 10v12h-6v-5a2 2 0 0 0-4 0v5H4Z',
    Crimson: 'M3 19 1.5 7l5.5 4.5L12 3l5 8.5L22.5 7 21 19H3Zm0 1.6h18V23H3v-2.4Z',
    Panko: 'M12 1.5 3.5 4.7v6.4c0 5.3 3.6 9.9 8.5 11.4 4.9-1.5 8.5-6.1 8.5-11.4V4.7L12 1.5Zm0 4 1.6 4.4h4.6l-3.7 2.8 1.4 4.5L12 14.4l-3.9 2.8 1.4-4.5-3.7-2.8h4.6L12 5.5Z',
    Fordoho: 'M14 1 4 13.5h6.2L8.6 23 20 9.6h-6.4L14 1Z',
    'Artemísia': 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10ZM11 0h2v5h-2V0Zm0 19h2v5h-2v-5ZM0 11h5v2H0v-2Zm19 0h5v2h-5v-2ZM3.2 4.6l1.4-1.4 3.5 3.5-1.4 1.4-3.5-3.5Zm13.3 13.3 1.4-1.4 3.5 3.5-1.4 1.4-3.5-3.5ZM3.2 19.4l3.5-3.5 1.4 1.4-3.5 3.5-1.4-1.4ZM16.5 6.1 20 2.6l1.4 1.4-3.5 3.5-1.4-1.4Z',
    Garia: 'M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21Zm0 2.4a8.1 8.1 0 1 0 0 16.2 8.1 8.1 0 0 0 0-16.2ZM6.5 6.5h11v4.2h-11V6.5Zm4.3 4.2h2.4v8.8h-2.4v-8.8Z',
    Kurogane: 'M12 1.5c4.6 0 8 3 8 6.8 0 2.9-2.1 5.2-5 6l-.8-1.6c2.1-.7 3.6-2.4 3.6-4.4 0-2.8-2.6-5.1-5.8-5.1S6.2 5.5 6.2 8.3c0 2 1.5 3.7 3.6 4.4l-.8 1.6c-2.9-.8-5-3.1-5-6C4 4.5 7.4 1.5 12 1.5ZM11 7h2v6l2.4-2.2 1.2 1.3-3.6 3.3v5.8h2.5v1.8H8.5v-1.8H11v-5.8l-3.6-3.3 1.2-1.3L11 13Z',
    Neutro: 'M12 2 22 12 12 22 2 12 12 2Z'
  };
  const regionIcon = r => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${REGION_ICONS[r] || REGION_ICONS.Neutro}"/></svg>`;
  root.REGION_ICONS = REGION_ICONS;

  /* cartas com a frase impressa (o texto em itálico da carta), copiada como está na carta (sem frase: ''). 
     A arte de fundo é docs/arte/<id>.jpg: a dos campeões vem de assets/arte; a das outras
     cartas, o assets.py recorta da própria carta (ele lê os ids desta lista). */
  const FALAS = [
    ['timur', 'A coragem alimenta as guerras, mas é o medo que as faz nascer.'],
    ['timur_up', 'As guerras vem e vão, mas meus soldados são eternos.'],
    ['baldric', '‘Tá, tá, é uma promessa.’ Mais uma pra pilha... Droga Baldric.'],
    ['baldric_up', 'Matar você não é uma promessa, é uma profecia.'],
    ['amalia', 'O poder define quem merece governar.'],
    ['amalia_up', 'Não é o poder que nos torna dignos de governar, mas aquilo que somos capazes de proteger.'],
    ['marko', 'Diante de Clock, o Deus da Força, até os mais poderosos se curvam. Nada neste mundo será capaz de detê-lo!'],
    ['marko_up', 'Passei minha vida acreditando que existia para servir a um deus. Hoje, pela primeira vez, existo por mim mesmo!'],
    ['rudiguer', 'Um homem pode conquistar reinos e ainda assim encontrar sua maior riqueza em uma única vida.'],
    ['rudiguer_up', 'Já não temo a morte. Temo tudo aquilo que ela levará enquanto permaneço.'],
    ['cleiton', 'Não preciso de mil feitiços. Você me ensinou aquele de que precisava.'],
    ['cleiton_up', 'Mestre, finalmente compreendi o que você tentou me ensinar.'],
    ['maya', 'De que serve enxergar tão longe, se não percebo quem está ao meu lado?'],
    ['maya_up', 'De todos os futuros que imaginei, jamais pensei que caminharia sozinha.'],
    ['percepcao', 'O invisível jamais esteve oculto para mim.'],
    ['alfred', 'Esse chapéu... Ele me traz tantas lembranças, Vossa Alteza, cuide bem dele.'],
    ['amanda', 'Prometi minha vida como sua defensora. Não cairei sem lutar.'],
    ['arthon', 'Nós somos a alquimia do Criador, seres mutáveis em evolução.'],
    ['ava', 'A culpa não é sua Baldric, você não escolheu isso.'],
    ['carlos', 'A honra cavalheiresca é filha da arrogância e da tolice.'],
    ['corrente', 'Posso cair aqui, mas levarei ao menos um de vocês junto.'],
    ['escudo', 'O muro que protege, mesmo contra o próprio conhecimento.'],
    ['espada', 'A honra exige sacrifícios.'],
    ['espada_escudo', 'Minha espada honra os que tombam. Meu escudo ignora a morte.'],
    ['espadas', 'As armas que me acompanham e me protegem desde a infância. — Helena Crispin'],
    ['faelin', 'As palavras têm a leveza do vento e a força da tempestade.'],
    ['filipe', 'O lobo pode perder os dentes, porém sua natureza jamais.'],
    ['frederick', 'A minha vida, existe para proteger o meu reino e todos que estão nele.'],
    ['fusao', 'Eu cubro suas costas!'],
    ['gorrion', 'Homens! Estou aqui, se for para cairmos, que caiamos juntos!'],
    ['helena', 'Seus olhos não podem ver nada. Você não entende nada. O vazio dentro de mim... é tudo o que existe.'],
    ['isabel', 'Tenho pessoas que confiam em mim mais do que eu mesma, não as decepcionarei.'],
    ['lobo', 'Lobos comuns caçam por fome. Lobos atrozes caçam para lembrar à floresta quem manda.'],
    ['luxan', 'No mundo invertido, até a luz hesita. O reflexo sorri... Mas não é você quem está olhando.'],
    ['machado', 'Controlar a si mesmo é a verdadeira força. — Victor Reynard'],
    ['resiliencia', 'O silêncio é um amigo que nunca trai.'],
    ['sold_crimson', 'A defesa de Crimson é impenetrável, provaremos com nosso sangue!'],
    ['sold_panko', 'Somos movidos pela honra, só cairemos lutando!'],
    ['sold_valandur', 'Somos poucos... Mas somos Valandur!'],
    ['sold_fordoho', 'Levantem a cabeça, nós somos a maior potência do mundo!'],
    ['marcus', 'Abrirei caminho para vocês homens, mostrem a força de Fordoho!'],
    ['dante', 'As convicções são inimigas mais perigosas da verdade do que as mentiras.'],
    ['templarios', 'A luz que nos guiam é bem mais forte do que os olhos que nos cercam.'],
    ['escudo_petreo', ''],
    ['transfiguracao', 'SEU DEUS CHEGOU!'],
    ['remanejo', 'Enquanto houver tempo, haverá outra chance. — Rüdiguer Beenfrost'],
    ['magma', 'Não preciso de uma segunda chance para acertar. — Cleiton'],
    ['magma_campeao', 'Não preciso de uma segunda chance para acertar. — Cleiton'],
    ['barbaros_deserto', 'No deserto, não existe pertencer. Apenas resistir.'],
    ['victor', 'O verdadeiro homem mede a sua força quando se defronta com o obstáculo.']
  ].filter(([id]) => C[id]);
  const TIPO = { campeao: 'Campeão', criatura: 'Criatura', magia: 'Magia', equipamento: 'Equipamento' };
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  /* "Baldric Eldrac, o Cavaleiro do Tormento" -> nome grande e o título embaixo */
  const nome = id => { const [n, ...t] = C[id].name.replace(/ \(nível 2\)$/, '').split(', '); return [n, t.join(', ')]; };

  const LOGO_MS = 2600, MIN_MS = 6500, LIMITE_MS = 9000;
  let tela = null, fim = null;

  function montar() {
    const [id, fala] = FALAS[Math.floor(Math.random() * FALAS.length)];
    const c = C[id], up = /_up$/.test(id), [n, titulo] = nome(id);
    /* frase com autor ("... — Nome"): o autor vai numa linha própria, fora das aspas */
    const [frase, autor] = fala.split(' — ');
    tela = document.createElement('div');
    tela.id = 'abertura';
    tela.innerHTML = `
      <div class="ab-logo"><img src="${IMG_LOGO}" alt="Almas Impuras"></div>
      <div class="ab-carga" aria-hidden="true">
        <div class="ab-arte" style="--img:url(arte/${id}.jpg)"></div>
        <div class="ab-veu"></div>
        <figure class="ab-painel">
          <span class="ab-regiao">${regionIcon(c.region)}</span>
          <span class="ab-mana" title="Custo de mana"><svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 1 38 11.5v23L20 45 2 34.5v-23Z"/></svg><b>${c.cost}</b></span>
          <figcaption><small>${esc(c.region)} · ${TIPO[c.type] || 'Carta'}${up ? ' · Nível 2' : ''}</small><strong>${esc(n)}</strong>${titulo ? `<em>${esc(titulo)}</em>` : ''}</figcaption>
          ${frase ? `<blockquote><q>${esc(frase)}</q>${autor ? `<cite>— ${esc(autor)}</cite>` : ''}</blockquote>` : ''}
        </figure>
      </div>
      <div class="ab-rodape">
        <p class="ab-status" role="status" aria-live="polite"></p>
        <div class="ab-botoes"></div>
        <p class="ab-versao">Versão: ${esc(VERSAO.nome)} [${BUILD}] | ${root.APP.plataforma}</p>
      </div>`;
    document.body.appendChild(tela);
    /* a arte já começa a carregar durante o logotipo */
    const pre = new Image(); pre.src = `arte/${id}.jpg`;
    return new Promise(ok => {
      const pula = () => { clearTimeout(t); tela.removeEventListener('click', pula); ok(); };
      const t = setTimeout(pula, LOGO_MS);
      tela.addEventListener('click', pula);
    });
  }

  const status = (txt, pontos) => {
    const el = tela.querySelector('.ab-status');
    el.innerHTML = esc(txt) + (pontos ? '<i>.</i><i>.</i><i>.</i>' : '');
  };
  const botoes = html => { tela.querySelector('.ab-botoes').innerHTML = html; };

  /* versão publicada no site (o build.py gera versao.json) */
  function remota() {
    const ctl = root.AbortController ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), LIMITE_MS);
    const url = (root.APP.nativo || location.protocol === 'file:' ? SITE : '') + 'versao.json?t=' + Date.now();
    /* null = não deu para comparar (site sem o arquivo, servidor fora do ar): segue sem alarde.
       'offline' = o aparelho está sem internet de verdade. */
    return fetch(url, { cache: 'no-store', signal: ctl && ctl.signal })
      .then(r => r.ok ? r.json() : null).catch(() => navigator.onLine === false ? 'offline' : null).finally(() => clearTimeout(t));
  }

  function abrirLink(url) {
    if (root.almasApp) root.almasApp.abrir(url);
    else root.open(url, '_blank', 'noopener');
  }

  /* mostra a tela de carregamento e verifica; resolve quando o jogador pode seguir */
  function verificarAgora() {
    tela.classList.add('carregando');
    status('Verificando atualizações', true);
    botoes('');
    const t0 = Date.now();
    return remota().then(v => new Promise(ok => {
      const espera = Math.max(0, MIN_MS - (Date.now() - t0));
      setTimeout(() => {
        if (v === 'offline') { status('Sem internet: o jogo local e contra o bot funcionam normalmente'); setTimeout(ok, 2200); return; }
        if (!v || !v.build || v.build === BUILD) { status('Jogo atualizado'); setTimeout(ok, 1200); return; }
        if (!root.APP.nativo) {
          /* no site, versão diferente é página guardada em cache: recarrega uma vez */
          let tentou = false;
          try { tentou = sessionStorage.getItem('almas:recarregou') === v.build; sessionStorage.setItem('almas:recarregou', v.build); } catch (e) { tentou = true; }
          if (!tentou) { status('Atualizando', true); setTimeout(() => location.reload(), 600); return; }
          ok(); return;
        }
        status(`Nova versão disponível: ${v.nome}`);
        botoes(`<button type="button" class="main" data-ab="baixar">Baixar atualização</button><button type="button" data-ab="seguir">Jogar assim mesmo</button>
          <small>Para jogar online, os dois jogadores precisam estar na mesma versão.</small>`);
        tela.querySelector('.ab-botoes').onclick = ev => {
          const b = ev.target.closest('[data-ab]');
          if (!b) return;
          if (b.dataset.ab === 'baixar') abrirLink(root.APP.android && v.apk ? v.apk : root.APP.windows && v.exe ? v.exe : DOWNLOAD);
          else ok();
        };
      }, espera);
    }));
  }

  function sair() {
    tela.classList.add('saindo');
    setTimeout(() => { if (tela) tela.remove(); tela = null; }, 700);
  }

  function iniciar() {
    if (fim) return fim;
    fim = montar().then(verificarAgora).then(sair);
    return fim;
  }

  /* "Procurar atualizações" nas Opções: a mesma tela, sem o logotipo */
  function verificar() {
    if (tela) return;
    fim = null;
    montar().catch(() => {});
    verificarAgora().then(sair);
  }

  /* botão Voltar do Android: fecha o que estiver aberto; na tela inicial, o app vai para segundo plano */
  if (android && cap.Plugins && cap.Plugins.App) {
    cap.Plugins.App.addListener('backButton', () => {
      if (tela) return;
      if (!(root.UIBack && root.UIBack())) cap.Plugins.App.minimizeApp();
    });
  }

  /* a prévia do chat (dist/) não tem as artes nem rede: sem abertura */
  if (typeof MUSIC !== 'undefined' && MUSIC) iniciar();
  /* a tela do jogo espera a abertura acabar para mostrar "Fazendo login..." */
  root.Abertura = { verificar, regionIcon, falas: FALAS, pronta: () => fim || Promise.resolve() };
})(window);
