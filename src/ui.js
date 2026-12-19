(function () {
  'use strict';
  const E = window.Engine, C = E.CARDS;
  const app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /* o que vai para a conta (a cada mudança) e volta ao entrar em outro aparelho */
  const SYNC = ['lib', 'covers', 'hero', 'names', 'decks', 'botlevel', 'historico', 'maestria', 'perfil', 'amigos', 'amigosfora', 'amigocod', 'amigoemail'];
  /* preferências que também vão para a conta (o mais novo vence): tapete, desempenho, ajuste de tela, ficha de ataque, volumes, falas,
     notas já vistas e conversas com os amigos */
  const PREFS = ['tapete', 'tapeteinimigo', 'hide', 'fit', 'desempenho', 'token', 'notasvistas', 'conversas'];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('almas:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { if (v === null) localStorage.removeItem('almas:' + k); else localStorage.setItem('almas:' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem salvar */ }
      if (PREFS.includes(k)) try { localStorage.setItem('almas:prefsAt', String(Date.now())); } catch (e) { /* sem armazenamento */ }
      if ((SYNC.includes(k) || PREFS.includes(k)) && window.Conta) window.Conta.touch(); }
  };

  /* guarda o último erro (para diagnosticar travamentos relatados pelos jogadores) */
  function erroGuardado(onde, e) { try { console.error('[' + onde + ']', e); localStorage.setItem('almas:ultimoErro', JSON.stringify({ onde, msg: String(e && e.message || e), pilha: String(e && e.stack || '').slice(0, 1500), quando: new Date().toISOString(), build: typeof BUILD !== 'undefined' ? BUILD : '' })); } catch (x) { /* sem armazenamento */ } }
  /* cartas tiradas do jogo somem dos decks salvos */
  const semRemovidas = d => d && Object.fromEntries(Object.entries(d).filter(([id]) => E.CARDS[id]));
  /* a magia do Timur saiu da montagem: quem a tinha salva passa para o deck pronto atual */
  const validDeck = d => (d = semRemovidas(d)) && E.checkDeck(d).ok ? d : Object.assign({}, d && d.espada_escudo ? E.PRESETS[1].cards : E.DEFAULT_DECK);
  /* partida salva por uma versão antiga das cartas não é retomada */
  const savedGame = () => { const g = store.get('save', null); return g && g.state && g.state.v === 6 ? g : null; };
  let state = null;
  const online = window.Net && window.Net.available();
  const invited = (() => { try { return (new URLSearchParams(location.search).get('sala') || '').toUpperCase().slice(0, 5); } catch (e) { return ''; } })();
  const ui = {
    screen: 'home', viewer: 0, covered: false, zoom: null, rules: false, logOpen: false, quit: false,
    attackers: [], desafios: {}, blocker: null, blocks: {}, targeting: null, mull: [], seen: [0, 0], error: '',
    editing: 0, draft: null, draftName: '', libId: null, libOpen: null, delAsk: null,
    lib: store.get('lib', []).filter(x => x && x.cards && E.checkDeck(x.cards = semRemovidas(x.cards)).ok),
    names: store.get('names', ['Jogador 1', 'Jogador 2']),
    decks: store.get('decks', [null, null]).map(validDeck),
    hide: store.get('hide', true),
    bot: null, botTries: {}, botLevel: window.Bot.levelKey(store.get('botlevel', 'incomum')),
    tab: invited ? 'jogar' : 'inicio', mode: invited ? 'online' : null, deckSel: null, covers: store.get('covers', {}), coverFor: false,
    hero: store.get('hero', 'random'), heroRoll: Math.floor(Math.random() * 1e6), heroPick: false, contaOpen: false, ctEmail: '', ctPass: '',
    net: null, roomName: '', roomPass: '', rooms: null, roomsBusy: false, passes: {}, joinCode: invited, notice: '', copied: false,
    /* no aplicativo (Android/Windows) o som toca sem precisar de um toque: não há "Toque para entrar" */
    splash: !(window.APP && window.APP.nativo) && !(window.Fx.muted() && window.Fx.musicOff()), presets: null,
    login: window.Conta.configured() ? 'verificando' : null, loginDesde: 0,
    filters: { region: [], element: [], cost: [], type: [] }, showFilters: false, q: '', deckMsg: '', dealt: '',
    fit: store.get('fit', 'auto'), leve: store.get('desempenho', 'auto'),
    tapete: store.get('tapete', 'classico'), tapeteInimigo: store.get('tapeteinimigo', true), tapeteOpen: false, tapeteVer: null,
    musicOpen: false, playing: null, played: null, peek: false, peekKey: '', lastViewer: 0, shown: null
  };

  const sameDeck = (a, b) => E.deckable().every(id => (a[id] || 0) === (b[id] || 0));
  const deckName = d => (ui.lib.find(x => sameDeck(x.cards, d)) || E.PRESETS.find(p => sameDeck(p.cards, d)) || { name: 'Baralho personalizado' }).name;
  const hasEquip = (u, id) => (u.equip || []).includes(id);
  const elClass = id => id === 'fusao' ? 'el-fusao' : C[id].type === 'campeao' ? 'el-champ'
    : 'el-' + C[id].elements[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const img = (id, cls) => `<img class="${cls || ''}" src="${IMG_FULL[id]}" data-cid="${id}" alt="${esc(C[id].name)}, custo ${C[id].cost}">`;
  const btn = (act, label, extra) => `<button type="button" data-act="${act}" ${extra || ''}>${label}</button>`;
  /* o logotipo, com o olho do dragão aceso por cima */
  const logo = () => `<span class="marca"><img class="logo" src="${IMG_LOGO}" alt="Almas Impuras"><span class="olho" aria-hidden="true"></span></span>`;
  const ICONS = {
    gear: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM19 12l2-1-1-3-2.2.3-1.4-1.9.9-2-2.8-1.4L13 5h-2L9.5 3 6.7 4.4l.9 2-1.4 1.9L4 8l-1 3 2 1v1l-2 1 1 3 2.2-.3 1.4 1.9-.9 2 2.8 1.4L11 20h2l1.5 2 2.8-1.4-.9-2 1.4-1.9 2.2.3 1-3-2-1z',
    chat: 'M4 5h16v11H11l-5 4v-4H4zM8 10h8',
    bell: 'M12 3a6 6 0 00-6 6v4l-2 3h16l-2-3V9a6 6 0 00-6-6zm-2 15a2 2 0 004 0z',
    voltar: 'M15.6 4.4 8 12l7.6 7.6-1.6 1.6L4.8 12l9.2-9.2z',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
    open: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 016.8-1.2',
    copy: 'M8 8h11v12H8zM5 16V4h11',
    back: 'M15 5l-7 7 7 7',
    crown: 'M4 18h16M5 16l-1-9 5 4 3-6 3 6 5-4-1 9z',
    note: 'M9 18V6l10-2v12M9 18a3 3 0 11-2-2.8M19 16a3 3 0 11-2-2.8',
    inicio: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
    decks: 'M7 3h11a2 2 0 012 2v13M4 6h11a2 2 0 012 2v12a1 1 0 01-1 1H5a1 1 0 01-1-1z',
    jogar: 'M4 20L17 7M14 4l6 6M20 20L7 7M4 10l6-6M3 21l3-3M21 21l-3-3',
    hist: 'M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7M7 3a2 2 0 00-2 2v2h4M9 9h6M9 13h6M9 17h4M5 7v10a2 2 0 002 2',
    user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-7 8-7s8 3 8 7'
  };
  /* ícones cheios no estilo do grimório (os demais seguem no traço de ICONS) */
  const ICONF = {
    inicio: '<path d="M2.5 21.5V11h2.2V8.2h2V11h1.9V5.6L12 1.8l3.4 3.8V11h1.9V8.2h2V11h2.2v10.5h-7.2v-4.6a2.3 2.3 0 00-4.6 0v4.6z"/><path d="M11.2 6.2h1.6v2.6h-1.6zM4.7 13.5h1.6v2h-1.6zM17.7 13.5h1.6v2h-1.6z" fill="#1a0509"/><path d="M12 1.8V.5l2.6.9L12 2.3z"/>',
    decks: '<path d="M4.3 5.9l7.3-2.3 4.6 15-7.3 2.3z" opacity=".5"/><path d="M9.2 4.2h9.1a1.2 1.2 0 011.2 1.2v15.2a1.2 1.2 0 01-1.2 1.2H9.2A1.2 1.2 0 018 20.6V5.4a1.2 1.2 0 011.2-1.2z"/><path d="M9.6 5.8h8.3v14.4H9.6z" fill="#1a0509" fill-opacity=".55"/><path d="M13.75 8.6l3 4.4-3 4.4-3-4.4z"/><path d="M13.75 11l1.4 2-1.4 2-1.4-2z" fill="#1a0509"/>',
    jogar: '<path d="M2.5 2.5l4 .6 9.2 9.2-3.4 3.4-9.2-9.2zM21.5 2.5l-4 .6-9.2 9.2 3.4 3.4 9.2-9.2z"/><path d="M12.6 17.8l5.2-5.2 1.5 1.5-5.2 5.2zM11.4 17.8 6.2 12.6l-1.5 1.5 5.2 5.2z"/><path d="M16.7 18.6l1.9-1.9 2.6 2.6-1.9 1.9zM7.3 18.6l-1.9-1.9-2.6 2.6 1.9 1.9z"/>',
    note: '<path d="M7.3 2.5C5 5.7 5.2 10.6 8.4 13.9V17.5H6.5v3.6h11v-3.6h-1.9v-3.6c3.2-3.3 3.4-8.2 1.1-11.4l-2 1.1c1.4 2.4 1.3 5.6-.7 7.8V4.4h-4v6.9c-2-2.2-2.1-5.4-.7-7.8z"/><path d="M11 6v9M13 6v9" stroke="#1a0509" stroke-width=".9"/><path d="M8.4 17.5h7.2v1.2H8.4z" fill="#1a0509" fill-opacity=".6"/>',
    gear: '<path fill-rule="evenodd" d="M10.4 1.5h3.2l.5 2.6 1.9.8 2.2-1.5 2.3 2.3-1.5 2.2.8 1.9 2.6.5v3.2l-2.6.5-.8 1.9 1.5 2.2-2.3 2.3-2.2-1.5-1.9.8-.5 2.6h-3.2l-.5-2.6-1.9-.8-2.2 1.5-2.3-2.3 1.5-2.2-.8-1.9-2.6-.5v-3.2l2.6-.5.8-1.9-1.5-2.2 2.3-2.3 2.2 1.5 1.9-.8zM12 7.6a4.4 4.4 0 100 8.8 4.4 4.4 0 000-8.8z"/><path d="M12 9.6l2.1 2.4-2.1 2.4-2.1-2.4z"/>',
    olho: '<path d="M12 4.5C6.6 4.5 2.6 8.4 1 12c1.6 3.6 5.6 7.5 11 7.5s9.4-3.9 11-7.5c-1.6-3.6-5.6-7.5-11-7.5zm0 12.3a4.8 4.8 0 110-9.6 4.8 4.8 0 010 9.6z"/><circle cx="12" cy="12" r="2.6"/>',
    amigos: '<g opacity=".55"><circle cx="16.6" cy="7" r="3.4"/><path d="M11.4 13.6c1.3-1.4 3.1-2.2 5.2-2.2 3.9 0 6.9 2.9 6.9 6.8v1.3h-6.2c-.4-2.4-2.2-4.6-5.9-5.9z"/></g><circle cx="8.6" cy="8.2" r="4"/><path d="M.6 20.9c0-4.5 3.6-7.8 8-7.8s8 3.3 8 7.8v1.2H.6z"/><path d="M8.6 15.2l1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.3z" fill="#1a0509"/>',
    user: '<path d="M12 1.8c-4.4 0-7.2 3.3-7.2 7.6v6.3l2.2 3.4h10l2.2-3.4V9.4c0-4.3-2.8-7.6-7.2-7.6z"/><path d="M7.4 10.1h9.2v1.7H7.4zM11.15 11.8h1.7v5h-1.7z" fill="#1a0509"/><path d="M12 1.8c1.8-1.2 4.2-1.2 5.6.3-1.6 0-3 .5-4 1.6z"/><path d="M6 21.5h12v1.5H6z"/>',
    hist: '<path d="M2.5 4.6c3.3-1.2 6.4-1 9 1v15.2c-2.6-1.6-5.7-1.8-9-.6zM21.5 4.6c-3.3-1.2-6.4-1-9 1v15.2c2.6-1.6 5.7-1.8 9-.6z"/><path d="M4.5 8.2c1.9-.4 3.6-.3 5.1.4M4.5 11.2c1.9-.4 3.6-.3 5.1.4M4.5 14.2c1.9-.4 3.6-.3 5.1.4M19.5 8.2c-1.9-.4-3.6-.3-5.1.4M19.5 11.2c-1.9-.4-3.6-.3-5.1.4" stroke="#1a0509" stroke-width="1" fill="none" stroke-linecap="round"/>',
    chat: '<path d="M4 3.5h16a1.5 1.5 0 011.5 1.5v10a1.5 1.5 0 01-1.5 1.5h-8.2L6.5 20.8v-4.3H4A1.5 1.5 0 012.5 15V5A1.5 1.5 0 014 3.5z"/><path d="M6.5 8h11M6.5 11.5h7.5" stroke="#1a0509" stroke-width="1.4" stroke-linecap="round"/>',
    repetir: '<path d="M4 12.5V10a4 4 0 014-4h8.5V3.2L21 7.5l-4.5 4.3V9H8a1 1 0 00-1 1v2.5zM20 11.5V14a4 4 0 01-4 4H7.5v2.8L3 16.5l4.5-4.3V15H16a1 1 0 001-1v-2.5z"/>',
    anterior: '<path d="M4.5 4.5h2.4v15H4.5zM20 4.8v14.4l-6.4-7.2zM13.6 4.8v14.4L7.2 12z"/>',
    proxima: '<path d="M19.5 4.5h-2.4v15h2.4zM4 4.8v14.4l6.4-7.2zM10.4 4.8v14.4l6.4-7.2z"/>',
    tocar: '<path d="M7 3.8v16.4L20.5 12z"/>',
    compartilhar: '<path d="M17.5 2.5a3.3 3.3 0 11-3.1 4.4L8.9 9.8a3.4 3.4 0 010 4.4l5.5 2.9a3.3 3.3 0 11-.9 1.7L8 15.9a3.3 3.3 0 110-7.8l5.5-2.9a3.3 3.3 0 014-2.7z"/>',
    importar: '<path d="M11 2.5h2v10.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4 3.6 3.6z"/><path d="M3.5 15h2v4.5h13V15h2v6.5h-17z"/>',
    lixo: '<path d="M9 2.5h6l1 1.5h4.5v2.2h-17V4H8z"/><path d="M5 7.5h14l-1.2 14H6.2z"/><path d="M9 10v9M12 10v9M15 10v9" stroke="#1a0509" stroke-width="1.3"/>',
    capa: '<path d="M3.5 4h17a1 1 0 011 1v14a1 1 0 01-1 1h-17a1 1 0 01-1-1V5a1 1 0 011-1z"/><path d="M4.5 17.5l5-6 3.5 4 2.5-2.8 4 4.8z" fill="#1a0509"/><circle cx="16.5" cy="8.5" r="2" fill="#1a0509"/>',
    pausar: '<path d="M6 4h4.2v16H6zM13.8 4H18v16h-4.2z"/>'
  };
  const icon = k => ICONF[k] ? `<svg class="ico ico-f" viewBox="0 0 24 24" aria-hidden="true">${ICONF[k]}</svg>` : `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;

  const soundToggles = () => `${btn('sound', `Efeitos: ${window.Fx.muted() ? 'desligados' : 'ligados'}`, `aria-pressed="${!window.Fx.muted()}"`)}${
    window.Fx.hasMusic() ? btn('music', `Música: ${window.Fx.musicOff() ? 'desligada' : 'ligada'}`, `aria-pressed="${!window.Fx.musicOff()}"`) : ''}${btn('talk', `Diálogos: ${window.Talk.off() ? 'desligados' : 'ligados'}`, `aria-pressed="${!window.Talk.off()}"`)}`;
  let lastError = null;

  /* a carta ampliada continua aberta quando a vez passa ou algo acontece (só fecha tocando fora ou saindo da mesa) */
  /* ataque, desafios e bloqueios montados (só na tela) continuam depois de lançar uma magia, responder
     ou desistir dela: só saem quando o ataque/bloqueio é confirmado, a rodada acaba ou a unidade sai do campo */
  const palcoDe = () => ({ round: state && state.round, attackers: ui.attackers, desafios: ui.desafios, blocks: ui.blocks, pick: ui.pick });
  function limpaDepois(action, antes) {
    const fica = state && antes && state.phase === 'play' && state.round === antes.round && !['attack', 'block', 'mulligan'].includes(action && action.type);
    clearSelection();
    if (fica) poePalco(antes);
  }
  function poePalco(p) {
    const meu = new Set(state.players[ui.viewer].board.map(u => u.uid)), dele = new Set(state.players[1 - ui.viewer].board.map(u => u.uid));
    if (!state.combat) {
      ui.attackers = (p.attackers || []).filter(uid => meu.has(uid));
      ui.pick = (p.pick || []).filter(uid => meu.has(uid) && !ui.attackers.includes(uid));
      ui.desafios = {};
      for (const [k, v] of Object.entries(p.desafios || {})) if (ui.attackers.includes(+k) && dele.has(v)) ui.desafios[k] = v;
    } else if (state.combat.attacker !== ui.viewer && !state.combat.lanes.some(l => l.b || l.blocked)) {
      ui.blocks = {};
      for (const [i, uid] of Object.entries(p.blocks || {})) { const l = state.combat.lanes[i]; if (l && meu.has(uid) && E.findUnit(state, l.a)) ui.blocks[i] = uid; }
    }
  }
  /* desafiados (Marko) e obrigados a bloquear (Carlos): já ficam na frente do atacante antes de o bloqueio ser confirmado */
  const forcadosVisiveis = () => state && state.combat && !state.combat.lanes.some(l => l.b || l.blocked) ? E.forcedBlocks(state) : {};
  function clearSelection() { ui.pick = []; ui.attackers = []; ui.desafios = {}; ui.blocker = null; ui.blocks = {}; ui.targeting = null; ui.askPick = null; ui.mull = []; ui.error = ''; if (!state || ui.screen !== 'game') ui.zoom = null; }

  /* lugar fixo de quem joga: online ou contra o bot; null quando dois dividem o aparelho */
  const solo = () => ui.net ? ui.net.me : ui.bot ? 0 : null;
  function save() { if (ui.tut) return; if (state && !ui.net && !ui.replayV) store.set('save', state.phase === 'over' ? null : { state, seen: ui.seen, bot: ui.bot ? { level: ui.bot.level } : null, rec: ui.rec || null }); }

  function syncViewer() {
    if (solo() !== null) { ui.viewer = solo(); ui.covered = false; return; }
    const actor = E.whoActs(state);
    if (actor === null) { ui.covered = false; return; }
    if (actor !== ui.viewer) {
      ui.palcos = ui.palcos || {}; ui.palcos[ui.viewer] = palcoDe();
      clearSelection(); ui.viewer = actor; ui.covered = ui.hide;
      const p = ui.palcos[actor];
      if (p && p.round === state.round && state.phase === 'play') poePalco(p);
    }
  }

  const myTurn = () => !ui.playing && !ui.replayV && !(ui.net && ui.net.espectador) && (ui.bot ? !!state && E.whoActs(state) === 0 : !ui.net || (state && (state.phase === 'mulligan' && !state.prompt ? !state.players[ui.net.me].mulliganDone : E.whoActs(state) === ui.net.me) && ui.net.status === 'on' && !ui.net.waiting));

  function send(action) {
    if (ui.replayV) return;
    if (ui.net) { sendOnline(action); return; }
    action.player = E.whoActs(state);
    if (ui.tut && action.player === 0) { const barra = tutBarra(action); if (barra) { ui.tut.aviso = barra; ui.tut.avisoN = (ui.tut.avisoN || 0) + 1; render(); return; } ui.tut.aviso = ''; const pp = tutPasso(); ui.tut.cumpriu = !!(pp && pp.espera && pp.espera(action, state)); }
    const before = state.logCount, copia = JSON.parse(JSON.stringify(action)), palco = palcoDe();
    const res = E.apply(state, action);
    if (!res.ok) { ui.error = res.error; render(); return; }
    grava(copia);
    if (ui.tut) tutDepois(action);
    limpaDepois(action, palco);
    ui.seen[action.player] = E.whoActs(state) === action.player ? state.logCount : before;
    syncViewer();
    save();
    render();
  }

  function startGame(botLevel) {
    ui.bot = botLevel ? { level: botLevel } : null;
    clearTimeout(ui.botT); ui.botTries = {};
    const names = ui.names.map((n, i) => n.trim() || 'Jogador ' + (i + 1));
    if (botLevel) names[1] = 'Bot ' + window.Bot.LEVELS[botLevel].name;
    else if (names[0] === names[1]) names[1] += ' (2)';
    state = E.createGame({ names, decks: ui.decks, autoPass: 'wait', swap: true });
    clearSelection();
    ui.seen = [0, 0];
    ui.played = null;
    ui.screen = 'game';
    ui.viewer = 0;
    ui.covered = ui.hide && !botLevel;
    novaGravacao(botLevel ? 'bot' : 'local', { nivel: botLevel ? window.Bot.LEVELS[botLevel].name : '', me: 0 });
    save();
  }

  /* ---------- partida online ---------- */

  const STATUS = {
    connecting: 'Conectando…', waiting: 'Esperando o seu amigo entrar…', on: 'Conectado.',
    lost: 'Conexão perdida. Tentando de novo…', noroom: 'Sala não encontrada. Confira o código; continuo tentando…',
    busy: 'A sala ainda está presa à conexão anterior. Tentando de novo…', error: 'Não consegui conectar. Tentando de novo…'
  };
  const myName = () => ui.names[0].trim() || 'Jogador';
  const token = () => {
    let t = store.get('token', null);
    if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('token', t); }
    return t;
  };
  const savedRoom = () => { const r = store.get('room', null); return r && r.v === BUILD && r.state && r.state.phase !== 'over' ? r : null; };

  function saveRoom() {
    const n = ui.net;
    if (n && n.me === 0 && state) store.set('room', { v: BUILD, code: n.code, guest: n.guest, decks: n.decks, state, name: n.name, pass: n.pass, rec: ui.rec || null });
  }

  /* depois de qualquer mudança vinda da rede: limpa só as seleções que deixaram de valer */
  function refresh(changed) {
    if (changed) {
      const z = ui.zoom, env = ui.palcoEnviado, palco = env ? env.palco : palcoDe();
      ui.palcoEnviado = null;
      limpaDepois(env ? { type: env.action } : null, palco);
      if (z && (z.from === undefined || (z.from === 'board' && state && E.findUnit(state, z.uid)))) ui.zoom = z;
    }
    render();
  }

  const pushState = () => {
    const n = ui.net;
    if (!state) return;
    const clock = n.clock ? { left: n.clock.end - Date.now(), total: n.clock.total } : null;
    n.session.send({ t: 'state', state: E.viewFor(state, 1), clock });
    for (const w of n.session.watchers()) sendWatch(w);
  };
  /* espectador: vê a mesa pelo lado escolhido (a mão daquele jogador; a do outro, de costas) */
  function sendWatch(c) {
    const n = ui.net;
    if (!n || n.me !== 0) return;
    if (!state) { n.session.sendTo(c, { t: 'espera', host: myName(), guest: n.peer ? n.guestName : '' }); return; }
    n.session.sendTo(c, { t: 'state', state: E.viewFor(state, c.watch.lado === 1 ? 1 : 0), clock: n.clock ? { left: n.clock.end - Date.now(), total: n.clock.total } : null });
  }
  const plateia = () => ui.net && ui.net.me === 0 && ui.net.session ? ui.net.session.watchers().length : 0;

  /* ---------- tempo de cada vez (só online; quem hospeda a sala decide) ----------
     Troca da mão inicial: 50 s para os dois ao mesmo tempo. Primeira vez da partida: 45 s; depois, 35 s.
     Acabou o tempo: o jogador faz o que faria sem fazer nada (passa a vez; encerra a rodada se os dois passam). */
  function armClock() {
    const n = ui.net;
    if (!n || n.me !== 0) return;
    clearTimeout(n.clockTimer);
    if (!state || state.phase === 'over' || n.status !== 'on') { n.clock = null; return; }
    const secs = state.phase === 'mulligan' ? 50 : n.firstDone ? 35 : 45;
    if (state.phase === 'play') n.firstDone = true;
    const key = state.seq;
    n.clock = { end: Date.now() + secs * 1000, total: secs, key };
    n.clockTimer = setTimeout(() => expireClock(key), secs * 1000 + 100);
  }

  function expireClock(key) {
    const n = ui.net;
    if (!n || !state || state.seq !== key || n.status !== 'on' || state.phase === 'over') return;
    for (const a of E.idleActions(state)) if (!hostApply(a).ok) break;
    clearSelection();
    refresh(true);
  }

  const clockBar = () => {
    const c = ui.net && ui.net.clock;
    if (!c || !state || state.phase === 'over') return '';
    const left = Math.max(0, Math.ceil((c.end - Date.now()) / 1000));
    return `<span class="relogio ${left <= 10 ? 'urgente' : ''}" role="timer" aria-label="Tempo restante"><i style="width:${Math.min(100, (c.end - Date.now()) / c.total / 10)}%"></i><b>${left}s</b></span>`;
  };
  /* últimos 10 segundos: barrinha ao lado dos botões, para os dois jogadores */
  const lastTen = () => { const c = ui.net && ui.net.clock; return c && state && state.phase !== 'over' && c.end - Date.now() <= 10000 && c.end - Date.now() > 0 ? c : null; };
  const tenBar = () => { const c = lastTen(); return c ? `<span class="dez" role="timer" aria-label="Últimos segundos"><i style="width:${Math.max(0, (c.end - Date.now()) / 100)}%"></i></span>` : ''; };
  /* evolução de campeão (não dá para pular): o tempo da vez para nos dois aparelhos enquanto ela toca */
  let ultimoTique = Date.now();
  setInterval(() => {
    const agora = Date.now(), dt = agora - ultimoTique, n = ui.net;
    ultimoTique = agora;
    if (n && n.clock && state && state.phase !== 'over' && window.Fx.emCenaFixa()) {
      n.clock.end += dt;
      if (n.me === 0 && !n.espectador && n.clock.key !== undefined) { clearTimeout(n.clockTimer); const k = n.clock.key; n.clockTimer = setTimeout(() => expireClock(k), n.clock.end - agora + 100); }
    }
    const bar = app.querySelector('.dez'), c10 = lastTen();
    if (bar && c10) bar.firstChild.style.width = Math.max(0, (c10.end - Date.now()) / 100) + '%';
    else if (c10 && !bar && ui.screen === 'game' && !ui.playing && app.querySelector('.actions')) render();
    const el = app.querySelector('.relogio'), c = ui.net && ui.net.clock;
    if (!el || !c) return;
    const ms = Math.max(0, c.end - Date.now());
    el.querySelector('b').textContent = Math.ceil(ms / 1000) + 's';
    el.querySelector('i').style.width = Math.min(100, ms / c.total / 10) + '%';
    el.classList.toggle('urgente', ms <= 10000);
  }, 250);

  function newOnlineGame() {
    const n = ui.net, names = [myName(), n.guestName];
    if (names[0] === names[1]) names[1] += ' (2)';
    state = E.createGame({ names, decks: [ui.decks[0], n.decks], autoPass: 'wait', swap: true });
    ui.screen = 'game'; ui.viewer = 0; ui.covered = false; ui.played = null;
    n.firstDone = false; n.ready = false;
    clearSelection();
    novaGravacao('online', { me: 0 });
    saveRoom();
    armClock();
    pushState();
  }

  function hostApply(action) {
    const copia = JSON.parse(JSON.stringify(action));
    const res = E.apply(state, action);
    if (res.ok) {
      grava(copia); saveRoom(); armClock(); pushState();
      /* fim: o convidado recebe a partida inteira para o histórico e o replay */
      if (state.phase === 'over' && ui.rec && ui.net) ui.net.session.send({ t: 'replay', init: ui.rec.init, actions: ui.rec.actions });
    }
    return res;
  }

  /* ---------- escolhas ao vivo, como no LoR ----------
     Quem está montando o ataque ou os bloqueios manda a escolha para o outro aparelho antes de confirmar.
     É só visual: não passa pelas regras, e só trata de unidades que já estão na mesa. */
  function sharePreview() {
    const n = ui.net;
    if (!state || ui.screen !== 'game' || state.phase !== 'play' || !myTurn()) return;
    const blocking = !state.prompt && E.context(state) === 'block' && state.combat.attacker !== n.me;
    const msg = { t: 'preview', n: state.logCount, attackers: stagedNow(), desafios: desafiosNow(), blocks: blocking ? blocksNow() : {}, spell: !!planejada() };
    const text = JSON.stringify(msg);
    if (text === n.sent) return;
    n.sent = text;
    n.session.send(msg);
  }

  /* o que o oponente está escolhendo agora, conferido contra a mesa */
  function foePreview() {
    const out = { attackers: [], blocks: {}, desafios: {}, spell: false }, n = ui.net, m = n && n.foe;
    if (!m || !state || state.phase !== 'play' || state.prompt || m.n !== state.logCount || E.whoActs(state) === n.me) return out;
    out.spell = m.spell === true;
    const theirs = new Set(state.players[1 - n.me].board.map(u => u.uid));
    if (!state.combat) out.attackers = [...new Set(Array.isArray(m.attackers) ? m.attackers : [])].filter(uid => theirs.has(uid)).slice(0, 5);
    if (!state.combat && m.desafios && typeof m.desafios === 'object') {
      const meus = new Set(state.players[n.me].board.map(u => u.uid));
      for (const [k, v] of Object.entries(m.desafios)) if (out.attackers.includes(+k) && meus.has(+v) && !Object.values(out.desafios).includes(+v)) out.desafios[k] = +v;
    }
    else if (E.context(state) === 'block') for (const [i, uid] of Object.entries(m.blocks || {}))
      if (state.combat.lanes[i] && theirs.has(uid) && !Object.values(out.blocks).includes(uid)) out.blocks[i] = uid;
    return out;
  }

  /* redesenha deslizando as cartas do lugar antigo para o novo */
  function gotPreview(m) {
    ui.net.foe = m;
    if (ui.playing || !state) return;
    const places = () => [...app.querySelectorAll('.unit[data-uid]')].map(el => [el.dataset.uid, el, el.getBoundingClientRect()]);
    const old = new Map(places().map(([uid, , r]) => [uid, r]));
    render();
    if (window.Fx.calm()) return;
    for (const [uid, el, r] of places()) {
      const was = old.get(uid);
      if (was && (was.left !== r.left || was.top !== r.top)) el.animate([{ transform: `translate(${was.left - r.left}px,${was.top - r.top}px)` }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
    }
  }

  function openRoom(saved, desafio) {
    leaveNet();
    const n = ui.net = { me: 0, code: saved ? saved.code : window.Net.code(), status: 'connecting', waiting: false,
      guest: saved ? saved.guest : null, decks: saved ? saved.decks : null, guestName: '', ready: false, peer: null, firstDone: !!saved, clock: null, desafio: desafio || null };
    state = saved ? saved.state : null;
    if (saved) { n.guestName = state.players[1].name; ui.rec = saved.rec || null; }
    clearSelection(); ui.notice = ''; ui.screen = state ? 'game' : 'room'; ui.viewer = 0; ui.covered = false;
    n.name = saved && saved.name || (ui.roomName || '').trim().slice(0, 24) || 'Sala de ' + myName();
    n.pass = desafio ? desafio.senha : saved && saved.pass || (ui.roomPass || '').trim().slice(0, 16);
    if (desafio) n.name = 'Desafio de ' + myName();
    n.assistir = store.get('assistir', true);
    n.pub = window.Net.publish(BUILD, () => {
      if (ui.net !== n || n.desafio) return null;
      if (!state && !n.peer) return { code: n.code, name: n.name, host: myName(), lock: !!n.pass };
      /* partida em andamento: aparece para quem quiser assistir */
      if (state && n.assistir && state.phase !== 'over' && n.status === 'on') return { code: n.code, name: n.name, host: `${myName()} × ${n.guestName}`, lock: !!n.pass, jogo: true };
      return null;
    });
    n.session = window.Net.session('host', n.code, {
      status: s => { n.status = s; n.sent = ''; if (s !== 'on') { clearTimeout(n.clockTimer); n.clock = null; n.ready = false; if (n.peer) n.peer.ready = false; } render(); },
      hello: m => {
        if (m.v !== BUILD) return 'As versões do jogo são diferentes. Os dois precisam recarregar a página.';
        if (n.guest && n.guest !== m.token) return 'Esta sala já tem dois jogadores.';
        if (n.pass && n.guest !== m.token && String(m.pass || '') !== n.pass) return 'Senha incorreta.';
        if (!state && !E.checkDeck(m.deck).ok) return 'O baralho enviado não é válido.';
        n.guest = String(m.token);
        if (!state) { n.guestName = String(m.name || 'Convidado').slice(0, 18); n.decks = m.deck; n.peer = Object.assign({ name: n.guestName, ready: false, perfil: perfilLimpo(m.perfil) }, deckInfo(m.deck)); }
        return null;
      },
      welcome: () => { n.sent = ''; n.foe = null; if (state) { armClock(); pushState(); render(); } else { n.ready = false; if (n.peer) n.peer.ready = false; lobbyShare(); render(); } },
      message: m => {
        if (m.t === 'preview') { gotPreview(m); return; }
        if (m.t === 'chat') { window.Chat.receive(m.text, n.guestName); return; }
        if (m.t === 'lobby' && !state) {
          try { if (!E.checkDeck(m.deck).ok) return; } catch (e) { return; }
          n.decks = m.deck; n.guestName = String(m.name || 'Convidado').slice(0, 18);
          n.peer = Object.assign({ name: n.guestName, ready: !!m.ready, perfil: perfilLimpo(m.perfil) }, deckInfo(n.decks));
          lobbyStart(); render(); return;
        }
        if (m.t !== 'action' || !state || !m.action) return;
        const res = hostApply(Object.assign({}, m.action, { player: 1 }));
        if (res.ok) refresh(E.whoActs(state) === 0);
        else { n.session.send({ t: 'rejected', msg: res.error }); pushState(); }
      },
      refused: () => {},
      watch: m => {
        if (m.v !== BUILD) return 'As versões do jogo são diferentes. Atualize o jogo para assistir.';
        if (!n.assistir) return 'Esta sala não aceita espectadores.';
        if (n.pass && String(m.pass || '') !== n.pass) return 'Senha incorreta.';
        return null;
      },
      watched: c => { sendWatch(c); if (ui.screen !== 'game' || !ui.playing) render(); },
      unwatched: () => { if (!ui.playing) render(); }
    });
    render();
  }

  /* assistir: entra na sala como espectador, sem jogar (lado: de quem é a mão que aparece) */
  function watchRoom(code, pass, lado, quem) {
    leaveNet();
    const n = ui.net = { me: lado === 1 ? 1 : 0, code, pass: pass || '', status: 'connecting', waiting: false, ready: false, peer: null, clock: null, espectador: true, quem: quem || '' };
    state = null; clearSelection(); ui.notice = ''; ui.screen = 'room'; ui.viewer = n.me; ui.covered = false;
    ui.amigosOpen = false; ui.settings = false;
    n.session = window.Net.session('guest', code, {
      status: s => { n.status = s; if (!ui.playing) render(); },
      helloMsg: () => ({ t: 'hello', watch: true, v: BUILD, name: myName(), pass: n.pass, lado: n.me }),
      message: m => {
        if (m.t === 'espera') { n.peer = { host: String(m.host || ''), guest: String(m.guest || '') }; if (!state) render(); return; }
        if (m.t !== 'state' || !m.state) return;
        n.clock = m.clock ? { end: Date.now() + (+m.clock.left || 0), total: +m.clock.total || 35 } : null;
        const changed = !state || state.logCount !== m.state.logCount;
        state = m.state; ui.screen = 'game';
        refresh(changed);
      },
      refused: msg => { leaveNet(); ui.screen = 'home'; ui.amigoAviso = msg; render(); }
    });
    render();
  }

  function joinRoom(code, pass) {
    leaveNet();
    const n = ui.net = { me: 1, code, pass: pass || '', status: 'connecting', waiting: false, ready: false, peer: null, clock: null };
    state = null; clearSelection(); ui.notice = ''; ui.screen = 'room'; ui.viewer = 1; ui.covered = false;
    n.session = window.Net.session('guest', code, {
      status: s => { n.status = s; n.sent = ''; if (s !== 'on') { n.waiting = false; n.ready = false; } render(); },
      helloMsg: () => ({ t: 'hello', v: BUILD, token: token(), name: myName(), deck: ui.decks[0], pass: n.pass, perfil: perfilPublico() }),
      message: m => {
        if (m.t === 'rejected') { n.waiting = false; ui.error = String(m.msg); render(); return; }
        if (m.t === 'preview') { gotPreview(m); return; }
        if (m.t === 'replay' && m.init && m.init.players && Array.isArray(m.actions)) { ui.rec = { init: m.init, actions: m.actions, modo: 'online', me: 1 }; fimDePartida(); if (!ui.playing) render(); return; }
        if (m.t === 'chat') { window.Chat.receive(m.text, state ? state.players[0].name : n.peer ? n.peer.name : 'Amigo'); return; }
        if (m.t === 'lobby' && !state) { n.peer = { name: String(m.name || 'Anfitrião').slice(0, 18), deckName: String(m.deckName || ''), regions: String(m.regions || ''), ready: !!m.ready, perfil: perfilLimpo(m.perfil) }; render(); return; }
        if (m.t !== 'state') return;
        n.clock = m.clock ? { end: Date.now() + (+m.clock.left || 0), total: +m.clock.total || 35 } : null;
        const changed = !state || state.logCount !== m.state.logCount || n.waiting;
        state = m.state; n.waiting = false; ui.screen = 'game';
        refresh(changed);
      },
      refused: msg => { leaveNet(); ui.screen = 'home'; ui.notice = msg; render(); }
    });
    render();
  }

  window.Fx.onTrack(() => { if (ui.musicOpen) render(); });
  window.Chat.init(text => {
    if (!ui.net || ui.net.status !== 'on') return false;
    ui.net.session.send({ t: 'chat', text });
    return true;
  });

  function leaveNet() {
    if (!ui.net) return;
    const dz = ui.net.desafio;
    if (dz && (dz.estado === 'enviando' || dz.estado === 'esperando') && !ui.net.peer && ui.redeAmigos) ui.redeAmigos.enviar(dz.cod, { t: 'cancela', nome: myName(), v: BUILD });
    window.Chat.reset();
    if (ui.net.pub) ui.net.pub.stop();
    ui.net.session.close();
    ui.net = null;
    state = null;
  }

  function sendOnline(action) {
    if (!myTurn()) return;
    const n = ui.net;
    action.player = n.me;
    if (n.me === 0) {
      const palco = palcoDe(), res = hostApply(action);
      if (!res.ok) ui.error = res.error; else limpaDepois(action, palco);
    } else {
      ui.palcoEnviado = { action: action.type, palco: palcoDe() };
      clearSelection();
      n.waiting = true;
      n.session.send({ t: 'action', action });
    }
    render();
  }

  /* no aplicativo o endereço é interno: o convite aponta para o site publicado */
  const inviteLink = () => (window.APP && window.APP.nativo ? 'https://almasimpurasofc.github.io/Almas-Impuras-TCG/' : location.origin + location.pathname) + '?sala=' + ui.net.code;

  const deckInfo = d => ({ deckName: deckName(d), regions: E.regionsOf(d).join(' e ') });
  /* diz ao outro aparelho como estou na sala de espera */
  function lobbyShare() {
    const n = ui.net;
    if (!n || state || n.status !== 'on') return;
    n.session.send(Object.assign({ t: 'lobby', name: myName(), ready: n.ready, perfil: perfilPublico() }, deckInfo(ui.decks[0]), n.me === 1 ? { deck: ui.decks[0] } : {}));
  }
  function lobbyStart() {
    const n = ui.net;
    if (n && n.me === 0 && !state && n.ready && n.peer && n.peer.ready && n.status === 'on') newOnlineGame();
  }
  function deckChanged() {
    const n = ui.net;
    if (!n || state) return;
    n.ready = false;
    lobbyShare();
  }

  /* sala: os dois lugares lado a lado; a vaga do oponente fica aberta até ele entrar */
  function lobby() {
    if (ui.net.espectador) {
      const n = ui.net, pr = n.peer;
      return `<div class="barra"><h3>Assistir</h3>${btn('home', `${icon('back')} Sair`)}</div>
        <div class="assistir-espera"><span class="selo" aria-hidden="true">${icon('olho')}</span>
        <b>${pr ? `${esc(pr.host)}${pr.guest ? ' × ' + esc(pr.guest) : ''}` : n.quem ? esc(n.quem) : 'Sala ' + esc(n.code)}</b>
        <p class="muted">${n.status !== 'on' ? esc(STATUS[n.status] || 'Conectando…') : 'A partida ainda não começou. Ela aparece aqui assim que os dois estiverem prontos'}<span class="reticencias"></span></p></div>`;
    }
    const n = ui.net, on = n.status === 'on' && !state, peer = on ? (n.peer || { name: '…', deckName: '…', regions: '', ready: false }) : null;
    const unread = window.Chat.unread();
    const meu = `<div class="assento ${on && n.ready ? 'pronto' : ''}"><span class="rotulo">Você${n.me === 0 ? ' · anfitrião' : ''}</span>
      ${nameField(0, 'Seu nome')}${slot(0, 'Seu deck')}<span class="lstate">${on && n.ready ? '✦ Pronto' : 'Escolhendo o baralho'}</span></div>`;
    const dele = peer
      ? `<div class="assento ${peer.ready ? 'pronto' : ''}"><span class="rotulo">Oponente${n.me === 1 ? ' · anfitrião' : ''}</span><div class="oponente-perfil">${peer.perfil ? `<span class="av" style="background-image:url(${avatarImg(peer.perfil.avatar)})"></span>` : ''}<b class="lname">${esc(peer.name)}</b>${peer.perfil ? btn('verperfilop', 'Ver perfil', 'class="sec"') : ''}</div>
          <div class="dslot"><span class="capa verso" style="background-image:url(${IMG_BACK})"></span><div class="grow"><span class="muted">Deck do oponente</span><b>${esc(peer.deckName)}</b><div class="muted">${esc(peer.regions)}${peer.regions ? ' · 30 cartas' : ''}</div></div></div>
          <span class="lstate">${peer.ready ? '✦ Pronto' : 'Escolhendo o baralho…'}</span></div>`
      : `<div class="assento vaga" aria-live="polite"><span class="rotulo">Oponente</span><div class="vazia"><span class="silhueta">${icon('user')}</span>
          <b>${n.desafio ? 'Aguardando ' + esc(n.desafio.nome) : n.me === 0 ? 'Aguardando oponente' : 'Entrando na sala'}<span class="reticencias"></span></b><small>${esc(STATUS[n.status] || '')}</small></div></div>`;
    const dz = n.desafio, dzTxt = dz && !on ? (dz.estado === 'aceito' ? `${esc(dz.nome)} aceitou! Entrando na sala` : dz.estado === 'esperando' ? `Aguardando ${esc(dz.nome)} responder` : `Enviando o desafio a ${esc(dz.nome)}`) : '';
    const info = dz
      ? `<div class="infosala desafio-sala"><div><span class="rotulo">${icon('amigos')} Desafio</span><b class="lname">${esc(dz.nome)}</b><small class="muted">${dzTxt ? dzTxt + '<span class="reticencias"></span>' : 'Sala fechada: só o seu amigo entra.'}</small></div></div>`
      : n.me === 0
      ? `<div class="infosala"><div><span class="rotulo">${icon(n.pass ? 'lock' : 'open')} ${esc(n.name || 'Sala')}${n.pass ? ' · com senha' : ''}</span>
          <div class="code" aria-label="Código da sala">${esc(n.code)}</div><small class="muted">Aparece em "Procurar salas". Ou passe o código ou o link ao seu amigo.</small></div>
          ${btn('copy', `${icon('copy')} ${ui.copied ? 'Link copiado' : 'Copiar convite'}`, 'class="main"')}</div>`
      : `<div class="infosala"><div><span class="rotulo">Sala</span><div class="code">${esc(n.code)}</div></div></div>`;
    const acoes = on
      ? `${btn('chat', `${icon('chat')} Conversar <span class="badge" ${unread ? '' : 'hidden'}>${unread}</span>`, 'class="chatbtn"')}${btn('ready', n.ready ? 'Cancelar pronto' : 'Estou pronto', 'class="main grande"')}`
      : '';
    return `<div class="barra"><h3>${on ? 'Sala de espera' : n.desafio ? 'Desafio' : n.me === 0 ? 'Sala criada' : 'Entrando'}</h3>${btn('home', `${icon('back')} Sair da sala`)}</div>
      ${ui.notice ? `<p role="alert" class="banner">${esc(ui.notice)}</p>` : ''}${info}
      <div class="assentos">${meu}<div class="vs-mini" aria-hidden="true">VS</div>${dele}</div>
      <div class="lobacoes">${acoes}</div>
      ${n.me === 0 ? `<div class="row center plateia-op">${btn('assistirok', `${icon('olho')} ${n.assistir ? 'Espectadores permitidos' : 'Sem espectadores'}`, `class="chip ${n.assistir ? 'on' : ''}" aria-pressed="${!!n.assistir}"`)}${plateia() ? `<span class="muted">${plateia()} assistindo</span>` : ''}</div>` : ''}
      <p class="muted centro-txt">${on ? 'A partida começa quando os dois marcarem pronto. Trocar o baralho tira o seu pronto.' : 'Deixe esta tela aberta. Você já pode escolher e ajustar o seu deck.'}</p>`;
  }

  /* salas anunciadas por outros anfitriões */
  function loadRooms() {
    if (ui.roomsBusy) return;
    ui.roomsBusy = true; ui.rooms = null;
    window.Net.list(BUILD, rooms => { ui.roomsBusy = false; ui.rooms = rooms; if (ui.screen === 'rooms') render(); });
  }
  function roomsScreen() {
    const rows = (ui.rooms || []).map(r => `<div class="salacard"><span class="selo">${icon(r.lock ? 'lock' : 'open')}</span><div class="grow"><b>${esc(r.name)}</b><div class="muted">${icon(r.jogo ? 'olho' : 'crown')} ${esc(r.host)} · ${r.jogo ? 'em partida' : r.lock ? 'com senha' : 'aberta'}${r.jogo && r.lock ? ' · com senha' : ''}</div></div>
      <div class="row">${r.lock ? `<input type="password" class="grow" data-pass="${esc(r.code)}" placeholder="Senha" aria-label="Senha de ${esc(r.name)}" autocomplete="off" value="${esc(ui.passes[r.code] || '')}">` : ''}${r.jogo ? btn('watchlisted', `${icon('olho')} Assistir`, `class="main" data-code="${esc(r.code)}"`) : btn('joinlisted', 'Entrar', `class="main" data-code="${esc(r.code)}"`)}</div></div>`).join('');
    const body = `<div class="barra"><h3>Salas abertas</h3><div class="row">${btn('refreshrooms', 'Atualizar')}${btn('tab', `${icon('back')} Voltar`, 'data-v="jogar"')}</div></div>
      ${ui.notice ? `<p role="alert" class="banner">${esc(ui.notice)}</p>` : ''}
      <div class="salas">${ui.roomsBusy || ui.rooms === null ? '<p class="muted procurando" role="status">Procurando salas…</p>' : rows || `<div class="semsalas"><p>Nenhuma sala aberta agora.</p><p class="muted">Crie a sua ou entre com um código.</p>${btn('tab', 'Criar uma sala', 'data-v="jogar" class="main"')}</div>`}</div>`;
    return shell(body, 'salas-tela', 'jogar', false);
  }

  function roomScreen() {
    return shell(lobby() + (ui.leaveAsk ? overlay(`<h2>Sair da sala?</h2><p>A sala será fechada${ui.net && ui.net.status === 'on' ? ' e o seu oponente será desconectado' : ''}.</p><div class="row center">${btn('leaveyes', 'Sair', 'class="main"')}${btn('leaveno', 'Ficar')}</div>`, 'tela', 'moldurada') : ''), 'sala-tela', 'jogar', false);
  }


  const netBanner = () => ui.net && ui.screen === 'game' && ui.net.status !== 'on' ? `<div class="banner" role="status">${STATUS[ui.net.status]}${ui.net.me === 0 ? ` Código da sala: <b>${ui.net.code}</b>` : ''}</div>` : '';

  /* ---------- telas ---------- */

  /* ---------- tela inicial (no estilo do Legends of Runeterra) ---------- */

  /* heróis que aparecem ao fundo: [carta, cor das partículas, efeito] */
  /* para que lado o rosto de cada arte olha (e = esquerda, d = direita), para o VS deixar os dois se encarando */
  const FACING = { timur: 'e', timur_up: 'e', baldric: 'd', baldric_up: 'e', amalia: 'd', amalia_up: 'd', marko: 'c', marko_up: 'c', rudiguer: 'e', rudiguer_up: 'e', cleiton: 'c', cleiton_up: 'c' };
  const HEROES = [
    ['timur', '#ffd98a', 'brasas'], ['timur_up', '#fff0b0', 'raios', 'center 8%'],
    ['baldric', '#ff9d4d', 'brasas'], ['baldric_up', '#ffc27a', 'petalas', 'center 10%'],
    ['amalia', '#ff5f7e', 'petalas'], ['amalia_up', '#ffc86b', 'petalas', 'center 12%'],
    ['marko', '#ff6a3d', 'brasas'], ['marko_up', '#ff9d6b', 'brasas', 'center 6%'],
    ['rudiguer', '#e8f4ff', 'petalas', 'center 0%'], ['rudiguer_up', '#cfe6ff', 'petalas', 'center 2%'],
    ['cleiton', '#ff7a2a', 'brasas', 'center 8%'], ['cleiton_up', '#ffb347', 'brasas', 'center 54%'],
    ['maya', '#f0c766', 'petalas', 'center 18%'], ['maya_up', '#e8a33c', 'petalas', 'center 22%']
  ];
  const heroNow = () => HEROES.find(h => h[0] === ui.hero) || HEROES[ui.heroRoll % HEROES.length];

  /* o fundo vive fora de #app: redesenhar a tela não reinicia a animação */
  const fundo = document.createElement('div');
  fundo.id = 'fundo'; fundo.setAttribute('aria-hidden', 'true');
  fundo.innerHTML = '<div class="arte"></div><div class="brilho"></div><div class="assinatura"></div><div class="particulas"></div><div class="vinheta"></div>';
  /* assinatura de cada campeão na tela inicial (tirada da evolução, das habilidades e do elemento dele); só transform/opacidade.
     n = quantos de cada peça; cada peça recebe --i (atraso/posição) para não se repetirem juntas */
  const peca = (cls, n, svg) => Array.from({ length: n }, (_, i) => `<i class="${cls}" style="--i:${i}">${svg || ''}</i>`).join('');
  const SVG_AS = {
    corvo: '<svg viewBox="0 0 60 24"><path d="M30 14c-6-8-16-11-28-8 9 1 16 4 20 9-6-1-10 0-13 3 6-1 12 0 17 2 2 1 6 1 8 0 5-2 11-3 17-2-3-3-7-4-13-3 4-5 11-8 20-9-12-3-22 0-28 8z"/></svg>',
    flecha: '<svg viewBox="0 0 120 10"><path d="M0 5h104"/><path d="M104 1l14 4-14 4z" class="ch"/><path d="M0 5l8-4M0 5l8 4M6 5l8-4M6 5l8 4"/></svg>',
    raio: '<svg viewBox="0 0 40 120"><path d="M24 0 6 56h14L8 120 36 44H21L30 0z"/></svg>',
    escudo: '<svg viewBox="0 0 100 100"><path d="M50 4 90 27V73L50 96 10 73V27Z"/><path d="M50 4V96M10 27 90 73M90 27 10 73" opacity=".45"/></svg>',
    corrente: '<svg viewBox="0 0 20 200" preserveAspectRatio="none">' + Array.from({ length: 10 }, (_, k) => `<rect x="${k % 2 ? 7 : 3}" y="${k * 20}" width="${k % 2 ? 6 : 14}" height="24" rx="${k % 2 ? 3 : 7}"/>`).join('') + '</svg>',
    elo: '<svg viewBox="0 0 24 34"><path d="M5 12a7 7 0 0114 0v10a7 7 0 01-14 0" /><path d="M5 12v3M19 12v8" /></svg>',
    relogio: '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="94"/><circle cx="100" cy="100" r="78" opacity=".6"/>' + Array.from({ length: 12 }, (_, k) => `<path d="M100 10v14" transform="rotate(${k * 30} 100 100)"/>`).join('') + '<g class="ponteiro"><path d="M100 100V36"/><path d="M100 100l30 22" opacity=".8"/></g></svg>',
    fenda: '<svg viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 50 40 38 70 46 110 30 150 40 190 22 230 36 270 26 310 42 350 30 400 40"/><path d="M110 30 120 8M230 36 238 14M310 42 322 20" /></svg>'
  };
  const ASSINATURA = {
    timur: up => up ? peca('as-raio', 3, SVG_AS.raio) + '<i class="as-nuvem"></i>' : '<i class="as-escudo">' + SVG_AS.escudo + '</i>' + peca('as-poeira', 8),
    baldric: up => up ? '<i class="as-aura"></i>' + peca('as-pena', 5, SVG_AS.corvo) : peca('as-corvo', 4, SVG_AS.corvo),
    amalia: up => up ? '<i class="as-escudo dourado">' + SVG_AS.escudo + '</i>' + peca('as-poeira', 6) : peca('as-flecha', 3, SVG_AS.flecha),
    marko: up => up ? peca('as-elo', 6, SVG_AS.elo) + '<i class="as-calor"></i>' : peca('as-corrente', 2, SVG_AS.corrente) + peca('as-runa', 5),
    rudiguer: up => '<i class="as-relogio">' + SVG_AS.relogio + '</i>' + (up ? peca('as-areia', 10) : peca('as-floco', 10)),
    cleiton: up => '<i class="as-magma"></i>' + (up ? '<i class="as-fenda">' + SVG_AS.fenda + '</i>' : peca('as-bola', 2)),
    /* Maya: fios dourados da percepção que se acendem e somem; folhas verdes caindo (nível 1) ou de outono (nível 2) */
    maya: up => peca('as-fio', 4, '<svg viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 90C80 20 160 110 240 50S360 30 400 60"/></svg>') + peca(up ? 'as-folha outono' : 'as-folha', 7, '<svg viewBox="0 0 20 20"><path d="M10 1C15 5 17 11 10 19 3 11 5 5 10 1zM10 3v15"/></svg>')
  };
  document.body.insertBefore(fundo, app);
  let fundoKey = '';
  function paintFundo() {
    const h = heroNow();
    if (fundoKey === h[0]) return;
    fundoKey = h[0];
    const arte = fundo.querySelector('.arte');
    arte.style.setProperty('--img', `url(arte/${h[0]}.jpg)`); arte.style.setProperty('--pos', h[3] || 'center 22%');
    fundo.dataset.fx = h[2]; fundo.style.setProperty('--cor', h[1]);
    const base = h[0].replace(/_up$/, ''), sobe = h[0].endsWith('_up');
    fundo.dataset.heroi = h[0];
    fundo.querySelector('.assinatura').innerHTML = ASSINATURA[base] ? ASSINATURA[base](sobe) : '';
    arte.classList.remove('entra'); void arte.offsetWidth; arte.classList.add('entra');
    arte.addEventListener('animationend', function fim(e) { if (e.target === arte && e.animationName === 'entra') { arte.classList.remove('entra'); arte.removeEventListener('animationend', fim); } });
    fundo.querySelector('.particulas').innerHTML = Array.from({ length: 24 }, (_, i) =>
      `<i style="left:${(i * 47 + 13) % 100}%;--d:${7 + (i * 7) % 9}s;--a:${-((i * 3) % 12)}s;--s:${3 + (i * 5) % 6}px;--x:${(i % 2 ? 1 : -1) * (10 + (i * 13) % 50)}px"></i>`).join('');
  }
  /* Tapetes de Duelo (em teste): papel de parede da mesa, como os playmats.
     [id, nome, arte (docs/arte/<arte>.jpg), cor do brilho, enquadramento, frase curta, enquadramento na meia mesa] */
  const TAPETES = [
    ['classico', 'Mesa clássica', null, '#d3a85c', 'center', 'O couro carmesim de sempre.', 'center'],
    ['espadas', 'Lâminas Cruzadas', 'espadas', '#f1e6d2', 'center 45%', 'Duas espadas, um só juramento.', 'center 50%'],
    ['sold_valandur', 'Estandartes de Valandur', 'sold_valandur', '#e3343c', '68% 40%', 'Somos poucos... Mas somos Valandur!', '70% 18%'],
    ['amalia', 'Exército de Crimson', 'amalia', '#ff5f7e', 'center 25%', 'A flecha que abre a guerra.', 'center 22%'],
    ['amalia_up', 'Coroa de Crimson', 'amalia_up', '#ffb35c', 'center 14%', 'O poder define quem merece governar.', 'center 14%'],
    ['baldric', 'Promessa de Baldric', 'baldric', '#c9506a', '30% 35%', 'Mais uma pra pilha.', '30% 30%'],
    ['baldric_up', 'Pétalas de Valandur', 'baldric_up', '#ffc27a', 'center 10%', 'Uma profecia, não uma promessa.', 'center 12%'],
    ['timur', 'Ruínas de Panko', 'timur', '#ffd98a', 'center 16%', 'O medo faz nascer as guerras.', 'center 16%'],
    ['timur_up', 'Tempestade de Panko', 'timur_up', '#fff0b0', 'center 8%', 'Soldados eternos sob o trovão.', 'center 6%'],
    ['sold_panko', 'Batalhão de Panko', 'sold_panko', '#9fc27a', 'center 25%', 'A linha de escudos não recua.', 'center 28%'],
    ['marko', 'Avatar de Garia', 'marko', '#ff6a3d', 'center 30%', 'A força bruta de Garia.', 'center 35%'],
    ['marko_up', 'Correntes Partidas', 'marko_up', '#ff9d6b', 'center 12%', 'Hoje, pela primeira vez, existo por mim mesmo.', 'center 12%'],
    ['rudiguer', 'Lar de Fordoho', 'rudiguer', '#cfe6ff', '65% 0%', 'Sua maior riqueza em uma única vida.', '65% 4%'],
    ['rudiguer_up', 'Inverno do Tempo', 'rudiguer_up', '#e8f4ff', '55% 4%', 'Já não temo a morte.', '55% 8%'],
    ['templarios', 'Marcha de Lúmen', 'templarios', '#f3ead6', 'center 40%', 'A luz que nos guiam é bem mais forte do que os olhos que nos cercam.', 'center 38%'],
    ['cleiton', 'Campos de Garia', 'cleiton', '#ff7a2a', 'center 10%', 'Não preciso de mil feitiços.', 'center 12%'],
    ['cleiton_up', 'Fúria do Magma', 'cleiton_up', '#ffb347', 'center 62%', 'Mestre, finalmente compreendi.', 'center 58%'],
    ['maya', 'Bosque de Kurogane', 'maya', '#f0c766', 'center 30%', 'Enxergar longe, e ainda assim só.', 'center 26%'],
    ['maya_up', 'Trono de Kurogane', 'maya_up', '#e8a33c', 'center 30%', 'Todos os futuros, um só caminho.', 'center 26%'],
    ['percepcao', 'Percepção Divina', 'percepcao', '#f0c766', 'center 28%', 'O invisível jamais esteve oculto.', 'center 24%'],
    ['transfiguracao', 'Chamas Divinas', 'transfiguracao', '#ff8a2a', 'center 45%', 'O fogo que transfigura.', 'center 45%'],
    ['corrente', 'Desfiladeiro', 'corrente', '#ffd27a', 'center 55%', 'A corrente nunca solta.', 'center 55%'],
    ['machado', 'Floresta de Fordoho', 'machado', '#9be07a', 'center 60%', 'O machado à espera do colosso.', 'center 60%'],
    ['ritmo', 'Templo Celeste', 'ritmo', '#7ab8ff', 'center 40%', 'Mais rápido que o raio.', 'center 22%'],
    ['aleatorio', 'Aleatório', null, '#d3a85c', 'center', 'Um tapete diferente a cada partida.', 'center']
  ];
  const tapeteDe = id => TAPETES.find(t => t[0] === id) || TAPETES[0];
  const comArte = TAPETES.filter(t => t[2]);
  /* o aleatório sorteia pela semente da partida e pelo lado: o mesmo tapete do começo ao fim, e os dois aparelhos
     sorteiam igual para cada jogador */
  const tapeteResolve = (id, lado) => {
    if (id !== 'aleatorio') return tapeteDe(id);
    const n = state && state.seed != null ? Math.abs(Math.floor(+state.seed || 0)) : 0;
    return comArte[(n + (lado || 0) * 7) % comArte.length];
  };
  const tapeteAgora = () => tapeteResolve(ui.tapete, ui.viewer);
  /* "Ver tapete inimigo": online, a metade de cima da mesa mostra o tapete do oponente (vem no perfil da sala) */
  const tapeteInimigo = () => {
    const n = ui.net;
    if (!ui.tapeteInimigo || !n || n.espectador || !state) return null;
    const id = n.peer && n.peer.perfil && n.peer.perfil.tapete;
    return id ? tapeteResolve(id, 1 - ui.viewer) : null;
  };
  const tapete = document.createElement('div');
  tapete.id = 'tapete'; tapete.setAttribute('aria-hidden', 'true');
  tapete.innerHTML = '<div class="arte"></div><div class="arte cima"></div><div class="veu"></div><div class="brilho"></div><div class="divisa"></div><div class="moldura"><i></i><i></i></div>';
  document.body.insertBefore(tapete, app);
  let tapeteKey = '';
  function paintTapete() {
    const jogo = document.body.classList.contains('jogo');
    const t = jogo ? tapeteAgora() : TAPETES[0], f = jogo ? tapeteInimigo() : null;
    /* mesma arte dos dois lados (ou nenhuma): a mesa não se divide */
    const dividido = !!(f && (f[2] || t[2]) && f[2] !== t[2]);
    document.body.classList.toggle('com-tapete', !!(t[2] || dividido));
    document.body.classList.toggle('tapete-dividido', dividido);
    const key = t[0] + '|' + (dividido ? f[0] : '');
    if (!(t[2] || dividido) || tapeteKey === key) return;
    tapeteKey = key;
    const pinta = (el, x) => {
      el.classList.toggle('sem-arte', !x[2]);
      el.style.setProperty('--img', x[2] ? `url(arte/${x[2]}.jpg)` : 'none');
      el.style.setProperty('--pos', x[4]);
      el.style.setProperty('--foco', x[6] || x[4]);
    };
    pinta(tapete.querySelector('.arte:not(.cima)'), t);
    if (dividido) pinta(tapete.querySelector('.arte.cima'), f);
    tapete.style.setProperty('--cor', (t[2] ? t : f)[3]);
    tapete.style.setProperty('--cor-cima', f ? f[3] : t[3]);
  }

  /* a arte acompanha o ponteiro (ou o dedo) e a inclinação do celular, como nos papéis de parede vivos.
     Antes cada leitura do sensor (dezenas por segundo, nunca para com o celular na mão) trocava uma variável CSS do #fundo e começava
     uma transição nova de 0,7 s: os menus ficavam redesenhando e animando o tempo todo, e quando uma janela ou painel abria por cima
     o celular mostrava um quadro sem o fundo (as piscadas; o modo desempenho, que desliga o giroscópio, acabava com elas).
     Agora: um único requestAnimationFrame aproxima a arte do alvo escrevendo só o transform dela, para sozinho quando chega,
     ignora o tremor da mão (mudanças muito pequenas) e não mexe com uma janela aberta por cima. */
  const par = { tx: 0, ty: 0, x: 0, y: 0, raf: 0 };
  function parLaco() {
    par.raf = 0;
    const a = fundo.querySelector('.arte');
    if (!a) return;
    par.x += (par.tx - par.x) * 0.08; par.y += (par.ty - par.y) * 0.08;
    const fim = Math.abs(par.tx - par.x) < 0.002 && Math.abs(par.ty - par.y) < 0.002;
    if (fim) { par.x = par.tx; par.y = par.ty; }
    a.style.transform = `translate3d(${(-par.x * 34).toFixed(2)}px,${(-par.y * 22).toFixed(2)}px,0)`;
    if (!fim) par.raf = requestAnimationFrame(parLaco);
  }
  function parAlvo(x, y) {
    if (!document.body.classList.contains('lor') || document.body.classList.contains('leve') || app.querySelector('.overlay')) return;
    if (Math.abs(x - par.tx) < 0.015 && Math.abs(y - par.ty) < 0.015) return;
    par.tx = x; par.ty = y;
    if (!par.raf) par.raf = requestAnimationFrame(parLaco);
  }
  let gyro = false;
  document.addEventListener('pointermove', ev => {
    if (gyro || ev.pointerType !== 'mouse') return;
    parAlvo(ev.clientX / window.innerWidth - .5, ev.clientY / window.innerHeight - .5);
  });
  /* giroscópio do celular move a arte (iOS pede permissão num toque); o dedo arrastando também move quando não há giroscópio */
  document.addEventListener('pointermove', ev => {
    if (gyro || ev.pointerType === 'mouse') return;
    parAlvo(ev.clientX / window.innerWidth - .5, ev.clientY / window.innerHeight - .5);
  }, { passive: true });
  function onTilt(ev) {
    if (ev.gamma == null) return;
    gyro = true;
    const cl = v => Math.max(-.5, Math.min(.5, v));
    parAlvo(cl(ev.gamma / 40), cl((ev.beta - 50) / 40));
  }
  function enableTilt() {
    try {
      const D = window.DeviceOrientationEvent;
      if (!D) return;
      if (typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') window.addEventListener('deviceorientation', onTilt); }, () => {});
      else window.addEventListener('deviceorientation', onTilt);
    } catch (e) { /* sem giroscópio: só o ponteiro move a arte */ }
  }
  const NAV = [['inicio', 'Início'], ['decks', 'Decks'], ['jogar', 'Jogar']];
  const MODES = [
    ['local', 'Mesmo aparelho', 'Dois jogadores revezando o celular ou o computador.'],
    ['online', 'Contra um jogador', 'Crie uma sala ou entre na de um amigo.'],
    ['bot', 'Contra o bot', `Treine contra o computador, em ${['zero', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito'][Object.keys(window.Bot.LEVELS).length] || Object.keys(window.Bot.LEVELS).length} dificuldades.`]
  ];

  /* qual baralho é este (salvo, pronto ou montado na hora) e qual carta é a capa dele */
  const deckKey = cards => { const l = ui.lib.find(x => sameDeck(x.cards, cards)); if (l) return 'lib:' + l.id; const p = E.PRESETS.find(x => sameDeck(x.cards, cards)); return p ? 'preset:' + p.id : ''; };
  function coverOf(key, cards) {
    const mine = ui.covers[key];
    if (mine && cards[mine]) return mine;
    const ids = Object.keys(cards).filter(id => IMG_ART[id]);
    ids.sort((a, b) => (C[b].type === 'campeao') - (C[a].type === 'campeao') || C[b].cost - C[a].cost);
    return ids[0] || 'timur';
  }
  const capa = (cards, key) => `<span class="capa" style="background-image:url(${IMG_ART[coverOf(key, cards)]})"></span>`;

  function slot(i, label) {
    const d = ui.decks[i], key = deckKey(d);
    return `<div class="dslot">${capa(d, key)}<div class="grow"><span class="muted">${label}</span><b>${esc(deckName(d))}</b><div class="muted">${E.regionsOf(d).join(' e ')} · 30 cartas</div></div>
      <div class="col">${btn('mydecks', 'Meus decks', `data-p="${i}"`)}${btn('presets', 'Prontos', `data-p="${i}"`)}${btn('deck', 'Montar', `data-p="${i}"`)}</div></div>`;
  }
  const nameField = (i, label) => `<label class="campo"><span class="muted">${label}</span><input type="text" id="name${i}" maxlength="18" value="${esc(ui.names[i])}"></label>`;

  /* ---------- tela Jogar (0.2.2 rev2): modalidades em molduras de ferro envelhecido com ouro, arte de um personagem para
     cada modo (com parallax), brasão de metal, runas gravadas que acendem, névoa e brasas ao fundo. Molduras no vermelho
     clássico do jogo. Escolher um modo leva
     o cartão para a coluna e abre a preparação (nome, deck, dificuldade, sala) ao lado, sem perder o que já foi preenchido. ---------- */
  const MODO_ARTE = { local: ['rudiguer', '58% 18%', 'Rüdiguer e a filha de Fordoho'], online: ['amalia', '62% 22%', 'Amália Crimson'], bot: ['gorrion', '47% 20%', 'Gorrion, o Profano'] };
  /* runas desenhadas (sem depender de fonte): ansuz, raido, mannaz, othala, algiz, thurisaz, tiwaz, sowilo, fehu, dagaz */
  const RUNA = ['M2 1V13M2 3l5 3M2 6l5 3', 'M2 1V13M2 1l4 3-4 3 4 6', 'M2 1V13M7 1V13M2 1l5 5M7 1 2 6', 'M4.5 1 8 5 4.5 9 1 5ZM1 13l5-6M8 13 3 7', 'M4.5 1V13M4.5 6 1 1M4.5 6 8 1',
    'M2 1V13M2 4l4 3-4 3', 'M4.5 1V13M4.5 1 1 5M4.5 1 8 5', 'M6 1 2 6l5 2-4 5', 'M2 1V13M2 3l5-2M2 7l5-2', 'M1 1V13M8 1V13M1 1l7 12M8 1 1 13'];
  const RUNAS_SVG = (() => { const seq = [0, 1, 2, 3, 9, 4, 5, 6, 7, 8, 0, 3, 2, 9, 1, 6, 4, 8, 5, 7, 2, 0, 9, 3]; return `<svg viewBox="0 0 ${seq.length * 12} 14" preserveAspectRatio="xMidYMid meet">${seq.map((r, i) => `<path transform="translate(${i * 12} 0)" d="${RUNA[r]}"/>`).join('')}</svg>`; })();
  const ESCUDO = 'M32 3 58 10V33C58 51 46 62 32 69 18 62 6 51 6 33V10Z';
  const BRASAO = {
    /* dois anéis entrelaçados: dois jogadores, um aparelho */
    local: '<circle cx="25" cy="34" r="10" fill="none" stroke="url(#bz-o)" stroke-width="3.4"/><circle cx="39" cy="34" r="10" fill="none" stroke="url(#bz-o)" stroke-width="3.4"/><path d="M32 26.5a10 10 0 0 1 0 15" fill="none" stroke="#1a1410" stroke-width="5"/><path d="M32 26.5a10 10 0 0 1 0 15" fill="none" stroke="url(#bz-o)" stroke-width="3.4"/><path d="M32 13l2.4 4-2.4 4-2.4-4z" fill="url(#bz-o)"/>',
    /* espadas cruzadas sobre o círculo rúnico: duelo contra outra alma */
    online: '<circle cx="32" cy="34" r="15" fill="none" stroke="url(#bz-o)" stroke-width="1.4" stroke-dasharray="2 2.6"/><g fill="url(#bz-o)" stroke="#120a06" stroke-width=".5"><path d="M18 18l3-1 19 19-3 3L18 21z"/><path d="M36 37l4-4 3 3-4 4zM40.5 40.5l2-2 4 4-2 2z"/><path d="M46 18l-3-1-19 19 3 3L46 21z"/><path d="M28 37l-4-4-3 3 4 4zM23.5 40.5l-2-2-4 4 2 2z"/></g>',
    /* crânio com chifres: o Bot Profano */
    bot: '<g fill="url(#bz-o)" stroke="#120a06" stroke-width=".6"><path d="M20 22c-5-3-7-8-6-12 2 5 6 7 10 8zM44 22c5-3 7-8 6-12-2 5-6 7-10 8z"/><path d="M32 18c-9 0-14 6-14 13 0 5 3 8 6 9v6h16v-6c3-1 6-4 6-9 0-7-5-13-14-13z"/></g><g fill="#140606"><path d="M24.5 30.5c0-2 1.6-3.5 3.5-3.5s3 1.6 3 3.5-1.5 3.5-3.5 3.5-3-1.5-3-3.5zM33 30.5c0-2 1.2-3.5 3-3.5s3.5 1.5 3.5 3.5-1.5 3.5-3.5 3.5-3-1.5-3-3.5z"/><path d="M32 35l-1.6 3.4h3.2zM27 44h2v3h-2zM31 44h2v3h-2zM35 44h2v3h-2z"/></g><circle cx="28" cy="30.6" r="1.1" fill="#ff4a2a"/><circle cx="36" cy="30.6" r="1.1" fill="#ff4a2a"/>'
  };
  const brasao = k => `<svg class="mc-brasao" viewBox="0 0 64 72" aria-hidden="true"><defs><linearGradient id="bz-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b0283c"/><stop offset=".5" stop-color="#5a0c18"/><stop offset="1" stop-color="#2a0409"/></linearGradient>
    <linearGradient id="bz-o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7ad"/><stop offset=".5" stop-color="#c0903e"/><stop offset="1" stop-color="#5a3510"/></linearGradient></defs>
    <path d="${ESCUDO}" fill="url(#bz-f)" stroke="url(#bz-o)" stroke-width="2"/><path d="M32 8 53 14V33C53 48 43 57 32 63 21 57 11 48 11 33V14Z" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1.2"/>
    <path d="M32 8 53 14V33C53 48 43 57 32 63 21 57 11 48 11 33V14Z" fill="none" stroke="#d3a85c" stroke-opacity=".35" stroke-width=".6" transform="translate(.6 .6)"/>${BRASAO[k]}
    <path d="M14 12 20 14M50 12 44 14" stroke="#f0d08a" stroke-opacity=".5" stroke-width=".8"/><ellipse cx="22" cy="18" rx="9" ry="4" fill="#fff" fill-opacity=".09" transform="rotate(-24 22 18)"/></svg>`;
  /* filigrana dourada dos cantos da moldura de ferro */
  const CANTO = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 38V12Q2 2 12 2H38" fill="none" stroke="url(#mc-o)" stroke-width="2.4"/><path d="M7 38V15Q7 7 15 7H38" fill="none" stroke="#3a0710" stroke-width="1.6"/><path d="M8 30C8 20 12 14 20 12M12 22C16 22 20 18 21 13" fill="none" stroke="url(#mc-o)" stroke-width="1.1" stroke-linecap="round"/><path d="M3 3l6 2-2 4z" fill="url(#mc-o)"/><circle cx="12" cy="12" r="2.2" fill="url(#mc-o)"/><defs><linearGradient id="mc-o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7ad"/><stop offset="1" stop-color="#8a5a1c"/></linearGradient></defs></svg>';
  const runaFaixa = cls => `<span class="mc-runas ${cls}" aria-hidden="true"><span class="r-gravada">${RUNAS_SVG}</span><span class="r-acesa">${RUNAS_SVG}</span></span>`;
  function modoCard(k, t, d, on) {
    const [arte, pos] = MODO_ARTE[k];
    return btn('mode', `<span class="mc-arte"><img src="arte/${arte}.jpg" alt="" draggable="false" style="object-position:${pos}"></span><span class="mc-veu"></span>
      ${['tl', 'tr', 'bl', 'br'].map(c => `<span class="mc-canto ${c}">${CANTO}</span>`).join('')}${runaFaixa('cima')}${brasao(k)}
      <span class="mc-placa"><b>${t}</b><small>${d}</small></span>${runaFaixa('baixo')}`,
      `class="modo-card mc-${k} ${on ? 'on' : ''}" data-v="${k}" aria-pressed="${on}"`);
  }
  const brasasHTML = Array.from({ length: 10 }, (_, i) => `<i style="--x:${(i * 53 % 100)}%;--d:${(i * 0.73 % 7).toFixed(2)}s;--t:${(6 + i * 0.41 % 5).toFixed(2)}s;--s:${(2 + i % 3)}px;--dx:${((i % 5) - 2) * 14}px"></i>`).join('');
  function jogarView(saved) {
    const m = ui.mode, tp = tapeteDe(ui.tapete);
    const tbtn = btn('tapetes', `<span class="tp-mini ${tp[2] ? '' : 'sem-arte'} ${tp[0] === 'aleatorio' ? 'sorteio' : ''}" style="--cor:${tp[3]};${tp[2] ? `--img:url(arte/${tp[2]}-p.jpg);--pos:${tp[4]}` : ''}">${tp[0] === 'aleatorio' ? '<b>?</b>' : ''}</span><span class="jg-pl-txt"><small>Tapete de duelo <em class="selo-teste">Teste</em></small><b>${esc(tp[1])}</b></span>`, 'class="jg-placa jg-tapete" aria-label="Tapete de duelo"');
    const cont = saved ? btn('continue', `<span class="jg-pl-txt"><small>Partida salva</small><b>Continuar</b></span>`, 'class="jg-placa jg-continuar"') : '';
    return `<div class="jogar ${m ? 'escolhido' : ''}">
      <div class="jg-cabeca"><h2>Escolha o seu duelo</h2><span class="jg-filete"></span></div>
      <div class="jg-modos" role="group" aria-label="Modalidades">${MODES.map(([k, t, d]) => modoCard(k, t, d, m === k)).join('')}</div>
      ${m ? `<section class="modo-palco moldura-ferro" aria-label="Preparar a partida">${['tl', 'tr', 'bl', 'br'].map(c => `<span class="mc-canto ${c}">${CANTO}</span>`).join('')}${btn('modevolta', '<span aria-hidden="true">‹</span> Modalidades', 'class="jg-volta"')}<div class="palco-corpo">${detalheJogar()}</div></section>` : ''}
      <div class="jg-rodape">${cont}${tbtn}</div></div>`;
  }

  function detalheJogar() {
    const m = ui.mode;
    if (m === 'local') {
      return `<h3>Mesmo aparelho</h3>${nameField(0, 'Jogador 1')}${slot(0, 'Deck do jogador 1')}${nameField(1, 'Jogador 2')}${slot(1, 'Deck do jogador 2')}
        <label class="check"><input type="checkbox" id="hide" ${ui.hide ? 'checked' : ''}><span>Esconder a mão entre as vezes (para passar o aparelho). Desmarque para testar sozinho.</span></label>
        ${btn('startlocal', 'Começar partida', 'class="main"')}`;
    }
    if (m === 'bot') {
      const lv = window.Bot.LEVELS, cur = lv[ui.botLevel];
      const list = Object.entries(lv).map(([k, l], i) => btn('botlevel', `<span class="estrelas" aria-hidden="true">${'◆'.repeat(i + 1)}${'◇'.repeat(5 - i)}</span><b>${l.name}</b><small>${l.desc}</small>`, `class="nivel ${ui.botLevel === k ? 'on' : ''}" data-v="${k}" aria-pressed="${ui.botLevel === k}"`)).join('');
      return `<h3>Contra o bot</h3>${nameField(0, 'Seu nome')}${slot(0, 'Seu deck')}<span class="muted">Dificuldade</span><div class="niveis">${list}</div>${slot(1, 'Deck do bot')}
        ${btn('startbot', `Jogar contra o bot ${cur.name}`, 'class="main"')}${tutLista()}`;
    }
    if (m === 'online') {
      if (!online) return '<h3>Contra um jogador</h3><p class="muted">Partidas online não estão disponíveis neste navegador.</p>';
      const room = savedRoom();
      return `<h3>Contra um jogador</h3>${ui.notice ? `<p role="alert" class="banner">${esc(ui.notice)}</p>` : ''}${nameField(0, 'Seu nome')}${slot(0, 'Seu deck')}
        ${room ? btn('reopen', `Voltar à sala ${esc(room.code)}`, 'class="main"') : ''}
        <div class="row"><input type="text" id="roomname" class="grow" maxlength="24" placeholder="Nome da sala (opcional)" aria-label="Nome da sala" autocomplete="off" value="${esc(ui.roomName)}"><input type="text" id="roompass" maxlength="16" placeholder="Senha (opcional)" aria-label="Senha da sala" autocomplete="off" value="${esc(ui.roomPass)}"></div>
        <div class="row">${btn('create', 'Criar sala', invited || room ? 'class="grow"' : 'class="main grow"')}${btn('findrooms', 'Procurar salas', 'class="grow"')}</div>
        <div class="row"><input type="text" id="code" class="grow codein" maxlength="5" placeholder="Código da sala" aria-label="Código da sala" autocomplete="off" autocapitalize="characters" value="${esc(ui.joinCode)}">${btn('join', 'Entrar na sala', invited ? 'class="main"' : '')}</div>`;
    }
    return '<p class="muted vazio">Escolha como quer jogar.</p>';
  }

  /* ---------- decks: grade em molduras (como no LoR) e painel "Gerenciar deck" ---------- */
  const regIcons = cards => E.regionsOf(cards).map(r => window.Icones.regiao(r)).join('');
  const total = cards => Object.values(cards).reduce((a, b) => a + b, 0);
  /* capa do deck numa moldura ornamentada, com os brasões das regiões embaixo */
  const dtile = (x, act, attrs, cls) => { const st = estatDeck(x.cards); return btn(act, `<span class="dt-moldura">${capa(x.cards, x.key)}<span class="dt-regioes">${regIcons(x.cards)}</span>${x.own ? '' : '<span class="dt-selo">Pronto</span>'}${st && st.v + st.d ? `<span class="dt-est" title="${esc(estatTexto(st))}">${st.v}V · ${st.d}D</span>` : ''}</span><b>${esc(x.name)}</b>`, `class="dtile ${cls || ''}" ${attrs}`); };
  /* curva de mana: quantas cartas de cada custo */
  function curva(cards) {
    const b = [0, 0, 0, 0, 0, 0, 0];
    for (const [id, n] of Object.entries(cards)) if (C[id]) b[Math.min(7, Math.max(1, C[id].cost)) - 1] += n;
    const max = Math.max(1, ...b);
    return `<div class="curva" role="img" aria-label="Curva de mana: ${b.map((n, i) => `${n} de custo ${i === 0 ? '0 a 1' : i === 6 ? '7 ou mais' : i + 1}`).join(', ')}">${b.map((n, i) => `<div class="c-col">${losango(i === 0 ? '0–1' : i === 6 ? '7+' : i + 1, 'c-custo mini')}<span class="c-tubo"><i style="--h:${n / max}"></i></span><small>x${n}</small></div>`).join('')}</div>`;
  }
  const deckItems = () => ui.lib.map(x => ({ key: 'lib:' + x.id, id: x.id, name: x.name, cards: x.cards, own: true }))
    .concat(E.PRESETS.map(p => ({ key: 'preset:' + p.id, id: p.id, name: p.name, cards: p.cards, own: false })));
  function decksTab() {
    const f = ui.deckFilter || 'todos';
    const items = deckItems().filter(x => f === 'todos' || (f === 'meus') === x.own);
    const sel = deckItems().find(x => x.key === ui.deckSel);
    const tiles = items.map(x => dtile(x, 'tilesel', `data-k="${esc(x.key)}" aria-pressed="${sel && sel.key === x.key}"`, sel && sel.key === x.key ? 'on' : '')).join('')
      || '<p class="muted vazio">Nenhum deck aqui ainda. Toque em Novo deck ou Importar deck.</p>';
    const chips = [['todos', 'Todos'], ['meus', 'Meus decks'], ['prontos', 'Prontos']].map(([k, l]) => btn('deckfilter', l, `class="chip ${f === k ? 'on' : ''}" data-v="${k}" aria-pressed="${f === k}"`)).join('');
    const ask = sel && sel.own && ui.delAsk === sel.id;
    const painel = sel ? `<aside class="gerenciar moldurado"><h3>Gerenciar deck</h3>${curva(sel.cards)}
      <div class="g-meio"><div class="g-lado">${btn('sharedeck', icon('compartilhar'), 'class="g-ico" aria-label="Compartilhar por código"')}<small>Compartilhar</small>${btn('coverpick', icon('capa'), 'class="g-ico" aria-label="Escolher capa"')}<small>Capa</small></div>
        <div class="g-capa">${dtile(sel, 'tilesel', `data-k="${esc(sel.key)}" aria-label="Fechar o painel de ${esc(sel.name)}"`, 'grande')}<span class="muted">${E.regionsOf(sel.cards).join(' e ')} · ${total(sel.cards)} cartas</span></div>
        <div class="g-lado">${sel.own ? (ask ? btn('dellib', icon('lixo'), `class="g-ico perigo" data-id="${sel.id}" aria-label="Confirmar exclusão"`) + '<small>Confirmar?</small>' + btn('nodel', 'Não', 'class="g-nao"') : btn('askdel', icon('lixo'), `class="g-ico" data-id="${sel.id}" aria-label="Excluir"`) + '<small>Excluir</small>') : ''}</div></div>
      ${btn('editsel', sel.own ? 'Editar deck' : 'Editar uma cópia', 'class="main g-editar"')}
      <div class="row">${btn('usemine', 'Usar como meu deck', 'class="grow"')}${btn('usebot', 'Usar para o bot', 'class="grow"')}</div></aside>` : '';
    return `<div class="decks-lor ${sel ? 'com-painel' : ''}"><div class="decks-main"><div class="barra decks-barra">${btn('newdeck', 'Novo deck', 'class="main"')}${btn('importdeck', `${icon('importar')} Importar deck`)}<span class="chips">${chips}</span></div>
      <div class="tiles dtiles">${tiles}</div></div>${painel}</div>`;
  }

  /* compartilhar e importar por código */
  function shareView() {
    const x = deckItems().find(k => k.key === ui.deckSel) || ui.shareDeck;
    if (!x) return '';
    const code = E.deckCode(x.cards, x.name);
    return overlay(`<h2>Compartilhar deck</h2><p class="muted">Envie este código. Quem receber toca em Importar deck e cola o código.</p>
      <div class="codigo-deck">${dtile(x, 'noop', 'tabindex="-1" aria-hidden="true"', 'mini')}<textarea id="codigodeck" readonly rows="3" aria-label="Código do deck">${code}</textarea></div>
      <div class="row center">${btn('copydeck', ui.copied ? 'Copiado!' : 'Copiar código', 'class="main"')}${btn('closeshare', 'Fechar')}</div>`, 'tela', 'moldurada');
  }
  function importView() {
    return overlay(`<h2>Importar deck</h2><p class="muted">Cole o código do deck (começa com AI1).</p>
      <textarea id="importcode" rows="3" placeholder="AI1..." aria-label="Código do deck" autocomplete="off" autocapitalize="characters" spellcheck="false">${esc(ui.importText || '')}</textarea>
      ${ui.importErr ? `<p role="alert" class="banner">${esc(ui.importErr)}</p>` : ''}
      <div class="row center">${btn('doimport', 'Importar', 'class="main"')}${btn('closeimport', 'Cancelar')}</div>`, 'tela', 'moldurada');
  }

  function shell(body, panelCls, active, withLogo) {
    /* ícone animado num <span>: animar o <svg> direto rodava no processador principal a cada quadro (SVG não vai para a placa de vídeo) */
    const iconA = k => `<span class="ico-a">${icon(k)}</span>`;
    const nav = NAV.map(([k, label]) => btn('tab', `${iconA(k)}<span>${label}</span>`, `class="nav ${active === k ? 'on' : ''}" data-v="${k}" aria-current="${active === k}"`)).join('');
    const who = window.Conta.user() ? window.Conta.label() : myName();
    const pend = ui.amigos ? amigosPendentes() + naoLidasTotal() + (ui.desafioIn ? 1 : 0) : 0;
    const topo = `${ui.redeAmigos ? btn('amigos', `${iconA('amigos')}<span class="badge" ${pend ? '' : 'hidden'}>${pend}</span>`, 'class="icobtn amigosbtn" aria-label="Amigos"') : ''}${window.Fx.playlist().length ? btn('musica', iconA('note'), 'class="icobtn" aria-label="Músicas"') : ''}${btn('settings', iconA('gear'), 'class="icobtn" aria-label="Configurações"')}${btn('conta', `${iconA('user')}<span class="contanome">${esc(who)}</span>`, 'class="icobtn conta" aria-label="Conta"')}`;
    /* fundo da tela Jogar: fora do painel (o painel desliza ao trocar de aba; um fundo fixo dentro dele perdia a posição e piscava).
       Vai no fim do <main>: no começo, entrar e sair da aba mudaria a posição de todos os outros elementos e a tela seria remontada */
    const fundoJogar = ui.screen === 'home' && active === 'jogar' ? `<div class="jg-fundo" aria-hidden="true"><i class="jg-nevoa n1"></i><i class="jg-nevoa n3"></i><span class="jg-brasas">${brasasHTML}</span></div>` : '';
    return `<main class="lor ${withLogo ? 'com-logo' : 'sem-logo'}">${ui.screen === 'home' ? perfilBadge() : ''}<nav class="lateral" aria-label="Menu">${nav}</nav><div class="topo">${topo}</div><section class="painel ${panelCls}">${body}</section>${fundoJogar}</main>`;
  }

  function home() {
    const saved = savedGame(), tab = ui.tab, h = heroNow();
    let body;
    if (tab === 'decks') body = decksTab();
    else if (tab === 'jogar') body = jogarView(saved);
    else {
      body = `<div class="heroi"><span class="muted">${ui.hero === 'random' ? 'Campeão sorteado' : 'Seu campeão'}</span><h2>${esc(C[h[0]].name)}</h2>
        <div class="row">${btn('rules', 'Regras')}${btn('notas', `Novidades${notasNovas() ? '<i class="novidade" aria-label="novidade"></i>' : ''}`)}</div></div>`;
    }
    return shell(body, tab, tab, tab === 'inicio');
  }

  /* ---------- central de novidades (notas de atualização, novidades, eventos, anúncios, em breve) ----------
     Os dados ficam em src/notas.js (window.CENTRAL); aqui só a tela. As versões já lidas ficam em 'notasvistas';
     a versão nova abre sozinha ao chegar na tela inicial. */
  const CENTRAL = window.CENTRAL || { categorias: [['notas', 'Notas de atualização']], notas: [] };
  const NOTAS = CENTRAL.notas;
  /* sem registro: quem já lia as notas antigas (store 'notas') viu até aquela versão; quem nunca abriu só tem a mais nova por ler */
  const vistas = () => { const v = store.get('notasvistas', null); if (Array.isArray(v)) return v; const antiga = store.get('notas', ''); const i = NOTAS.findIndex(n => n.versao === antiga); return (i < 0 ? NOTAS.slice(1) : NOTAS.slice(i)).map(n => n.numero); };
  const marcaVista = num => { const v = vistas(); if (num && !v.includes(num)) { v.push(num); store.set('notasvistas', v); } };
  const notasNovas = () => !!NOTAS[0] && !vistas().includes(NOTAS[0].numero);
  Object.assign(ui, { central: { cat: 'notas', ver: NOTAS[0] ? NOTAS[0].numero : '' } });
  const dataPt = d => { if (!d) return ''; const x = new Date(d + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const TIPO_NOME = { campeao: 'Campeão', criatura: 'Criatura', magia: 'Magia', equipamento: 'Equipamento' };
  const VEL_NOME = { lento: 'Lenta', rapido: 'Rápida', foco: 'Foco', instantaneo: 'Instantânea', reacao: 'Reação' };
  /* faixas da central: a arte grande do campeão (docs/arte, até 1600 px), não o recorte pequeno da carta (300 px), que ficava borrado */
  const arteFundo = id => !id ? '' : (window.ARTES || []).includes(id) ? `style="--arte:url(arte/${id}.jpg)"` : IMG_ART[id] ? `style="--arte:url(${IMG_ART[id]})"` : '';
  function cartaNova(x) {
    const c = C[x.id];
    if (!c) return '';
    const kw = window.Fx.kwNames ? window.Fx.kwNames() : {};
    const up = E.LEVEL[x.id] && C[E.LEVEL[x.id]] ? E.LEVEL[x.id] : null;
    const meta = [TIPO_NOME[c.type], c.speed ? VEL_NOME[c.speed] || '' : '', c.region, (c.elements || []).filter(e => e !== 'Neutro').join(', ')].filter(Boolean).map(esc).join(' · ');
    const attrs = c.power != null ? `<span class="pn-attr"><i class="pa">⚔</i>${c.power}<i class="pv">❤</i>${c.health}</span>` : '';
    const chips = (c.keywords || []).map(k => `<span class="pn-kw">${esc(kw[k] || k.replace(/_/g, ' '))}</span>`).join('') + (c.fleeting ? '<span class="pn-kw">Fugaz</span>' : '');
    return `<article class="pn-carta">
      <div class="pn-artes">${btn('zoomid', `<img src="${IMG_FULL[x.id]}" alt="${esc(c.name)}" loading="lazy">`, `class="pn-img" data-id="${x.id}" aria-label="Ampliar ${esc(c.name)}"`)}
        ${up ? `<div class="pn-evolui"><span>Subiu de nível</span>${btn('zoomid', `<img src="${IMG_FULL[up]}" alt="${esc(C[up].name)}" loading="lazy">`, `class="pn-img mini" data-id="${up}" aria-label="Ampliar ${esc(C[up].name)}"`)}</div>` : ''}</div>
      <div class="pn-info"><h4>${esc(c.name)}</h4><div class="pn-meta">${losango(c.cost, 'mini')}<span>${meta}</span></div>
        ${attrs || chips ? `<div class="pn-linha">${attrs}${chips}</div>` : ''}
        <p>${esc(x.texto || '')}</p>
        ${up ? `<p class="pn-up"><b>Nível 2:</b> ${esc(C[up].name)}${C[up].power != null ? ` · ${C[up].power}/${C[up].health}` : ''}${(C[up].keywords || []).length ? ' · ' + C[up].keywords.map(k => esc(kw[k] || k)).join(', ') : ''}</p>${x.textoUp ? `<p>${esc(x.textoUp)}</p>` : ''}` : ''}
        ${E.REGIAO_LIVRE[x.id] ? `<p class="pn-livre">${esc(E.REGIAO_LIVRE[x.id])}</p>` : ''}</div></article>`;
  }
  function ajuste(x) {
    const c = C[x.id];
    if (!c) return '';
    return `<article class="pn-bal">${btn('zoomid', `<img src="${IMG_ART[x.id] || IMG_FULL[x.id]}" alt="" loading="lazy">`, `class="pn-bal-arte" data-id="${x.id}" aria-label="Ampliar ${esc(c.name)}"`)}
      <div class="pn-bal-info"><h4>${esc(c.name)}</h4>
        <div class="pn-antes-depois"><div class="pn-antes"><small>Antes</small>${esc(x.antes)}</div><span class="pn-seta" aria-hidden="true">➜</span><div class="pn-depois"><small>Agora</small>${esc(x.depois)}</div></div>
        ${x.porque ? `<p class="pn-porque">${esc(x.porque)}</p>` : ''}</div></article>`;
  }
  const listas = secs => secs.map(([t, itens]) => `<h4 class="pn-sub">${esc(t)}</h4><ul class="pergaminho">${itens.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
  function notaHTML(n) {
    /* seção que falta na nota vira lista vazia (a nota da 0.2.3 sem "cartas" travava o login ao abrir as novidades) */
    n = Object.assign({ cartas: [], balanceamento: [], melhorias: [], animacoes: [], correcoes: [] }, n);
    const secs = [
      ['cartas', 'Novas cartas', n.cartas.length && `<div class="pn-cartas">${n.cartas.map(cartaNova).join('')}</div>`],
      ['balanceamento', 'Alterações de balanceamento', n.balanceamento.length && n.balanceamento.map(ajuste).join('')],
      ['melhorias', 'Melhorias e novas funcionalidades', n.melhorias.length && listas(n.melhorias)],
      ['animacoes', 'Animações e efeitos visuais', n.animacoes.length && listas(n.animacoes)],
      ['correcoes', 'Correções de erros', n.correcoes.length && listas(n.correcoes)]
    ].filter(x => x[2]);
    const arte = n.arte || (n.cartas[0] && n.cartas[0].id) || 'baldric';
    return `<header class="pn-hero" ${arteFundo(arte)}><span class="pn-tag">Notas de atualização</span>
        <h2 class="pn-titulo">Notas da atualização <span class="pn-n">${esc(n.numero)}</span></h2>${n.titulo ? `<p class="pn-nome">${esc(n.titulo)}</p>` : ''}
        <p class="pn-data">${esc(n.versao)}${n.data ? ' · ' + dataPt(n.data) : ''}</p></header>
      ${n.intro ? `<p class="pn-intro">${esc(n.intro)}</p>` : ''}
      ${secs.length > 1 ? `<nav class="pn-indice" aria-label="Nesta atualização">${secs.map(([k, t], i) => btn('centralsec', `<b>${ROMANOS[i]}</b>${esc(t)}`, `data-v="${k}"`)).join('')}</nav>` : ''}
      ${secs.map(([k, t, html], i) => `<section class="pn-sec" id="pn-${k}"><h3 class="pn-h"><span class="pn-num">${ROMANOS[i]}</span>${esc(t)}</h3>${html}</section>`).join('')}
      <p class="pn-fim" aria-hidden="true">✦</p>`;
  }
  function artigoHTML(a) {
    return `<article class="pn-artigo"><div class="pn-artigo-arte" ${arteFundo(a.arte)}></div><div class="pn-artigo-txt">
      <h3>${esc(a.titulo)}</h3>${a.data ? `<p class="pn-data">${dataPt(a.data)}</p>` : ''}<p>${esc(a.texto)}</p>
      ${a.link ? btn('abrelink', esc(a.link[0]), `class="main" data-url="${esc(a.link[1])}"`) : ''}</div></article>`;
  }
  const VAZIO = { eventos: 'Nenhum evento acontecendo agora. Quando houver, ele aparece aqui com as datas e as recompensas.', futuro: 'Os próximos conteúdos serão revelados aqui.', novidades: 'Nenhuma novidade no momento.', anuncios: 'Nenhum anúncio no momento.' };
  function notasView() {
    const cz = ui.central, nota = NOTAS.find(n => n.numero === cz.ver) || NOTAS[0];
    const vis = vistas();
    const cats = CENTRAL.categorias.map(([k, t]) => {
      const n = k === 'notas' ? NOTAS.length : (CENTRAL[k] || []).length, novo = k === 'notas' && notasNovas();
      return btn('centralcat', `<span>${esc(t)}</span>${n ? `<small>${n}</small>` : ''}${novo ? '<i class="novidade" aria-label="novidade"></i>' : ''}`, `class="pn-cat ${cz.cat === k ? 'on' : ''} ${k === 'notas' ? 'principal' : ''}" data-v="${k}" aria-pressed="${cz.cat === k}"`);
    }).join('');
    const hist = cz.cat === 'notas' ? `<div class="pn-hist"><span class="rotulo">Histórico</span>${NOTAS.map((n, i) => btn('centralver', `<b>${esc(n.numero)}</b><small>${esc(n.titulo || (i ? n.versao : 'Atual'))}</small>${vis.includes(n.numero) ? '' : '<i class="novidade" aria-hidden="true"></i>'}`, `class="pn-ver ${nota && n.numero === nota.numero ? 'on' : ''}" data-v="${esc(n.numero)}"`)).join('')}</div>` : '';
    let corpo;
    if (cz.cat === 'notas') corpo = nota ? notaHTML(nota) : `<p class="pn-vazio">${VAZIO.novidades}</p>`;
    else { const it = CENTRAL[cz.cat] || []; corpo = `<header class="pn-cabeca"><h2 class="pn-titulo">${esc((CENTRAL.categorias.find(c => c[0] === cz.cat) || [, ''])[1])}</h2></header>${it.length ? it.map(artigoHTML).join('') : `<div class="pn-vazio"><span class="pn-selo" aria-hidden="true">✦</span><p>${VAZIO[cz.cat] || ''}</p></div>`}`; }
    return overlay(`<div class="central"><aside class="pn-menu"><div class="pn-brasao"><span class="pn-selo" aria-hidden="true">✦</span><b>Novidades</b><small>${esc(VERSAO.nome)}</small></div>
      <nav class="pn-cats" aria-label="Categorias">${cats}</nav>${hist}</aside>
      <div class="pn-corpo" id="pn-corpo">${corpo}</div>${btn('closenotas', '✕', 'class="icobtn pn-fechar" aria-label="Fechar"')}</div>`, 'tela central-tela', 'moldurada central-box');
  }

  /* escolher o herói que fica ao fundo */
  function heroView() {
    const cards = HEROES.map(h => btn('sethero', `<img src="arte/${h[0]}-p.jpg" alt=""><span>${esc(C[h[0]].name)}</span>`, `class="heroi-op ${ui.hero === h[0] ? 'on' : ''}" data-v="${h[0]}"`)).join('');
    return overlay(`<h2>Escolher campeão</h2><p class="muted">Ele aparece na tela inicial sempre que você abrir o jogo.</p>
      <div class="heroes">${cards}</div>
      <div class="row center">${btn('sethero', 'Sortear a cada visita', `data-v="random" class="${ui.hero === 'random' ? 'main' : ''}"`)}${btn('closehero', 'Fechar')}</div>`, 'tela', 'wide moldurada');
  }

  function coverView() {
    const sel = ui.deckSel, cards = (ui.lib.find(x => 'lib:' + x.id === sel) || E.PRESETS.find(p => 'preset:' + p.id === sel) || {}).cards || {};
    const ids = Object.keys(cards).filter(id => IMG_ART[id]).sort((a, b) => C[a].cost - C[b].cost);
    return overlay(`<h2>Capa do deck</h2><p class="muted">A carta escolhida aparece no deck.</p>
      <div class="deckgrid">${ids.map(id => btn('coverset', img(id), `class="img-btn ${coverOf(sel, cards) === id ? 'on' : ''}" data-id="${id}"`)).join('')}</div>${btn('closecover', 'Fechar')}`, 'tela', 'wide moldurada');
  }

  /* ---------- entrada: "Fazendo login..." e a tela de conta ou convidado ----------
     Depois da abertura (e do "Toque para entrar" no site) o jogo confere a conta (Conta.ready).
     Conectado: segue com boas-vindas. Sem conta: tela de entrar / criar conta / convidado.
     Sem internet ou erro: segue e avisa que o progresso fica só neste aparelho. */
  function notificar(msg, tipo, acao) {
    let box = document.getElementById('notificacoes');
    if (!box) { box = document.createElement('div'); box.id = 'notificacoes'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const n = document.createElement('div');
    n.className = 'notificacao ' + (tipo || '');
    n.innerHTML = `<i aria-hidden="true">${tipo === 'erro' ? '!' : tipo === 'ok' ? '✓' : tipo === 'amigo' ? '✉' : 'i'}</i><span>${esc(msg)}</span>`;
    n.addEventListener('click', () => { n.remove(); if (acao) acao(); });
    if (acao) n.classList.add('com-acao');
    box.appendChild(n);
    setTimeout(() => { n.classList.add('sai'); setTimeout(() => n.remove(), 500); }, tipo === 'erro' ? 7000 : 4500);
  }
  const bemVindo = () => notificar('Bem-vindo, ' + window.Conta.label() + '! Seu progresso está sincronizado.', 'ok');
  function loginFim(r) {
    /* a tela pode não ter sido redesenhada desde que a abertura saiu: marca o início aqui mesmo */
    if (!ui.splash && !ui.loginDesde && !document.getElementById('abertura')) ui.loginDesde = Date.now();
    if (ui.splash || !ui.loginDesde) { setTimeout(() => loginFim(r), 250); return; }
    const falta = 1600 - (Date.now() - ui.loginDesde);
    if (falta > 0) { setTimeout(() => loginFim(r), falta); return; }
    if (ui.login !== 'verificando') return;
    const K = window.Conta;
    if (K.user()) {
      ui.login = null; bemVindo();
      if (r.error || K.error()) notificar(r.error || K.error(), 'erro');
    } else if (r.offline || r.timeout) {
      ui.login = null;
      notificar((r.offline ? 'Sem conexão com o serviço de contas' : 'O login demorou demais') + ': você está jogando sem conta, e o progresso fica salvo só neste aparelho. Entre pela Conta quando a internet voltar.', 'erro');
    } else ui.login = 'tela';
    render();
  }
  function fazerLogin() {
    if (!ui.login) return;
    window.Abertura.pronta().then(() => window.Conta.ready(10000)).then(loginFim, () => loginFim({ offline: true }));
    /* trava de segurança: aconteça o que acontecer, "Fazendo login..." não passa de 15 s depois de aparecer */
    const trava = () => {
      if (ui.login !== 'verificando') return;
      if (ui.splash || !ui.loginDesde || Date.now() - ui.loginDesde < 15000) { setTimeout(trava, 1000); return; }
      ui.login = null; notificar('O login demorou demais: você está jogando sem conta, e o progresso fica salvo só neste aparelho. Entre pela Conta quando quiser.', 'erro'); render();
    };
    setTimeout(trava, 1000);
  }
  function loginScreen() {
    const K = window.Conta, w = K.working() ? 'disabled' : '';
    if (ui.login === 'verificando') {
      return `<main class="login-tela"><div class="login-box moldurada verificando">${logo()}
        <div class="login-roda" aria-hidden="true"></div><h2>Fazendo login...</h2>
        <p class="muted">Conferindo sua conta e sincronizando o progresso.</p></div></main>`;
    }
    const nativo = window.APP && window.APP.nativo;
    return `<main class="login-tela"><div class="login-box moldurada">${logo()}
      <h2>${ui.loginCriar ? 'Criar conta' : 'Entrar'}</h2>
      <p class="muted">${ui.loginCriar ? 'Com uma conta, decks, capas, herói e nome seguem você em qualquer aparelho.' : 'Nenhuma conta conectada neste aparelho.'}</p>
      ${K.error() ? `<p role="alert" class="banner">${esc(K.error())}</p>` : ''}
      ${nativo ? '' : `${btn('contagoogle', 'Entrar com Google', `class="google" ${w}`)}<p class="muted ou">ou com e-mail</p>`}
      <input type="email" id="ctemail" placeholder="E-mail" aria-label="E-mail" autocomplete="email" value="${esc(ui.ctEmail)}">
      <input type="password" id="ctpass" placeholder="Senha (mínimo 6)" aria-label="Senha" autocomplete="${ui.loginCriar ? 'new-password' : 'current-password'}" value="${esc(ui.ctPass)}">
      ${ui.loginCriar
        ? `${btn('contanova', K.working() ? 'Criando…' : 'Criar conta', `class="main" ${w}`)}<p class="troca">Já tem conta? ${btn('logincriar', 'Entrar')}</p>`
        : `${btn('contaemail', K.working() ? 'Entrando…' : 'Entrar', `class="main" ${w}`)}<p class="troca">${btn('contareset', 'Esqueci a senha')} · Não tem conta? ${btn('logincriar', 'Criar conta')}</p>`}
      ${nativo ? '<p class="muted pequeno">No aplicativo, entre com e-mail. A mesma conta funciona no site.</p>' : ''}
      <div class="convidado">${btn('convidado', 'Entrar como convidado')}
        <p class="aviso-convidado">Como convidado, nada é salvo na nuvem: decks, perfil, histórico e maestria ficam apenas neste aparelho e se perdem se ele for trocado ou limpo.</p></div>
    </div></main>`;
  }

  /* tela da Conta: brasão, quem está conectado, o que a conta guarda e os botões; sem conta, as vantagens ao lado do formulário */
  function contaView() {
    const K = window.Conta, u = K.user(), w = K.working() ? 'disabled' : '';
    const cabeca = `<div class="pc-brasao"><span class="pc-selo" aria-hidden="true">${icon('user')}</span><h2>Conta</h2><p class="muted">${u ? 'Seu progresso guardado na nuvem' : 'Leve o seu progresso para qualquer aparelho'}</p></div>`;
    const erro = K.error() ? `<p role="alert" class="banner">${esc(K.error())}</p>` : '';
    const GUARDA = [['decks', 'Decks e capas'], ['hist', 'Histórico de partidas'], ['crown', 'Maestria dos campeões'], ['user', 'Perfil e campeão da tela inicial'], ['amigos', 'Amigos e código de amigo']];
    let inner;
    if (!K.configured()) {
      inner = `<div class="pc-cartao"><p>Seu progresso fica salvo neste aparelho.</p><label class="campo"><span class="muted">Seu nome</span><input type="text" id="nameconta" maxlength="18" value="${esc(ui.names[0])}"></label></div>`;
    } else if (u) {
      const amigosN = ui.amigos.filter(a => a.estado === 'amigo').length;
      const salvos = [['Decks', ui.lib.length], ['Partidas', historico().length], ['Amigos', amigosN], ['Maestria', maestriaTotal(maestria())]];
      inner = `<div class="pc-cartao pc-perfil"><span class="av" style="background-image:url(${avatarImg(meuAvatar())})" aria-hidden="true"></span>
          <div class="grow"><b>${esc(myName())}</b><small>${esc(K.label())}</small></div>
          <span class="pc-sinc ${K.error() ? 'erro' : 'ok'}">${K.working() ? 'Sincronizando…' : K.synced() ? 'Sincronizado às ' + esc(K.synced()) : 'Conectado'}</span></div>
        <h3 class="pc-sec">Guardado na sua conta</h3>
        <div class="pc-salvos">${salvos.map(([t, n]) => `<div><b>${n}</b><small>${t}</small></div>`).join('')}</div>
        <ul class="pc-lista">${GUARDA.map(([ic, t]) => `<li>${icon(ic)}<span>${t}</span></li>`).join('')}</ul>
        ${erro}<div class="row center pc-acoes">${btn('contasync', K.working() ? 'Sincronizando…' : 'Sincronizar agora', `class="main" ${w}`)}${btn('contaout', 'Sair da conta', w)}</div>`;
    } else {
      const nativo = window.APP && window.APP.nativo;
      inner = `<div class="pc-duas"><div class="pc-cartao pc-vantagens"><h3 class="pc-sec">Com uma conta</h3><ul class="pc-lista">${GUARDA.map(([ic, t]) => `<li>${icon(ic)}<span>${t}</span></li>`).join('')}</ul>
          <p class="muted pequeno">Tudo segue você no site, no Android e no Windows. Sem conta, fica só neste aparelho.</p></div>
        <div class="pc-cartao pc-form"><h3 class="pc-sec">Entrar</h3>${erro}
          ${nativo ? '' : `${btn('contagoogle', 'Entrar com Google', `class="google" ${w}`)}<p class="muted ou">ou com e-mail</p>`}
          <label class="campo"><span class="muted">E-mail</span><input type="email" id="ctemail" placeholder="seu@email.com" aria-label="E-mail" autocomplete="email" value="${esc(ui.ctEmail)}"></label>
          <label class="campo"><span class="muted">Senha</span><input type="password" id="ctpass" placeholder="Mínimo 6 caracteres" aria-label="Senha" autocomplete="current-password" value="${esc(ui.ctPass)}"></label>
          <div class="row">${btn('contaemail', K.working() ? 'Entrando…' : 'Entrar', `class="main grow" ${w}`)}${btn('contanova', 'Criar conta', `class="grow" ${w}`)}</div>
          ${btn('contareset', 'Esqueci a senha', 'class="link"')}
          ${nativo ? '<p class="muted pequeno">No aplicativo, entre com e-mail. A mesma conta funciona no site.</p>' : ''}</div></div>`;
    }
    return overlay(`${cabeca}${inner}<div class="row center pc-rodape">${btn('conta', 'Fechar')}</div>`, 'tela', 'moldurada painel-ornado conta-box');
  }

  /* losango de mana: o mesmo desenho em toda parte (montagem, curva, filtros e mão na partida); estado: 'gasta' (sem mana para pagar), 'desc' (custo reduzido) */
  const losango = (n, extra) => `<span class="losango ${extra || ''}"><b>${n}</b></span>`;

  /* Filtros da montagem. As listas já trazem o que ainda não tem carta, para quando chegar. */
  const FILTERS = [
    ['region', 'Região', E.REGIONS.map(r => [r, r]), (c, v) => c.region === v],
    ['element', 'Elemento', ['Fogo', 'Água', 'Terra', 'Ar', 'Eletricidade', 'Luz', 'Trevas', 'Criação', 'Neutro'].map(e => [e, e]), (c, v) => c.elements.includes(v)],
    ['cost', 'Custo de mana', ['1', '2', '3', '4', '5', '6', '7'].map(n => [n, n === '1' ? '0–1' : n === '7' ? '7+' : n]), (c, v) => Math.min(7, Math.max(1, c.cost)) === +v],
    ['type', 'Tipo', [['campeao', 'Campeão'], ['criatura', 'Criatura'], ['magia', 'Magia'], ['equipamento', 'Equipamento']], (c, v) => c.type === v]
  ];
  /* dentro de um grupo vale qualquer um dos marcados; entre grupos, todos precisam valer */
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* pesquisa: nome, região, elemento, tipo, palavra-chave ou custo */
  const matches = id => {
    const q = norm(ui.q).trim();
    if (!q) return true;
    const c = C[id], hay = norm([c.name, c.short, c.region, c.type, (c.elements || []).join(' '), (c.keywords || []).join(' ').replace(/_/g, ' '), 'custo ' + c.cost].join(' '));
    return q.split(/\s+/).every(w => hay.includes(w));
  };
  const passes = id => matches(id) && FILTERS.every(([key, , , match]) => !ui.filters[key].length || ui.filters[key].some(v => match(C[id], v)));

  function filterBar() {
    const active = Object.values(ui.filters).reduce((n, list) => n + list.length, 0);
    const groups = FILTERS.map(([key, title, options, match]) => `<div class="fgroup" role="group" aria-label="${title}"><span class="muted">${title}</span>${options.map(([v, label]) => {
      const on = ui.filters[key].includes(v), count = E.deckable().filter(id => match(C[id], v)).length;
      const ico = key === 'region' ? window.Icones.regiao(v) : key === 'element' ? window.Icones.elemento(v) : '';
      if (key === 'cost') return btn('filter', `${losango(label, 'mini')} <small>${count}</small>`, `class="chip custo-chip ${on ? 'on' : ''} ${count ? '' : 'none'}" data-g="${key}" data-v="${v}" aria-pressed="${on}" aria-label="Custo ${label}"`);
      return btn('filter', `${ico}${label} <small>${count}</small>`, `class="chip ${on ? 'on' : ''} ${count ? '' : 'none'}" data-g="${key}" data-v="${v}" aria-pressed="${on}"`);
    }).join('')}</div>`).join('');
    return `<div class="filters"><div class="row">${btn('togglefilters', ui.showFilters ? 'Esconder filtros' : `Mostrar filtros${active ? ` (${active})` : ''}`)}${active ? btn('clearfilters', 'Limpar filtros') : ''}</div>${ui.showFilters ? groups : ''}</div>`;
  }

  /* por que a carta não entrou no baralho (null = pode) */
  function whyNot(id) {
    const check = E.checkDeck(ui.draft), n = ui.draft[id] || 0;
    if (n >= 3) return 'No máximo 3 cópias de cada carta.';
    if (check.total >= 30) return 'O baralho já tem 30 cartas.';
    /* cartas neutras (como as poções) não contam como região: entram em qualquer baralho */
    /* exceção temporária (E.REGIAO_LIVRE): a carta entra em qualquer deck */
    if (C[id].region !== 'Neutro' && !E.REGIAO_LIVRE[id] && check.regions.length >= E.RULES.maxRegions && !check.regions.includes(C[id].region)) return 'No máximo 2 regiões por baralho.';
    if (C[id].type === 'campeao' && check.champions >= 6) return 'No máximo 6 campeões.';
    return null;
  }

  function catalogGrid() {
    const ids = E.deckable().filter(passes);
    if (!ids.length) return '<p class="muted vazio">Nenhuma carta encontrada.</p>';
    return `<div class="catgrid">${ids.map(id => {
      const n = ui.draft[id] || 0, no = whyNot(id);
      return `<div class="catcard ${no ? 'travada' : ''} ${n ? 'tem' : ''}">${btn('zoomdeck', img(id), `class="img-btn" data-id="${id}" aria-label="Ler ${esc(C[id].name)} (${n} de 3 no baralho). Arraste para a lista para adicionar"`)}<span class="tres" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`;
    }).join('')}</div>`;
  }

  /* montagem de baralho no estilo do Legends of Runeterra: lista à esquerda, cartas à direita */
  function deckScreen() {
    const check = E.checkDeck(ui.draft);
    const ids = Object.keys(ui.draft).filter(id => ui.draft[id] > 0)
      .sort((a, b) => (C[b].type === 'campeao') - (C[a].type === 'campeao') || C[a].cost - C[b].cost || C[a].name.localeCompare(C[b].name, 'pt'));
    const rows = ids.map(id => btn('zoomdeck', `${losango(C[id].cost, 'custo')}<span class="nm">${esc(C[id].name)}</span><span class="qtd">x${ui.draft[id]}</span><span class="tirar" title="Tirar uma cópia">✕</span>`, `class="linha ${C[id].type === 'campeao' ? 'camp' : ''}" data-id="${id}" style="--art:url(${IMG_ART[id]})" aria-label="Ler ${esc(C[id].name)}. Toque no X ou arraste para as cartas para tirar uma cópia"`)).join('');
    const regionChips = E.REGIONS.map(r => btn('filter', window.Icones.regiao(r) + r, `class="chip com-ico ${ui.filters.region.includes(r) ? 'on' : ''}" data-g="region" data-v="${r}" aria-pressed="${ui.filters.region.includes(r)}"`)).join('');
    const sh = ui.deckMsg ? `<p class="aviso" role="status">${esc(ui.deckMsg)}</p>` : '';
    return `<div class="lordeck">
      <aside class="lista">
        <input type="text" id="deckname" maxlength="24" placeholder="Nome do baralho..." aria-label="Nome do baralho" value="${esc(ui.draftName)}">
        <div class="linhas">${rows || '<p class="muted vazio">Arraste as cartas à direita para cá para montar o baralho. Toque no X de uma linha (ou arraste a linha para as cartas) para tirar uma cópia.</p>'}</div>
        ${sh}
        <div class="contadores"><span title="Campeões"><b>${check.champions}</b>/6 campeões</span><span title="Cartas"><b>${check.total}</b>/30 cartas</span><span title="Regiões"><b>${check.regions.length}</b>/2 regiões</span></div>${(() => { const st = estatDeck(ui.draft); if (!st || !(st.v + st.d)) return ''; const top = Object.entries(st.cartas || {}).filter(([id]) => C[id]).sort((a, b) => b[1] - a[1]).slice(0, 3); return `<div class="deck-est"><b>${esc(estatTexto(st))}</b>${top.length ? `<small>Mais jogadas: ${top.map(([id, n]) => esc(C[id].short) + ' (' + n + ')').join(', ')}</small>` : ''}</div>`; })()}
        <div class="row">${btn('savedeck', 'Concluído', `class="main grow" ${check.ok ? '' : 'disabled'}`)}${btn('canceldeck', 'Cancelar')}</div>
        <div class="row mini">${btn('mydecks', 'Meus decks', `data-p="${ui.editing}"`)}${btn('presets', 'Prontos', `data-p="${ui.editing}"`)}${btn('emptydeck', 'Esvaziar')}</div>
      </aside>
      <section class="catalogo-box">
        <div class="busca"><input type="search" id="q" placeholder="Pesquisar carta: nome, região, elemento, tipo, custo..." aria-label="Pesquisar carta" autocomplete="off" value="${esc(ui.q)}">${btn('settings', icon('gear'), 'class="icobtn" aria-label="Configurações"')}</div>
        <div class="row wrap chips">${regionChips}${btn('togglefilters', ui.showFilters ? 'Menos filtros' : 'Mais filtros')}</div>
        ${ui.showFilters ? filterBar() : ''}
        <div id="catalogo">${catalogGrid()}</div>
      </section>
    </div>`;
  }

  /* lista de baralhos pré-criados; na montagem, preenche o rascunho para o jogador ajustar */
  function presetsView() {
    const list = E.PRESETS.map(pr => { const x = { key: 'preset:' + pr.id, name: pr.name, cards: pr.cards, own: false };
      return `<div class="dcard">${dtile(x, 'noop', 'tabindex="-1"')}<span class="muted">${E.regionsOf(pr.cards).join(' e ')} · ${pr.style}</span>${curva(pr.cards)}
        <div class="row">${btn('usepreset', 'Usar', `class="main grow" data-id="${pr.id}"`)}${btn('sharepreset', icon('compartilhar'), `class="g-ico" data-id="${pr.id}" aria-label="Compartilhar ${esc(pr.name)}"`)}</div></div>`; }).join('');
    return overlay(`<h2>Decks prontos</h2><div class="dgrade">${list}</div><div class="row center">${btn('closepresets', 'Fechar')}</div>`, 'tela', 'wide moldurada');
  }

  /* baralhos que o jogador criou, nomeou e salvou */
  function libView() {
    const list = ui.lib.map(l => { const x = { key: 'lib:' + l.id, id: l.id, name: l.name, cards: l.cards, own: true }, ask = ui.delAsk === l.id;
      return `<div class="dcard">${dtile(x, 'noop', 'tabindex="-1"')}<span class="muted">${E.regionsOf(l.cards).join(' e ')} · ${total(l.cards)} cartas</span>${curva(l.cards)}
        <div class="row">${btn('uselib', 'Usar', `class="main grow" data-id="${l.id}"`)}${btn('editlib', 'Editar', `class="grow" data-id="${l.id}"`)}</div>
        <div class="row">${btn('sharelib', icon('compartilhar'), `class="g-ico" data-id="${l.id}" aria-label="Compartilhar ${esc(l.name)}"`)}${ask ? btn('dellib', 'Confirmar exclusão', `class="grow perigo" data-id="${l.id}"`) + btn('nodel', 'Não') : btn('askdel', icon('lixo'), `class="g-ico" data-id="${l.id}" aria-label="Excluir ${esc(l.name)}"`)}</div></div>`; }).join('');
    return overlay(`<h2>Meus decks</h2>${list ? `<div class="dgrade">${list}</div>` : '<p class="muted">Você ainda não salvou nenhum baralho. Monte um, dê um nome e toque em Salvar.</p>'}
      <div class="row center">${btn('importdeck', `${icon('importar')} Importar deck`)}${btn('closelib', 'Fechar')}</div>`, 'tela', 'wide moldurada');
  }

  const splash = () => `<button type="button" class="splash" data-act="enter">${logo()}<span>Toque para entrar</span></button>`;

  /* pequenos raios em volta de quem está paralisado */
  const BOLTS = `<svg class="raios" viewBox="0 0 100 133" aria-hidden="true">${['M-8 20 12 27 8 39 30 45 26 59 50 63', 'M108 30 88 37 92 51 70 57 74 73 52 79', 'M22 -8 27 12 15 23 35 31 31 47', 'M82 142 75 121 87 111 67 101 71 85', 'M-6 92 18 85 30 97 52 89 70 101 106 93'].map((d, i) => `<path class="b${i}" pathLength="1" d="${d}"/>`).join('')}</svg>`;

  /* ícone de cada palavra-chave (desenhos próprios, em traço) */
  const KEYWORDS = {
    ataque_rapido: ['Ataque Rápido', '<path d="M16.4 1.5 8.2 13h5l-2 9.5 9-12h-5.2l2.6-9z"/><path d="M2 8.5h4.2M1 12.5h4M2.4 16.5h3.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'],
    ataque_duplo: ['Ataque Duplo', '<path d="M2.5 2.5l4 .6 9.2 9.2-3.4 3.4-9.2-9.2zM21.5 2.5l-4 .6-9.2 9.2 3.4 3.4 9.2-9.2z"/><path d="M12.6 17.8l5.2-5.2 1.5 1.5-5.2 5.2zM11.4 17.8 6.2 12.6l-1.5 1.5 5.2 5.2z"/><path d="M16.7 18.6l1.9-1.9 2.6 2.6-1.9 1.9zM7.3 18.6l-1.9-1.9-2.6 2.6 1.9 1.9z"/>'],
    atropelar: ['Atropelar', '<path d="M1.5 3.2c.3 4.2 2.6 6.8 6.2 7L9 9h6l1.3 1.2c3.6-.2 5.9-2.8 6.2-7-1.7 2.1-3.8 3.1-6.3 3.1H7.8C5.3 6.3 3.2 5.3 1.5 3.2z"/><path d="M7.6 9.6h8.8l-.9 6.6-1.7 4.6h-3.6l-1.7-4.6z"/><circle cx="10.1" cy="12.6" r="1" fill="#1a0509"/><circle cx="13.9" cy="12.6" r="1" fill="#1a0509"/><path d="M10.6 18.2h.9M12.5 18.2h.9" stroke="#1a0509" stroke-width="1.3" stroke-linecap="round"/>'],
    oculto: ['Oculto', '<path d="M12 1.8C7 1.8 3.6 6.6 3.6 12.2V22h4.2v-5.8c0-2.5 1.9-4.6 4.2-4.6s4.2 2.1 4.2 4.6V22h4.2v-9.8C20.4 6.6 17 1.8 12 1.8z"/><path d="M8.6 16.4c1.9-2.1 4.9-2.1 6.8 0-1.9 2.1-4.9 2.1-6.8 0z"/><circle cx="12" cy="16.4" r="1.1" fill="#1a0509"/>'],
    barreira: ['Barreira', '<path d="M12 1.8 20.6 5v6.5c0 5.2-3.6 9-8.6 10.9-5-1.9-8.6-5.7-8.6-10.9V5z"/><path d="M12 4.4v15.6c3.7-1.7 6.1-4.8 6.1-8.6V6.8z" fill="#ffffff" fill-opacity=".45"/><path d="M12 8.5l1.2 2.4 2.6.3-1.9 1.8.5 2.6L12 14.3l-2.4 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="#1a0509"/>'],
    furia: ['Fúria', '<path d="M12 1.5c.8 3.6 4.2 5.2 5.6 8.4 1.6 3.8-.2 8.6-4.2 10.6.9-1.8.8-3.9-.6-5.4-.2 1.6-1.1 2.6-2.2 3-.1-2.4-1.5-3.4-2.6-4.8-1.1 2-1.6 4.2-.4 6.8-3.2-1.9-4-6.7-1.6-10.3.4 1.4 1.2 2.2 2.2 2.4C7.6 8 10 5.2 12 1.5z"/><path d="M8.2 9.4l2.4 1.5M15.8 9.4l-2.4 1.5" stroke="#1a0509" stroke-width="1.3" stroke-linecap="round"/>'],
    roubo_de_vida: ['Roubo de Vida', '<path d="M12 21.5 3.8 13.6C1.4 11.2 1.6 7.1 4.4 5.4 6.8 4 9.7 4.7 12 7.3c2.3-2.6 5.2-3.3 7.6-1.9 2.8 1.7 3 5.8.6 8.2z"/><path d="M8.4 8.8h2.9l-1.4 4.6zM12.7 8.8h2.9l-1.5 4.6z" fill="#1a0509"/><path d="M12 15.5c.8 1.2 1.3 2 1.3 2.6a1.3 1.3 0 01-2.6 0c0-.6.5-1.4 1.3-2.6z" fill="#1a0509"/>'],
    elusivo: ['Elusivo', '<path d="M21 2.5c-6.6.2-12.2 4.4-14.3 10.6l-.9 2.7 2.5-1c.3 1 1.2 1.6 2.4 1.5l-1.1 1.3c4.7-.4 8.6-3.7 10-8.3l-2.5.6 2.1-2.5C20.4 6 20.9 4.4 21 2.5z"/><path d="M2.5 21.5 15 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M15 9 9.8 14.2" stroke="#1a0509" stroke-width="1" stroke-linecap="round"/>'],
    temporal: ['Temporal', '<path d="M4.5 1.8h15v2.4h-15zM4.5 19.8h15v2.4h-15z"/><path d="M6.8 4.2h10.4c0 4.2-3 6-4.3 7.8 1.3 1.8 4.3 3.6 4.3 7.8H6.8c0-4.2 3-6 4.3-7.8-1.3-1.8-4.3-3.6-4.3-7.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.7 6.3h6.6c-.6 1.7-2.1 2.8-3.3 4.1-1.2-1.3-2.7-2.4-3.3-4.1zM8.5 18.6c.5-1.9 2.1-3.1 3.5-4 1.4.9 3 2.1 3.5 4z"/>'],
    desafiador: ['Desafiador', '<path d="M7.2 2.2h3.4v7.4h1.2V3.4h3.2v6.2h1.1V5.2h3v8.6c0 4.6-3.2 8-7.6 8-3.4 0-6.1-2-7.2-5.3L2.2 11l2.9-1.2 2.1 3.6z"/><path d="M8.4 15.6c1.6.9 4.5.9 6.4-.4" fill="none" stroke="#1a0509" stroke-width="1.3" stroke-linecap="round"/>'],
    escudo_feitico: ['Escudo de Feitiço', '<path d="M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21zm0 2.2a8.3 8.3 0 1 0 0 16.6 8.3 8.3 0 0 0 0-16.6z"/><path d="M12 5.2l1.6 5.2 5.2 1.6-5.2 1.6-1.6 5.2-1.6-5.2L5.2 12l5.2-1.6z"/>'],
    esquiva: ['Esquiva', '<path d="M13.6 2.2c4.6 1 7.9 5 7.9 9.8s-3.3 8.8-7.9 9.8c2.6-2.5 4.1-6 4.1-9.8s-1.5-7.3-4.1-9.8z"/><path d="M2 19.5c4.2 0 6.6-2 8.2-5.4 1-2.2 2-3.9 4.3-4.7M11.8 7.4l2.9 2-2 2.9M2.5 14.5h3.2M2.5 10.5h4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'],
  };
  function keywordsOf(u) {
    const all = (C[u.id].keywords || []).concat(u.extra || [], u.tf ? ['atropelar'] : [], ...(u.equip || []).map(id => C[id].grants || []));
    /* o ícone da Fúria fica sempre à mostra; as chamas (aura) só enquanto ataca: ver auraOf */
    const list = Object.keys(KEYWORDS).filter(k => k !== 'barreira' && all.includes(k) && !(k === 'escudo_feitico' && u.shieldGone));
    if (u.barrier) list.unshift('barreira');
    if (u.esquiva) list.push('esquiva');
    return list;
  }
  const keywordIcon = (k, u) => `<span class="kw ${k}" title="${KEYWORDS[k][0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${KEYWORDS[k][1]}</svg>${k === 'barreira' && u.barrier ? `<b>${u.barrier}</b>` : k === 'esquiva' && u.esquiva ? `<b>${u.esquiva}</b>` : ''}</span>`;

  /* quanto falta para o campeão subir de nível (seta como no LoR) */
  const levelProg = u => u.id === 'baldric' ? [u.seen || 0, 3] : u.id === 'amalia' ? [u.kills || 0, 2]
    : u.id === 'timur' ? [['espada', 'escudo'].filter(e => (u.equip || []).includes(e)).length, 2]
    : u.id === 'marko' ? [Math.min(E.MARKO_SPELLS, state.players[u.owner].markoSpells || 0), E.MARKO_SPELLS]
    : u.id === 'rudiguer' ? [state.players[u.owner].maxMana || 0, E.RULES.maxMana]
    : u.id === 'cleiton' ? [Math.min(3, state.players[u.owner].magmas || 0), 3]
    : u.id === 'maya' ? [Math.min(E.MAYA_COMPRAS, state.players[u.owner].drawn || 0), E.MAYA_COMPRAS] : null;
  /* arte alternativa: Marko transfigurado (Transfiguração Divina) até o fim da rodada */
  const skinOf = u => u.tf && IMG_FULL[u.id + '_tf'] ? u.id + '_tf' : u.id;
  const LVL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l7-6 7 6M5 19l7-6 7 6"/></svg>';
  function lvlBadge(u) {
    const lp = levelProg(u);
    if (!lp) return '';
    const f = Math.min(1, lp[0] / lp[1]);
    return `<span class="lvl ${f >= 1 ? 'pronto' : ''}" style="--p:${f}" title="Subir de nível: ${Math.min(lp[0], lp[1])}/${lp[1]}"><i class="v">${LVL_SVG}</i><i class="c">${LVL_SVG}</i><b>${Math.min(lp[0], lp[1])}/${lp[1]}</b></span>`;
  }
  const EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5C6.5 5 2.6 9.2 1.2 12c1.4 2.8 5.3 7 10.8 7s9.4-4.2 10.8-7C21.4 9.2 17.5 5 12 5zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-2.3a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"/></svg>';
  // o olho da previsão: gravado em ouro, com a íris de rubi (medalhão na borda do painel)
  const OLHO_ORNADO = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="olho-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#d9a94e"/><stop offset="1" stop-color="#7a5220"/></linearGradient><radialGradient id="olho-iris" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".45" stop-color="#b0182c"/><stop offset="1" stop-color="#3a040c"/></radialGradient></defs>' +
    // aberto (previsão ligada): cílios em raio, amêndoa de ouro, íris de rubi
    '<g class="aberto"><g fill="url(#olho-ouro)" stroke="#1a0408" stroke-width=".6"><path d="M20 5.5 21.4 10.2 20 11.4 18.6 10.2z"/><path d="M11.2 8.4 14 12.6 13.1 14 11.4 13.3z"/><path d="M28.8 8.4 28.6 13.3 26.9 14 26 12.6z"/><path d="M4.8 13.4 9 15.8 8.8 17.3 7 17.2z"/><path d="M35.2 13.4 33 17.2 31.2 17.3 31 15.8z"/>' +
    '<path d="M2 21Q20 4 38 21 20 38 2 21zM6.4 21Q20 33.4 33.6 21 20 8.6 6.4 21z"/></g>' +
    '<circle cx="20" cy="21" r="6.6" fill="url(#olho-iris)" stroke="url(#olho-ouro)" stroke-width="1.1"/><path d="M20 16.2Q22 21 20 25.8 18 21 20 16.2z" fill="#14020a"/><circle cx="17.8" cy="18.8" r="1.3" fill="#fff" opacity=".85"/></g>' +
    // fechado: pálpebra de ouro em arco, cílios para baixo
    '<g class="fechado" fill="url(#olho-ouro)" stroke="#1a0408" stroke-width=".6"><path d="M2 18.5Q20 33 38 18.5 20 27.6 2 18.5z"/><path d="M11 25.6 9.6 30.4 8.2 30 9.2 25.2z"/><path d="M20 27.8 21 32.6 20 33.6 19 32.6z"/><path d="M29 25.6 30.8 25.2 31.8 30 30.4 30.4z"/><path d="M4.6 22.4 2.4 26 1.6 25 3.2 21.4z"/><path d="M35.4 22.4 36.8 21.4 38.4 25 37.6 26z"/></g>' +
    '<path d="M20 34.6 21.2 37 20 38.8 18.8 37z" fill="url(#olho-ouro)" stroke="#1a0408" stroke-width=".5"/></svg>';
  const EQ_SVG = {
    espada: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.5 2 21 3.5 12.6 12l1.6 1.6-1.4 1.4-1.3-1.3-3 3 .9 2.5-1.4 1.4-1.9-2.5L3.9 20l-1-1 1.9-2.1-2.5-1.9 1.4-1.4 2.5.9 3-3L7.9 10.2 9.3 8.8l1.6 1.6z"/></svg>',
    escudo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 20 5v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5zm0 2.2L6 6.4V11c0 3.9 2.5 7.3 6 8.8z"/></svg>',
    /* machado: cabo na diagonal e lâmina larga em meia-lua */
    machado: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.2 19.4 13.6 9l1.4 1.4L4.6 20.8z"/><path fill="currentColor" d="M12.3 4.6c2.6-2.3 6.5-2.4 8.9-.3.3 3.2-.9 6.3-3.6 8.4l-1.9-1.9c1-1.3 1.3-2.8 1-4.1-1.3-.4-2.8-.1-4 .9z"/></svg>',
    /* Espadas Luminosas: duas lâminas cruzadas */
    espadas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 3h3.2l8 8-1.6 1.6-8-8zM21 3h-3.2l-8 8 1.6 1.6 8-8zM7.4 15.2l1.4 1.4-2.3 2.3.9.9-1.4 1.4-3-3 1.4-1.4.9.9zM16.6 15.2l2.1 2.5.9-.9 1.4 1.4-3 3-1.4-1.4.9-.9-2.3-2.3z"/></svg>'
  };
  /* mira com corrente: obrigado a bloquear */
  EQ_SVG.obrigado = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2.4a7.6 7.6 0 1 0 0 15.2 7.6 7.6 0 0 0 0-15.2zM11 1h2v5h-2zM11 18h2v5h-2zM1 11h5v2H1zM18 11h5v2h-5z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
  const auraOf = u => keywordsOf(u).filter(k => k !== 'furia' || u.fury);
  /* atributos da unidade; com o olho da previsão ligado, os de depois do combate (e a carta rachada de quem cai) */
  function prevStats(u, p, h, pc, hc) {
    const v = ui.prevOn && previsao(), f = v && v.units.get(u.uid);
    if (!f) return `<div class="stat p ${pc}">${p}</div><div class="stat h ${hc}">${Math.max(0, h)}</div>`;
    if (f.dead) return `<span class="prev-morre" aria-label="Cai no combate">${CAVEIRA}</span><div class="stat p ${pc}">${p}</div><div class="stat h down">0</div>`;
    const cp = f.p > p ? 'up' : f.p < p ? 'down' : pc, ch = f.h < h ? 'down' : f.h > h ? 'up' : hc;
    return `<div class="stat p ${cp} ${f.p !== p ? 'previsto' : ''}">${f.p}</div><div class="stat h ${ch} ${f.h !== h ? 'previsto' : ''}">${Math.max(0, f.h)}</div>`;
  }
  // carta que cai no combate: rachada, com fragmentos soltando-se e flutuando (só transform/opacity)
  const RACHADA = '<svg class="racha-carta" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
    ['M58 0 52 18 61 31 49 47 55 60 44 76', 'M44 76 30 84 24 102 12 110', 'M44 76 58 88 63 106 56 124 60 140', 'M49 47 70 42 84 52 100 49', 'M52 18 36 14 22 24 0 20', 'M55 60 74 70 88 66', 'M30 84 14 80 0 88', 'M63 106 80 112 100 108']
      .map(d => '<path class="r1" d="' + d + '"/><path class="r2" d="' + d + '"/>').join('') + '</svg>';
  const CAVEIRA = '<span class="prev-cacos" aria-hidden="true">' + '<i></i>'.repeat(7) + '</span>' + RACHADA;
  function unitHTML(u, opts) {
    const d = C[u.id], p = E.power(u), h = E.health(u);
    const pc = p > d.power ? 'up' : p < d.power ? 'down' : '';
    const hc = u.damage > 0 ? 'down' : E.maxHealth(u) > d.health ? 'up' : '';
    const tags = [];
    if (u.stun) tags.push('<span class="stun" title="Paralisado">Paral.</span>');
    /* equipamentos: ícones pequenos no canto (texto cobria a arte nas cartas pequenas) */
    const eqs = [];
    /* obrigado a bloquear (Carlos Martel, desafio do Marko): ícone vermelho de mira no canto */
    const quem = u.taunt && state.players.map(p => p.board.find(x => x.uid === u.taunt)).find(Boolean);
    if (quem) eqs.push(`<i class="eq obrigado" title="Obrigado a bloquear ${C[quem.id].name}">${EQ_SVG.obrigado}</i>`);
    for (const id of new Set(u.equip || [])) if (EQ_SVG[id]) eqs.push(`<i class="eq eq-${id}" title="${C[id].name}${id === 'espada' && u.honor ? ' +' + u.honor : ''}">${EQ_SVG[id]}${id === 'espada' && u.honor ? `<b>+${u.honor}</b>` : ''}</i>`);
    if (u.lock) tags.push(`<span>Incap. ${u.lock.n || u.lock.next}</span>`);
    if (opts.order) tags.push(`<span>${opts.order}º</span>`);
    const kws = keywordsOf(u);
    const fresh = !(ui.knownUnits || (ui.knownUnits = new Set())).has(u.uid + (opts.lane ? 'L' : ''));
    ui.knownUnits.add(u.uid + (opts.lane ? 'L' : ''));
    return `<div class="unit ${fresh ? 'novo' : ''} ${elClass(u.id)} ${opts.cls || ''} ${u.stun ? 'paralisado' : ''} ${kws.map(k => 'kw-' + k).join(' ')}" data-kws="${kws.join(' ')}" data-act="unit" data-uid="${u.uid}" tabindex="0" role="button" aria-label="${esc(d.short)}, ataque ${p}, vida ${h}${kws.map(k => ', ' + KEYWORDS[k][0]).join('')}">
      <img src="${IMG_ART[skinOf(u)]}" alt="">${auraOf(u).map(k => `<span class="aura a-${k}" aria-hidden="true"><i></i></span>`).join('')}${u.stun ? BOLTS : ''}<div class="kws">${kws.map(k => keywordIcon(k, u)).join('')}</div><div class="tag">${tags.join('')}</div>${/(^|\s)alvo(\s|$)/.test(opts.cls || '') ? '<span class="mira" aria-hidden="true"></span>' : ''}${opts.hits ? `<span class="mira-n" aria-hidden="true">${opts.hits}</span>` : ''}${eqs.length ? `<span class="eqs">${eqs.join('')}</span>` : ''}
      ${lvlBadge(u)}${prevStats(u, p, h, pc, hc)}</div>`;
  }

  /* escolha pedida por um efeito (Timur, Carlos, Filipe): feita tocando no campo */
  const asking = () => state && state.prompt && state.prompt.type === 'target' && myTurn() ? state.prompt : null;
  /* alvo marcado do efeito pedido agora (null se ainda não escolheu ou se o pedido mudou) */
  const askKey = a => a ? a.kind + ':' + a.source + ':' + state.logCount : '';
  const askChoice = () => { const a = asking(); return a && ui.askPick && ui.askPick.key === askKey(a) && a.targets.includes(ui.askPick.choice) ? ui.askPick.choice : null; };
  /* bloqueios marcados na tela, incluindo os obrigatórios (Carlos Martel) */
  const blocksNow = () => {
    const forced = E.forcedBlocks(state), out = {};
    for (const [i, uid] of Object.entries(ui.blocks)) if (!Object.values(forced).includes(uid)) out[i] = uid;
    return Object.assign(out, forced);
  };

  /* magia ainda não confirmada do outro jogador: só o verso, sem alvo (também no mesmo aparelho) */
  const seenSpell = it => it.id && !(it.owner !== ui.viewer && !it.shown && state.added);
  const spellTarget = u => state.stack.some(it => seenSpell(it) && it.target !== null && it.target !== undefined && [].concat(it.target).includes(u.uid));
  /* número no alvo das magias de vários alvos: ordem dos golpes, ou quantas lanças (Lanças de Terra) */
  function multiOrder(uid) {
    const t = ui.targeting, n0 = t.multi.ally ? 1 : 0, foes = t.picked.slice(n0);
    if (t.multi.repeat) { const n = foes.filter(x => x === uid).length; return n ? '×' + n : ''; }
    const i = foes.indexOf(uid);
    return i < 0 || t.multi.max === 1 ? '' : i + 1 + 'º';
  }
  const unitClass = u => (spellTarget(u) ? 'alvo ' : '') + unitClass0(u);
  function unitClass0(u) {
    const me = ui.viewer;
    /* olhando o campo durante uma reação: mostra quem corre perigo e quem pode proteger */
    if (state.prompt && ui.peek) return state.prompt.target === u.uid ? 'ameacado' : state.prompt.other === u.uid ? 'protetor' : '';
    const ask = asking();
    if (ask) return (ask.source === u.uid ? 'efeito-fonte ' : '') + (askChoice() === u.uid ? 'alvo escolhido' : ask.targets.includes(u.uid) ? 'target' : '');
    if (ui.targeting) {
      const t = ui.targeting, m = t.multi, full = m && t.picked.length >= (m.ally ? 1 : 0) + m.max;
      if (t.picked.includes(u.uid)) return 'sel' + (m && m.repeat && !full ? ' target' : '');
      return !full && t.targets.includes(u.uid) ? 'target' : '';
    }
    if (ui.attackers.includes(u.uid)) return 'sel';
    if (ui.blocker === u.uid) return 'sel';
    if (u.owner === me && myTurn() && !state.prompt && (E.canAttack(state, me) || E.context(state) === 'block')) return 'can';
    return '';
  }

  /* pontos de mana em forma de gemas */
  const gems = (n, max, cls) => `<span class="gems ${cls} ${max > 5 ? 'duas' : ''}${n > 0 ? ' tem-on' : ''}" aria-hidden="true"><b class="gn">${n}</b>${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

  /* A Alma de quem vê é de luz; a do oponente, de trevas. O baralho fica no canto. */
  const CRACKS = '<svg class="rachas" data-n="0" viewBox="0 0 100 100">' + ['M52 4 46 22 56 34 48 50', 'M48 50 30 58 22 76', 'M48 50 66 56 74 72 70 90', 'M56 34 78 28 92 38', 'M46 22 28 16 14 26', 'M30 58 18 52 6 58'].map(d => '<path d="' + d + '"/>').join('') + '</svg>';
  function hud(p) {
    const pl = state.players[p], mine = p === ui.viewer, side = mine ? 'luz' : 'trevas';
    const pick = asking() || ui.targeting;
    const targetAlma = pick && pick.targets.includes(mine ? 'alma' : 'foe_alma');
    const cracks = Math.min(6, Math.ceil((E.RULES.alma - Math.max(0, pl.alma)) / 3.4));
    const pv = ui.prevOn && previsao(), almaN = pv && pv.alma[p] ? `<b class="previsto ${pv.alma[p] < 0 ? 'perde' : 'ganha'}">${pv.almaFim[p]}</b>` : `<b>${pl.alma}</b>`;
    const orb = `<i class="orb" aria-hidden="true"><i class="cristal"></i><i class="essencia"></i>${CRACKS.replace('data-n="0"', 'data-n="' + cracks + '"')}</i><span><small>Alma</small> ${almaN}</span>${prevAlma(p)}`;
    const alma = targetAlma ? btn('almatarget', orb, `class="alma ${side} target ${askChoice() === (mine ? 'alma' : 'foe_alma') ? 'escolhido' : ''}" data-who="${mine ? 'me' : 'foe'}"`) : `<span class="alma ${side}">${orb}</span>`;
    return `<div class="hud ${mine ? 'mine' : ''}">${alma}${mine ? prevOlho() : ''}
      <div class="hinfo"><span class="who">${esc(pl.name)}</span></div>
      <span class="deckpile" aria-label="Baralho: ${pl.deck.length} cartas"><span class="back" style="background-image:url(${IMG_BACK})"></span>${pl.deck.length > 1 ? `<i class="sob s1" style="background-image:url(${IMG_BACK})"></i>` : ''}${pl.deck.length > 6 ? `<i class="sob s2" style="background-image:url(${IMG_BACK})"></i>` : ''}${pl.deck.length > 14 ? `<i class="sob s3" style="background-image:url(${IMG_BACK})"></i>` : ''}<b>${pl.deck.length}</b></span></div>`;
  }

  /* mana, reserva e ficha de ataque de cada jogador, junto do botão (como no LoR) */
  /* runas gravadas no metal: as 9 de mana e as 3 da reserva estão sempre lá (nada muda de tamanho nem de lugar).
     acesa = mana disponível; vazia = gasta (drenada); selada = ainda não alcançada (mana máxima da partida) */
  const runas = (n, max, total, cls) => `<span class="gems runas ${cls}${n > 0 ? ' tem-on' : ''}" aria-hidden="true"><b class="gn">${n}</b>${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : i < max ? 'vazia' : 'selada'}"></i>`).join('')}</span>`;
  /* mana, reserva e ficha de ataque de cada jogador: placas de metal presas ao engaste do botão (como no LoR).
     A ficha tem um encaixe próprio em cada placa, sempre presente: trocar de dono não mexe em nada. */
  function recursos(p) {
    const pl = state.players[p], mine = p === ui.viewer;
    const holds = state.attackToken === p, used = holds && state.tokenUsed && !pl.rally;
    const label = used ? 'Ataque usado' : holds ? 'Ficha de ataque' : 'Ataque extra';
    const token = holds || pl.rally ? `<span class="token ${used ? 'used' : ''}" role="img" aria-label="${label}">${window.Fx.tokenIcon(holds ? 'both' : 'axe')}<small>${label}</small></span>` : '';
    const mana = `<div class="rec-linha mana" aria-label="Mana ${pl.mana} de ${pl.maxMana}">${runas(pl.mana, pl.maxMana, E.RULES.maxMana, 'azul')}</div>`;
    /* reserva queimada pelo Marko nível 2: as runas ficam carbonizadas até o fim da partida */
    const res = `<div class="rec-linha reserva ${pl.noReserve ? 'queimada' : ''}" aria-label="${pl.noReserve ? 'Reserva destruída pelo Marko' : 'Reserva ' + pl.spellMana + ' de ' + E.RULES.maxSpellMana}" ${pl.noReserve ? 'title="Reserva destruída pelo Marko"' : ''}><i class="sigilo" aria-hidden="true"></i>${runas(pl.noReserve ? 0 : pl.spellMana, pl.noReserve ? 0 : E.RULES.maxSpellMana, E.RULES.maxSpellMana, 'roxa')}</div>`;
    return `<div class="recursos placa ${mine ? 'meus' : 'deles'}"><span class="tokenslot" data-slot="${p}"><i class="encaixe" aria-hidden="true"></i>${token}</span><div class="placa-runas">${mine ? mana + res : res + mana}</div></div>`;
  }

  /* atacantes escolhidos mas ainda não confirmados, na ordem em que vão bater */
  const stagedNow = () => state.combat || ui.targeting || state.prompt ? [] : ui.attackers.filter(uid => E.findUnit(state, uid));

  /* Desafiador (Marko) escolhe o inimigo ainda no posicionamento: arrasta-o para a casa em frente.
     desafiosNow() = {atacante: inimigo} só com o que ainda vale na mesa. */
  const desafiador = uid => { const u = E.findUnit(state, uid); return !!u && E.hasKw(u, 'desafiador'); };
  const podeDesafiar = (tgt, src) => { const t = E.findUnit(state, tgt); return !!t && t.owner !== ui.viewer && !t.stun && !t.taunt && E.canBlock(state, tgt, src); };
  function desafiosNow() {
    const out = {}, staged = stagedNow();
    for (const [k, v] of Object.entries(ui.desafios || {})) if (staged.includes(+k) && desafiador(+k) && podeDesafiar(v, +k) && !Object.values(out).includes(v)) out[k] = v;
    return out;
  }

  /* Previsão do combate (como no LoR). O motor é determinístico: copia a partida, aplica o ataque ou os
     bloqueios montados na tela e passa a vez dos dois até o combate acabar. Sem bloqueio montado, o
     defensor bloqueia só o obrigatório. Devolve a variação de cada Alma e como fica cada unidade
     (null se não há o que prever ou se algo pedir uma escolha que a tela não sabe). Só visual. */
  let prevCache = { key: '', val: null };
  function previsao() {
    if (!state || state.phase !== 'play' || ui.playing || ui.replayV || ui.screen !== 'game' || ui.intro) return null;
    if (ui.net && ui.net.espectador) return null;
    const me = ui.viewer, c = state.combat, acts = [];
    if (!c) {
      const units = stagedNow();
      if (!units.length || state.stack.length || E.whoActs(state) !== me) return null;
      const des = desafiosNow(), challenges = {};
      for (const uid of units) if (desafiador(uid)) challenges[uid] = des[uid] || 0;
      acts.push(Object.keys(challenges).length ? { type: 'attack', player: me, units, challenges } : { type: 'attack', player: me, units });
    } else if (c.step === 'block' && c.attacker !== me && E.whoActs(state) === me) acts.push({ type: 'block', player: me, blocks: blocksNow() });
    const key = JSON.stringify([state.seq, state.logCount, state.stack.length, me, acts]);
    if (prevCache.key === key) return prevCache.val;
    let val = null;
    try {
      const s = typeof structuredClone === 'function' ? structuredClone(state) : JSON.parse(JSON.stringify(state));
      s.sim = true;
      let ok = acts.every(a => E.apply(s, a).ok);
      for (let i = 0; ok && i < 60 && s.combat && s.phase === 'play'; i++) {
        const who = E.whoActs(s), pr = s.prompt;
        let a;
        if (pr) {
          /* escolhas no meio do combate: a mais neutra (não usar, primeira opção) */
          const choice = pr.type === 'ava' || pr.type === 'municao' ? E.MUNITIONS[0] : pr.type === 'equip' ? pr.options[0]
            : pr.type === 'target' ? (pr.optional ? 'skip' : pr.targets[0]) : 'no';
          a = { type: 'answer', player: who, choice };
        } else if (E.context(s) === 'block') a = { type: 'block', player: who, blocks: E.forcedBlocks(s) };
        else a = { type: 'ok', player: who };
        ok = E.apply(s, a).ok;
      }
      if (ok && !s.combat) {
        const units = new Map();
        state.players.forEach((pl, i) => pl.board.forEach(u => {
          const v = s.players[i].board.find(x => x.uid === u.uid);
          units.set(u.uid, v ? { p: E.power(v), h: E.health(v), dead: false } : { dead: true });
        }));
        const alma = s.players.map((pl, i) => pl.alma - state.players[i].alma);
        const muda = alma.some(Boolean) || [...units].some(([uid, v]) => { const u = E.findUnit(state, uid); return v.dead || v.p !== E.power(u) || v.h !== E.health(u); });
        if (muda) val = { alma, almaFim: s.players.map(pl => pl.alma), units };
      }
    } catch (e) { val = null; /* previsão é só ajuda: nunca atrapalha a partida */ }
    prevCache = { key, val };
    if (!val) ui.prevOn = false;
    return val;
  }
  /* selo sobre a Alma (−3 vermelho, +2 verde) e o olho que mostra o resultado na mesa */
  const prevAlma = p => { const v = previsao(), d = v && v.alma[p]; return d ? `<em class="prev-alma ${d < 0 ? 'perde' : 'ganha'}" aria-label="Previsão: ${d < 0 ? 'perde' : 'ganha'} ${Math.abs(d)}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : ''; };
  const prevOlho = () => previsao() ? btn('prevolho', OLHO_ORNADO, `class="olho-prev ${ui.prevOn ? 'on' : ''}" aria-pressed="${ui.prevOn ? 'true' : 'false'}" aria-label="Ver o resultado previsto do combate" title="Ver o resultado previsto do combate"`) : '';

  function bench(p) {
    if (ui.knownUnits) for (const k of [...ui.knownUnits]) if (/L$/.test(k) && !(state.combat || stagedNow().length || foePreview().attackers.length)) ui.knownUnits.delete(k);
    const inLane = new Set();
    if (state.combat) state.combat.lanes.forEach(l => { inLane.add(l.a); if (l.b) inLane.add(l.b); });
    const mine = state.combat && E.context(state) === 'block' && state.combat.attacker !== ui.viewer && myTurn() ? blocksNow() : ui.blocks;
    Object.values(mine).forEach(uid => inLane.add(uid));
    Object.values(forcadosVisiveis()).forEach(uid => inLane.add(uid));
    const foe = foePreview();
    Object.values(foe.blocks).forEach(uid => inLane.add(uid));
    stagedNow().concat(foe.attackers).forEach(uid => inLane.add(uid));
    Object.values(desafiosNow()).concat(Object.values(foe.desafios)).forEach(uid => inLane.add(uid));
    const units = state.players[p].board.filter(u => !inLane.has(u.uid));
    let out = units.map(u => unitHTML(u, { cls: unitClass(u) + ((ui.pick || []).includes(u.uid) ? ' escolhida' : ''), order: ui.targeting && ui.targeting.multi ? 0 : ui.attackers.indexOf(u.uid) + 1, hits: hitsOf(u.uid) })).join('');
    for (let i = units.length; i < 5; i++) out += '<div class="slot"></div>';
    return `<div class="bench ${p === ui.viewer ? 'mine' : ''}">${out}</div>`;
  }

  /* selo com a ordem (ou ×N) dos alvos de uma magia de vários alvos, no banco e nas faixas de combate */
  const hitsOf = uid => ui.targeting && ui.targeting.multi ? multiOrder(uid) : '';
  /* magia sendo preparada (escolhendo alvos): a minha aparece no centro; a do oponente, online, de verso */
  /* guia ao lado da magia (como no LoR): o que fazer agora, em poucas palavras, e como cancelar.
     posicionada = já está na pilha, ainda sem confirmar. */
  const SETA_VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5v6a5 5 0 0 1-5 5H6"/><path d="M10 12l-4 4 4 4"/></svg>';
  function guiaMagia(id, posicionada) {
    let txt = '';
    if (posicionada) txt = 'Confirme no botão de ação.';
    else {
      const t = ui.targeting, m = t.multi;
      if (m) {
        const n0 = m.ally ? 1 : 0, foes = t.picked.length - n0;
        if (m.ally && !t.picked.length) txt = 'Selecione um aliado.';
        else if (t.id === 'fissura') txt = foes ? 'Confirme sua seleção.' : 'Selecione um inimigo.';
        else if (foes >= m.max) txt = 'Confirme sua seleção.';
        else txt = `${m.repeat ? `Escolha até ${m.max} alvos` : `Escolha até ${m.max} inimigos`} (${Math.max(0, foes)}/${m.max})${foes >= m.min ? ' ou confirme' : ''}.`;
      } else {
        const alvo = C[id].target;
        txt = alvo === 'enemy' ? 'Selecione um inimigo.' : alvo === 'ally' ? 'Selecione um aliado.' : alvo === 'ally_or_alma' ? 'Selecione um aliado ou a sua Alma.' : alvo === 'unit' ? 'Selecione uma unidade.' : 'Selecione um alvo.';
      }
    }
    return `<div class="guia-magia" role="status"><b class="gm-nome">${esc(C[id].short)}</b><span class="gm-txt">${esc(txt)}</span><span class="gm-volta">${SETA_VOLTA}Arraste de volta para a mão para cancelar</span></div>`;
  }
  const planejada = () => ui.targeting && myTurn() && C[ui.targeting.id] && C[ui.targeting.id].type === 'magia' && !ui.targeting.replace ? ui.targeting.id : null;

  function arena() {
    let out = '';
    const c = state.combat;
    if (c) {
      const me = ui.viewer, blocking = E.context(state) === 'block' && c.attacker !== me && !state.prompt && myTurn();
      const theirs = foePreview().blocks;
      const marked = blocking ? blocksNow() : Object.assign({}, forcadosVisiveis(), ui.blocks, theirs);
      const lanes = c.lanes.map((l, i) => {
        const a = E.findUnit(state, l.a);
        const bUid = l.b || marked[i];
        const b = bUid ? E.findUnit(state, bUid) : null;
        const top = a ? unitHTML(a, { lane: 1, cls: unitClass(a) + ' atacante', hits: hitsOf(a.uid) }) : '<div class="slot">saiu</div>';
        const open = blocking && ui.blocker && !marked[i] && E.canBlock(state, ui.blocker, l.a);
        let bot;
        if (b) bot = unitHTML(b, { lane: 1, cls: unitClass(b) + (theirs[i] === b.uid ? ' previa' : ''), hits: hitsOf(b.uid) });
        else if (open) bot = btn('lane', 'bloquear aqui', `class="slot open" data-i="${i}"`);
        else bot = `<div class="slot">${l.blocked ? 'bloqueador saiu' : 'sem bloqueio'}</div>`;
        return `<div class="lane">${c.attacker === me ? bot + top : top + bot}</div>`;
      }).join('');
      out += `<div class="lanes" style="--n:${Math.max(1, c.lanes.length)}">${lanes}</div>`;
    }
    const staged = stagedNow();
    if (!c && staged.length) {
      const des = desafiosNow();
      const lanes = staged.map((uid, i) => {
        const alvo = des[uid] ? E.findUnit(state, des[uid]) : null;
        const topo = alvo ? unitHTML(alvo, { lane: 1, cls: 'desafiado', hits: hitsOf(alvo.uid) })
          : desafiador(uid) ? `<div class="slot desafio" data-i="${i}"><b>${i + 1}º golpe</b><small>Arraste um inimigo para desafiar</small></div>`
          : `<div class="slot">${i + 1}º golpe</div>`;
        return `<div class="lane">${topo}${unitHTML(E.findUnit(state, uid), { lane: 1, cls: 'sel', hits: hitsOf(uid) })}</div>`;
      }).join('');
      out += `<div class="lanes staged" style="--n:${staged.length}">${lanes}</div>`;
    }
    const coming = foePreview().attackers;
    if (coming.length) {
      const fdes = foePreview().desafios;
      const lanes = coming.map((uid, i) => {
        const alvo = fdes[uid] ? E.findUnit(state, fdes[uid]) : null;
        return `<div class="lane">${unitHTML(E.findUnit(state, uid), { lane: 1, cls: 'previa', hits: hitsOf(uid) })}${alvo ? unitHTML(alvo, { lane: 1, cls: 'previa desafiado', hits: hitsOf(alvo.uid) }) : `<div class="slot">${i + 1}º golpe</div>`}</div>`;
      }).join('');
      out += `<div class="lanes staged" style="--n:${coming.length}">${lanes}</div>`;
    }
    /* efeito de unidade esperando alvo: a carta fica no centro, como uma magia, até confirmar */
    const pedido = asking(), escolha = askChoice(), fonte = pedido && E.findUnit(state, pedido.source);
    if (fonte && escolha !== null && !state.stack.length) {
      const alvoU = typeof escolha === 'number' ? E.findUnit(state, escolha) : null;
      const alvoNome = alvoU ? C[alvoU.id].short : escolha === 'alma' ? 'sua Alma' : 'Alma inimiga';
      out += `<div class="centro efeito" aria-live="polite"><div class="feiticos">${btn('zoomid', `<img src="${IMG_ART[fonte.id] || IMG_FULL[fonte.id]}" alt="" draggable="false">`, `class="feitico meu prox" data-id="${fonte.id}" aria-label="Ler ${esc(C[fonte.id].name)}"`)}</div><div class="stackcap">${esc(C[fonte.id].short)} em ${esc(alvoNome)}</div></div>`;
    }
    const plano = planejada(), planoDeles = !plano && foePreview().spell;
    const chipPlano = plano ? btn('zoomid', `<img src="${IMG_ART[plano] || IMG_FULL[plano]}" alt="" draggable="false"><i class="volta" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 5v6a5 5 0 0 1-5 5H6"/><path d="M10 12l-4 4 4 4"/></svg></i>`, `class="feitico meu prox planejada retiravel" data-id="${plano}" aria-label="Ler ${esc(C[plano].name)}. Arraste de volta para a mão para cancelar"`)
      : planoDeles ? `<span class="feitico deles prox planejada" role="img" aria-label="${esc(state.players[1 - ui.viewer].name)} está preparando uma magia"><i class="back stackback" style="background-image:url(${IMG_BACK})" aria-hidden="true"></i></span>` : '';
    const capPlano = plano ? guiaMagia(plano, false) : planoDeles ? `<div class="stackcap">${esc(state.players[1 - ui.viewer].name)} está preparando uma magia</div>` : '';
    if (chipPlano && !state.stack.length) out += `<div class="centro" aria-live="polite"><div class="feiticos">${chipPlano}</div>${capPlano}</div>`;
    if (state.stack.length) {
      const next = state.stack[state.stack.length - 1];
      const chips = state.stack.slice().reverse().map((it, i) => {
        if (!seenSpell(it)) return `<span class="feitico deles ${i === 0 ? 'prox' : ''}" title="${esc(state.players[it.owner].name)} posicionou uma magia" role="img" aria-label="Magia de ${esc(state.players[it.owner].name)} ainda escondida"><i class="back stackback" style="background-image:url(${IMG_BACK})" aria-hidden="true"></i><b>${i + 1}</b></span>`;
        const mineTop = i === 0 && it.owner === ui.viewer && !it.shown && state.added && myTurn() && !state.prompt;
        return btn('zoomid', `<img src="${IMG_ART[it.id] || IMG_FULL[it.id]}" alt="" draggable="false"><b>${i + 1}</b>${mineTop ? '<i class="volta" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 5v6a5 5 0 0 1-5 5H6"/><path d="M10 12l-4 4 4 4"/></svg></i>' : ''}`, `class="feitico ${it.owner === ui.viewer ? 'meu' : 'deles'} ${i === 0 ? 'prox' : ''} ${mineTop ? 'retiravel' : ''}" data-id="${it.id}" aria-label="Ler ${esc(C[it.id].name)}, de ${esc(state.players[it.owner].name)}"`);
      }).join('');
      const t0 = seenSpell(next) ? E.findUnit(state, Array.isArray(next.target) ? next.target[0] : next.target) : null;
      const cap = seenSpell(next) ? `${esc(state.players[next.owner].name)}: ${esc(C[next.id].short)}${t0 ? ' em ' + esc(C[t0.id].short) : ''}` : `${esc(state.players[next.owner].name)} posicionou uma magia`;
      const minha = state.added && next.id && next.owner === ui.viewer && !next.shown && myTurn() && !state.prompt;
      out += chipPlano ? `<div class="centro" aria-live="polite"><div class="feiticos">${chipPlano}${chips.replace(/ prox /, ' ')}</div>${capPlano}</div>`
        : `<div class="centro" aria-live="polite"><div class="feiticos">${chips}</div>${minha ? guiaMagia(next.id, true) : `<div class="stackcap">${cap}</div>`}</div>`;
    }
    return `<section class="arena">${out}</section>`;
  }

  /* botão principal redondo, como no LoR: colorido quando dá para tocar, apagado quando não;
     o texto diz o que está acontecendo. Os outros botões ficam pequenos embaixo. */
  function actions() {
    const html = actions0();
    if (!html || typeof document === 'undefined') return html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const box = tpl.content.firstElementChild;
    if (!box) return html;
    const btns = [...box.querySelectorAll('button')];
    let main = btns.find(b => b.classList.contains('main') && !b.disabled) || btns.find(b => b.dataset.act === 'skipreplay');
    const hintEl = box.querySelector('.hint'), dez = box.querySelector('.dez');
    const ask = myTurn() && (asking() || ui.targeting);
    let label = '';
    if (!main) {
      if (ui.playing) label = state.combat ? 'Combate' : 'Efeito';
      else if (state.phase === 'over') return '';
      else if (ui.replayV) label = 'Replay';
      else if (ui.net && ui.net.espectador) label = 'Assistindo';
      else if (!myTurn()) label = ui.bot ? 'Turno do bot' : 'Turno do oponente';
      else if (ask) label = 'Selecionar alvo';
      else label = 'Aguarde';
    }
    const disabledMain = !main && btns.find(b => b.classList.contains('main'));
    if (disabledMain) { label = disabledMain.textContent; }
    const others = btns.filter(b => b !== main && b !== disabledMain).map(b => { b.classList.remove('main'); b.classList.add('sec'); return b.outerHTML; }).join('');
    if (main) { main.classList.add('orbe', 'ativo'); main.classList.remove('main'); main.insertAdjacentHTML('afterbegin', '<i class="orbe-luz" aria-hidden="true"></i>'); }
    const orb = main ? main.outerHTML : `<span class="orbe apagado" role="status">${esc(label)}</span>`;
    const err = ui.error ? `<p class="aviso-acao">${esc(ui.error)}</p>` : '';
    /* magia sendo preparada ou posicionada: a instrução fica no guia ao lado dela (guiaMagia), não aqui */
    const tip = !err && hintEl && !planejada() && (ask || E.context(state) === 'block' && ui.blocker || ui.net && !myTurn()) ? `<p class="dica-acao">${hintEl.innerHTML}</p>` : '';
    return `<div class="actions orbecol">${tip}${err}${orb}${others ? `<div class="secs">${others}</div>` : ''}${dez ? dez.outerHTML : ''}</div>`;
  }

  function actions0() {
    if (ui.playing) return `<div class="actions row center"><div class="hint">${state.combat ? 'Combate' : 'Efeito'} em andamento…</div>${btn('skipreplay', 'Pular animação')}</div>`;
    const me = ui.viewer, ctx = E.context(state);
    let hint = '', buttons = '';
    if (!myTurn()) {
      const who = esc((state.players[E.whoActs(state)] || {}).name || '');
      if (state.phase === 'over') return '';
      if (!ui.net) return `<div class="actions row center"><div class="hint pensando">${ui.error ? `<b style="color:var(--bad)">${esc(ui.error)}</b>` : `${who} está pensando<span class="pontos"></span>`}</div></div>`;
      hint = ui.net.status !== 'on' ? 'Aguardando a conexão.' : ui.net.waiting ? 'Enviando…' : `Vez de ${who}.`;
      const pv = foePreview(), a = pv.attackers.length, b = Object.keys(pv.blocks).length;
      if (ui.net.status === 'on' && a) hint = `${who} está montando o ataque: ${a} atacante${a > 1 ? 's' : ''}.`;
      else if (ui.net.status === 'on' && b) hint = `${who} está escolhendo os bloqueios: ${b} até agora.`;
      return `<div class="actions row center"><div class="hint">${ui.error ? `<b style="color:var(--bad)">${esc(ui.error)}</b>` : hint}</div></div>`;
    }
    const ask = asking();
    if (ask) {
      hint = {
        barrier: 'Timur: toque num aliado para dar Barreira 1.',
        stun: (E.findUnit(state, ask.source) || {}).id === 'marcus' ? 'Marcus: toque num inimigo para paralisar até o fim da rodada.' : 'Timur: toque num inimigo para paralisar até a próxima rodada.',
        taunt: 'Carlos Martel: se quiser, toque no inimigo que será obrigado a bloqueá-lo (ou Não usar).',
        filipe: 'Filipe: toque no inimigo que vai sofrer 2 de dano.',
        amalia: 'Amalia: toque na criatura inimiga que ela vai atacar.',
        faelin: 'Faelin: toque numa unidade ou numa Alma para causar 1 de dano.',
        dante: 'Dante: toque numa Alma ou numa unidade para curar 2.',
        desafio: 'Desafiador: toque no inimigo que será obrigado a bloqueá-lo.',
        rudiguer: 'Rüdiguer: antes dos golpes, toque no aliado que vai trocar de posição com ele (ou Não usar).',
        temporal: 'Rüdiguer: toque no aliado que recebe o Temporal até a próxima rodada (ou Não usar).'
      }[ask.kind] || '';
      if (askChoice() !== null) { hint = 'Confira o alvo e confirme (toque em outro para trocar).'; buttons = btn('askok', 'Confirmar alvo', 'class="main"'); }
      if (ask.optional) buttons += btn('answer', 'Não usar', 'data-c="skip"');
    } else if (state.prompt) {
      hint = '';
      if (ui.peek) {
        const q = question();
        hint = q.text ? q.text.replace(/&#39;/g, "'") : q.title;
        return `<div class="actions row center"><div class="hint">${hint}</div>${btn('unpeek', 'Voltar à decisão', 'class="main"')}</div>`;
      }
    } else if (ui.targeting && ui.targeting.multi) {
      const t = ui.targeting, m = t.multi, n0 = m.ally ? 1 : 0, n = t.picked.length, foes = n - n0;
      const nome = C[t.id].short;
      hint = m.ally && !n ? `${nome}: toque no seu aliado.`
        : t.id === 'fissura' ? 'Toque no inimigo que recebe o dano.'
        : m.repeat ? `Toque nos inimigos: cada toque é 1 de dano (${foes}/${m.max}; pode repetir).`
        : `Toque nos inimigos na ordem dos golpes (${foes}/${m.max}).`;
      if (foes >= m.min) buttons = btn('chain', m.max === 1 ? 'Lançar' : `Lançar em ${foes}`, 'class="main"');
      if (m.repeat && foes) buttons += btn('desfaz', 'Desfazer');
      /* magia: cancela-se arrastando de volta à mão (guia ao lado da magia); o botão não cancela */
      if (!planejada()) buttons += btn('cancel', 'Cancelar');
    } else if (ui.targeting) {
      hint = ui.targeting.replace ? 'Campo cheio: toque na unidade que será destruída para invocar ' + C[ui.targeting.id].short + '.' : 'Escolha o alvo de ' + C[ui.targeting.id].short + '.';
      buttons = planejada() ? '' : btn('cancel', 'Cancelar');
    } else if (ctx === 'block') {
      const n = Object.keys(blocksNow()).length;
      hint = Object.keys(E.forcedBlocks(state)).length ? 'Há um bloqueio obrigatório já marcado. Arraste outras unidades até os atacantes e confirme.' : 'Defenda: arraste uma unidade sua até o espaço em frente ao atacante. Arraste de volta ao banco para tirar.';
      buttons = btn('block', n ? `Confirmar ${n} bloqueio${n > 1 ? 's' : ''}` : 'Não bloquear', 'class="main"');
    } else if (ctx === 'combat') {
      hint = state.added ? 'Confirme para o oponente poder responder.' : 'Você pode usar magias rápidas antes do combate.';
      buttons = btn('ok', state.added ? 'Confirmar magia' : 'Resolver combate', 'class="main"');
    } else if (ctx === 'response') {
      hint = state.added ? 'Você pode somar outra magia rápida ou confirmar.' : 'Responda com uma magia rápida ou deixe resolver.';
      buttons = btn('ok', state.added ? 'Confirmar magia' : 'Deixar resolver', 'class="main"');
    } else {
      const canAtk = E.canAttack(state, me);
      const extra = E.lockCost(state, ui.attackers);
      hint = canAtk ? 'Arraste cartas para o campo. Para atacar, arraste suas unidades para o campo de combate.' : 'Arraste ou toque numa carta para jogar, ou passe.';
      if (ui.attackers.length) buttons += btn('attack', `Atacar com ${ui.attackers.length}${extra ? ` (paga ${extra} de mana)` : ''}`, `class="main" ${extra > state.players[me].mana ? 'disabled' : ''}`);
      if (stuck() && myTurn()) hint = 'Sem jogadas possíveis: passando a vez…';
      if (state.added) { hint = 'Magia posicionada em segredo. Confirme para o oponente poder responder.'; buttons = btn('ok', 'Confirmar magia', 'class="main"'); }
      else buttons += btn('ok', state.passes ? 'Encerrar rodada' : 'Passar a vez', ui.attackers.length ? '' : 'class="main"');
    }
    return `<div class="actions row center"><div class="hint">${ui.error ? `<b style="color:var(--bad)">${esc(ui.error)}</b>` : esc(hint)}</div>${buttons}${tenBar()}</div>`;
  }

  function hand() {
    const me = ui.viewer;
    const list = state.players[me].hand;
    const cards = list.map((c, i) => {
      const ok = myTurn() && E.canPlay(state, me, c.uid).ok;
      const cost = E.costOf(c);
      return `<div class="hcard ${ok ? 'on' : 'off'} ${ui.handOpen && ui.handSel === c.uid ? 'escolhida' : ''} ${elClass(c.id)} ${C[c.id].fleeting ? 'fugaz' : ''}" style="--i:${i}">${btn('hand', img(c.id), `class="img-btn" data-uid="${c.uid}"`)}${C[c.id].fleeting ? '<i class="fugaz-fx" aria-hidden="true"><b></b><b></b></i>' : ''}${losango(cost, `cost ${cost < C[c.id].cost ? 'low desc' : ''} ${ok ? '' : 'gasta'}`)}</div>`;
    }).join('');
    return `<div class="hand ${ui.handOpen ? 'aberta' : ''}" style="--n:${list.length}" aria-label="Sua mão">${cards || '<span class="muted">Mão vazia.</span>'}</div>`;
  }

  /* olho dourado da Maya sobre a carta revelada do oponente */
  const OLHO_MAYA = '<svg viewBox="0 0 40 24"><path d="M2 12C8 3 32 3 38 12 32 21 8 21 2 12z" fill="#1a0e04" stroke="#f0c766" stroke-width="2"/><circle cx="20" cy="12" r="6.5" fill="#f0c766"/><circle cx="20" cy="12" r="2.6" fill="#1a0e04"/><path d="M20 1v3M9 4l2 2.4M31 4l-2 2.4" stroke="#f0c766" stroke-width="1.6" stroke-linecap="round"/></svg>';
  /* a mão do oponente: só a ponta das costas das cartas aparecendo no alto da mesa, dá para contar */
  const foeFan = p => {
    const n = state.players[p].hand.length;
    return `<button type="button" data-act="foefan" class="foehand ${ui.foeOpen ? 'aberta' : ''}" style="--n:${n};--bk:url(${IMG_BACK})" aria-label="${esc(state.players[p].name)} tem ${n} ${n === 1 ? 'carta' : 'cartas'} na mão. Toque para ${ui.foeOpen ? 'recolher' : 'ampliar'}">${state.players[p].hand.map((c, i) => c.revealed && c.id && IMG_FULL[c.id] ? `<i class="revelada" data-cid="${c.id}" style="--i:${i};--a:${((i - (n - 1) / 2) * 4).toFixed(1)}deg;background-image:url(${IMG_FULL[c.id]})"><b class="olho-maya" aria-hidden="true">${OLHO_MAYA}</b></i>` : `<i style="--i:${i};--a:${((i - (n - 1) / 2) * 4).toFixed(1)}deg;background-image:url(${IMG_BACK})"></i>`).join('')}</button>`;
  };

  /* cartas jogadas, da mais antiga (alto) à mais nova (embaixo), separadas por rodada */
  function histPanel() {
    const list = (state.hist || []).slice(-24);
    let last = -1, items = '';
    for (const h of list) {
      if (h.round !== last) { last = h.round; items += `<li class="rod">Rodada ${h.round}</li>`; }
      items += `<li class="${h.p === ui.viewer ? 'meu' : 'deles'}">${btn('zoomid', `<img src="${IMG_ART[h.id] || IMG_FULL[h.id]}" alt="" draggable="false">`, `class="img-btn" data-id="${h.id}" aria-label="Ler ${esc(C[h.id].name)}"`)}</li>`;
    }
    return `<aside class="hist" aria-label="Cartas jogadas"><ol>${items || '<li class="rod">Nenhuma carta jogada ainda</li>'}</ol>${btn('hist', 'Fechar', 'class="fechar"')}</aside>`;
  }

  function board() {
    const me = ui.viewer, foe = 1 - me;
    const unread = ui.net ? window.Chat.unread() : 0;
    return `<div class="mesa ${state.phase === 'mulligan' ? 'mulling' : ''}${planejada() || foePreview().spell ? ' com-plano' : ''}"><div class="top"><img src="${IMG_ICON}" alt="" width="30" height="30"><h2>Rodada ${state.round} · vez de ${esc(state.players[ui.net ? E.whoActs(state) : me].name)}</h2>${clockBar()}
      ${ui.net && !ui.net.espectador ? btn('chat', `${icon('chat')}<span class="badge" ${unread ? '' : 'hidden'}>${unread}</span>`, 'class="icobtn chatbtn" aria-label="Conversa"') : ''}${window.Fx.playlist().length ? btn('musica', icon('note'), 'class="icobtn" aria-label="Músicas"') : ''}${btn('hist', icon('hist'), `class="icobtn ${ui.histOpen ? 'on' : ''}" aria-label="Cartas jogadas" aria-pressed="${!!ui.histOpen}"`)}${btn('settings', icon('gear'), 'class="icobtn" aria-label="Configurações"')}</div>
      ${ui.net && ui.net.espectador ? `<div class="selo-assistir" role="status">${icon('olho')} Assistindo · ${esc(state.players[0].name)} × ${esc(state.players[1].name)}</div>` : plateia() ? `<div class="selo-assistir" role="status" aria-label="${plateia()} assistindo">${icon('olho')} ${plateia()}</div>` : ''}${ui.histOpen ? histPanel() : ''}${foeFan(foe)}${hud(foe)}${bench(foe)}${arena()}${bench(me)}${hud(me)}${hand()}<div class="lado-acao">${recursos(foe)}${actions()}${recursos(me)}</div></div>`;
  }

  /* opções: cada assunto na sua aba, cada ajuste na sua linha */
  /* Vídeo › Tela: no Windows, modo e resolução (o aplicativo guarda e aplica desde a abertura);
     no navegador, só tela cheia; no Android o app já é sempre tela cheia */
  const MODOS_TELA = [['cheia', 'Tela cheia'], ['semborda', 'Tela cheia em janela'], ['janela', 'Janela']];
  function telaOpcoes(playing, line, chips) {
    const sec = '<h3 class="opt-sec">Tela</h3>';
    if (window.APP && window.APP.android) return '';
    const t = ui.telaPC;
    if (window.almasApp && window.almasApp.tela) {
      if (!t) return sec + '<p class="muted">Lendo a tela…</p>';
      /* trocar entre com e sem moldura reabre a janela: só fora da partida */
      const reabre = v => playing && (v === 'semborda' ? t.moldura : v === 'janela' ? !t.moldura : false);
      const res = t.resolucoes.map(([w, h]) => [w + 'x' + h, w + ' × ' + h + (w === 1920 && h === 1080 ? ' (Full HD)' : w === 2560 && h === 1440 ? ' (2K)' : w === 3840 && h === 2160 ? ' (4K)' : '') + (t.monitor && w === t.monitor.width && h === t.monitor.height ? ' · monitor' : '')]);
      return sec + line('Modo de exibição', 'Tela cheia ocupa o monitor inteiro; Tela cheia em janela também, sem bordas, e deixa trocar de programa mais rápido; Janela tem bordas e o tamanho escolhido abaixo.' + (playing ? ' Trocar entre Janela e Tela cheia em janela reabre o jogo: só fora da partida.' : ''),
          chips('telamodo', 'Modo de exibição', MODOS_TELA, t.modo, reabre))
        + line('Resolução', t.modo === 'janela' ? 'Tamanho da janela do jogo, em pixels reais (já conta a escala do Windows). Do tamanho do monitor, a janela fica maximizada.' : `Vale no modo Janela. Agora o jogo usa a do monitor (${t.monitor.width} × ${t.monitor.height}).`,
          `<select id="resolucao" aria-label="Resolução" ${t.modo === 'janela' ? '' : 'disabled'}>${res.some(r => r[0] === t.largura + 'x' + t.altura) ? '' : `<option selected>${t.largura} × ${t.altura}</option>`}${res.map(([v, l]) => `<option value="${v}" ${v === t.largura + 'x' + t.altura ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
    }
    return sec + line('Tela cheia', 'O jogo é sempre na horizontal. Atalho: F11.', btn('fullscreen', document.fullscreenElement ? 'Sair da tela cheia' : 'Entrar em tela cheia', 'class="main"'));
  }

  const SETTABS = [['geral', 'Geral'], ['video', 'Vídeo'], ['audio', 'Áudio'], ['partida', 'Partida']];
  function settingsView() {
    const playing = ui.screen === 'game' && state, tab = SETTABS.some(x => x[0] === ui.setTab) ? ui.setTab : 'geral';
    const line = (title, desc, control) => `<div class="opt"><div class="optt"><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</div><div class="optc">${control}</div></div>`;
    const sec = t => `<h3 class="opt-sec">${t}</h3>`;
    const chips = (act, label, list, cur, off) => `<div class="row" role="group" aria-label="${label}">${list.map(([v, l]) => btn(act, l, `class="chip ${cur === v ? 'on' : ''}" data-v="${v}" aria-pressed="${cur === v}" ${off && off(v) ? 'disabled' : ''}`)).join('')}</div>`;
    const pc = !window.APP || !window.APP.android ? matchMedia('(pointer:fine)').matches || (window.APP && window.APP.windows) : false;
    const sw = (act, on, extra) => btn(act, on ? 'Ligado' : 'Desligado', `class="chave ${on ? 'on' : ''}" role="switch" aria-checked="${on}" ${extra || ''}`);
    let body = '';
    if (tab === 'geral') {
      body = sec('Jogo') + line('Diálogos entre personagens', 'Balões de fala sobre as cartas durante a partida.', sw('talk', !window.Talk.off()))
        + (playing && ui.net ? '' : line('Esconder a mão ao passar o aparelho', 'Só vale no modo local entre dois jogadores.', `<label class="check"><input type="checkbox" id="hide" ${ui.hide ? 'checked' : ''}> <span class="muted">Ativado</span></label>`))
        + line('Regras', 'Como o jogo funciona e como interpreta as cartas.', btn('rules', 'Abrir'))
        + (pc ? sec('Atalhos do teclado') + line('F11', 'Entra e sai da tela cheia.', '') + line('Esc', 'Volta: fecha o que estiver aberto ou sai da tela atual.', '') : '')
        + sec('Sobre') + line('Versão do jogo', `${esc(VERSAO.nome)} (${BUILD})${window.APP && window.APP.nativo ? ' · ' + window.APP.plataforma : ''}`, playing ? '' : btn('atualizar', 'Procurar atualizações'));
    } else if (tab === 'video') {
      body = telaOpcoes(playing, line, chips)
        + sec('Mesa') + line('Proporção da mesa', 'A mesa inteira cabe sem rolar. 16:9 serve à maioria dos celulares; em telas 16:10 sobram faixas nas laterais.',
          `<div class="row" role="group" aria-label="Proporção da tela">${[['auto', 'Automática'], ['16:9', '16:9'], ['16:10', '16:10']].map(([v, l]) => btn('fit', l, `class="chip ${ui.fit === v ? 'on' : ''}" data-v="${v}" aria-pressed="${ui.fit === v}"`)).join('')}</div>`)
        + line('Tapete de duelo <em class="selo-teste">Teste</em>', `Arte ao fundo da mesa durante a partida. Opção em teste. Agora: ${esc(tapeteDe(ui.tapete)[1])}.`, btn('tapetes', 'Escolher'))
        + line('Ver tapete inimigo <em class="selo-teste">Teste</em>', 'Online, a mesa se divide: a sua metade com o seu tapete e a de cima com o do oponente (com a mesma arte, não divide).', sw('tapeteinimigo', ui.tapeteInimigo))
        + sec('Lembretes') + line('Lembretes dos campeões', `A cada 8 horas, um dos campeões manda uma frase chamando você de volta. ${window.Lembretes && window.Lembretes.nativo() ? 'Chegam mesmo com o jogo fechado.' : window.Lembretes && window.Lembretes.permissao() === 'denied' ? 'Os avisos do sistema estão bloqueados neste navegador.' : 'Neste aparelho, chegam enquanto o jogo estiver aberto (mesmo minimizado).'}`,
          btn('lembretes', window.Lembretes && window.Lembretes.ligado() ? 'Ligados' : 'Desligados', `class="chave ${window.Lembretes && window.Lembretes.ligado() ? 'on' : ''}" role="switch" aria-checked="${!!(window.Lembretes && window.Lembretes.ligado())}"`))
        + sec('Desempenho') + line('Modo desempenho', `Para celulares mais fracos: tira desfoques, brilhos que piscam sem parar e partículas. As cartas e as animações de jogada continuam. ${ui.leve === 'auto' ? (fraco() ? 'Neste aparelho, o automático está ligado.' : 'Neste aparelho, o automático está desligado.') : ''}`,
          `<div class="row" role="group" aria-label="Modo desempenho">${[['auto', 'Automático'], ['on', 'Ligado'], ['off', 'Desligado']].map(([v, l]) => btn('desempenho', l, `class="chip ${ui.leve === v ? 'on' : ''}" data-v="${v}" aria-pressed="${ui.leve === v}"`)).join('')}</div>`)
        + (ui.screenNote ? `<p class="muted" role="status">${ui.screenNote}</p>` : '');
    } else if (tab === 'audio') {
      const vol = (k, label) => `<div class="vol"><input type="range" min="0" max="100" step="5" id="vol-${k}" value="${Math.round(window.Fx.volume(k) * 100)}" aria-label="${label}"><output id="out-${k}">${Math.round(window.Fx.volume(k) * 100)}%</output></div>`;
      body = sec('Volume') + line('Efeitos sonoros', 'Golpes, magias, cartas e avisos.', vol('sfx', 'Volume dos efeitos'))
        + (window.Fx.hasMusic() ? line('Música', 'Trilha do menu e da partida.', vol('music', 'Volume da música')) : '')
        + (window.Fx.playlist().length ? sec('Música') + line('Tocador', 'Escolher a faixa, pausar, repetir e ir ao ponto desejado.', btn('musica', 'Abrir tocador')) : '');
    } else {
      body = (playing && state.phase === 'play' ? line('Registro da partida', 'Texto de tudo o que aconteceu.', btn('log', 'Abrir')) : '')
        + (playing ? line('Sair da partida', ui.net ? 'Você pode voltar depois pelo código da sala.' : 'A partida fica salva neste aparelho.', btn('quit', 'Sair', 'class="perigo"')) : '<p class="muted">Nenhuma partida em andamento.</p>');
    }
    return overlay(`<div class="opcoes"><h2>Opções</h2><nav class="abas" aria-label="Seções">${SETTABS.map(([k, l]) => btn('settab', l, `class="aba ${tab === k ? 'on' : ''}" data-v="${k}" aria-current="${tab === k}"`)).join('')}</nav>
      <div class="conteudo">${body}</div><div class="rodape">${btn('settings', 'Concluído', 'class="main"')}</div></div>`, 'tela', 'opc');
  }

  /* escolha do tapete de duelo: prévia grande da mesa e a grade com todos */
  function tapeteView() {
    const ver = tapeteDe(ui.tapeteVer || ui.tapete), arte = ver[2] || (ver[0] === 'aleatorio' ? comArte[0][2] : null);
    const previa = `<div class="tp-previa ${ver[2] ? '' : 'sem-arte'} ${ver[0] === 'aleatorio' ? 'sorteio' : ''}" style="--cor:${ver[3]};${arte ? `--img:url(arte/${arte}.jpg);--pos:${ver[4]}` : ''}">
        <span class="tp-nome"><b>${esc(ver[1])}</b><small>${esc(ver[5])}</small></span></div>`;
    const grade = TAPETES.map(t => btn('vertapete', `<span class="tp-mini ${t[2] ? '' : 'sem-arte'} ${t[0] === 'aleatorio' ? 'sorteio' : ''}" style="--cor:${t[3]};${t[2] ? `--img:url(arte/${t[2]}-p.jpg);--pos:${t[4]}` : ''}">${t[0] === 'aleatorio' ? '<b>?</b>' : ''}</span><span>${esc(t[1])}</span>${ui.tapete === t[0] ? '<em>Em uso</em>' : ''}`,
      `class="tp-op ${ver[0] === t[0] ? 'on' : ''}" data-v="${t[0]}" aria-pressed="${ver[0] === t[0]}"`)).join('');
    return overlay(`<div class="tapetes"><h2>Tapetes de Duelo <em class="selo-teste">Teste</em></h2>
      <p class="tp-aviso" role="note"><b>Opção em teste.</b> Os tapetes deixam a mesa com a arte de uma carta ao fundo. Eles ainda podem mudar ou sair nas próximas versões; se algo ficar difícil de ver, volte para a Mesa clássica.</p>
      ${previa}<div class="tp-grade" role="group" aria-label="Tapetes">${grade}</div>
      <div class="rodape"><span class="tp-inimigo">${btn('tapeteinimigo', ui.tapeteInimigo ? 'Ligado' : 'Desligado', `class="chave ${ui.tapeteInimigo ? 'on' : ''}" role="switch" aria-checked="${ui.tapeteInimigo}"`)}<span><b>Ver tapete inimigo</b><small>Online: a metade de cima da mesa mostra o tapete do oponente.</small></span></span>${btn('tapetes', 'Fechar')}${btn('usartapete', ui.tapete === ver[0] ? 'Em uso' : 'Usar este tapete', `class="main" data-v="${ver[0]}" ${ui.tapete === ver[0] ? 'disabled' : ''}`)}</div></div>`, 'tela', 'moldurada tp-caixa');
  }

  /* o tocador: barra de tempo, pausa, repetir, anterior/seguinte e a lista */
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function musicView() {
    const list = window.Fx.playlist(), cur = window.Fx.trackIndex(), off = window.Fx.musicOff(), c = window.Fx.clock();
    return overlay(`<div class="tocador"><h2>Músicas ${state && ui.screen === 'game' ? 'da partida' : 'do menu'}</h2>
      <p class="tocando" role="status">${off ? 'Música desligada' : '♪ ' + esc(list[cur])}</p>
      <div class="barra-tempo"><span id="mt">${mmss(c.t)}</span><input type="range" id="seek" min="0" max="1000" value="${c.d ? Math.round(c.t / c.d * 1000) : 0}" aria-label="Posição da música"><span id="md">${mmss(c.d)}</span></div>
      <div class="ctl">${btn('toggleRepeat', icon('repetir'), `class="rpt ${c.repeat ? 'on' : ''}" aria-pressed="${c.repeat}" aria-label="Repetir esta faixa"`)}${btn('prevtrack', icon('anterior'), 'class="pista" aria-label="Anterior"')}${btn('pausemusic', icon(c.paused ? 'tocar' : 'pausar'), `class="main play" aria-label="${c.paused ? 'Tocar' : 'Pausar'}"`)}${btn('nexttrack', icon('proxima'), 'class="pista" aria-label="Próxima"')}${btn('music', off ? 'Ligar' : 'Desligar', 'class="onoff"')}</div>
      <ol class="faixas">${list.map((n, i) => `<li>${btn('picktrack', esc(n), `data-i="${i}" class="${i === cur ? 'on' : ''}" aria-current="${i === cur}"`)}</li>`).join('')}</ol>
      ${btn('musica', 'Fechar', 'class="main"')}</div>`, 'tela', 'player');
  }
  /* a barra anda sozinha, sem redesenhar a tela */
  setInterval(() => {
    if (!ui.musicOpen) return;
    const seek = document.getElementById('seek');
    if (!seek || seek === document.activeElement && seek.dataset.drag) return;
    const c = window.Fx.clock();
    if (c.d) seek.value = Math.round(c.t / c.d * 1000);
    const mt = document.getElementById('mt'), md = document.getElementById('md');
    if (mt) mt.textContent = mmss(c.t);
    if (md) md.textContent = mmss(c.d);
    const pl = app.querySelector('.play');
    if (pl && pl.dataset.p !== String(c.paused)) { pl.dataset.p = String(c.paused); pl.innerHTML = icon(c.paused ? 'tocar' : 'pausar'); pl.setAttribute('aria-label', c.paused ? 'Tocar' : 'Pausar'); }
  }, 400);

  /* tela cheia e giro dependem do navegador: quando não dá, explica o que fazer */
  async function goFull(turn) {
    const note = 'Este navegador não deixa girar sozinho: vire o aparelho de lado (com a rotação automática ligada).';
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (turn) await screen.orientation.lock('landscape');
      ui.screenNote = '';
      ui.settings = false;
    } catch (e) { ui.screenNote = turn ? note : 'Este navegador não permite tela cheia.'; }
    render();
  }

  /* ---------- sobreposições ---------- */

  const overlay = (inner, cls, boxCls) => `<div class="overlay ${cls || ''}" role="dialog" aria-modal="true"><div class="box ${boxCls || ''}">${inner}</div></div>`;

  function cover() {
    const pl = state.players[ui.viewer];
    const news = state.log.filter(l => l.n >= ui.seen[ui.viewer]).slice(-14);
    return overlay(`<img class="cardback" src="${IMG_BACK}" alt="Verso das cartas Almas Impuras">
      <h2>Passe o aparelho para ${esc(pl.name)}</h2>
      ${news.length ? `<div class="news">${news.map(l => `<div>${esc(l.text)}</div>`).join('')}</div>` : ''}
      ${btn('reveal', `Sou ${esc(pl.name)}, mostrar`, 'class="main"')}`, 'solid');
  }

  function mulligan() {
    const after = ui.mullAfter, who = after ? after.p : ui.viewer, ver = ui.net && ui.net.espectador || !!ui.replayV;
    const pl = state.players[who], foe = state.players[1 - who];
    /* logo depois da troca: as novas ocupam o lugar das que voltaram ao baralho */
    let shown = pl.hand;
    if (after) {
      const fresh = pl.hand.filter(c => !after.order.includes(c.uid));
      shown = after.order.map(u => pl.hand.find(c => c.uid === u) || fresh.shift()).filter(Boolean);
    }
    ui.dealtSet = ui.dealtSet || new Set();
    const fresh = shown.filter(c => !ui.dealtSet.has(c.uid));
    shown.forEach(c => ui.dealtSet.add(c.uid));
    ui.dealing = ui.dealing || new Set();
    if (fresh.length) { fresh.forEach(c => ui.dealing.add(c.uid)); ui.toDeal = fresh.map(c => c.uid); }
    const deal = false;
    const cards = shown.map((c, i) => {
      const out = !after && ui.mull.includes(c.uid);
      return `<div class="mcard ${out ? 'out' : ''} ${out && ui.mullBusy || ui.dealing.has(c.uid) ? 'saindo' : ''} ${deal ? 'deal' : ''}" style="--i:${i}">${btn('zoomid', img(c.id), `class="img-btn" data-id="${c.id}" data-uid="${c.uid}" aria-label="Ler ${esc(C[c.id].name)}"`)}
        ${ver ? '' : btn('mulltoggle', out ? 'Substituir ✓' : 'Substituir', `class="troca ${out ? 'on' : ''}" data-uid="${c.uid}" aria-pressed="${out}"`)}</div>`;
    }).join('');
    const backs = Array.from({ length: foe.hand.length }, () => `<i style="background-image:url(${IMG_BACK})"></i>`).join('');
    return overlay(`<div class="mulltela"><div class="mfoe" aria-label="Mão de ${esc(foe.name)}: ${foe.hand.length} cartas">${backs}</div>
      <h2>Mão inicial</h2><p class="sub">${ver ? `${esc(pl.name)} está escolhendo as cartas para substituir.` : `${esc(pl.name)}: escolha cartas para substituir. Toque na carta para ler.`}</p>${clockBar()}
      <div class="mrow">${cards}</div></div>
      ${after || ver ? '' : btn('mulligan', ui.mull.length ? `Trocar ${ui.mull.length}` : 'OK', 'class="main okbtn"')}`, 'mulligano');
  }

  /* ---------- carregamento, VS e entrada na arena ---------- */

  const champsOf = p => [...new Set(state.players[p].deck.concat(state.players[p].hand).map(c => c.id))].filter(id => id && C[id] && C[id].type === 'campeao' && !LEVEL_UP.has(id));
  const LEVEL_UP = new Set(['baldric_up', 'timur_up', 'amalia_up', 'marko_up', 'rudiguer_up', 'cleiton_up', 'maya_up']);
  const regionsFor = p => { const n = {}; for (const c of state.players[p].deck.concat(state.players[p].hand)) if (c.id && C[c.id]) n[c.id] = (n[c.id] || 0) + 1; return E.regionsOf(n); };
  const modeLabel = () => ui.bot ? 'Contra o computador' : ui.net ? 'Partida online' : 'Partida local';
  const sideOf = (p, cls) => {
    const pl = state.players[p], me = p === (solo() === null ? 0 : solo());
    const art = ui.intro && ui.intro.art && ui.intro.art[p];
    /* os dois se encaram: a arte vira quando o rosto olha para fora da tela */
    const olha = art && FACING[art], vira = (cls === 'esq' && olha === 'e') || (cls === 'dir' && olha === 'd');
    /* retrato: o herói escolhido (meu) ou o campeão do deck dele (oponente) */
    const pic = me ? heroNow()[0] : art;
    const face = pic ? `<img src="arte/${pic}-p.jpg" alt="">` : '';
    return `<div class="lado ${cls} ${vira ? 'vira' : ''}" ${art ? `style="--arte:url(arte/${art}.jpg)"` : ''}><div class="faixa moldurado"><span class="retrato">${face}</span><h3>${esc(pl.name)}</h3>
      <div class="champs">${champsOf(p).map(id => `<img src="${IMG_FULL[id]}" alt="${esc(C[id].short)}">`).join('')}</div>
      <div class="regs">${regionsFor(p).map(r => `<span>${window.Icones.regiao(r)}${esc(r)}</span>`).join('')}</div></div></div>`;
  };
  /* arte de fundo do VS: um campeão do deck de cada jogador, sorteado quando há mais de um */
  function vsArt(p) {
    const ids = champsOf(p).filter(id => HEROES.some(h => h[0] === id));
    return ids.length ? ids[Math.floor(Math.random() * ids.length)] : null;
  }
  function introView() {
    const it = ui.intro, age = Math.max(0, Math.round((Date.now() - it.t0) / 1000));
    if (it.stage === 'load') {
      const waiting = ui.net && ui.net.status !== 'on';
      return `<div class="intro carrega" style="--arte:url(arte/${heroNow()[0]}.jpg)"><div class="painelc"><h2>${modeLabel()}</h2>
        <p class="muted">${waiting ? esc(STATUS[ui.net.status] || 'Conectando…') : 'Preparando a mesa…'}</p>
        <span class="retratog"><img src="arte/${heroNow()[0]}-p.jpg" alt=""></span>
        <p class="tempo">Carregando partida: <b>${Math.floor(age / 60)}:${String(age % 60).padStart(2, '0')}</b></p>
        ${btn('cancelload', 'Cancelar', 'class="cancelar"')}</div>
        <p class="dica">Algumas regiões e campeões funcionam muito bem juntos. Experimente várias combinações para alcançar o potencial máximo!</p></div>`;
    }
    const me = solo() === null ? 0 : solo();
    return `<div class="intro vs">${sideOf(me, 'esq')}${sideOf(1 - me, 'dir')}<div class="vsmark"><b>VS</b></div></div>`;
  }
  function arenaIntro() {
    const me = ui.viewer;
    const cluster = (p, side) => `<div class="cluster ${side}" data-side="${side}"><div class="champs">${champsOf(p).map(id => `<img src="${IMG_FULL[id]}" alt="">`).join('')}</div><div class="regs">${regionsFor(p).map(r => `<span>${esc(r)}</span>`).join('')}</div></div>`;
    return `<div class="arenaintro" aria-hidden="true">${cluster(1 - me, 'foe')}${cluster(me, 'me')}</div>`;
  }
  /* os campeões voam para o baralho de cada um */
  function introFly() {
    app.querySelectorAll('.arenaintro .cluster').forEach(c => {
      const deck = app.querySelector(c.dataset.side === 'me' ? '.hud.mine .deckpile' : '.hud:not(.mine) .deckpile');
      if (!deck) return;
      const a = c.getBoundingClientRect(), b = deck.getBoundingClientRect();
      c.style.setProperty('--dx', (b.left + b.width / 2 - a.left - a.width / 2) + 'px');
      c.style.setProperty('--dy', (b.top + b.height / 2 - a.top - a.height / 2) + 'px');
      c.classList.add('go');
    });
  }
  function introTick() {
    clearTimeout(ui.introT);
    const it = ui.intro;
    if (!it) return;
    const age = Date.now() - it.t0;
    let next;
    if (it.stage === 'load') {
      if (age >= 3000 && (!ui.net || ui.net.status === 'on')) { it.stage = 'vs'; it.t0 = Date.now(); render(); next = 3200; }
      else { render(); next = 1000; }
    } else if (it.stage === 'vs') {
      if (age >= 3200) { it.stage = 'arena'; it.t0 = Date.now(); render(); next = 4300; } else next = 3200 - age;
    } else if (age >= 4300) { ui.intro = null; render(); return; } else next = 4300 - age;
    ui.introT = setTimeout(introTick, next);
  }

  /* a pergunta em aberto: título, cartas ilustrativas e opções */
  function question() {
    const pr = state.prompt, who = esc(state.players[pr.player].name);
    if (pr.type === 'ava' || pr.type === 'municao') {
      const ids = pr.type === 'ava' ? E.MUNITIONS.concat('pocao') : E.MUNITIONS;
      return { title: pr.type === 'ava' ? `Ava: o que ${who} quer criar?` : `${who}: escolha a Munição Alquímica`, cards: ids, pickCards: true, options: ids.map(id => [id, esc(C[id].short)]) };
    }
    if (pr.type === 'descarte') {
      const hand = state.players[pr.player].hand, cs = pr.options.map(u => hand.find(c => String(c.uid) === u)).filter(Boolean);
      return { title: `Templários de Lúmen: escolha uma carta para descartar`, cards: cs.map(c => c.id), pickCards: true, options: cs.map(c => [String(c.uid), esc(C[c.id].short), c.id]) };
    }
    if (pr.type === 'maya') return { title: `Maya: ${who}, manter a carta comprada?`, cards: [pr.id], text: 'Mantenha a carta ou embaralhe-a de volta no baralho e compre outra.', options: [['no', 'Manter'], ['yes', 'Embaralhar e comprar outra']] };
    if (pr.type === 'mayaRevela') { const foe = esc(state.players[1 - pr.player].name); return { title: `Maya revela a carta de ${foe}`, cards: [pr.id], text: `${foe} acabou de comprar esta carta. Obrigar a embaralhá-la de volta e comprar outra?`, options: [['yes', 'Obrigar a trocar'], ['no', 'Deixar']] }; }
    if (pr.type === 'percepcao') {
      const foe = esc(state.players[1 - pr.player].name);
      return { title: `Percepção Divina: a mão de ${foe}`, sub: 'Escolha a carta que volta ao baralho dele. Depois você compra uma carta.', cards: pr.cards.map(x => x[1]), pickCards: true, options: pr.cards.map(([u, id]) => [u, esc(C[id].short), id]) };
    }
    if (pr.type === 'equip') { const names = { escudo: 'Escudo da Ignorância', espada: 'Espada da Honra' }; return { title: `${who}: qual equipamento?`, cards: pr.options, options: pr.options.map(id => [id, names[id]]) }; }
    const tn = esc(C[E.findUnit(state, pr.target).id].short);
    const [text, card, yes] = {
      troca: [`${tn} vai levar ${pr.amount} de dano. Usar Troca Rápida para Isabel receber o golpe?`, 'troca', 'Usar Troca Rápida'],
      resiliencia: [`${tn} vai perder a Barreira (${pr.amount} de dano). Pagar 2 e usar Resiliência?`, 'resiliencia', 'Usar Resiliência'],
      fusao: [`${tn} seria abatido(a) com ${pr.amount} de dano. Isabel e Amanda recebem no lugar?`, 'fusao', 'Proteger'],
      frederick: [`${tn} seria abatido(a) com ${pr.amount} de dano. Frederick recebe no lugar?`, 'frederick', 'Proteger'],
      escudo: [`${tn} vai ser abatido(a). Quebrar o Escudo da Ignorância para ficar com 1 de vida?`, 'escudo', 'Quebrar o escudo']
    }[pr.type];
    return { title: `Reação de ${who}`, cards: [card], text, options: [['yes', yes], ['no', 'Não usar']] };
  }

  function prompt() {
    const q = question(), reaction = !!q.text;
    return overlay(`<h2>${q.title}</h2>${q.sub ? `<p class="sub-escolha">${q.sub}</p>` : ''}
      ${q.pickCards
    /* escolha entre cartas: toca na própria carta */
    ? `<div class="choices">${q.options.map(([c, label, id]) => btn('answer', `${img(id || c, 'mini')}<span>${label}</span>`, `class="choice" data-c="${c}"`)).join('')}</div>`
    : `<div class="row center">${q.cards.map(id => img(id, 'mini')).join('')}</div>${reaction ? `<p>${q.text}</p>` : ''}
      <div class="row center">${q.options.map(([c, label], n) => btn('answer', label, `${n === 0 || !reaction ? 'class="main"' : ''} data-c="${c}"`)).join('')}</div>`}
      ${q.pickCards ? '' : btn('peek', 'Ver o campo', 'class="peek"')}`, q.pickCards ? 'clear tela escolha' : 'tela', q.pickCards ? 'cartas' : '');
  }

  /* Cartas citadas na descrição de cada carta: [carta, legenda]. */
  const munitions = label => E.MUNITIONS.map(id => [id, label]);
  const RELATED = {
    alfred: munitions('Reduz o custo desta'),
    arthon: munitions('Pode criar'),
    ava: munitions('Pode criar').concat([['pocao', 'Pode criar']]),
    baldric: [['baldric_up', 'Sobe de nível para'], ['criar_mun', 'Cópia na mão vira']].concat(munitions('Pode criar')),
    baldric_up: [['baldric', 'Antes de subir de nível'], ['criar_mun', 'Cópia na mão vira']].concat(munitions('Pode criar')),
    criar_mun: [['baldric', 'Coloca no baralho']].concat(munitions('Pode criar')),
    isabel: [['troca', 'Cria'], ['amanda', 'Junto com'], ['fusao', 'As duas se tornam']],
    amanda: [['isabel', 'Junto com'], ['fusao', 'As duas se tornam']],
    fusao: [['isabel', 'Formada por'], ['amanda', 'Formada por']],
    troca: [['isabel', 'Criada por']],
    pocao: [['ava', 'Criada por']],
    sold_valandur: [['baldric', 'Família Eldrac'], ['isabel', 'Família Eldrac'], ['fusao', 'Família Eldrac']],
    timur: [['timur_up', 'Sobe de nível para'], ['espada_escudo', 'Cópia na mão vira'], ['escudo', 'Cria'], ['espada', 'Cria']],
    timur_up: [['timur', 'Antes de subir de nível'], ['espada_escudo', 'Cópia na mão vira'], ['escudo', 'Usa'], ['espada', 'Usa']],
    espada_escudo: [['escudo', 'Pode comprar'], ['espada', 'Pode comprar'], ['timur', 'Coloca no baralho']],
    espada: [['timur', 'Criada por'], ['espada_escudo', 'Comprada por']],
    escudo: [['timur', 'Criado por'], ['espada_escudo', 'Comprado por']],
    helena: [['espadas', 'Cria e usa']],
    espadas: [['helena', 'Criada por']],
    amalia: [['amalia_up', 'Sobe de nível para'], ['resiliencia', 'Cópia na mão vira']],
    amalia_up: [['amalia', 'Antes de subir de nível'], ['resiliencia', 'Cópia na mão vira']],
    resiliencia: [['amalia', 'Coloca no baralho']],
    filipe: [['lobo', 'Invoca']],
    lobo: [['filipe', 'Invocado por']],
    machado: [['victor', 'Frase de']],
    victor: [['machado', 'Citado em']],
    marko: [['marko_up', 'Sobe de nível para'], ['transfiguracao', 'Cópia na mão vira']],
    marko_up: [['marko', 'Antes de subir de nível'], ['transfiguracao', 'Cópia na mão vira']],
    transfiguracao: [['marko', 'Transfigura'], ['marko_up', 'Transfigura']],
    rudiguer: [['rudiguer_up', 'Sobe de nível para'], ['remanejo', 'Cópia na mão vira']],
    rudiguer_up: [['rudiguer', 'Antes de subir de nível'], ['remanejo', 'Cópia na mão vira']],
    remanejo: [['rudiguer', 'Coloca no baralho']],
    maya: [['maya_up', 'Sobe de nível para'], ['percepcao', 'Cópia na mão vira']],
    maya_up: [['maya', 'Antes de subir de nível'], ['percepcao', 'Cópia na mão vira']],
    percepcao: [['maya', 'Magia de campeão de'], ['maya_up', 'Magia de campeão de']],
    cleiton: [['cleiton_up', 'Sobe de nível para'], ['magma', 'Cria'], ['magma_campeao', 'Cópia na mão vira']],
    cleiton_up: [['cleiton', 'Antes de subir de nível'], ['magma', 'Cria'], ['magma_campeao', 'Cópia na mão vira']],
    magma: [['cleiton', 'Criado por'], ['cleiton_up', 'Criado por']],
    magma_campeao: [['cleiton', 'Coloca no baralho'], ['magma', 'Mesmo efeito de']]
  };

  /* A carta e, ao lado dela, as relacionadas: desliza com o dedo ou pelas setas. */
  /* carta ampliada com as relacionadas num carrossel como no LoR: a do centro fica na frente e maior,
     as outras ficam atrás, dos dois lados; desliza com o dedo, o mouse (arrastar ou roda) ou as setas */
  function gallery(id, skin) {
    const related = RELATED[id];
    const first = skin ? `<img class="bigcard" src="${IMG_FULL[skin]}" data-cid="${skin}" alt="${esc(C[id].name)} transfigurado">` : img(id, 'bigcard');
    if (!related) return first;
    const slides = [[id, 'Esta carta']].concat(related);
    return `<div class="carrossel gallery" tabindex="0" aria-label="Carta e relacionadas: deslize para ver">${slides.map(([cid, label], j) =>
      `<figure class="slide" data-i="${j}" data-label="${esc(label === 'Esta carta' ? 'Esta carta' : label + ': ' + C[cid].short)}">${j ? img(cid, 'bigcard') : first}</figure>`).join('')}</div>
      <p class="muted pilhalegenda" aria-live="polite">Esta carta · deslize para ver as relacionadas</p>`;
  }

  /* posição de cada carta do carrossel em relação ao centro */
  function carousel(g) {
    g = g && g.nodeType === 1 ? g : app.querySelector('.carrossel');
    if (!g) return;
    const mid = g.scrollLeft + g.clientWidth / 2;
    let best = 0, bd = 1e9;
    g.querySelectorAll('.slide').forEach((s, j) => {
      const c = s.offsetLeft + s.offsetWidth / 2, d = (c - mid) / s.offsetWidth;
      s.style.setProperty('--d', d.toFixed(3));
      s.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = j; }
    });
    if (ui.zoom) ui.zoom.i = best;
    const cap = app.querySelector('.pilhalegenda'), s = g.querySelectorAll('.slide')[best];
    if (cap && s) cap.textContent = s.dataset.label + ` (${best + 1} de ${g.children.length})`;
    const b = app.querySelector('.ver-arte'), im = s && s.querySelector('img.bigcard');
    if (b && im) { const a = arteDe(im.dataset.cid); b.hidden = !a; if (a) b.dataset.id = a; }
    dicaEsconde();
  }

  function slideTo(delta) {
    const g = app.querySelector('.carrossel');
    if (!g) return;
    const list = g.querySelectorAll('.slide'), i = Math.max(0, Math.min(list.length - 1, (ui.zoom.i || 0) + delta));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.scrollTo({ left: list[i].offsetLeft + list[i].offsetWidth / 2 - g.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
  }

  /* carta ampliada enquanto uma animação toca: a mesa é da animação e não pode ser redesenhada, então a carta abre numa camada
     à parte (fora do #app). Tocar fora da carta fecha; ao fim da animação ela vira a carta ampliada de sempre. */
  function zoomSolto(z) {
    ui.zoom = z;
    let c = document.getElementById('zoom-solto');
    if (!c) {
      c = document.createElement('div'); c.id = 'zoom-solto'; document.body.appendChild(c);
      c.addEventListener('click', e => { if (e.target.closest('img.bigcard') && !e.target.closest('.carrossel .slide:not(.on)')) return; c.remove(); ui.zoom = null; });
    }
    try { c.innerHTML = zoom(); } catch (e) { c.remove(); ui.zoom = null; return; }
    const g = c.querySelector('.carrossel'), sl = g && g.querySelectorAll('.slide')[ui.zoom.i || 0];
    if (sl) { g.scrollLeft = sl.offsetLeft + sl.offsetWidth / 2 - g.clientWidth / 2; carousel(g); g.addEventListener('scroll', () => carousel(g), { passive: true }); }
  }
  function zoom() {
    const z = ui.zoom;
    let id = z.id, extra = '', action = '', skin = null;
    if (z.uid !== undefined && state) {
      const u = E.findUnit(state, z.uid);
      if (z.from === 'board' && u) {
        id = u.id;
        if (skinOf(u) !== id) skin = skinOf(u);
        extra = `<p>Agora: ataque <b>${E.power(u)}</b>, vida <b>${E.health(u)}</b>${u.barrier ? `, Barreira <b>${u.barrier}</b>` : ''}${u.lock ? `. Incapacitado: paga ${u.lock.n || u.lock.next} de mana para atacar` : ''}${u.id === 'baldric' ? `. Viu ${u.seen}/3 criaturas caírem` : ''}${u.id === 'maya' ? `. Cartas compradas: <b>${Math.min(E.MAYA_COMPRAS, state.players[u.owner].drawn || 0)}/${E.MAYA_COMPRAS}</b> para subir de nível` : ''}${u.stun ? '. Paralisado' : ''}${(u.extra || []).includes('ataque_duplo') ? '. Tem Ataque Duplo' : ''}${(u.equip || []).length ? '. Equipado: ' + u.equip.map(e => esc(C[e].short)).join(' e ') : ''}${u.honor ? ` (+${u.honor}/+${u.honor} da Espada)` : ''}.</p>`;
        /* legenda dos ícones que aparecem na carta em campo */
        const kws = keywordsOf(u);
        if (kws.length) extra += `<div class="legend row center">${kws.map(k => `<span>${keywordIcon(k, u)} ${KEYWORDS[k][0]}</span>`).join('')}</div>`;
      } else if (z.from === 'hand') {
        const card = state.players[ui.viewer].hand.find(c => c.uid === z.uid);
        if (card) {
          id = card.id;
          const check = E.canPlay(state, ui.viewer, card.uid);
          extra = check.ok ? `<p>Custo agora: <b>${E.costOf(card)}</b></p>` : `<p class="muted">${esc(check.reason)}</p>`;
          if (id === 'maya') extra += `<p>Cartas compradas: <b>${Math.min(E.MAYA_COMPRAS, state.players[ui.viewer].drawn || 0)}/${E.MAYA_COMPRAS}</b> (sobe de nível com ${E.MAYA_COMPRAS} em campo)</p>`;
          extra += '<p class="muted dica-zoom">Arraste a carta da mão para o campo para jogar.</p>';
        }
      }
    }
    if (ui.screen === 'deck' && z.uid === undefined) {
      const n = ui.draft[id] || 0, no = whyNot(id);
      extra = `<p>No baralho: <b>${n}</b> de 3${no && n < 3 ? `. <span class="muted">${esc(no)}</span>` : ''}</p>`;

    }
    const mz = ui.screen === 'deck' && z.uid === undefined ? maestriaCarta(id) : '';
    const arte = arteDe(skin || id);
    const verArte = btn('verarte', `${EYE_SVG}<span>Ver arte</span>`, `class="ver-arte" data-id="${arte || ''}" ${arte ? '' : 'hidden'} aria-label="Ver a arte em tela cheia"`);
    /* exceção temporária de região: painel ao lado da carta (como as explicações do Gwent) */
    const livre = E.REGIAO_LIVRE[id] ? `<aside class="aviso-livre" role="note"><b>Liberação temporária</b><p>${esc(E.REGIAO_LIVRE[id])}</p></aside>` : '';
    return overlay(`${gallery(id, skin)}${livre}${mz}${extra}${action ? `<div class="row center">${action}</div>` : ''}<p class="muted fechar-dica">Toque fora da carta para fechar · passe o dedo ou o mouse nas palavras-chave para ler o que fazem</p>${verArte}`, 'tela zoomtela');
  }

  /* ---------- carta ampliada: termos (como no LoR), maestria e arte em tela cheia ----------
     Passar o mouse ou o dedo sobre uma palavra-chave ou carta citada mostra o que ela faz. As posições
     vêm de src/termos.js (gerado por termos.py com OCR das imagens); a explicação, de TERMO_DESC/KW_DESC. */
  const TERMO_DESC = {
    subir: ['Subir de Nível', 'Quando o campeão cumpre esta condição, sobe para o nível 2 e fica mais forte. A seta de nível na carta em campo mostra o quanto falta.'],
    municao: ['Munição Alquímica', 'Magias rápidas e fugazes de 2 de mana, criadas por Baldric e seus aliados: Flamejante, Incapacitante e Venenosa.'],
    alma: ['Pontos de Alma', 'A vida de cada jogador: começa em 20. Quem chega a 0 perde.'],
    ficha: ['Ficha de ataque', 'Quem tem a ficha pode atacar nesta rodada. Ela muda de lado a cada rodada.'],
    reserva: ['Reserva de mana', 'Até 3 de mana que sobra na rodada fica guardada, só para magias.'],
    fugaz: ['Fugaz', 'Se ainda estiver na mão no fim da rodada, é descartada.'],
    consumivel: ['Consumível', 'Some depois de usado.'],
    paralisado: ['Paralisado', 'Não ataca nem bloqueia até o início da próxima rodada.'],
    imune: ['Imune', 'Não pode ser alvo das magias indicadas.'],
    rapida: ['Rápida', 'Pode ser usada também durante o combate. O oponente pode responder antes de ela resolver.'],
    lenta: ['Lenta', 'Só fora de combate e sem magias pendentes. O oponente pode responder antes de ela resolver.'],
    reacao: ['Reação', 'O jogo oferece esta magia quando a condição dela acontece.']
  };
  function termoTexto(chave) {
    const [tipo, k] = chave.split(':');
    if (tipo === 'c') return C[k] ? `<img src="${IMG_FULL[k]}" alt=""><b>${esc(C[k].name)}</b>` : '';
    if (TERMO_DESC[k]) return `<b>${esc(TERMO_DESC[k][0])}</b><p>${esc(TERMO_DESC[k][1])}</p>`;
    if (KEYWORDS[k]) return `<b>${keywordIcon(k, {})} ${esc(KEYWORDS[k][0])}</b><p>${esc(KW_DESC[k] || '')}</p>`;
    return '';
  }
  /* o termo sob o ponto (x, y) da tela, numa carta ampliada */
  function termoEm(x, y) {
    if (!ui.zoom || !window.TERMOS) return null;
    /* no carrossel as cartas se sobrepõem: vale a que está na frente (a do centro) */
    const cartas = [...document.querySelectorAll('.zoomtela img.bigcard')].map(b => ({ b, z: +((b.closest('.slide') || {}).style || {}).zIndex || 100 })).sort((m, n) => n.z - m.z);
    for (const { b } of cartas) {
      const r = b.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const lista = window.TERMOS[b.dataset.cid] || [], px = (x - r.left) / r.width * 100, py = (y - r.top) / r.height * 100;
      const t = lista.find(t => px >= t[1] && px <= t[1] + t[3] && py >= t[2] && py <= t[2] + t[4]);
      return t ? { t, r } : null;
    }
    return null;
  }
  let dica = null, dicaT = 0, dicaAtual = '';
  function dicaMostra(hit) {
    clearTimeout(dicaT);
    if (!dica) {
      dica = document.createElement('div'); dica.className = 'dicatermo'; dica.setAttribute('role', 'tooltip');
      dica.innerHTML = '<span class="dt-luz"></span><div class="dt-caixa"></div>';
      document.body.appendChild(dica);
    }
    const { t, r } = hit, caixa = dica.querySelector('.dt-caixa'), luz = dica.querySelector('.dt-luz');
    const tx = r.left + t[1] / 100 * r.width, ty = r.top + t[2] / 100 * r.height, tw = t[3] / 100 * r.width, th = t[4] / 100 * r.height;
    Object.assign(luz.style, { left: tx + 'px', top: ty + 'px', width: tw + 'px', height: th + 'px' });
    if (dicaAtual !== t[0]) { caixa.innerHTML = termoTexto(t[0]); caixa.className = 'dt-caixa ' + (t[0][0] === 'c' ? 'carta' : 'termo'); dicaAtual = t[0]; }
    dica.classList.add('on');
    /* em cima do termo, centralizada nele e dentro da tela; sem espaço em cima, vai para baixo */
    const cw = caixa.offsetWidth, ch = caixa.offsetHeight, vw = innerWidth, vh = innerHeight;
    const left = Math.max(8, Math.min(vw - cw - 8, tx + tw / 2 - cw / 2));
    const top = ty - ch - 12 >= 8 ? ty - ch - 12 : Math.min(vh - ch - 8, ty + th + 12);
    Object.assign(caixa.style, { left: left + 'px', top: top + 'px' });
  }
  function dicaEsconde(ms) {
    clearTimeout(dicaT);
    if (!dica) return;
    if (ms) { dicaT = setTimeout(() => dicaEsconde(), ms); return; }
    dica.classList.remove('on'); dicaAtual = '';
  }
  let dicaDedo = false;
  document.addEventListener('pointerdown', ev => {
    const hit = termoEm(ev.clientX, ev.clientY);
    dicaDedo = ev.pointerType !== 'mouse';
    if (hit) dicaMostra(hit); else dicaEsconde();
  }, true);
  document.addEventListener('pointermove', ev => {
    if (!ui.zoom) { if (dicaAtual) dicaEsconde(); return; }
    if (ev.pointerType !== 'mouse' && !dicaDedo) return;
    const hit = termoEm(ev.clientX, ev.clientY);
    if (hit) dicaMostra(hit); else if (ev.pointerType === 'mouse') dicaEsconde();
  }, { passive: true });
  for (const ty of ['pointerup', 'pointercancel']) document.addEventListener(ty, ev => { if (ev.pointerType !== 'mouse') { dicaDedo = false; if (dicaAtual) dicaEsconde(2600); } }, true);
  window.addEventListener('resize', () => dicaEsconde());

  /* maestria do campeão abaixo da carta, na montagem (como no LoR) */
  function maestriaCarta(id) {
    const base = id.replace(/_up$/, '');
    if (!C[base] || C[base].type !== 'campeao' || C[base].created) return '';
    const pts = maestria()[base] || 0, n = nivelDe(pts), prox = MAESTRIA[n + 1], ini = MAESTRIA[n][1];
    const pct = prox ? Math.round((pts - ini) / (prox[1] - ini) * 100) : 100;
    return `<div class="zmaestria nv${n}"><div class="zm-linha"><b>${esc(C[base].name.split(',')[0])}</b><span class="mselo">${MAESTRIA[n][0]}</span></div>
      <div class="zm-barra"><span>${pts.toLocaleString('pt-BR')}</span><div class="mbarra"><i style="width:${pct}%"></i></div><span>${prox ? prox[1].toLocaleString('pt-BR') + ' PM' : 'máx.'}</span></div>
      <small>${prox ? `Maestria: ${esc(prox[0])} em ${(prox[1] - pts).toLocaleString('pt-BR')} PM` : 'Maestria máxima'}</small></div>`;
  }

  /* arte em tela cheia: campeões e magias de campeão (docs/arte/<id>.jpg) */
  const MAGIAS_CAMPEAO = new Set(Object.values(E.CHAMPION_SPELL || {}));
  const ARTE_TELA = new Set(window.ARTES || []);
  function arteDe(id) {
    const base = String(id || '').replace(/_tf$/, '');
    if (!C[base] || !(C[base].type === 'campeao' || MAGIAS_CAMPEAO.has(base))) return null;
    return ARTE_TELA.has(base) ? base : null;
  }
  function arteTela() {
    const id = ui.arteTela, c = C[id];
    const fala = ((window.Abertura && window.Abertura.falas) || []).find(f => f[0] === id);
    const [frase, autor] = fala ? fala[1].split(' — ') : [];
    return `<div class="arte-tela" role="dialog" aria-label="Arte de ${esc(c.name)}"><img src="arte/${id}.jpg" alt="${esc(c.name)}">
      <div class="at-topo"><small>${c.type === 'campeao' ? 'Campeão' : 'Magia de campeão'}</small><b>${esc(c.name.replace(/ \(nível 2\)$/, ''))}</b>${/_up$/.test(id) ? '<small class="at-nivel">Nível 2</small>' : ''}</div>
      ${frase ? `<blockquote class="at-frase"><p>${esc(frase)}</p>${autor ? `<cite>${esc(autor)}</cite>` : ''}</blockquote>` : ''}
      ${btn('fechaarte', '✕', 'class="at-fechar" aria-label="Fechar a arte"')}</div>`;
  }

  /* Regras: um livro com abas. A aba "Mesa" mostra o que cada símbolo da partida significa. */
  const KW_DESC = {
    barreira: 'Vida extra temporária, mostrada sobre o escudo. Não soma: vale a maior.',
    ataque_rapido: 'Ao atacar, golpeia antes do bloqueador.',
    ataque_duplo: 'Ao atacar, golpeia primeiro e depois outra vez junto com o bloqueador.',
    atropelar: 'O dano que sobra depois de matar o bloqueador vai para a Alma.',
    roubo_de_vida: 'O dano causado cura a sua Alma.',
    elusivo: 'Só pode ser bloqueado por outra unidade Elusiva.',
    oculto: 'Não pode ser alvo de magias durante o combate.',
    furia: '+1/+1 enquanto ataca (o ícone e as chamas aparecem durante o ataque; no fim do combate o +1 de vida some sem matar a unidade).',
    temporal: 'Recupera toda a vida no início de cada rodada.',
    desafiador: 'Ao atacar, escolhe qual inimigo é obrigado a bloqueá-lo.',
    escudo_feitico: 'Anula a primeira magia ou efeito do inimigo que o mirar; depois some.',
    esquiva: 'Ao atacar, não recebe dano de unidades com poder igual ou menor que o número da Esquiva.'
  };
  const RULE_TABS = [['partida', 'Partida'], ['mesa', 'Mesa e símbolos'], ['combate', 'Combate'], ['magias', 'Magias'], ['palavras', 'Palavras-chave'], ['equip', 'Equipamentos'], ['cartas', 'Como o jogo lê as cartas']];
  function rules() {
    const tab = RULE_TABS.some(x => x[0] === ui.ruleTab) ? ui.ruleTab : 'partida';
    const lista = items => `<ul class="pergaminho">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
    const sim = (icone, nome, desc) => `<div class="simbolo"><span class="sim">${icone}</span><div><b>${nome}</b><p>${desc}</p></div></div>`;
    const lvl = f => `<span class="lvl demo ${f >= 1 ? 'pronto' : ''}" style="--p:${f}"><i class="v">${LVL_SVG}</i><i class="c">${LVL_SVG}</i></span>`;
    let body = '';
    if (tab === 'partida') body = `<h3>Objetivo</h3>${lista(['Cada jogador tem uma <b>Alma</b> com 20 pontos. Quem chegar a 0 perde.', 'Precisar comprar com o baralho vazio também é derrota.'])}
      <h3>Antes de começar</h3>${lista(['Cada um rola um d20: quem tirar mais começa com a ficha de ataque (empate rola de novo).', 'Mão inicial de 4 cartas, com uma troca: marque "Substituir" nas que quiser devolver.'])}
      <h3>Cada rodada</h3>${lista(['+1 de mana (até 9) e 1 carta comprada.', 'A ficha de ataque muda de lado.', 'Até 3 de mana que sobrar vai para a reserva, só para magias.', 'As ações se alternam; a rodada acaba quando os dois passam seguidos.', 'Mão de no máximo 9 cartas: a décima é descartada.'])}
      <h3>Baralho</h3>${lista(['30 cartas, até 3 cópias de cada e até 6 campeões.', 'No máximo 2 regiões: Fordoho, Valandur, Crimson, Panko, Artemísia e Garia. Cartas neutras (como as poções) não contam como região e entram em qualquer baralho.', 'Cartas criadas por efeito e campeões de nível 2 não entram na montagem.'])}`;
    else if (tab === 'mesa') body = `<div class="simbolos">
      ${sim('<i class="orbe-demo luz"></i>', 'Sua Alma', 'Esfera de luz no lado esquerdo, logo abaixo da linha central. O número é a vida que resta; ela racha conforme cai.')}
      ${sim('<i class="orbe-demo trevas"></i>', 'Alma do oponente', 'Esfera de trevas, logo acima da linha central.')}
      ${sim('<em class="prev-alma perde demo">−3</em>', 'Previsão do combate', 'Com um ataque ou um bloqueio montado, o selo vermelho mostra quanto cada Alma vai perder (verde: quanto vai ganhar).')}
      ${sim(`<i class="olho-prev on demo">${OLHO_ORNADO}</i>`, 'Ver o resultado', 'Segure o olho na borda do painel, sobre a linha central: enquanto ele está aberto, a mesa mostra como fica o combate. Quem cai aparece rachado, com fragmentos se soltando; ataque e vida mudados ficam marcados. Ao soltar, o olho fecha e a mesa volta.')}
      ${sim(gems(3, 5, 'azul'), 'Mana', 'Losangos azuis, à direita. Paga cartas; recarrega a cada rodada.')}
      ${sim(gems(2, 3, 'roxa'), 'Reserva de magia', 'Losangos roxos: até 3 de mana guardada, só para magias.')}
      ${sim(`<span class="tok">${window.Fx.tokenIcon('both')}</span>`, 'Ficha de ataque', 'Quem tem pode atacar nesta rodada. Muda de lado a cada rodada.')}
      ${sim(`<span class="tok">${window.Fx.tokenIcon('axe')}</span>`, 'Ataque extra', 'Concedido por efeitos (como o de Luxan): ataca sem tirar a ficha do oponente.')}
      ${sim('<span class="orbe-demo-btn azul">OK</span>', 'Botão de ação azul', 'Você pode agir: o texto diz o que ele faz (passar, atacar, confirmar…).')}
      ${sim('<span class="orbe-demo-btn cinza">…</span>', 'Botão apagado', 'Não é a sua vez; o texto diz o que está acontecendo.')}
      ${sim(`<span class="carta-demo"><img src="${IMG_BACK}" alt=""></span>`, 'Baralho', 'O seu fica embaixo à esquerda; o do oponente, no alto à direita. O número é quantas cartas restam.')}
      ${sim(`<span class="carta-demo brilha"><img src="${IMG_BACK}" alt=""></span>`, 'Contorno brilhante', 'A carta da mão pode ser jogada agora. A cor é a do elemento dela.')}
      ${sim(`${lvl(0.34)}${lvl(1)}`, 'Seta de nível', 'Nos campeões: enche de dourado conforme se aproximam de subir de nível e brilha quando estão prontos.')}
      ${sim(`<span class="feitico-demo"><img src="${IMG_BACK}" alt=""><b>1</b></span>`, 'Magia na linha central', 'Magias lançadas ficam no centro, na ordem em que vão resolver. A do oponente aparece de costas até ele confirmar.')}
      ${sim(`<span class="eqs demo"><i class="eq">${EQ_SVG.machado}</i><i class="eq">${EQ_SVG.espada}</i></span>`, 'Equipamentos', 'Ícones dourados no canto de cima da unidade: cada equipamento que ela carrega (Machado, Espadas Luminosas, Espada, Escudo).')}
      ${sim(`<span class="eqs demo"><i class="eq obrigado">${EQ_SVG.obrigado}</i></span>`, 'Obrigado a bloquear', 'Mira vermelha no canto: a unidade foi escolhida por Carlos Martel (ou desafiada pelo Marko) e terá de bloqueá-lo.')}
      ${sim('<span class="stat-demo"><b>3</b><b>2</b></span>', 'Ataque e vida', 'Na base da carta: ataque à esquerda, vida à direita. Verde = acima do normal, vermelho = ferido.')}
      ${sim(icon('hist'), 'Cartas jogadas', 'Botão no alto: mostra as cartas jogadas por rodada (azul = suas, vermelho = do oponente).')}
      </div>`;
    else if (tab === 'combate') body = `<h3>Atacar</h3>${lista(['Arraste suas unidades para o campo de combate e toque no botão azul para atacar.', 'Até 5 unidades por lado. Quem tem a ficha ataca uma vez por rodada.'])}
      <h3>Bloquear</h3>${lista(['Arraste uma unidade sua para a frente do atacante que quer bloquear.', 'Atacante bloqueado não fere a Alma, a não ser com Atropelar.'])}
      <h3>Resolução</h3>${lista(['Os golpes acontecem da esquerda para a direita.', 'O dano nas unidades permanece de uma rodada para outra.', 'Unidade abatida devolve os equipamentos para a mão.'])}`;
    else if (tab === 'magias') body = `<div class="simbolos">
      ${sim('<span class="vel lenta">Lenta</span>', 'Lenta', 'Fora de combate. O oponente pode responder antes de resolver.')}
      ${sim('<span class="vel foco">Foco</span>', 'Foco', 'Fora de combate. Resolve na hora, sem resposta.')}
      ${sim('<span class="vel rapida">Rápida</span>', 'Rápida', 'Também em combate. Pode ser respondida.')}
      ${sim('<span class="vel inst">Instantânea</span>', 'Instantânea', 'Também em combate. Resolve na hora.')}
      ${sim('<span class="vel reacao">Reação</span>', 'Reação', 'O jogo oferece quando a condição acontece.')}
      </div>${lista(['Para lançar, arraste a magia para o campo; se precisar de alvo, toque nele.', 'Antes de confirmar, arraste o ícone da magia de volta para a mão para desistir.', 'Com o campeão em campo, as outras cópias dele na mão viram a magia dele.'])}`;
    else if (tab === 'palavras') body = `<div class="simbolos">${Object.keys(KEYWORDS).map(k => sim(keywordIcon(k, { barrier: 2, esquiva: 2 }), KEYWORDS[k][0], KW_DESC[k] || '')).join('')}
      ${sim('<span class="kw-txt">Paralisado</span>', 'Paralisado', 'Não ataca nem bloqueia até a próxima rodada.')}
      ${sim('<span class="kw-txt">Fugaz</span>', 'Fugaz', 'Sai da mão no fim da rodada.')}
      ${sim('<span class="kw-txt">Consumível</span>', 'Consumível', 'Usado uma vez. Outros equipamentos ficam na unidade até ela sair do campo.')}</div>`;
    else if (tab === 'equip') body = lista(['Equipar é como invocar: fora de combate, e a vez passa para o oponente.', 'Uma unidade leva um equipamento; só Espada e Escudo vão juntos.', 'Se a unidade for abatida, os equipamentos voltam para a mão. O Escudo usado para salvá-la é destruído.', 'Poções somem ao usar. Poção de Cura e Poção de Mana não são equipáveis e não passam a vez.']);
    else body = `<h3>Deck de Baldric e Amalia</h3>${lista(['Troca Rápida vale quando um atacante vai acertar uma unidade sua. Basta Isabel estar em campo, no combate ou não.', 'Poção de Cura é usada fora de combate, sem passar a vez, em aliados ou na sua Alma (máximo 20).', 'Ava, Arthon, Criar Munição e Baldric nível 2 deixam você escolher a Munição. Baldric nível 1 cria uma sorteada.', 'Helena já entra equipada; se for abatida, as Espadas Luminosas voltam para a mão.', 'Comprar Equipamento compra um equipamento do baralho; se não houver, não compra nada.', 'Incapacitante acumula (+1 de mana por uso) e dura até o próximo ataque do lado da unidade.', 'Soldados de Valandur ganham +1/+1 só com um Eldrac aliado em campo (Baldric, Isabel ou Isabel e Amanda). Se perderem o bônus já feridos, podem cair.', 'Reduções de ataque e o bônus de Amalia nível 2 são permanentes.', 'Amalia: ao ser invocada, escolhe uma criatura ou campeão inimigo e o puxa com as correntes: começa um ataque só com ela, e o alvo é obrigado a bloqueá-la. O combate segue as regras normais (o oponente pode responder com magias rápidas; palavras-chave como Ataque Rápido e Atropelar valem) e não gasta a ficha de ataque. A Barreira 2 dura só esse ataque. Os abates dela contam em qualquer momento (2 para subir de nível).', 'Amalia nível 2 entra com Barreira 3 ao subir de nível. Resiliência vale para qualquer unidade com Barreira, inclusive campeões.', 'Munição Alquímica Flamejante: 1 de dano em unidade ou Alma de qualquer lado; o excesso de dano em unidade vai para a Alma inimiga de quem conjurou.', 'Baldric conta criaturas abatidas dos dois lados enquanto está em campo. Ao subir de nível, todas as cópias sobem.', 'Com o campeão em campo, as outras cópias na mão viram a magia dele: Baldric, Criar Munição Alquímica; Amalia, Resiliência; Timur, Espada da Honra e Escudo da Ignorância; Marko, Transfiguração Divina.', 'Com o campo cheio, escolha uma unidade sua para dar lugar à nova.'])}
      <h3>Deck do Timur</h3>${lista(['Espada e Escudo (magia do Timur) é lenta: compra do baralho o equipamento escolhido; se não houver, cria um na mão.', 'Paralisar (Timur nível 2) é obrigatório e só em inimigos. A Barreira 1 é opcional.', 'Luxan dá uma ficha de ataque se você não tiver uma pronta; o oponente não perde a dele.', 'Frederick: o +0/+1 é concedido quando ele ataca ou bloqueia, ao aliado que está à direita dele no combate (a próxima faixa ocupada do lado dele). É permanente e acumula. Receber o dano no lugar de um aliado vale em qualquer combate.', 'Faelin: no início de cada rodada, escolhe uma unidade ou uma Alma (de qualquer lado) para causar 1 de dano. Se o tempo acabar, acerta a Alma inimiga.', 'Machado do Colosso: equipamento comum (+1/+0 e Atropelar); volta para a mão se a unidade cair.', 'Oculto vale contra magias dos dois lados, incluindo Resiliência e Troca Rápida.', 'Lobo Atroz entra já atacando, ao lado de Filipe. Sem espaço, é destruído e não conta como criatura abatida.', 'Carlos: a escolha é opcional e vale na rodada; o bloqueio é obrigatório se a unidade puder bloquear.', 'Ritmo Acelerado dá Ataque Duplo para sempre.', 'Corrente de Trovões: golpes simultâneos, um inimigo por vez, até o aliado cair.'])}
      <h3>Marko (Garia, ainda sem deck pronto)</h3>${lista(['Marko nível 1: no início de cada rodada, o adversário começa com 1 de mana a menos (só naquela rodada).', 'Sobe de nível depois de ver 3 magias conjuradas, suas ou do inimigo, enquanto está em campo. Poções não contam.', 'Marko nível 2: ao subir de nível (ou ao ser jogado já no nível 2), a reserva de mana do adversário é destruída e não volta mais pelo resto da partida, mesmo que Marko saia do campo. O -1 de mana do nível 1 deixa de valer.', 'Desafiador: ao atacar, escolhe um inimigo que é obrigado a bloqueá-lo (opcional).', 'Escudo de Feitiço: anula a primeira magia ou efeito do inimigo que o mire (incluindo a Faelin e a Corrente de Trovões) e some. Efeitos sem alvo não o quebram.', 'Com Marko em campo, as cópias na mão viram Transfiguração Divina (magia lenta): +2/+2, Atropelar, Barreira 2 e imune a magias de custo 3 ou menor (dos dois lados) até o fim da rodada; ele troca de arte enquanto dura. No fim da rodada volta ao normal sem cair por perder os +2 de vida (fica com pelo menos 1). A Transfiguração custa 6 e coloca um Marko no baralho.'])}
      <h3>Rüdiguer Beenfrost (Fordoho)</h3>${lista(['Trocar de posição: depois das magias do combate, logo antes dos golpes, o dono de cada Rüdiguer no combate (ou no banco, com um aliado no combate) pode trocá-lo com outro aliado. Se os dois estão no combate, trocam de faixa; se um está no banco, quem estava no banco entra no lugar do outro. Quem entra no bloqueio precisa poder bloquear aquele atacante, e unidade paralisada não entra. Quem passa a atacar entra em Fúria; quem sai do ataque perde a Fúria (sem cair por isso). Quem ataca decide primeiro.', 'Sobe de nível quando a sua mana máxima chega a 9 (o limite), estando em campo; se já estiver em 9, sobe assim que entra.', 'Nível 2: no início de cada rodada pode emprestar o Temporal a um aliado. No início da rodada seguinte, quem recebeu ainda recupera a vida (o Temporal vale naquele momento) e só então o devolve; o Rüdiguer fica sem recuperar a vida nessa rodada.', 'Remanejo Temporal (magia do Rüdiguer, lenta, 6): os aliados abatidos nesta rodada voltam ao campo novos, sem efeitos de entrada e sem equipamentos, até encher o campo. Depois você recebe a ficha de ataque (como a do Luxan, sem tirar a do oponente) e um Rüdiguer vai para o baralho.'])}
      <h3>Cleiton (Garia)</h3>${lista(['No início de cada rodada, cria um Disparo de Magma (lento, fugaz) na mão; no nível 2, com custo 0.', 'Disparo de Magma: 2 de dano numa criatura ou campeão inimigo. Só pode ser usado com o Cleiton em campo (nível 1 ou 2).', 'Sobe de nível depois de 3 Disparos de Magma lançados (contam os criados e a magia de campeão).', 'Com o Cleiton em campo, as cópias na mão viram o Disparo de Magma de campeão, que também coloca um Cleiton no baralho.'])}
      <h3>Dante e Templários de Lúmen</h3>${lista(['Dante: ao ser invocado, escolhe uma Alma ou uma unidade (sua ou do oponente) e cura 2. A Alma não passa de 20; a unidade não passa da vida máxima. Um inimigo com Escudo de Feitiço anula a cura.', 'Templários de Lúmen: ao ser invocado, compra duas cartas (com a mão cheia, a carta comprada é descartada, como sempre) e depois você escolhe uma carta da mão para descartar.'])}
      <h3>Esquiva, Escudo Pétreo e Marcus</h3>${lista(['Esquiva N vale só enquanto a unidade ataca: o golpe de quem a bloqueia não causa dano se o poder dele for N ou menor (o poder no momento do golpe). Magias, efeitos e golpes de poder maior que N causam dano normal.', 'Escudo Pétreo: Esquiva 2 até o início da próxima rodada. Duas Esquivas não somam: vale a maior.', 'Marcus Willians: ao ser invocado, escolhe um inimigo (obrigatório, se houver) e o paralisa até o fim da rodada: ele não ataca nem bloqueia nesta rodada.'])}
      <h3>Magias novas</h3>${lista(['Lanças de Terra (rápida, 4): escolha até 3 inimigos, podendo repetir; cada lança causa 1 de dano, uma depois da outra. Um Escudo de Feitiço anula só a primeira lança que o atingir.', 'Fissura no Ar (rápida, 4): escolha um aliado e depois um inimigo; o inimigo sofre dano igual ao ataque do aliado no momento em que a magia resolve. O aliado não sofre nada.'])}`;
    const abas = RULE_TABS.map(([k, l]) => btn('ruletab', l, `class="aba ${tab === k ? 'on' : ''}" data-v="${k}" aria-current="${tab === k}"`)).join('');
    return overlay(`<div class="opcoes regras"><h2>Regras</h2><nav class="abas" aria-label="Capítulos">${abas}</nav>
      <div class="conteudo">${body}</div><div class="rodape">${btn('closerules', 'Fechar', 'class="main"')}</div></div>`, 'tela', 'opc');
  }

  const logView = () => overlay(`<h2>Registro da partida</h2><div>${state.log.slice().reverse().map(l => `<div><span class="muted">R${l.round}</span> ${esc(l.text)}</div>`).join('')}</div>${btn('closelog', 'Fechar', 'class="main"')}`, 'solid', 'wide');

  /* título e clima do fim: quem joga sozinho na tela vê "Você venceu!" (luz) ou "Você perdeu!" (trevas) */
  function endTitle() {
    const w = state.winner, me = ui.net && ui.net.espectador ? null : solo();
    if (w === 'draw') return { text: 'Empate!', mood: 'empate' };
    if (me !== null) return w === me ? { text: 'Você venceu!', mood: 'vitoria' } : { text: 'Você perdeu!', mood: 'derrota' };
    return { text: 'Vitória de ' + state.players[w].name + '!', mood: 'vitoria' };
  }
  function gameOver() {
    const { text, mood } = endTitle(), w = state.winner;
    const almas = state.players.map((p, i) => `<div class="fim-alma ${w === i ? 'venc' : w === 'draw' ? '' : 'perd'}"><i class="orbe-mini ${i === ui.viewer ? 'luz' : 'trevas'}"></i><span>${esc(p.name)}</span><b>${Math.max(0, p.alma)}</b></div>`).join('<span class="fim-vs">×</span>');
    const body = `<div class="fim-info"><div class="fim-almas">${almas}</div>
      <details class="fim-log"><summary>Últimos acontecimentos</summary><div class="news">${state.log.slice(-8).map(l => `<div>${esc(l.text)}</div>`).join('')}</div></details>
      ${ui.net && ui.net.me === 1 && !ui.net.espectador ? '<p class="muted">Só quem criou a sala pode começar outra partida.</p>' : ''}
      ${ganhoHTML()}
      ${ui.replayV ? '' : `<div class="row center">${ui.net && (ui.net.me === 1 || ui.net.espectador) ? '' : btn('start', 'Jogar de novo', 'class="main"')}${btn('home', 'Início')}</div>`}</div>`;
    return window.Fx.endHTML(mood, esc(text), body, false);
  }

  /* ---------- combate golpe a golpe ---------- */

  /* golpes que ainda não foram mostrados */
  function pending() {
    if (ui.screen !== 'game' || !state) { ui.played = null; return []; }
    const last = state.replayN || 0;
    /* partida recém-aberta (ou nova): nada para repetir */
    if (ui.played === null || last < ui.played) ui.played = last;
    const frames = (state.replay || []).filter(f => f.n > ui.played);
    ui.played = last;
    return window.Fx.calm() ? [] : frames;
  }

  async function playback(frames) {
    const token = ui.playing = { skip: false, frames, i: 0 }, viewer = ui.lastViewer, hidden = new Set();
    document.body.classList.add('animando');
    const wait = ms => new Promise(done => setTimeout(done, ms));
    const live = () => !token.skip && ui.playing === token && state && ui.screen === 'game';
    /* desenha a mesa como estava naquele momento do combate */
    const show = (at, alma) => {
      if (!live()) return;
      const real = state, mine = ui.viewer;
      state = Object.assign({}, real, { phase: 'play', prompt: null, stack: [], log: [], combat: at.combat,
        players: real.players.map((p, i) => Object.assign({}, p, { board: at.units[i], alma: (alma || at.alma)[i] })) });
      ui.viewer = viewer;
      ui.blocks = {};
      try {
        const fz = fugazMede();
        app.innerHTML = board();
        /* a fala de despedida é registrada antes: assim a carta abatida espera a frase acabar para se despedaçar */
        window.Talk.watch(state);
        try { window.Fx.table(app, state, viewer); } catch (e) { erroGuardado('table', e); }
        fugazes(fz);
        for (const uid of hidden) { const el = app.querySelector(`.unit[data-uid="${uid}"]`); if (el) el.style.visibility = 'hidden'; }
      } finally { state = real; ui.viewer = mine; }
    };
    /* cai quem ficou sem vida e não aparece mais depois (Baldric e o Escudo podem salvar) */
    const fall = async (f, i) => {
      if (!live()) return;
      const later = frames[i + 1];
      const next = later ? (later.before || later.after).units : state.players.map(p => p.board);
      const alive = new Set(next.flat().map(u => u.uid));
      const dead = u => E.health(u) <= 0 && !alive.has(u.uid);
      if (f.after.units.flat().some(dead)) {
        show(Object.assign({}, f.after, { units: f.after.units.map(list => list.filter(u => !dead(u))) }));
        await wait(750);
      }
    };
    try {
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        token.i = i;
        if (!live()) break;
        if (f.type === 'howl') {
          show(f.before);
          await wait(120);
          show(f.after);
          await window.Fx.howl(app, f, hidden);
          if (ui.playing && window.Talk) { /* a fala do Filipe vem da observação do campo */ }
          continue;
        }
        if (f.type === 'chain') {
          show(f.before);
          await wait(160);
          if (!live()) break;
          await window.Fx.chains(app, f, hidden, f.after ? () => show(f.after) : null);
          continue;
        }
        if (f.type === 'temporal') {
          show(f.before);
          await wait(120);
          if (!live()) break;
          await window.Fx.temporal(app, f.uids, () => show(f.after));
          continue;
        }
        if (f.type === 'swap') {
          /* Rüdiguer troca de lugar com o aliado: cada um desliza da posição antiga para a nova */
          show(f.before);
          await wait(200);
          if (!live()) break;
          const rect = uid => { const el = app.querySelector(`.unit[data-uid="${uid}"]`); return el && el.getBoundingClientRect(); };
          const old = { [f.a]: rect(f.a), [f.b]: rect(f.b) };
          show(f.after);
          if (window.Fx.sound) window.Fx.sound('equip');
          for (const uid of [f.a, f.b]) {
            const el = app.querySelector(`.unit[data-uid="${uid}"]`), r = el && el.getBoundingClientRect(), o = old[uid];
            if (el && r && o && el.animate) el.animate([{ transform: `translate(${o.left - r.left}px, ${o.top - r.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)' });
          }
          await wait(620);
          continue;
        }
        if (f.type === 'heal') {
          show(f.before);
          await wait(120);
          if (!live()) break;
          await window.Fx.heal(app, f, f.side === ui.viewer, () => show(f.after));
          continue;
        }
        if (f.type === 'maya') {
          /* Maya: fios dourados (compra, troca, revelação, Percepção Divina) */
          if (!live()) break;
          /* a pergunta já respondida sai da frente enquanto os fios tocam (o redesenho final a refaz se ainda valer) */
          app.querySelectorAll('.overlay.tela,.overlay.escolha').forEach(o => { o.style.visibility = 'hidden'; });
          await window.Fx.maya(app, f, viewer);
          continue;
        }
        if (f.type === 'arrow') {
          show(f.before);
          await wait(120);
          await window.Fx.arrow(app, f);
          continue;
        }
        if (f.type === 'cast') {
          show(f.before);
          await wait(120);
          if (!live()) break;
          await window.Fx.cast(app, f, viewer, hidden);
          show(f.after);
          await wait(200);
          continue;
        }
        if (f.type === 'progress') {
          await window.Fx.corner(f.id, C[f.id].short, state.players[f.p].name, f.from, f.to, f.max);
          continue;
        }
        if (f.type === 'level') {
          show(f.after);
          await window.Fx.showLevel(f.id, state.players[f.p].name);
          continue;
        }
        if (f.type === 'effect') {
          show(f.before || f.after);
          await wait(160);
          if (!live()) break;
          await window.Fx.effect(app, f.kind, f.uid, hidden, () => show(f.after), f);
          if (f.kind === 'resiliencia') { const am = E.findUnit(state, f.uid); if (am && (am.id === 'amalia' || am.id === 'amalia_up')) window.Talk.speak('amalia_resiliencia', f.uid, 'm', C[am.id].short.replace(/ \(nível 2\)/, '')); }
          await fall(f, i);
          continue;
        }
        show(f.before);
        await wait(140);
        if (!live()) break;
        const over = f.hits.some(h => h.through > 0);
        /* com Atropelar, a Alma só cai no segundo choque */
        await window.Fx.strike(app, f.hits, viewer, hidden, { impact: () => show(f.after, over ? f.before.alma : null), through: () => show(f.after) });
        await wait(220);
        if (!live()) break;
        await fall(f, i);
      }
    } finally {
      if (ui.playing === token) {
        ui.playing = null;
        document.body.classList.remove('animando');
        /* a carta ampliada durante a animação passa para a tela normal (ui.zoom continua) */
        const solto = document.getElementById('zoom-solto'); if (solto) solto.remove();
        ui.shown = frames.filter(f => f.type === 'level').map(f => f.id);
        /* se o redesenho falhar, a tela não pode ficar presa no último quadro do combate */
        /* sem a mesa, só o quadro do fim ficava na tela (sem botões à vista): agora vem mesa + fim, e tenta de novo logo depois */
        try { render(); } catch (e) {
          erroGuardado('render', e);
          try { if (!(state && state.phase === 'over')) window.Fx.reset(); app.innerHTML = board(); if (state && state.phase === 'over' && ui.overDone !== fimChave()) ui.overNow = true; } catch (e2) { try { app.innerHTML = state && state.phase === 'over' ? gameOver() : ''; } catch (e3) { /* nada mais a fazer */ } }
          setTimeout(() => { try { if (!ui.playing) render(); } catch (e4) { erroGuardado('render2', e4); } }, 400);
        }
      }
    }
  }

  /* sem jogada possível: espera um instante para o jogador perceber, e então passa a vez */
  const stuck = () => !!state && state.autoPass === 'wait' && state.phase === 'play' && !state.prompt && E.context(state) === 'main' && (!ui.net || E.whoActs(state) === ui.net.me) && !E.canDoAnything(state, E.whoActs(state));
  function idleWatch() {
    clearTimeout(ui.idleT);
    if (ui.screen !== 'game' || ui.playing || ui.covered || ui.replayV || !stuck()) return;
    const p = E.whoActs(state), seq = state.seq;
    if (solo() !== null && p !== solo()) return;
    ui.idleT = setTimeout(() => { if (state && state.seq === seq && !ui.playing && stuck()) send({ type: 'ok' }); }, 1800);
  }

  /* o bot pensa em fatias (não trava a tela) e joga depois do tempo mínimo da dificuldade */
  /* busca em paralelo (raiz): workers com o motor e o bot (o mesmo código das tags #src-engine e #src-bot);
     cada um monta a própria árvore no mesmo tempo e a tela soma as visitas da raiz (Bot.merge). A tela não
     trava enquanto o bot pensa. Sem Worker (ou se algo falhar), o bot pensa na própria tela, em fatias. */
  let botPoolList = null;
  function botPool() {
    if (botPoolList) return botPoolList;
    botPoolList = [];
    try {
      const code = ['src-engine', 'src-bot'].map(id => document.getElementById(id));
      if (typeof Worker === 'undefined' || code.some(x => !x)) return botPoolList;
      const src = code.map(x => x.textContent).join('\n;\n') + '\n;self.onmessage = e => { const d = e.data; let r;'
        + ' try { r = self.Bot.chooseSync(d.state, d.p, d.level, { stats: true, budget: d.budget }); } catch (err) { r = { error: String(err) }; }'
        + ' postMessage({ id: d.id, r }); };';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
      for (let i = 0; i < n; i++) botPoolList.push(new Worker(url));
    } catch (e) { botPoolList = []; }
    return botPoolList;
  }
  /* pergunta aos workers; cb(jogada) ou cb(null) se não houver worker, se falharem ou se demorarem demais */
  let botAskN = 0;
  function botAsk(level, lv, cb) {
    const pool = botPool();
    if (!pool.length || !lv.budget) { cb(null); return; }
    const use = lv.mcts ? pool : pool.slice(0, 1), id = ++botAskN, res = [], t0 = Date.now();
    let left = use.length, done = false;
    const end = ok => {
      if (done) return; done = true; clearTimeout(guard);
      const valid = res.filter(r => r && (r.stats || r.move));
      /* para conferir (console): quantos workers responderam e quantas simulações fizeram */
      window.__botUltimo = { workers: valid.length, iters: valid.reduce((t, r) => t + (r.iters || 0), 0), ms: Date.now() - t0 };
      cb(ok && valid.length ? window.Bot.merge(valid) : null);
    };
    const guard = setTimeout(() => end(false), lv.budget + 6000);
    const view = Object.assign({}, state, { replay: [], log: [], hist: [] });
    for (const w of use) {
      w.onmessage = e => { if (!e.data || e.data.id !== id) return; res.push(e.data.r); if (--left === 0) end(true); };
      w.onerror = () => { if (--left === 0) end(true); };
      try { w.postMessage({ id, state: view, p: 1, level, budget: lv.budget }); } catch (err) { end(false); return; }
    }
  }

  function botWatch() {
    clearTimeout(ui.botT);
    if (!ui.bot || ui.screen !== 'game' || !state || state.phase === 'over' || ui.playing || E.whoActs(state) !== 1) return;
    if (ui.tut && !ui.tut.fim && state.round < 2 && window.Tutoriais) { const seq0 = state.seq; ui.botT = setTimeout(() => { if (ui.tut && state && state.seq === seq0 && E.whoActs(state) === 1 && !ui.playing) { send(window.Tutoriais.jogadaInstrutor(E, state, ui.tut.L)); clearTimeout(ui.botT); ui.botT = setTimeout(botWatch, 80); } }, 550); return; }
    const seq = state.seq, lv = window.Bot.LEVELS[window.Bot.levelKey(ui.bot.level)], t0 = Date.now();
    const tries = ui.botTries[seq] = (ui.botTries[seq] || 0) + 1;
    const alive = () => state && ui.bot && state.seq === seq && ui.screen === 'game' && !ui.playing;
    const act = a => { if (alive()) { send(a); if (state && state.seq === seq && ui.bot) { clearTimeout(ui.botT); ui.botT = setTimeout(botWatch, 60); } } };
    if (tries > 2) { act({ type: 'ok' }); return; }
    if (tries > 1) { ui.botT = setTimeout(() => act(window.Bot.basic(state, 1)), 300); return; }
    const level = window.Bot.levelKey(ui.bot.level);
    if (lv.budget && !(state.phase === 'mulligan')) {
      botAsk(level, lv, move => {
        if (!alive()) return;
        if (move) { ui.botT = setTimeout(() => act(move), Math.max(0, lv.min - (Date.now() - t0))); return; }
        thinkHere();
      });
      return;
    }
    thinkHere();
    function thinkHere() {
    let gen;
    try { gen = window.Bot.think(state, 1, ui.bot.level); } catch (e) { act({ type: 'ok' }); return; }
    const step = () => {
      if (!alive()) return;
      let r;
      try { r = gen.next(); } catch (e) { r = { done: true, value: { type: 'ok' } }; }
      if (!r.done) { ui.botT = setTimeout(step, 0); return; }
      const move = r.value;
      ui.botT = setTimeout(() => act(move), Math.max(0, lv.min - (Date.now() - t0)));
    };
    ui.botT = setTimeout(step, 40);
    }
  }

  /* a cena final toca uma vez por partida: a chave é a partida e o resultado, não o registro
     (se o registro mudasse depois do fim, a cena recomeçava em laço e os botões nunca apareciam) */
  const fimChave = () => state ? state.seed + ':' + state.winner : '';
  function endScene() {
    if (ui.overBusy) return;
    ui.overBusy = true;
    const w = state.winner, key = fimChave(), me = solo();
    const { text, mood } = endTitle();
    const loser = w === 'draw' ? 1 - ui.viewer : 1 - w;
    let ended = false;
    const finish = () => { if (ended) return; ended = true; ui.overBusy = false; ui.overDone = key; document.removeEventListener('pointerdown', pula, true); document.removeEventListener('keydown', pula, true); render(); };
    /* tocar ou apertar uma tecla durante a cena já mostra o resultado */
    const pula = e => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      /* o clique que sobra desse toque não aperta um botão do resultado */
      if (e && e.type === 'pointerdown') { const engole = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', engole, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', engole, true), 600); }
      const c = document.querySelector('.fx-fim'); if (c) c.remove(); finish();
    };
    /* a cena final espera as cenas da fila (evolução de campeão, etc.): antes ela começava por cima delas */
    /* 0.2.3 rev3: o "tocar para pular" só entra se a cena ainda estiver tocando. Antes, quando a cena acabava (ou falhava)
       em menos de 0,6 s, ele entrava depois do fim e nunca saía: engolia todos os toques e a tela de derrota travava. */
    setTimeout(() => { if (ended) return; document.addEventListener('pointerdown', pula, true); document.addEventListener('keydown', pula, true); }, 600);
    /* se a animação falhar ou travar, o resultado aparece do mesmo jeito (no máximo 12 s, contando a espera das outras cenas) */
    setTimeout(finish, 12000);
    const comeca = () => {
      if (ended) return;
      setTimeout(finish, 7000);
      try { window.Fx.victory(app, text, loser, ui.viewer, mood).then(finish, finish); } catch (e) { erroGuardado('victory', e); finish(); }
    };
    const t0 = Date.now(), espera = () => { if (ended) return; if (window.Fx.emCena && window.Fx.emCena() && Date.now() - t0 < 4000) setTimeout(espera, 150); else comeca(); };
    espera();
  }

  let renders = 0;
  /* Redesenho econômico: compara a tela nova com a atual e troca só o que mudou.
     As imagens não são decodificadas de novo, animações em curso não reiniciam e o celular trabalha menos.
     O resultado é o mesmo HTML que antes (montado do zero a cada vez); só o caminho até ele é mais curto. */
  const tpl = document.createElement('template');
  const keyOf = n => n.nodeType === 1 ? (n.getAttribute('data-uid') ? n.nodeName + '#' + n.getAttribute('data-uid') : null) : null;
  function sameAttrs(a, b) {
    const ba = b.attributes;
    for (let i = a.attributes.length - 1; i >= 0; i--) { const n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
    for (let i = 0; i < ba.length; i++) { const { name, value } = ba[i]; if (a.getAttribute(name) !== value) a.setAttribute(name, value); }
    if (a.nodeName === 'INPUT' && a !== document.activeElement) {
      if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked');
      else if (a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || '';
    }
    if (a.nodeName === 'TEXTAREA' && a !== document.activeElement && a.value !== b.value) a.value = b.value;
  }
  function patch(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
    if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return true; }
    sameAttrs(a, b);
    kids(a, b);
    return true;
  }
  function kids(parent, from) {
    const keyed = new Map();
    for (let c = parent.firstChild; c; c = c.nextSibling) { const k = keyOf(c); if (k) keyed.set(k, c); }
    let cur = parent.firstChild;
    for (let n = from.firstChild; n;) {
      const next = n.nextSibling, k = keyOf(n);
      let use = k ? keyed.get(k) : cur && !keyOf(cur) ? cur : null;
      if (use && k) keyed.delete(k);
      if (use && patch(use, n)) { if (use !== cur) parent.insertBefore(use, cur); else cur = cur.nextSibling; }
      else parent.insertBefore(n, cur);
      n = next;
    }
    while (cur) { const next = cur.nextSibling; parent.removeChild(cur); cur = next; }
  }
  /* mão (minha ou do oponente) abrindo ou fechando: as cartas deslizam e crescem do lugar antigo (FLIP),
     em vez de pularem para o centro */
  function maoFlip() {
    if (ui.screen !== 'game' || !state) return null;
    const runs = [];
    for (const [sel, open, key] of [['.hand', ui.handOpen, '.hcard'], ['.foehand', ui.foeOpen, 'i']]) {
      const box = app.querySelector('.mesa>' + sel);
      if (!box || box.classList.contains('aberta') === !!open) continue;
      runs.push({ sel, key, before: [...box.querySelectorAll(':scope>' + key)].map(e => e.getBoundingClientRect()) });
    }
    if (!runs.length) return null;
    return () => {
      for (const r of runs) {
        const box = app.querySelector('.mesa>' + r.sel);
        if (!box) continue;
        const els = [...box.querySelectorAll(':scope>' + r.key)];
        els.forEach(e => { e.style.transition = 'none'; });
        els.forEach((e, i) => {
          const a = r.before[i], b = e.getBoundingClientRect();
          if (!a || !b.width) return;
          const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2), k = a.width / b.width;
          if (Math.abs(dx) + Math.abs(dy) < 2 && Math.abs(k - 1) < .02) return;
          e.animate([{ translate: `${dx}px ${dy}px`, scale: String(k) }, { translate: '0 0', scale: '1' }],
            { duration: 260, delay: i * 12, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
        });
        requestAnimationFrame(() => els.forEach(e => { e.style.transition = ''; }));
      }
    };
  }
  /* fugazes da mão: mede onde estava cada uma antes de redesenhar (a mão parada, sem o FLIP);
     se a rodada virou e ela sumiu da mão, desfaz-se no lugar (Fx.fugaz) */
  let fugazMem = null;
  function fugazMede() {
    if (!fugazMem) return null;
    const out = [];
    app.querySelectorAll('.mesa>.hand .hcard.fugaz').forEach(hc => {
      const b = hc.querySelector('[data-uid]'), id = b && fugazMem.ids.get(+b.dataset.uid);
      if (!id || !hc.offsetWidth) return;
      const r = hc.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(hc).transform), k = Math.hypot(m.a, m.b);
      out.push({ uid: +b.dataset.uid, id, x: r.left + r.width / 2, y: r.top + r.height / 2, w: hc.offsetWidth * k, h: hc.offsetHeight * k, ang: Math.atan2(m.b, m.a) * 180 / Math.PI });
    });
    return out;
  }
  function fugazes(antes) {
    if (ui.screen !== 'game' || !state || !app.querySelector('.mesa>.hand')) { fugazMem = null; return; }
    const me = ui.viewer, hand = state.players[me].hand;
    if (antes && fugazMem && fugazMem.viewer === me && state.round > fugazMem.round)
      for (const c of antes) if (!hand.some(h => h.uid === c.uid)) window.Fx.fugaz(c, c.id);
    fugazMem = { viewer: me, round: state.round, ids: new Map(hand.filter(h => C[h.id] && C[h.id].fleeting).map(h => [h.uid, h.id])) };
  }

  /* na primeira vez a tela é montada do zero */
  function paint(html) {
    if (!app.firstChild) { app.innerHTML = html; return; }
    tpl.innerHTML = html;
    const flip = maoFlip();
    try { kids(app, tpl.content); }
    catch (e) { app.innerHTML = html; }
    if (flip) flip();
    /* conferência usada nos testes automáticos: a tela tem de sair igual à montada do zero */
    if (window.__confereTela) {
      tpl.innerHTML = html;
      const a = [...tpl.content.childNodes], b = [...app.childNodes];
      if (a.length !== b.length || a.some((n, i) => !n.isEqualNode(b[i]))) window.__confereTela(tpl.innerHTML, app.innerHTML);
    }
  }

  /* transições entre menus: ao trocar de tela, aba ou modo o painel de conteúdo entra deslizando; a janela recém-aberta
     cresce do centro e o fundo escurece aos poucos (Web Animations: o patch do DOM não corta a animação). Fora da partida. */
  let navAntes = null, janelasAntes = new Set(), centralAntes = '';
  const calmoUI = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.body.classList.contains('leve');
  const chaveJanela = b => b.className + (b.classList.contains('central-box') ? '' : '|' + ((b.querySelector('h2') || {}).textContent || ''));
  /* Jogar: posição dos cartões antes de trocar de modo, para deslizarem até o lugar novo (FLIP) */
  let flipAntes = null;
  function jogarFlip() { flipAntes = {}; app.querySelectorAll('.modo-card').forEach(c => { flipAntes[c.dataset.v] = c.getBoundingClientRect(); }); }
  function jogarDesliza() {
    const antes = flipAntes; flipAntes = null;
    if (!antes || calmoUI()) return false;
    app.querySelectorAll('.modo-card').forEach(c => {
      const a = antes[c.dataset.v], b = c.getBoundingClientRect();
      if (!a || !b.width) return;
      /* animaPronto: no primeiro toque o celular demora montando o painel do modo; com animate() direto, a animação já tinha
         "andado" quando o primeiro quadro aparecia e mal se via os cartões se reposicionando */
      animaPronto(c, [{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22,.8,.25,1)' });
    });
    const palco = app.querySelector('.modo-palco');
    if (palco) animaPronto(palco, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 0, transform: 'translateX(40px)', offset: .45 }, { opacity: 1, transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.22,.8,.25,1)' });
    return true;
  }
  /* carta da mão erguida pelo foco só com teclado (Tab): no toque, a carta tocada guardava o foco e ficava levantada depois de jogar uma magia */
  document.addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('teclado'); }, true);
  document.addEventListener('pointerdown', () => document.documentElement.classList.remove('teclado'), true);
  /* a animação de entrada só começa dois quadros depois: no primeiro quadro o celular ainda está desenhando a janela/painel novo,
     e com a animação já rodando ele mostrava a tela sem o fundo escuro (a "piscada" das Novidades, Decks...). Nesses dois quadros
     o elemento fica parado no começo da animação (mesma aparência), já desenhado; aí a animação roda normal. */
  function animaPronto(el, quadros, opc) {
    const k0 = quadros[0], props = Object.keys(k0).filter(p => p !== 'offset');
    props.forEach(p => { el.style[p] = p === 'opacity' ? String(Math.max(0.01, +k0[p])) : k0[p]; });
    requestAnimationFrame(() => requestAnimationFrame(() => { props.forEach(p => { el.style[p] = ''; }); el.animate(quadros, opc); }));
  }
  function transicoes() {
    const deslizou = jogarDesliza();
    if (ui.screen === 'game' || !app.animate) { navAntes = 'game'; janelasAntes = new Set(); return; }
    const chave = [ui.screen, ui.tab, ui.mode, ui.perfilTab, ui.deckFilter, ui.screen === 'deck' ? ui.editing : ''].join('|');
    const caixas = [...app.querySelectorAll('.overlay > .box')], janelas = new Set(caixas.map(chaveJanela));
    const central = ui.notas ? ui.central.cat + '|' + ui.central.ver : '';
    if (!calmoUI()) {
      const suave = { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' };
      if (navAntes !== null && navAntes !== 'game' && chave !== navAntes) {
        /* só o conteúdo de dentro do painel desliza: o menu, a arte de fundo e o próprio painel (com o véu escuro) ficam parados,
           e nada começa do zero (antes a tela inteira sumia por um instante e só a arte aparecia) */
        /* trocar de modo em Jogar só mexe no painel do modo; trocar de aba desliza o conteúdo (só transform: animar a opacidade
           de um painel cheio de artes deixava o vermelho transparente e pesava no celular) */
        const so = navAntes.split('|'), ag = chave.split('|'), soModo = so[0] === ag[0] && so[1] === ag[1] && so[2] !== ag[2];
        const alvos = deslizou ? [] : soModo ? [...app.querySelectorAll('.modo-palco .palco-corpo')] : [...(app.querySelector('.painel') || { children: [] }).children];
        for (const el of alvos) animaPronto(el, [{ transform: 'translateY(10px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
      for (const b of caixas) if (!janelasAntes.has(chaveJanela(b))) {
        animaPronto(b, [{ opacity: 0, transform: 'scale(.96) translateY(8px)' }, { opacity: 1, transform: 'none' }], Object.assign({}, suave, { duration: 240 }));
        animaPronto(b.parentNode, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      }
      if (central && centralAntes && central !== centralAntes) { const c = document.getElementById('pn-corpo'); if (c) for (const el of c.children) animaPronto(el, [{ opacity: .3, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
    }
    navAntes = chave; janelasAntes = janelas; centralAntes = central;
  }

  /* o guia da magia troca de texto sem piscar: o novo texto surge suave no mesmo painel */
  let guiaAntes = '';
  function guiaAnima() {
    const g = app.querySelector('.guia-magia .gm-txt'), txt = g ? g.textContent : '';
    if (g && guiaAntes && txt !== guiaAntes && g.animate && !calmoUI()) g.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    guiaAntes = txt;
  }

  function render() {
    renders++;
    /* durante a animação a mesa é dela; ao terminar, redesenha com o estado atual */
    if (ui.playing) return;
    /* a mesa vai mudar: o que estava sendo arrastado volta */
    cancelDrag();
    const frames = pending();
    if (frames.length) {
      playback(frames);
      return;
    }
    const hand0 = app.querySelector('.hand');
    const scroll = hand0 ? hand0.scrollLeft : 0;
    let out = '';
    const lor = ui.screen === 'home' || ui.screen === 'room' || ui.screen === 'rooms' || ui.screen === 'perfil';
    document.body.classList.toggle('lor', lor);
    if (lor) paintFundo();
    /* na aba Jogar o fundo do campeão fica todo coberto: desligado de verdade (partículas e assinatura não animam escondidas) */
    fundo.classList.toggle('coberto', ui.screen === 'home' && ui.tab === 'jogar');
    if (ui.splash && ui.screen !== 'game') { app.innerHTML = splash(); window.Fx.music('menu'); return; }
    if (ui.login && ui.screen !== 'game') {
      if (!ui.loginDesde && !document.getElementById('abertura')) ui.loginDesde = Date.now();
      paint(loginScreen() + (ui.settings ? settingsView() : '')); return;
    }
    if (ui.screen === 'home') out = home();
    else if (ui.screen === 'deck') out = deckScreen();
    else if (ui.screen === 'room') out = roomScreen();
    else if (ui.screen === 'rooms') out = roomsScreen();
    else if (ui.screen === 'perfil') out = perfilScreen();
    else {
      /* partida nova: carregamento, VS e entrada na arena antes da troca de cartas */
      if (state.phase === 'mulligan' && state.round === 0 && ui.introKey !== state.seed) { ui.introKey = state.seed; ui.intro = { stage: 'load', t0: Date.now(), art: [0, 1].map(vsArt) }; ui.dealtSet = new Set(); ui.dealing = new Set(); clearTimeout(ui.introT); ui.introT = setTimeout(introTick, 1000); }
      if (state.phase === 'over') { try { fimDePartida(); } catch (e) { erroGuardado('fimDePartida', e); } }
      if (ui.intro && state.phase === 'over') ui.intro = null;
      if (ui.intro && ui.intro.stage !== 'arena') out = introView();
      else if (ui.covered && state.phase !== 'over') out = cover();
      else if (state.phase === 'over') {
        if (ui.overDone === fimChave() || window.Fx.calm()) out = board() + gameOver(); /* o estandarte fica sobre a mesa */
        else { out = board(); ui.overNow = true; }
      }
      else if (ui.mullAfter && state.phase === 'play' && state.round <= 1) out = board() + mulligan();
      else if (state.phase === 'mulligan') {
        out = board() + (ui.intro ? arenaIntro() : ui.mullAfter || solo() === null || !state.players[solo()].mulliganDone ? mulligan()
          : overlay(`<img class="cardback" src="${IMG_BACK}" alt=""><h2>${esc(state.players[1 - solo()].name)} está escolhendo a mão inicial</h2>${clockBar()}${btn('home', 'Sair')}`, 'tela'));
      }
      else {
        const pr = state.prompt;
        const decision = pr && pr.type !== 'target' && (solo() === null || pr.player === solo());
        /* uma pergunta nova sempre aparece aberta */
        const key = decision ? [pr.type, pr.player, pr.target, pr.amount, state.logCount].join() : '';
        if (key !== ui.peekKey) { ui.peekKey = key; ui.peek = false; }
        out = board();
        if (decision && !ui.peek) out += prompt();
      }
      if (ui.tut) out += tutCaixa();
      if (ui.logOpen) out += logView();
      out += replayBar();
      if (ui.quit) out += overlay(`<h2>Sair da partida?</h2><p class="muted">${!ui.net ? 'Ela fica salva neste aparelho para continuar depois.' : ui.net.espectador ? 'Você para de assistir.' : ui.net.me === 0 ? 'Você pode voltar à sala pela tela inicial.' : `Para voltar, entre de novo com o código ${ui.net.code}.`}</p><div class="row center">${btn('home', 'Sair', 'class="main"')}${btn('stay', 'Voltar ao jogo')}</div>`);
    }
    if (ui.presets !== null) out += presetsView();
    if (ui.libOpen !== null) out += libView();
    if (ui.shareOpen) out += shareView();
    if (ui.importOpen) out += importView();
    out += netBanner();
    if (ui.settings) out += settingsView();
    if (ui.musicOpen && window.Fx.playlist().length) out += musicView();
    if (ui.tapeteOpen) out += tapeteView();
    if (ui.rules) out += rules();
    if ((ui.screen === 'home' || ui.screen === 'perfil') && ui.heroPick) out += heroView();
    /* central de novidades: abre sozinha na primeira visita à tela inicial depois de uma atualização */
    if (ui.screen === 'home' && !ui.notasAuto && notasNovas() && !ui.settings && !ui.contaOpen) { ui.notasAuto = true; handlers.notas(); }
    if (ui.screen === 'home' && ui.notas) out += notasView();
    if (ui.screen === 'home' && ui.tab === 'jogar' && !ui.notas && !ui.settings && !ui.contaOpen && !store.get('tutvisto', false)) out += tutPergunta();
    /* carta ampliada por cima de tudo (inclusive das cartas das notas de atualização) */
    if (ui.zoom) out += zoom();
    if (ui.arteTela && C[ui.arteTela]) out += arteTela();
    if (!ui.zoom) dicaEsconde();
    if (ui.screen === 'home' && ui.coverFor) out += coverView();
    if (ui.contaOpen) out += contaView();
    if (ui.amigosOpen && ui.screen !== 'game') out += ui.chatCom ? chatView() : amigosView();
    if (ui.repPara != null && ui.screen !== 'game') out += repParaView();
    if (ui.desafioIn && ui.screen !== 'game') out += desafioView();
    if (ui.amigoAviso && ui.screen !== 'game') out += avisoView();
    const fz = fugazMede();
    paint(out);
    if (ui.tut) tutDestaca();
    transicoes();
    guiaAnima();
    document.body.classList.toggle('jogo', !!app.querySelector('.mesa'));
    document.documentElement.classList.toggle('jogo', document.body.classList.contains('jogo'));
    /* janela aberta por cima da mesa: as animações sem fim da mesa param (ninguém vê e o celular agradece) */
    document.body.classList.toggle('janela', !!app.querySelector('.mesa') && !!app.querySelector('.overlay.tela'));
    /* depois do desenho, cada passo roda protegido: se um deles falhasse (fala, música, ficha, tapete...), o render inteiro caía
       no socorro do fim do combate, que parava os efeitos (a alma deixava de se estilhaçar) e mostrava o resultado antes da cena */
    const seguro = (nome, f) => { try { f(); } catch (e) { erroGuardado(nome, e); } };
    seguro('fugazes', () => fugazes(fz));
    seguro('tapete', paintTapete);
    seguro('chat', () => { if (!ui.net) window.Chat.reset(); });
    const hand1 = app.querySelector('.hand');
    if (hand1) hand1.scrollLeft = scroll;
    const hl = app.querySelector('.hist ol');
    if (hl) hl.scrollTop = hl.scrollHeight;
    seguro('introFly', () => { if (ui.intro && ui.intro.stage === 'arena') introFly(); });
    seguro('pousa', () => { if (ui.landing && ui.landing.length) { ui.landing.forEach((uid, i) => window.Fx.pousa(app.querySelector(`.lanes .unit[data-uid="${uid}"]`), i)); ui.landing = null; } });
    if (ui.toDeal && ui.toDeal.length && app.querySelector('.mcard')) {
      const hand = state.players[ui.viewer].hand, uids = ui.toDeal;
      ui.toDeal = [];
      window.Fx.dealIn(app, uids, uids.map(u => (hand.find(c => c.uid === u) || {}).id), uid => {
        if (uid === undefined) { ui.dealing.clear(); render(); return; }
        ui.dealing.delete(uid);
        const el = app.querySelector(`.mcard [data-uid="${uid}"]`);
        if (el) el.parentNode.classList.remove('saindo');
      });
    }
    const g = app.querySelector('.carrossel');
    if (g) seguro('carrossel', () => { const s = g.querySelectorAll('.slide')[ui.zoom.i || 0]; if (s) g.scrollLeft = s.offsetLeft + s.offsetWidth / 2 - g.clientWidth / 2; carousel(); });
    seguro('fxUpdate', () => { if (ui.screen === 'game' && state && !ui.intro) window.Fx.update(state, solo(), ui.shown); else { window.Fx.reset(); window.Talk.reset(); } });
    seguro('talk', () => { if (ui.screen === 'game' && state) window.Talk.watch(state); });
    if (ui.screen === 'game' && state && app.querySelector('.bench')) { try { window.Fx.table(app, state, ui.viewer); } catch (e) { erroGuardado('table', e); } ui.lastViewer = ui.viewer; }
    ui.shown = null;
    seguro('idle', idleWatch);
    seguro('bot', botWatch);
    if (ui.overNow) { ui.overNow = false; seguro('endScene', endScene); }
    /* a música do menu segue no carregamento e no VS; a da arena só começa quando a arena aparece */
    seguro('musica', () => window.Fx.music(ui.screen === 'game' && !(ui.intro && ui.intro.stage !== 'arena') ? 'game' : 'menu'));
    if (ui.error && ui.error !== lastError) window.Fx.error();
    lastError = ui.error;
    if (ui.net) seguro('share', sharePreview);
  }

  /* ---------- toques ---------- */

  function tapUnit(uid) {
    const u = E.findUnit(state, uid);
    if (!u) return;
    const me = ui.viewer;
    if (!myTurn()) { ui.zoom = { id: u.id, uid, from: 'board' }; return; }
    if (state.prompt) {
      const ask = asking();
      /* o alvo do efeito fica marcado, com a carta no centro, até confirmar (tocar de novo desmarca) */
      if (ask && ask.targets.includes(uid)) { ui.askPick = askKey(ask) && ui.askPick && ui.askPick.key === askKey(ask) && ui.askPick.choice === uid ? null : { key: askKey(ask), choice: uid }; return; }
      else if (!ask && ui.peek) ui.zoom = { id: u.id, uid, from: 'board' };
      return;
    }
    if (ui.targeting && ui.targeting.multi) {
      const t = ui.targeting, m = t.multi, n0 = m.ally ? 1 : 0, at = t.picked.indexOf(uid), cheio = t.picked.length >= n0 + m.max;
      if (m.ally && at === 0) { t.picked = []; t.targets = t.allies; }
      else if (m.repeat && t.targets.includes(uid) && !cheio) t.picked.push(uid);
      else if (at >= n0) t.picked.splice(at, 1);
      else if (t.targets.includes(uid) && !cheio) {
        t.picked.push(uid);
        if (m.ally && t.picked.length === 1) t.targets = t.chain;
      }
      /* um alvo só (Fissura no Ar): lança assim que o inimigo é escolhido */
      if (m.max === 1 && t.picked.length === n0 + 1) send({ type: 'play', card: t.card, target: t.picked.slice() });
      return;
    }
    if (ui.targeting) {
      if (ui.targeting.targets.includes(uid)) send(ui.targeting.replace ? { type: 'play', card: ui.targeting.card, replace: uid } : { type: 'play', card: ui.targeting.card, target: uid });
      return;
    }
    /* bloquear é só arrastando (como no LoR): tocar numa unidade no bloqueio a amplia */
    if (u.owner === me && !u.stun && !state.combat && !ui.attackers.includes(uid) && E.canAttack(state, me) && E.context(state) === 'main') {
      ui.pick = ui.pick || [];
      const i = ui.pick.indexOf(uid);
      if (i >= 0) ui.pick.splice(i, 1); else ui.pick.push(uid);
      return;
    }
    ui.zoom = { id: u.id, uid, from: 'board' };
  }

  const selDeck = () => {
    const k = ui.deckSel, l = ui.lib.find(x => 'lib:' + x.id === k), p = E.PRESETS.find(x => 'preset:' + x.id === k);
    return l ? { own: true, id: l.id, name: l.name, cards: l.cards } : p ? { own: false, id: p.id, name: p.name, cards: p.cards } : null;
  };
  /* ---------- tutoriais (0.2.3): partida guiada por campeão contra o Instrutor (src/tutorial.js tem as lições) ---------- */
  const TUT = () => window.Tutoriais ? window.Tutoriais.LICOES : [];
  const tutFeitos = () => store.get('tutfeitos', {});
  function tutComeca(id) {
    const L = TUT().find(x => x.id === id); if (!L) return;
    leaveNet && ui.net && leaveNet();
    store.set('tutvisto', true);
    state = L.monta(E); state.players[0].name = myName();
    ui.tut = { L, passo: 0, fim: false };
    ui.bot = { level: 'comum' }; clearTimeout(ui.botT); ui.botTries = {};
    clearSelection(); ui.seen = [state.logCount, state.logCount]; ui.played = null; ui.screen = 'game'; ui.viewer = 0; ui.covered = false; ui.error = '';
    ui.introKey = state.seed; ui.intro = null; ui.rec = null;
    tutAvanca(); render();
  }
  const tutPasso = () => ui.tut && !ui.tut.fim ? ui.tut.L.passos[ui.tut.passo] : null;
  function tutAvanca() {
    const t = ui.tut; if (!t || t.fim) return;
    while (t.passo < t.L.passos.length) {
      const p = t.L.passos[t.passo];
      if (p.ate) { if (p.ate(state)) { t.passo++; continue; } return; }
      return;
    }
    t.fim = true; const f = tutFeitos(); f[t.L.id] = Date.now(); store.set('tutfeitos', f);
  }
  /* o que o passo atual não deixa fazer agora (respostas, confirmar magia e o combate seguem livres) */
  function tutBarra(a) {
    const p = tutPasso(); if (!p || p.livre || !p.espera) return p && !p.espera && !p.ate && !p.livre && a.type !== 'answer' ? 'Escute primeiro e toque em Continuar.' : '';
    if (p.espera(a, state)) return '';
    if (['answer', 'block', 'retract'].includes(a.type)) return '';
    if (a.type === 'ok' && (state.added || E.context(state) !== 'main')) return '';
    return 'Calma! Primeiro faça o que eu pedi.';
  }
  function tutDepois(a) {
    const t = ui.tut, p = tutPasso(); if (!t || !p) return;
    if (p.espera && a.player === 0 && t.cumpriu) { t.passo++; t.cumpriu = false; t.min = false; }
    tutAvanca();
  }
  function tutCaixa() {
    const t = ui.tut; tutAvanca();
    const cid = t.fim && C[t.L.campeao + '_up'] ? t.L.campeao + '_up' : t.L.campeao, rosto = btn('tutmin', `<img class="tut-rosto" src="${IMG_ART[cid] || IMG_ART[t.L.campeao]}" alt="">`, `class="tut-rostobt" aria-label="${t.min ? 'Mostrar' : 'Esconder'} a fala"`), quem = esc(C[t.L.campeao].short);
    if (t.fim) return `<div class="tut-caixa fim" role="dialog" aria-label="Tutorial">${rosto}<div class="tut-fala"><b class="tut-tit">${quem}<small>Tutorial concluído</small></b><p>${t.L.fim}</p><div class="tut-bts">${btn('tutcont', 'Continuar jogando', 'class="main"')}${btn('tutsair', 'Sair')}</div></div></div>`;
    const p = tutPasso(), n = t.L.passos.length;
    return `<div class="tut-caixa${t.min ? ' min' : ''}" role="status" aria-live="polite">${rosto}<div class="tut-fala"><b class="tut-tit">${quem}<small>Tutorial ${t.passo + 1}/${n}</small></b><p>${p.txt}</p>${t.aviso ? `<p class="tut-aviso" data-n="${t.avisoN}">${esc(t.aviso)}</p>` : ''}
      <div class="tut-bts">${!p.espera && !p.ate ? btn('tutnext', 'Continuar', 'class="main"') : ''}${btn('tutpula', 'Pular tutorial')}</div></div></div>`;
  }
  /* destaca a carta/unidade do passo atual */
  function tutDestaca() {
    app.querySelectorAll('.tut-alvo').forEach(e => e.classList.remove('tut-alvo'));
    const p = tutPasso(); if (!p || !p.alvo || !state) return;
    const [onde, id] = p.alvo.split(':'), pl = onde === 'inimigo' ? 1 : 0;
    const lista = onde === 'mao' ? state.players[0].hand : state.players[pl].board, c = lista.find(x => x.id.startsWith(id)); if (!c) return;
    const el = onde === 'mao' ? (app.querySelector('.hand [data-uid="' + c.uid + '"]') || {}).closest?.('.hcard') : app.querySelector('.unit[data-uid="' + c.uid + '"]');
    if (el) el.classList.add('tut-alvo');
  }
  function tutPergunta() {
    return overlay(`<h2>Primeira vez por aqui?</h2><p class="muted">Partidas curtas contra o Instrutor, em que cada campeão conversa com você e mostra, numa situação montada, como ele joga. Dá para refazer quando quiser em Jogar › Contra o bot.</p>
      <div class="tut-escolha">${TUT().map(L => btn('tutorial', `<img src="${IMG_ART[L.campeao]}" alt=""><span>${esc(C[L.campeao].short)}</span>`, `data-v="${L.id}" class="tut-camp"`)).join('')}</div>
      <div class="row center">${btn('tutorial', 'Começar com o Baldric', 'data-v="baldric" class="main"')}${btn('tutvisto', 'Pular tutorial')}</div>`, 'tela', 'tut-box');
  }
  function tutLista() {
    const f = tutFeitos();
    return `<div class="tut-lista"><span class="muted">Tutoriais (um por campeão)</span><div class="tut-escolha">${TUT().map(L => btn('tutorial', `<img src="${IMG_ART[L.campeao]}" alt=""><span>${esc(C[L.campeao].short)}${f[L.id] ? ' ✓' : ''}</span>`, `data-v="${L.id}" class="tut-camp${f[L.id] ? ' feito' : ''}" title="${f[L.id] ? 'Refazer' : 'Fazer'} o tutorial: ${esc(L.titulo)}"`)).join('')}</div></div>`;
  }
  const handlers = {
    tutorial: d => tutComeca(d.v),
    tutvisto: () => { store.set('tutvisto', true); },
    tutmin: () => { if (ui.tut && !ui.tut.fim) ui.tut.min = !ui.tut.min; },
    tutnext: () => { if (ui.tut && tutPasso() && !tutPasso().espera && !tutPasso().ate) { ui.tut.passo++; tutAvanca(); } },
    tutpula: () => { ui.tut = null; ui.bot = null; clearTimeout(ui.botT); state = null; ui.screen = 'home'; ui.tab = 'jogar'; ui.mode = 'bot'; },
    tutsair: () => { ui.tut = null; ui.bot = null; clearTimeout(ui.botT); state = null; ui.screen = 'home'; ui.tab = 'jogar'; ui.mode = 'bot'; },
    tutcont: () => { ui.tut = null; ui.error = ''; clearTimeout(ui.botT); ui.botT = setTimeout(botWatch, 200); },
    tab: d => {
      if (ui.screen === 'room') { ui.leaveAsk = d.v; return; }
      if (ui.screen === 'rooms') ui.screen = 'home';
      ui.tab = d.v; ui.delAsk = null;
    },
    leaveyes: () => { const v = ui.leaveAsk; ui.leaveAsk = null; leaveNet(); ui.screen = 'home'; ui.tab = v || 'jogar'; },
    leaveno: () => { ui.leaveAsk = null; },
    ruletab: d => { ui.ruleTab = d.v; },
    mode: d => { if (ui.mode !== d.v) { jogarFlip(); ui.mode = d.v; window.Fx.sound('metal'); } },
    modevolta: () => { jogarFlip(); ui.mode = null; window.Fx.sound('metalpasso'); },
    tilesel: d => { ui.deckSel = ui.deckSel === d.k ? null : d.k; ui.delAsk = null; },
    deckfilter: d => { ui.deckFilter = d.v; },
    noop: () => {},
    sharedeck: () => { ui.shareDeck = null; ui.shareOpen = true; ui.copied = false; },
    sharelib: d => { const l = ui.lib.find(x => x.id === d.id); if (l) { ui.shareDeck = { key: 'lib:' + l.id, name: l.name, cards: l.cards, own: true }; ui.deckSel = null; ui.shareOpen = true; ui.copied = false; } },
    sharepreset: d => { const p = E.PRESETS.find(x => x.id === d.id); if (p) { ui.shareDeck = { key: 'preset:' + p.id, name: p.name, cards: p.cards, own: false }; ui.deckSel = null; ui.shareOpen = true; ui.copied = false; } },
    closeshare: () => { ui.shareOpen = false; ui.shareDeck = null; },
    copydeck: () => {
      const ta = document.getElementById('codigodeck'); if (!ta) return;
      const done = () => { ui.copied = true; render(); };
      try { navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); }); } catch (e) { ta.select(); }
    },
    importdeck: () => { ui.importOpen = true; ui.importErr = ''; ui.importText = ''; },
    closeimport: () => { ui.importOpen = false; ui.importErr = ''; },
    doimport: () => {
      const ta = document.getElementById('importcode'), text = ta ? ta.value : '';
      ui.importText = text;
      const got = E.fromCode(text);
      if (!got) { ui.importErr = 'Código inválido. Confira se copiou o código inteiro.'; return; }
      const check = E.checkDeck(got.cards);
      if (!check.ok) { ui.importErr = 'Este deck não segue as regras de montagem: ' + (check.errors || []).join(' '); return; }
      const name = got.name || 'Deck importado';
      const same = ui.lib.find(x => sameDeck(x.cards, got.cards));
      const id = same ? same.id : Date.now().toString(36);
      if (!same) { ui.lib.push({ id, name, cards: got.cards }); store.set('lib', ui.lib); }
      ui.importOpen = false; ui.importErr = ''; ui.libOpen = null; ui.presets = null;
      if (ui.screen === 'deck') { ui.draft = Object.assign({}, got.cards); ui.libId = id; ui.draftName = name; }
      else { ui.screen = 'home'; ui.tab = 'decks'; ui.deckFilter = 'todos'; ui.deckSel = 'lib:' + id; }
    },
    usemine: () => { const x = selDeck(); if (x) { ui.decks[0] = Object.assign({}, x.cards); store.set('decks', ui.decks); ui.tab = 'jogar'; ui.mode = ui.mode || 'bot'; } },
    usebot: () => { const x = selDeck(); if (x) { ui.decks[1] = Object.assign({}, x.cards); store.set('decks', ui.decks); ui.tab = 'jogar'; ui.mode = 'bot'; } },
    newdeck: () => { ui.editing = 0; ui.draft = {}; ui.libId = null; ui.draftName = ''; ui.screen = 'deck'; },
    editsel: () => { const x = selDeck(); if (!x) return; ui.editing = 0; ui.draft = Object.assign({}, x.cards); ui.libId = x.own ? x.id : null; ui.draftName = x.own ? x.name : x.name + ' (cópia)'; ui.screen = 'deck'; },
    coverpick: () => { if (ui.deckSel) ui.coverFor = true; },
    closecover: () => { ui.coverFor = false; },
    coverset: d => { ui.covers[ui.deckSel] = d.id; store.set('covers', ui.covers); ui.coverFor = false; },
    pickhero: () => { ui.heroPick = true; },
    notas: () => { ui.notas = true; ui.central = { cat: 'notas', ver: NOTAS[0] ? NOTAS[0].numero : '' }; if (NOTAS[0]) marcaVista(NOTAS[0].numero); },
    closenotas: () => { ui.notas = false; },
    centralcat: d => { ui.central.cat = d.v; const c = document.getElementById('pn-corpo'); if (c) c.scrollTop = 0; },
    centralver: d => { ui.central.ver = d.v; marcaVista(d.v); const c = document.getElementById('pn-corpo'); if (c) c.scrollTop = 0; },
    centralsec: d => { const el = document.getElementById('pn-' + d.v); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    abrelink: d => { if (!d.url) return; if (window.almasApp && window.almasApp.abrir) window.almasApp.abrir(d.url); else window.open(d.url, '_blank', 'noopener'); },
    closehero: () => { ui.heroPick = false; },
    sethero: d => { ui.hero = d.v; store.set('hero', d.v); ui.heroPick = false; },
    conta: () => { ui.contaOpen = !ui.contaOpen; ui.settings = false; },
    contasync: () => { if (window.Conta.sync) window.Conta.sync(); },
    contagoogle: () => window.Conta.google(),
    logincriar: () => { ui.loginCriar = !ui.loginCriar; },
    convidado: () => { ui.login = null; notificar('Você entrou como convidado. O progresso fica salvo só neste aparelho; crie uma conta quando quiser pelo ícone de conta.'); },
    contaemail: () => window.Conta.email(ui.ctEmail.trim(), ui.ctPass, false),
    contanova: () => window.Conta.email(ui.ctEmail.trim(), ui.ctPass, true),
    contareset: () => window.Conta.reset(ui.ctEmail.trim()),
    contaout: () => window.Conta.out(),
    startlocal: () => startGame(),
    startbot: () => startGame(ui.botLevel),
    botlevel: d => { ui.botLevel = d.v; store.set('botlevel', d.v); },
    start: () => {
      if (!ui.net) { startGame(ui.bot ? ui.bot.level : undefined); return; }
      if (ui.net.me === 0 && ui.net.status === 'on') newOnlineGame();
    },
    create: () => { ui.copied = false; openRoom(null); },
    findrooms: () => { ui.screen = 'rooms'; ui.notice = ''; loadRooms(); },
    refreshrooms: () => loadRooms(),
    joinlisted: d => { joinRoom(d.code, ui.passes[d.code] || ''); },
    watchlisted: d => { watchRoom(d.code, ui.passes[d.code] || '', 0); },
    assistirok: () => { const n = ui.net; if (!n || n.me !== 0) return; n.assistir = !n.assistir; store.set('assistir', n.assistir); if (!n.assistir) for (const w of n.session.watchers()) { n.session.sendTo(w, { t: 'refuse', msg: 'O anfitrião fechou a sala para espectadores.' }); } },
    reopen: () => { const r = savedRoom(); if (r) openRoom(r); },
    join: () => {
      const code = ui.joinCode.trim().toUpperCase();
      if (code.length === 5) joinRoom(code); else ui.notice = 'Digite o código de 5 caracteres.';
    },
    copy: () => {
      navigator.clipboard?.writeText(inviteLink()).then(() => { ui.copied = true; render(); }, () => {});
    },
    local: () => { ui.local = !ui.local; },
    sound: () => window.Fx.toggle('sfx'),
    music: () => window.Fx.toggle('music'),
    musica: () => { ui.musicOpen = !ui.musicOpen; ui.settings = false; },
    tapetes: () => { ui.tapeteOpen = !ui.tapeteOpen; ui.tapeteVer = null; ui.settings = false; },
    vertapete: d => { ui.tapeteVer = d.v; },
    tapeteinimigo: () => { ui.tapeteInimigo = !ui.tapeteInimigo; store.set('tapeteinimigo', ui.tapeteInimigo); },
    usartapete: d => { if (!TAPETES.some(t => t[0] === d.v)) return; ui.tapete = d.v; store.set('tapete', d.v); ui.tapeteOpen = false; ui.tapeteVer = null; lobbyShare(); },
    prevtrack: () => window.Fx.pickTrack(window.Fx.trackIndex() - 1),
    nexttrack: () => window.Fx.pickTrack(window.Fx.trackIndex() + 1),
    picktrack: d => window.Fx.pickTrack(+d.i),
    settings: () => { ui.settings = !ui.settings; ui.screenNote = ''; },
    chat: () => window.Chat.toggle(),
    landscape: () => { goFull(true); },
    settab: d => { ui.setTab = d.v; },
    hist: () => { ui.histOpen = !ui.histOpen; },
    pausemusic: () => window.Fx.pauseMusic(),
    toggleRepeat: () => window.Fx.toggleRepeat(),
    cancelload: () => { clearTimeout(ui.introT); ui.intro = null; store.set('save', null); leaveNet(); ui.screen = 'home'; ui.bot = null; clearTimeout(ui.botT); clearSelection(); },
    fit: d => { ui.fit = d.v; store.set('fit', d.v); applyFit(); },
    lembretes: () => { if (!window.Lembretes) return; window.Lembretes.ligar(!window.Lembretes.ligado()).then(() => render()); },
    desempenho: d => { ui.leve = d.v; store.set('desempenho', d.v); applyLeve(); },
    telamodo: d => { window.almasApp.definirTela({ modo: d.v }).then(t => { ui.telaPC = t; render(); }); },
    fullscreen: () => { if (document.fullscreenElement) { document.exitFullscreen(); ui.settings = false; } else goFull(false); },
    talk: () => window.Talk.toggle(),
    continue: () => {
      const saved = savedGame();
      if (!saved) return;
      state = saved.state; ui.rec = saved.rec || null; ui.seen = saved.seen || [0, 0]; ui.bot = saved.bot ? { level: window.Bot.levelKey(saved.bot.level) } : null; ui.botTries = {};
      clearSelection(); ui.introKey = state.seed; ui.intro = null; ui.screen = 'game'; ui.viewer = ui.bot ? 0 : E.whoActs(state); ui.covered = ui.hide && !ui.bot;
    },
    home: () => { clearTimeout(ui.introT); ui.intro = null; leaveNet(); ui.screen = 'home'; ui.quit = false; ui.zoom = null; ui.arteTela = null; clearSelection(); },
    quit: () => { ui.quit = true; ui.settings = false; },
    stay: () => { ui.quit = false; },
    enter: () => { ui.splash = false; enableTilt(); if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}), () => {}); },
    presets: d => { ui.presets = +d.p; },
    mydecks: d => { ui.libOpen = +d.p; ui.delAsk = null; },
    closelib: () => { ui.libOpen = null; ui.delAsk = null; },
    uselib: d => {
      const x = ui.lib.find(l => l.id === d.id); if (!x) return;
      if (ui.screen === 'deck') { ui.draft = Object.assign({}, x.cards); ui.libId = x.id; ui.draftName = x.name; }
      else { ui.decks[ui.libOpen] = Object.assign({}, x.cards); store.set('decks', ui.decks); if (ui.net) deckChanged(); }
      ui.libOpen = null;
    },
    editlib: d => {
      const x = ui.lib.find(l => l.id === d.id); if (!x) return;
      if (ui.net) deckChanged();
      if (ui.screen !== 'deck') ui.editing = ui.libOpen;
      ui.draft = Object.assign({}, x.cards); ui.libId = x.id; ui.draftName = x.name; ui.screen = 'deck'; ui.libOpen = null;
    },
    askdel: d => { ui.delAsk = d.id; },
    nodel: () => { ui.delAsk = null; },
    dellib: d => { ui.lib = ui.lib.filter(l => l.id !== d.id); store.set('lib', ui.lib); ui.delAsk = null; if (ui.libId === d.id) ui.libId = null; },
    closepresets: () => { ui.presets = null; },
    ready: () => { const n = ui.net; if (!n || n.status !== 'on' || state) return; n.ready = !n.ready; lobbyShare(); lobbyStart(); },
    usepreset: d => {
      const cards = Object.assign({}, E.PRESETS.find(p => p.id === d.id).cards);
      if (ui.screen === 'deck') ui.draft = cards;
      else { ui.decks[ui.presets] = cards; store.set('decks', ui.decks); if (ui.net) deckChanged(); }
      ui.presets = null;
    },
    chain: () => send({ type: 'play', card: ui.targeting.card, target: ui.targeting.picked.slice() }),
    desfaz: () => { if (ui.targeting && ui.targeting.picked.length) ui.targeting.picked.pop(); },
    filter: d => { const list = ui.filters[d.g], i = list.indexOf(d.v); if (i < 0) list.push(d.v); else list.splice(i, 1); },
    clearfilters: () => { for (const key of Object.keys(ui.filters)) ui.filters[key] = []; },
    togglefilters: () => { ui.showFilters = !ui.showFilters; },
    deck: d => { if (ui.net) deckChanged(); ui.editing = +d.p; ui.draft = Object.assign({}, ui.decks[ui.editing]); const known = ui.lib.find(x => sameDeck(x.cards, ui.draft)); ui.libId = known ? known.id : null; ui.draftName = known ? known.name : ''; ui.screen = 'deck'; },
    more: d => { ui.draft[d.id] = (ui.draft[d.id] || 0) + 1; },
    pick: d => { const no = whyNot(d.id); ui.deckMsg = no || ''; if (!no) ui.draft[d.id] = (ui.draft[d.id] || 0) + 1; },
    less: d => { ui.deckMsg = ''; ui.draft[d.id] = Math.max(0, (ui.draft[d.id] || 0) - 1); if (!ui.draft[d.id]) delete ui.draft[d.id]; },
    emptydeck: () => { ui.draft = {}; },
    canceldeck: () => { ui.screen = ui.net ? 'room' : 'home'; },
    savedeck: () => {
      const nm = (ui.draftName || '').trim() || 'Meu deck ' + (ui.lib.length + 1);
      const own = ui.lib.find(x => x.id === ui.libId);
      if (own) { own.name = nm; own.cards = Object.assign({}, ui.draft); }
      else ui.lib.push({ id: Date.now().toString(36), name: nm, cards: Object.assign({}, ui.draft) });
      store.set('lib', ui.lib);
      ui.decks[ui.editing] = ui.draft; store.set('decks', ui.decks); ui.screen = ui.net ? 'room' : 'home'; if (ui.net) deckChanged(); },
    zoomdeck: d => { ui.zoom = { id: d.id }; },
    zoomid: d => { ui.zoom = { id: d.id }; },
    verarte: d => { if (arteDe(d.id)) { ui.arteTela = arteDe(d.id); dicaEsconde(); } },
    fechaarte: () => { ui.arteTela = null; },
    close: () => { ui.zoom = null; },
    rules: () => { ui.rules = true; ui.settings = false; },
    atualizar: () => { ui.settings = false; window.Abertura.verificar(); },
    closerules: () => { ui.rules = false; },
    log: () => { ui.logOpen = true; ui.settings = false; },
    closelog: () => { ui.logOpen = false; },
    reveal: () => { ui.covered = false; ui.seen[ui.viewer] = state.logCount; },
    mulltoggle: d => { const u = +d.uid; ui.mull = ui.mull.includes(u) ? ui.mull.filter(x => x !== u) : ui.mull.concat(u); },
    mulligan: () => {
      if (ui.mullBusy) return;
      const uids = ui.mull.slice(), hand = state.players[ui.viewer].hand;
      const out = uids.map(u => ({ el: app.querySelector(`.mcard [data-uid="${u}"]`), id: (hand.find(c => c.uid === u) || {}).id })).filter(x => x.el && x.id);
      const ms = out.length ? window.Fx.dealOut(app, out.map(x => ({ el: x.el.querySelector('img') || x.el, id: x.id }))) : 0;
      if (!ms) { send({ type: 'mulligan', uids }); return; }
      ui.mullBusy = true;
      const order = hand.map(c => c.uid), p = ui.viewer;
      setTimeout(() => {
        ui.mullBusy = false;
        /* a troca continua na tela enquanto as cartas novas saem do baralho para o lugar das antigas */
        ui.mullAfter = { p, order };
        send({ type: 'mulligan', uids });
        setTimeout(() => { ui.mullAfter = null; render(); }, 120 + out.length * 260 + 720 + 650);
      }, ms);
    },
    hand: d => {
      const c = state.players[ui.viewer].hand.find(x => x.uid === +d.uid);
      ui.targeting = null;
      if (!ui.handOpen) { ui.handOpen = true; ui.handSel = null; return; }
      ui.zoom = { id: c.id, uid: c.uid, from: 'hand' };
    },
    play: d => {
      const check = E.canPlay(state, ui.viewer, +d.uid);
      if (!check.ok || !myTurn()) return;
      const card = state.players[ui.viewer].hand.find(c => c.uid === +d.uid);
      ui.zoom = null; ui.error = '';
      if (check.replace && !check.targets) ui.targeting = { card: card.uid, id: card.id, targets: check.replace, replace: true, picked: [] };
      else if (check.targets) ui.targeting = { card: card.uid, id: card.id, targets: check.targets, allies: check.targets, chain: check.chain, multi: check.multi, picked: [] };
      else send({ type: 'play', card: card.uid });
    },
    unit: d => tapUnit(+d.uid),
    info: d => { const u = E.findUnit(state, +d.uid); ui.zoom = { id: u.id, uid: u.uid, from: 'board' }; },
    askok: () => { const a = asking(), c = askChoice(); if (a && c !== null) { ui.askPick = null; send({ type: 'answer', choice: c }); } },
    almatarget: d => asking() ? (ui.askPick = { key: askKey(asking()), choice: d && d.who === 'foe' ? 'foe_alma' : 'alma' }, null)
      : send({ type: 'play', card: ui.targeting.card, target: d && d.who === 'foe' ? 'foe_alma' : 'alma' }),
    lane: d => { ui.blocks[+d.i] = ui.blocker; ui.blocker = null; },
    block: () => send({ type: 'block', blocks: blocksNow() }),
    attack: () => {
      const units = ui.attackers.slice(), des = desafiosNow(), challenges = {};
      /* para cada Desafiador: o inimigo escolhido, ou 0 (não desafia; o jogo não pergunta depois) */
      for (const uid of units) if (desafiador(uid)) challenges[uid] = des[uid] || 0;
      send(Object.keys(challenges).length ? { type: 'attack', units, challenges } : { type: 'attack', units });
    },
    all: () => { ui.attackers = state.players[ui.viewer].board.filter(u => !u.lock && !u.stun && E.power(u) > 0).map(u => u.uid); },
    ok: () => send({ type: 'ok' }),
    prevolho: () => { if (olhoPonteiro) olhoPonteiro = false; else ui.prevOn = !ui.prevOn; }, /* teclado: alterna; ponteiro: segurar (abaixo) */
    foefan: () => { ui.foeOpen = !ui.foeOpen; },
    retract: () => send({ type: 'retract' }),
    answer: d => send({ type: 'answer', choice: d.c }),
    peek: () => { ui.peek = true; },
    unpeek: () => { ui.peek = false; },
    cancel: () => { ui.targeting = null; }
  };

  /* ---------- arrastar e soltar ---------- */

  let drag = null, dropped = 0, seekT = 0;

  /* o que pode ser arrastado: cartas da mão e unidades suas que atacam ou bloqueiam */
  function grab(target) {
    if (ui.screen === 'deck') {
      if (ui.zoom || ui.settings || target.closest('.overlay')) return null;
      const c = target.closest('.catcard .img-btn'), l = target.closest('.linha');
      if (c) return { kind: 'deckadd', cid: c.dataset.id, uid: 0, el: c.parentNode };
      if (l && !target.closest('.tirar')) return { kind: 'deckdel', cid: l.dataset.id, uid: 0, el: l };
      return null;
    }
    if (ui.screen !== 'game' || !state || ui.playing || ui.zoom || state.phase !== 'play' || state.prompt || !myTurn()) return null;
    if (target.closest('.overlay,[data-act=info]')) return null;
    const chip = target.closest('.feitico.retiravel');
    /* magia ainda escolhendo alvos (nada foi gasto): arrastar de volta à mão cancela, como o botão */
    if (chip && chip.classList.contains('planejada')) return ui.targeting ? { kind: 'planejada', uid: 0, el: chip } : null;
    if (chip) return { kind: 'retract', uid: 0, el: chip };
    const card = target.closest('.hand [data-act=hand]');
    if (card) return { kind: 'card', uid: +card.dataset.uid, el: card.parentNode };
    const el = target.closest('.unit[data-uid]');
    if (!el || ui.targeting) return null;
    const u = E.findUnit(state, +el.dataset.uid);
    if (u && u.owner !== ui.viewer && !state.combat && E.canAttack(state, ui.viewer) && E.context(state) === 'main'
      && stagedNow().some(src => desafiador(src) && podeDesafiar(u.uid, src))) return { kind: 'desafio', uid: u.uid, el };
    if (!u || u.owner !== ui.viewer || u.stun) return null;
    if (E.context(state) === 'block') {
      if (state.combat.attacker === ui.viewer || Object.values(E.forcedBlocks(state)).includes(u.uid)) return null;
      return { kind: 'block', uid: u.uid, el };
    }
    if (state.combat || !E.canAttack(state, ui.viewer)) return null;
    /* do banco (vai atacar) ou da faixa de ataque (volta ao banco) */
    if (ui.attackers.includes(u.uid)) return { kind: 'attack', uid: u.uid, group: [u.uid], staged: true, el };
    const pick = (ui.pick || []).filter(x => E.findUnit(state, x) && !ui.attackers.includes(x));
    const group = pick.includes(u.uid) ? pick : [u.uid];
    return { kind: 'attack', uid: u.uid, group, el };
  }

  /* destaca onde dá para soltar */
  function markZones() {
    const mark = (sel, cls) => app.querySelectorAll(sel).forEach(el => el.classList.add(cls || 'drop'));
    if (drag.kind === 'card') {
      const check = E.canPlay(state, ui.viewer, drag.uid);
      if (!check.ok) return;
      if (check.targets) {
        for (const t of check.targets) mark(t === 'alma' ? '.hud.mine .alma' : t === 'foe_alma' ? '.hud:not(.mine) .alma' : `.unit[data-uid="${t}"]`, /alma/.test(t) ? 'drop' : 'target');
        mark('.arena');
      } else { mark('.arena'); mark('.bench.mine'); }
    } else if (drag.kind === 'deckadd') mark('.lista');
    else if (drag.kind === 'deckdel') mark('.catalogo-box');
    else if (drag.kind === 'retract') { mark('.hand'); mark('.bench.mine'); }
    else if (drag.kind === 'planejada') { mark('.hand'); mark('.bench.mine'); }
    else if (drag.kind === 'attack') mark('.arena');
    else if (drag.kind === 'desafio') stagedNow().forEach((src, i) => { if (desafiador(src) && podeDesafiar(drag.uid, src)) app.querySelectorAll('.lanes.staged .lane')[i]?.classList.add('drop'); });
    else state.combat.lanes.forEach((lane, i) => {
      if (E.canBlock(state, drag.uid, lane.a) && !E.forcedBlocks(state)[i]) app.querySelectorAll('.lane')[i]?.classList.add('drop');
    });
  }

  function startDrag() {
    const r = drag.el.getBoundingClientRect(), ghost = document.createElement('div');
    ghost.className = 'dragging';
    ghost.appendChild(drag.el.cloneNode(true));
    /* grupo escolhido: as outras vêm atrás, empilhadas na ordem em que foram tocadas */
    drag.ghost = ghost;
    if (drag.group && drag.group.length > 1) drag.group.filter(u => u !== drag.uid).forEach((u, k) => follower(u, k));
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    if (!drag.group || drag.group.length < 2) ghost.style.overflow = 'hidden';
    ghost.querySelectorAll('img').forEach(i => { i.style.width = '100%'; i.style.height = '100%'; i.style.maxWidth = 'none'; });
    document.body.appendChild(ghost);
    drag.half = [r.width / 2, r.height * 0.65];
    drag.el.style.opacity = '.3';
    document.body.classList.add('arrastando');
    markZones();
  }

  /* o fantasma anda uma vez por quadro (o celular manda vários toques por quadro) */
  let dragRaf = 0, moveXY = null;
  /* cópia de uma unidade que vem junto, empilhada atrás da que está sendo arrastada */
  function follower(uid, k) {
    const el = app.querySelector(`.bench.mine .unit[data-uid="${uid}"],.lanes.staged .unit[data-uid="${uid}"]`);
    if (!el || !drag.ghost) return;
    const c = el.cloneNode(true);
    c.classList.add('seguidora');
    c.style.cssText = `position:absolute;inset:0;translate:${(k + 1) * 16}px ${(k + 1) * 10}px;rotate:${(k + 1) * 5}deg;z-index:${-1 - k}`;
    c.querySelectorAll('img').forEach(i => { i.style.width = '100%'; i.style.height = '100%'; i.style.maxWidth = 'none'; });
    drag.ghost.appendChild(c);
    drag.ghost.style.overflow = 'visible';
    el.style.opacity = '.3';
    (drag.faded = drag.faded || []).push(el);
  }

  /* como no LoR: passar a unidade arrastada por cima de outras aliadas as recolhe, e todas vão juntas
     (do banco para o ataque, ou da faixa de ataque de volta ao banco) */
  function collect(x, y) {
    if (drag.kind !== 'attack') return;
    const el = document.elementFromPoint(x, y)?.closest('.unit[data-uid]');
    if (!el) return;
    const uid = +el.dataset.uid;
    if (drag.group.includes(uid)) return;
    if (drag.staged ? !el.closest('.lanes.staged') || !ui.attackers.includes(uid) : !el.closest('.bench.mine')) return;
    const u = E.findUnit(state, uid);
    if (!u || u.owner !== ui.viewer || u.stun || u.lock || E.power(u) <= 0) return;
    drag.group = drag.group.concat(uid);
    follower(uid, drag.group.length - 2);
    window.Fx.sound('draw');
  }

  function moveDrag(x, y) {
    moveXY = [x, y];
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      if (!drag || !drag.ghost || !moveXY) return;
      const [x, y] = moveXY;
      drag.ghost.style.transform = `translate3d(${x - drag.half[0]}px,${y - drag.half[1]}px,0) rotate(${Math.max(-8, Math.min(8, (x - drag.x) / 18))}deg) scale(1.08)`;
      collect(x, y);
      if (y < 50) window.scrollBy(0, -12);
      else if (y > window.innerHeight - 30) window.scrollBy(0, 12);
    });
  }

  function cancelDrag() {
    if (!drag) return;
    if (drag.ghost) {
      drag.ghost.remove();
      drag.el.style.opacity = '';
      (drag.faded || []).forEach(el => { el.style.opacity = ''; });
      app.querySelectorAll('.drop').forEach(el => el.classList.remove('drop'));
      document.body.classList.remove('arrastando');
    }
    drag = null;
  }

  /* área de segurança: soltar a carta sobre a mão (aberta ou fechada) a devolve, sem jogar */
  function naMao(hand, el, x, y) {
    const cards = [...hand.querySelectorAll('.hcard')].filter(c => c !== el);
    if (!cards.length) return y > window.innerHeight - 40;
    const rs = cards.map(c => c.getBoundingClientRect()), m = hand.classList.contains('aberta') ? 24 : 16;
    const l = Math.min(...rs.map(r => r.left)) - m, r = Math.max(...rs.map(r => r.right)) + m, t = Math.min(...rs.map(r => r.top)) - m;
    return x >= l && x <= r && y >= t;
  }

  /* devolve true se a jogada já foi desenhada */
  function release(d, x, y) {
    const under = document.elementFromPoint(x, y), hand = app.querySelector('.hand');
    if (d.kind === 'deckadd') { if (under && under.closest('.lista')) handlers.pick({ id: d.cid }); return; }
    if (d.kind === 'deckdel') { if (under && under.closest('.catalogo-box')) handlers.less({ id: d.cid }); return; }
    if (!under || !hand) return;
    const me = ui.viewer, mine = app.querySelectorAll('.bench')[1];
    ui.error = '';
    if (d.kind === 'retract' || d.kind === 'planejada') {
      const lim = mine ? mine.getBoundingClientRect().top : window.innerHeight * 0.7;
      if (y > lim - 10 || under.closest('.hand')) { if (d.kind === 'retract') handlers.retract(); else { handlers.cancel(); window.Fx.dropAt(x, y); } }
      return;
    }
    if (d.kind === 'card') {
      if (naMao(hand, d.el, x, y)) return;
      ui.handOpen = false; ui.handSel = null;
      const check = E.canPlay(state, me, d.uid);
      if (!check.ok) { ui.error = check.reason; return; }
      window.Fx.dropAt(x, y);
      if (!check.targets) { handlers.play({ uid: d.uid }); return; }
      const unit = under.closest('.unit[data-uid]'), alma = under.closest('.hud.mine .alma'), foe = under.closest('.hud:not(.mine) .alma');
      const target = unit ? +unit.dataset.uid : alma ? 'alma' : foe ? 'foe_alma' : null;
      /* abre a escolha de alvo; se soltou em cima de um alvo válido, já escolhe */
      handlers.play({ uid: d.uid });
      if (!ui.targeting || target === null || !ui.targeting.targets.includes(target)) return;
      if (target === 'alma') handlers.almatarget();
      else if (target === 'foe_alma') handlers.almatarget({ who: 'foe' });
      else tapUnit(target);
      return;
    }
    const backToBench = y >= mine.getBoundingClientRect().top;
    if (d.kind === 'desafio') {
      const staged = stagedNow(), lane = under.closest('.lanes.staged .lane');
      for (const k of Object.keys(ui.desafios)) if (ui.desafios[k] === d.uid) delete ui.desafios[k];
      if (!lane) return;
      const src = staged[Array.prototype.indexOf.call(lane.parentNode.children, lane)];
      if (!src || !desafiador(src)) return;
      if (!podeDesafiar(d.uid, src)) { ui.error = 'Esse inimigo não pode ser desafiado.'; return; }
      ui.desafios[src] = d.uid;
      ui.landing = [d.uid];
      return;
    }
    if (d.kind === 'attack' && d.staged && d.group.length > 1) {
      /* grupo recolhido na faixa de ataque: de volta ao banco juntos (soltar na arena não muda nada) */
      if (backToBench) ui.attackers = ui.attackers.filter(uid => !d.group.includes(uid));
      return;
    }
    if (d.kind === 'attack') {
      const grp = (d.group || [d.uid]).filter(uid => !ui.attackers.includes(uid) || uid === d.uid);
      if (grp.length > 1) {
        ui.pick = [];
        if (backToBench) return;
        if (!under.closest('.arena,.bench,.hud')) return;
        ui.attackers = ui.attackers.filter(uid => !grp.includes(uid)).concat(grp);
        ui.landing = grp.slice();
        return;
      }
      ui.pick = (ui.pick || []).filter(uid => uid !== d.uid);
      const rest = ui.attackers.filter(uid => uid !== d.uid);
      if (!backToBench) {
        if (!under.closest('.arena,.bench,.hud')) return;
        /* a posição horizontal decide a ordem dos golpes */
        const before = rest.filter(uid => {
          const r = app.querySelector(`.lanes.staged .unit[data-uid="${uid}"]`)?.getBoundingClientRect();
          return !r || r.left + r.width / 2 < x;
        }).length;
        rest.splice(before, 0, d.uid);
        if (!ui.attackers.includes(d.uid)) ui.landing = [d.uid];
      }
      ui.attackers = rest;
      return;
    }
    const old = Object.keys(ui.blocks).find(i => ui.blocks[i] === d.uid);
    const lane = under.closest('.lane');
    if (lane) {
      const i = Array.prototype.indexOf.call(lane.parentNode.children, lane);
      if (E.forcedBlocks(state)[i]) { ui.error = 'Este bloqueio é obrigatório (Carlos Martel).'; return; }
      if (!E.canBlock(state, d.uid, state.combat.lanes[i].a)) { ui.error = 'Esta unidade não pode bloquear esse atacante.'; return; }
      if (old !== undefined) delete ui.blocks[old];
      ui.blocks[i] = d.uid;
      if (old === undefined) ui.landing = [d.uid];
      ui.blocker = null;
    } else if (backToBench && old !== undefined) delete ui.blocks[old];
  }

  /* "Pular animação": pula o combate e os efeitos, mas as evoluções de campeão tocam inteiras
     (a que está tocando continua; as que ainda viriam entram na fila) */
  const skipReplay = () => {
    const t = ui.playing, fr = t && t.frames ? t.frames : [];
    ui.playing = null; document.body.classList.remove('animando');
    window.Fx.reset(true);
    const faltam = fr.slice(t ? t.i : 0).filter(f => f.type === 'level' || (f.type === 'progress' && f.to >= f.max));
    for (const f of faltam) {
      if (t && fr.indexOf(f) === t.i) continue; /* esta já está na tela */
      if (f.type === 'level') window.Fx.showLevel(f.id, state.players[f.p].name);
      else window.Fx.corner(f.id, C[f.id].short, state.players[f.p].name, f.from, f.to, f.max);
    }
    ui.shown = fr.filter(f => f.type === 'level').map(f => f.id);
    render();
  };
  let swallow = false;
  app.addEventListener('pointerdown', ev => {
    cancelDrag();
    swallow = false;
    /* o botão é redesenhado a cada golpe: responde já no toque, e o clique que sobra não conta */
    if (ui.playing && ev.target.closest('[data-act=skipreplay]')) { swallow = true; skipReplay(); return; }
    if (ev.button) return;
    const found = grab(ev.target);
    if (found) drag = Object.assign(found, { id: ev.pointerId, x: ev.clientX, y: ev.clientY, touch: ev.pointerType !== 'mouse' });
  });
  window.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.ghost) {
      const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (Math.hypot(dx, dy) < 9) return;
      /* no toque, movimento de lado continua rolando a mão */
      if (drag.touch && drag.kind === 'card' && Math.abs(dx) > Math.abs(dy)) { drag = null; return; }
      if (drag.touch && /^deck/.test(drag.kind) && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      startDrag();
    }
    ev.preventDefault();
    moveDrag(ev.clientX, ev.clientY);
  }, { passive: false });
  window.addEventListener('pointerup', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    if (!d.ghost) { drag = null; return; }
    cancelDrag();
    dropped = Date.now();
    const drawn = renders;
    release(d, ev.clientX, ev.clientY);
    if (renders === drawn) render();
  });
  window.addEventListener('pointercancel', cancelDrag);
  app.addEventListener('dragstart', ev => ev.preventDefault());
  let cDrag = null;
  app.addEventListener('pointerdown', ev => {
    const g = ev.pointerType === 'mouse' && ev.target.closest('.carrossel');
    if (g) { cDrag = { g, x: ev.clientX, s: g.scrollLeft, moved: false }; g.classList.add('arrastando'); }
  });
  window.addEventListener('pointermove', ev => {
    if (!cDrag) return;
    const dx = ev.clientX - cDrag.x;
    if (Math.abs(dx) > 3) cDrag.moved = true;
    cDrag.g.scrollLeft = cDrag.s - dx;
  });
  window.addEventListener('pointerup', () => {
    if (!cDrag) return;
    const { g, moved } = cDrag;
    cDrag = null;
    g.classList.remove('arrastando');
    if (moved) { dropped = Date.now(); slideTo(0); }
  });
  /* Jogar: parallax das artes. Mouse sobre o cartão ou inclinação do celular viram um alvo; um único requestAnimationFrame aproxima
     cada arte do alvo e escreve só o transform das 3 imagens (antes: variáveis CSS na tela inteira a cada leitura do sensor, que
     recalculavam o estilo de tudo e brigavam com uma transição, deixando a arte tremendo). O laço para sozinho quando chega no alvo. */
  const px = { alvo: new Map(), atual: new Map(), raf: 0, somCard: null, inc: { x: 0, y: 0 }, base: null };
  function pxLaco() {
    px.raf = 0;
    const imgs = app.querySelectorAll('.jogar .modo-card .mc-arte img');
    if (!imgs.length) { px.atual.clear(); return; }
    let mexe = false;
    imgs.forEach(img => {
      const k = img.closest('.modo-card').dataset.v, m = px.alvo.get(k) || { x: 0, y: 0 }, a = px.atual.get(k) || { x: 0, y: 0 };
      const tx = m.x + px.inc.x, ty = m.y + px.inc.y;
      a.x += (tx - a.x) * 0.12; a.y += (ty - a.y) * 0.12;
      if (Math.abs(tx - a.x) > 0.002 || Math.abs(ty - a.y) > 0.002) mexe = true; else { a.x = tx; a.y = ty; }
      px.atual.set(k, a);
      img.style.transform = `translate3d(${(-a.x * 18).toFixed(2)}px,${(-a.y * 12).toFixed(2)}px,0)`;
    });
    if (mexe) px.raf = requestAnimationFrame(pxLaco);
  }
  const pxPede = () => { if (!px.raf) px.raf = requestAnimationFrame(pxLaco); };
  app.addEventListener('pointermove', ev => {
    if (ev.pointerType !== 'mouse' || !ev.target.closest) return;
    const card = ev.target.closest('.jogar .modo-card');
    px.alvo.forEach((v, k) => { if (!card || card.dataset.v !== k) px.alvo.set(k, { x: 0, y: 0 }); });
    if (!card) { if (px.somCard) { px.somCard = null; pxPede(); } return; }
    const r = card.getBoundingClientRect();
    px.alvo.set(card.dataset.v, { x: (ev.clientX - r.left) / r.width - 0.5, y: (ev.clientY - r.top) / r.height - 0.5 });
    if (px.somCard !== card.dataset.v) { px.somCard = card.dataset.v; window.Fx.sound('metalpasso'); }
    pxPede();
  });
  /* celular: a inclinação conta a partir de como a pessoa está segurando (média lenta), nos eixos certos para a tela deitada */
  if (window.DeviceOrientationEvent && matchMedia('(pointer: coarse)').matches) {
    window.addEventListener('deviceorientation', ev => {
      if (ui.screen !== 'home' || ui.tab !== 'jogar' || ev.beta == null || document.body.classList.contains('leve')) return;
      const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      const x = ang === 90 ? ev.beta : ang === 270 || ang === -90 ? -ev.beta : ev.gamma, y = ang === 90 ? -ev.gamma : ang === 270 || ang === -90 ? ev.gamma : ev.beta;
      if (!px.base) px.base = { x, y };
      px.base.x += (x - px.base.x) * 0.02; px.base.y += (y - px.base.y) * 0.02;
      const nx = Math.max(-1, Math.min(1, (x - px.base.x) / 14)), ny = Math.max(-1, Math.min(1, (y - px.base.y) / 14));
      /* compara na mesma escala (antes nx contra px.inc já multiplicado por 0,6: o filtro de tremor nunca barrava nada) */
      const ix = nx * 0.6, iy = ny * 0.6;
      if (Math.abs(ix - px.inc.x) < 0.01 && Math.abs(iy - px.inc.y) < 0.01) return;
      px.inc = { x: ix, y: iy }; pxPede();
    });
  }
  app.addEventListener('wheel', ev => {
    const g = ev.target.closest && ev.target.closest('.carrossel');
    if (!g || Math.abs(ev.deltaY) < Math.abs(ev.deltaX)) return;
    ev.preventDefault();
    slideTo(ev.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  /* passar o dedo pela mão ergue a carta que está embaixo dele (com o mouse, o CSS resolve) */
  function lift(x, y) {
    if (!ui.handOpen) x = null;
    const under = x === null ? null : document.elementFromPoint(x, y);
    const card = under && under.closest ? under.closest('.hcard.on') : null;
    app.querySelectorAll('.hcard.erguida').forEach(el => { if (el !== card) el.classList.remove('erguida'); });
    if (card) card.classList.add('erguida');
  }
  for (const type of ['touchstart', 'touchmove']) app.addEventListener(type, ev => { if (!(drag && drag.ghost) && ev.target.closest('.hand')) lift(ev.touches[0].clientX, ev.touches[0].clientY); }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) app.addEventListener(type, () => lift(null), { passive: true });
  /* o "passar por cima" das cartas da mão vale só para o mouse: no toque, o :hover fica preso
     depois do toque e a carta ficava erguida tapando a mesa (html.rato liga o :hover no CSS) */
  const rato = ev => document.documentElement.classList.toggle('rato', ev.pointerType === 'mouse');
  for (const type of ['pointerdown', 'pointermove']) document.addEventListener(type, rato, { passive: true, capture: true });

  /* olho da previsão: o resultado aparece só enquanto o olho é segurado; ao soltar, o olho fecha */
  let olhoPonteiro = false;
  app.addEventListener('pointerdown', ev => {
    if (!ev.target.closest || !ev.target.closest('.olho-prev') || ev.button > 0) return;
    ev.preventDefault();
    olhoPonteiro = true; ui.prevOn = true; render();
    const fecha = () => {
      window.removeEventListener('pointerup', fecha, true); window.removeEventListener('pointercancel', fecha, true);
      if (ui.prevOn) { ui.prevOn = false; render(); }
      setTimeout(() => { olhoPonteiro = false; }, 400);
    };
    window.addEventListener('pointerup', fecha, true); window.addEventListener('pointercancel', fecha, true);
  }, true);
  app.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.olho-prev')) ev.preventDefault(); }, true);

  /* segurar o dedo (ou o botão do mouse) numa unidade em campo amplia a carta, mesmo quando o toque escolhe atacantes ou bloqueios */
  let segura = null;
  app.addEventListener('pointerdown', ev => {
    const el = ev.target.closest && ev.target.closest('.unit[data-uid]');
    clearTimeout(segura && segura.t); segura = null;
    if (!el || !state || ui.screen !== 'game') return;
    const uid = +el.dataset.uid, x = ev.clientX, y = ev.clientY;
    segura = { x, y, t: setTimeout(() => {
      const u = E.findUnit(state, uid);
      segura = null;
      if (!u || (drag && drag.ghost)) return;
      if (ui.playing) { swallow = true; setTimeout(() => { swallow = false; }, 700); zoomSolto({ id: u.id, uid, from: 'board' }); return; }
      cancelDrag();
      swallow = true; setTimeout(() => { swallow = false; }, 700);
      ui.zoom = { id: u.id, uid, from: 'board' }; render();
    }, 480) };
  }, true);
  const solta = ev => { if (segura && (ev.type !== 'pointermove' || Math.hypot(ev.clientX - segura.x, ev.clientY - segura.y) > 10)) { clearTimeout(segura.t); segura = null; } };
  /* na janela inteira: arrastar um campeão para atacar solta o dedo fora da mesa (fantasma do arrasto) e a carta ampliada
     abria sozinha logo depois (Rüdiguer, Maya…) */
  for (const ty of ['pointerup', 'pointercancel', 'pointermove']) window.addEventListener(ty, solta, true);

  app.addEventListener('click', ev => {
    if (ui.arteTela && ev.target.closest('.arte-tela')) { ui.arteTela = null; render(); return; }
    /* carta ampliada: tocar em área vazia fecha */
    /* carta ampliada (como no LoR): tocar em qualquer lugar fora da carta da frente fecha; tocar numa relacionada traz ela para a frente */
    if (ui.zoom && ev.target.closest('.overlay.zoomtela') && !ev.target.closest('button,a,input,.aviso-livre,.maestria')) {
      if (Date.now() - dropped < 250) return;
      const sl = ev.target.closest('.carrossel .slide'), naCarta = ev.target.closest('img.bigcard');
      if (sl && naCarta) {
        const j = +sl.dataset.i, i = ui.zoom.i || 0;
        if (j !== i) slideTo(j - i);
        return;
      }
      if (naCarta) return;
      ui.zoom = null; ui.handOpen = false; render(); return;
    }
    /* o toque que sobra depois de soltar não conta */
    if (Date.now() - dropped < 250) return;
    if (swallow) { swallow = false; return; }
    /* montagem: o X vermelho da linha tira uma cópia (o resto da linha amplia a carta) */
    const tirar = ui.screen === 'deck' && !ui.zoom && ev.target.closest('.linha .tirar');
    if (tirar) { ev.preventDefault(); handlers.less({ id: tirar.closest('.linha').dataset.id }); render(); return; }
    if (ui.foeOpen && !ev.target.closest('.foehand')) { ui.foeOpen = false; if (!ev.target.closest('[data-act]')) { render(); return; } }
    if (ui.handOpen && !ev.target.closest('.hand') && !ev.target.closest('.overlay')) {
      ui.handOpen = false; ui.handSel = null;
      if (ui.playing) { const h = app.querySelector('.hand'); if (h) h.classList.remove('aberta'); return; }
      if (!ev.target.closest('[data-act]')) { render(); return; }
    }
    const el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (ui.playing) {
      /* pelo teclado não há toque antes do clique */
      const a = el.dataset.act;
      if (a === 'skipreplay') skipReplay();
      /* durante o combate (ou um efeito) a mesa não é redesenhada, mas dá para ler: abrir a mão e ampliar cartas */
      else if (a === 'hand') {
        const c = state && state.players[ui.viewer].hand.find(x => x.uid === +el.dataset.uid);
        if (!ui.handOpen) { ui.handOpen = true; const h = app.querySelector('.hand'); if (h) h.classList.add('aberta'); }
        else if (c) zoomSolto({ id: c.id, uid: c.uid, from: 'hand' });
      } else if (a === 'unit' || a === 'info') { const u = state && E.findUnit(state, +el.dataset.uid); if (u) zoomSolto({ id: u.id, uid: u.uid, from: 'board' }); }
      else if (a === 'zoomid' || a === 'zoomdeck') zoomSolto({ id: el.dataset.id });
      return;
    }
    if (el.dataset.act === 'slide') { slideTo(+el.dataset.d); return; }
    const reading = !!ui.zoom;
    const source = (el.closest('.unit, .hcard, .pickcard, figure, .stackline') || el).getBoundingClientRect();
    const drawn = renders;
    handlers[el.dataset.act](el.dataset);
    /* redesenhar duas vezes cortaria as animações que acabaram de começar */
    if (renders === drawn) render();
    if (!reading && ui.zoom) window.Fx.pull(app, source);
  });
  app.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.id === 'code') { handlers.join(); render(); return; }
    if (ev.key === 'Enter' && ui.login === 'tela' && (ev.target.id === 'ctemail' || ev.target.id === 'ctpass')) { (ui.loginCriar ? handlers.contanova : handlers.contaemail)(); render(); return; }
    if (ev.key === 'Enter' && ev.target.id === 'codamigo') { handlers.addamigo(); render(); return; }
    if (ev.key === 'Enter' && ev.target.id === 'chattxt') { ev.preventDefault(); handlers.chatenvia(); render(); return; }
    if (ev.key === 'Enter' && ev.target.id === 'emailamigo') { handlers.salvaemail(); render(); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('div[data-act]')) { ev.preventDefault(); ev.target.click(); }
  });
  app.addEventListener('scroll', ev => {
    const g = ev.target;
    if (!ui.zoom || !g.classList || !g.classList.contains('carrossel')) return;
    carousel();
  }, true);
  app.addEventListener('keydown', ev => {
    if (ui.zoom && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && app.querySelector('.gallery')) { ev.preventDefault(); slideTo(ev.key === 'ArrowLeft' ? -1 : 1); }
  });
  app.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'vol-sfx' || t.id === 'vol-music') { const k = t.id.slice(4); window.Fx.setVolume(k, t.value / 100); const o = document.getElementById('out-' + k); if (o) o.textContent = t.value + '%'; return; }
    if (t.id === 'seek') { t.dataset.drag = '1'; window.Fx.seek(t.value / 1000); clearTimeout(seekT); seekT = setTimeout(() => { delete t.dataset.drag; }, 600); }
    if (t.id === 'deckname') ui.draftName = t.value;
    if (t.id === 'q') { ui.q = t.value; const box = app.querySelector('#catalogo'); if (box) box.innerHTML = catalogGrid(); }
    if (t.id === 'ctemail') ui.ctEmail = t.value;
    if (t.id === 'ctpass') ui.ctPass = t.value;
    if (t.id === 'nameconta') { ui.names[0] = t.value; store.set('names', ui.names); }
    if (t.id === 'name0' || t.id === 'name1') { ui.names[+t.id.slice(-1)] = t.value; store.set('names', ui.names); if (ui.net && !state) { clearTimeout(ui.nameT); ui.nameT = setTimeout(lobbyShare, 400); } }
    if (t.id === 'code') ui.joinCode = t.value;
    if (t.id === 'roomname') ui.roomName = t.value;
    if (t.id === 'codamigo') { ui.codAmigo = t.value.includes('@') ? t.value : t.value.toUpperCase(); if (t.value !== ui.codAmigo) t.value = ui.codAmigo; ui.amigoErr = ''; }
    if (t.id === 'emailamigo') ui.emailCampo = t.value;
    if (t.id === 'chattxt') ui.chatTxt = t.value;
    if (t.id === 'roompass') ui.roomPass = t.value;
    if (t.dataset && t.dataset.pass) ui.passes[t.dataset.pass] = t.value;
    if (t.id === 'hide') { ui.hide = t.checked; store.set('hide', ui.hide); }
    if (t.id === 'resolucao' && /^\d+x\d+$/.test(t.value) && window.almasApp && ui.telaPC && t.value !== ui.telaPC.largura + 'x' + ui.telaPC.altura) {
      const [largura, altura] = t.value.split('x').map(Number);
      window.almasApp.definirTela({ largura, altura }).then(x => { ui.telaPC = x; render(); });
    }
  });

  /* tamanho da área da mesa: a janela inteira ou uma caixa 16:9 / 16:10 centralizada */
  /* modo Desempenho: tira desfoques, brilhos animados e partículas (celulares mais fracos).
     Automático liga sozinho só em aparelhos com 3 GB de RAM ou menos (pedido do dono). Antes também ligava com 4 núcleos ou menos
     e "aprendia" sozinho ao medir quadros lentos (store leveMedido), o que desligava animações e brilhos sem o jogador pedir. */
  store.set('leveMedido', false);
  const fraco = () => !!navigator.deviceMemory && navigator.deviceMemory <= 3;
  const leveOn = () => ui.leve === 'on' || (ui.leve === 'auto' && fraco());
  function applyLeve() { document.body.classList.toggle('leve', leveOn()); }
  applyLeve();

  function applyFit() {
    const W = root_.innerWidth, H = root_.innerHeight, ratio = ui.fit === '16:9' ? 16 / 9 : ui.fit === '16:10' ? 1.6 : 0;
    let bw = W, bh = H;
    if (ratio && W > H) { if (W / H > ratio) bw = Math.floor(H * ratio); else bh = Math.floor(W / ratio); }
    const st = document.documentElement.style;
    st.setProperty('--bw', bw + 'px'); st.setProperty('--bh', bh + 'px');
  }
  const root_ = window;
  root_.addEventListener('resize', applyFit);
  root_.addEventListener('orientationchange', applyFit);
  document.addEventListener('fullscreenchange', () => { applyFit(); render(); });
  applyFit();

  /* o jogo é só na horizontal */
  document.body.insertAdjacentHTML('beforeend', '<div id="girar" role="alert"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="6" width="20" height="36" rx="4"/><path d="M14 50a22 22 0 0036 0M44 44l6 6 6-6"/></svg><b>Gire o aparelho</b><span>Almas Impuras só funciona na horizontal.</span><button type="button" id="giraragora">Tentar girar</button></div>');
  document.getElementById('giraragora').addEventListener('click', () => goFull(true));

  /* conta: o que sincroniza entre aparelhos */
  window.Conta.bind({
    get: () => ({ lib: ui.lib, covers: ui.covers, hero: ui.hero, name: ui.names[0], decks: ui.decks, botlevel: ui.botLevel,
      /* histórico: replays só das 5 partidas mais novas (o documento da conta tem limite de tamanho) */
      historico: historico().map((x, i) => i < 5 ? x : Object.assign({}, x, { init: undefined, actions: undefined })),
      maestria: maestria(), perfil: ui.perfil, amigos: ui.amigos, amigosfora: ui.amigosFora, amigocod: meuCod, amigoemail: ui.meuEmail,
      prefs: Object.assign(Object.fromEntries(PREFS.map(k => [k, store.get(k, null)])), { volsfx: localStorage.getItem('almas:volsfx'), volmusic: localStorage.getItem('almas:volmusic'), semfalas: localStorage.getItem('almas:semfalas') }),
      prefsAt: +(localStorage.getItem('almas:prefsAt') || 0) }),
    merge: d => {
      const ids = new Set(ui.lib.map(x => x.id));
      for (const x of d.lib || []) if (x && x.cards && E.checkDeck(x.cards).ok) { const at = ui.lib.findIndex(y => y.id === x.id); if (at < 0) ui.lib.push(x); else ui.lib[at] = x; }
      store.set('lib', ui.lib);
      ui.covers = Object.assign({}, ui.covers, d.covers || {}); store.set('covers', ui.covers);
      if (d.hero) { ui.hero = d.hero; store.set('hero', d.hero); }
      if (d.name) { ui.names[0] = d.name; store.set('names', ui.names); }
      if (Array.isArray(d.decks) && !state) { ui.decks = d.decks.map(validDeck); store.set('decks', ui.decks); }
      if (d.botlevel && (window.Bot.LEVELS[d.botlevel] || window.Bot.ALIAS[d.botlevel])) { ui.botLevel = window.Bot.levelKey(d.botlevel); store.set('botlevel', ui.botLevel); }
      mesclaPerfil(d);
      mesclaAmigos(d);
      /* preferências: vale a mais nova (as conversas se juntam) */
      if (d.prefs && (+d.prefsAt || 0) > (+(localStorage.getItem('almas:prefsAt') || 0))) {
        const P = d.prefs;
        ['tapete', 'tapeteinimigo', 'hide', 'fit', 'desempenho', 'token', 'notasvistas'].forEach(k => { if (P[k] !== null && P[k] !== undefined) localStorage.setItem('almas:' + k, JSON.stringify(P[k])); });
        ['volsfx', 'volmusic', 'semfalas'].forEach(k => { if (P[k] !== null && P[k] !== undefined) localStorage.setItem('almas:' + k, P[k]); });
        localStorage.setItem('almas:prefsAt', String(d.prefsAt));
        Object.assign(ui, { hide: store.get('hide', true), fit: store.get('fit', 'auto'), leve: store.get('desempenho', 'auto'), tapete: store.get('tapete', 'classico'), tapeteInimigo: store.get('tapeteinimigo', true) });
        try { applyLeve(); } catch (e) { /* ainda carregando */ }
        if (window.Fx && window.Fx.setVolume) { try { window.Fx.setVolume('sfx', +(P.volsfx ?? 0.8)); window.Fx.setVolume('music', +(P.volmusic ?? 0.7)); } catch (e) { /* sem som */ } }
        localStorage.setItem('almas:prefsAt', String(d.prefsAt)); /* setVolume marca "agora": volta para a data da nuvem */
      }
      if (d.prefs && d.prefs.conversas && typeof d.prefs.conversas === 'object') {
        const cv = ui.conversas || {};
        for (const [cod, lista] of Object.entries(d.prefs.conversas)) { if (!Array.isArray(lista)) continue; const ja = new Set((cv[cod] || []).map(m => m.id || m.t + '|' + m.txt)); cv[cod] = (cv[cod] || []).concat(lista.filter(m => !ja.has(m.id || m.t + '|' + m.txt))).sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-100); }
        ui.conversas = cv; try { localStorage.setItem('almas:conversas', JSON.stringify(cv)); } catch (e) { /* cheio */ }
      }
    }
  });
  window.Conta.subscribe(() => {
    if (ui.login === 'tela' && window.Conta.user()) { ui.login = null; ui.ctPass = ''; bemVindo(); render(); return; }
    if (ui.screen === 'home' && !ui.playing) render();
  });
  fazerLogin();

  /* ---------- perfil: foto, carta e deck favoritos, histórico com replay e maestria ----------
     Tudo fica neste aparelho (store 'perfil', 'historico', 'maestria'). O perfil público (perfilPublico)
     vai aos amigos que pedem e ao oponente na sala de espera. */
  /* em vitórias (100 pontos cada): Incomum 10, Sagrado 40, Lendário 100, Divino 250, Profano 500 */
  const MAESTRIA = [['Comum', 0], ['Incomum', 1000], ['Sagrado', 4000], ['Lendário', 10000], ['Divino', 25000], ['Profano', 50000]];
  const PONTOS = { vitoria: 100, empate: 30, derrota: 10 };
  const nivelDe = pts => { let i = 0; while (i + 1 < MAESTRIA.length && pts >= MAESTRIA[i + 1][1]) i++; return i; };
  const CAMPEOES = () => E.deckable().filter(id => C[id].type === 'campeao');
  Object.assign(ui, { perfil: Object.assign({ avatar: null, carta: null, deck: null, ocultar: false }, store.get('perfil', {}) || {}), perfilTab: 'resumo', perfilDe: null, perfilPick: null, replayV: null, ganho: null });
  const salvaPerfil = () => store.set('perfil', ui.perfil);
  const historico = () => store.get('historico', []) || [];
  const maestria = () => store.get('maestria', {}) || {};
  /* da conta: partidas de todos os aparelhos (por id, a com replay vale mais), maestria pelo maior valor, perfil da conta */
  function mesclaPerfil(d) {
    if (Array.isArray(d.historico)) {
      const por = new Map();
      for (const x of historico().concat(d.historico)) {
        if (!x || !x.id || !['vitoria', 'derrota', 'empate'].includes(x.res)) continue;
        const y = por.get(x.id);
        if (!y || (!y.init && x.init)) por.set(x.id, x);
      }
      const hs = [...por.values()].sort((a, b) => (b.data || 0) - (a.data || 0)).slice(0, 30).map((x, i) => i < 12 ? x : Object.assign({}, x, { init: undefined, actions: undefined }));
      store.set('historico', hs);
    }
    if (d.maestria && typeof d.maestria === 'object') {
      const m = maestria();
      for (const [k, v] of Object.entries(d.maestria)) if (C[k]) m[k] = Math.max(+m[k] || 0, Math.min(1e7, +v || 0));
      store.set('maestria', m);
    }
    if (d.perfil && typeof d.perfil === 'object') {
      const p = d.perfil, id = x => typeof x === 'string' && C[x] ? x : null;
      ui.perfil = Object.assign({}, ui.perfil, { avatar: id(p.avatar) || ui.perfil.avatar, carta: id(p.carta) || ui.perfil.carta, deck: typeof p.deck === 'string' ? p.deck : ui.perfil.deck, ocultar: !!p.ocultar });
      salvaPerfil();
    }
  }
  const meuAvatar = () => (ui.perfil.avatar && IMG_ART[ui.perfil.avatar]) ? ui.perfil.avatar : heroNow()[0];
  const avatarImg = id => IMG_ART[id] || IMG_ART.baldric;
  const maestriaTotal = m => Object.values(m || {}).reduce((t, p) => t + nivelDe(+p || 0), 0);
  function deckFav() {
    const k = ui.perfil.deck || '';
    const d = k.startsWith('lib:') ? ui.lib.find(x => 'lib:' + x.id === k) : k.startsWith('preset:') ? E.PRESETS.find(x => 'preset:' + x.id === k) : null;
    return d ? { nome: d.name, regioes: E.regionsOf(d.cards).join(' e '), capa: coverOf(k, d.cards), code: E.deckCode(d.cards, d.name) } : null;
  }
  const resumoPartida = h => ({ id: h.id, data: h.data, modo: h.modo, nivel: h.nivel || '', op: h.op, opAvatar: h.opAvatar || null, res: h.res, rodadas: h.rodadas, campeoes: h.campeoes || [], opCampeoes: h.opCampeoes || [], replay: !!h.init });
  function perfilPublico() {
    const hs = historico();
    return {
      nome: myName(), avatar: meuAvatar(), heroi: heroNow()[0], tapete: ui.tapete, carta: ui.perfil.carta && C[ui.perfil.carta] ? ui.perfil.carta : null, deck: deckFav(),
      maestria: maestria(), partidas: hs.length, vitorias: hs.filter(h => h.res === 'vitoria').length,
      historico: ui.perfil.ocultar ? null : hs.slice(0, 15).map(resumoPartida)
    };
  }
  /* o que chega de outro aparelho: só ids que existem aqui e textos curtos */
  function perfilLimpo(p) {
    if (!p || typeof p !== 'object') return null;
    const id = x => typeof x === 'string' && C[x] ? x : null, txt = (x, n) => String(x || '').slice(0, n);
    const m = {};
    for (const [k, v] of Object.entries(p.maestria || {})) if (C[k]) m[k] = Math.max(0, Math.min(1e6, +v || 0));
    const d = p.deck && typeof p.deck === 'object' ? { nome: txt(p.deck.nome, 30), regioes: txt(p.deck.regioes, 40), capa: id(p.deck.capa), code: txt(p.deck.code, 400) } : null;
    const hist = Array.isArray(p.historico) ? p.historico.slice(0, 15).map(h => ({ data: +h.data || 0, modo: txt(h.modo, 10), nivel: txt(h.nivel, 12), op: txt(h.op, 18), opAvatar: id(h.opAvatar), res: ['vitoria', 'derrota', 'empate'].includes(h.res) ? h.res : 'derrota', rodadas: +h.rodadas || 0, campeoes: (h.campeoes || []).map(id).filter(Boolean).slice(0, 6), opCampeoes: (h.opCampeoes || []).map(id).filter(Boolean).slice(0, 6) })) : null;
    return { tapete: TAPETES.some(t => t[0] === p.tapete) ? p.tapete : null, nome: txt(p.nome, 18) || 'Jogador', avatar: id(p.avatar), heroi: id(p.heroi), carta: id(p.carta), deck: d, maestria: m, partidas: +p.partidas || 0, vitorias: +p.vitorias || 0, historico: hist };
  }

  /* ---------- gravação da partida: estado inicial + jogadas (o motor é determinístico) ---------- */
  const novaGravacao = (modo, extra) => { ui.rec = Object.assign({ init: JSON.parse(JSON.stringify(state)), actions: [], modo }, extra || {}); };
  const grava = a => { if (ui.rec && !ui.rec.fim) ui.rec.actions.push(JSON.parse(JSON.stringify(a))); };
  const champsDe = (st, p) => [...new Set(st.players[p].deck.concat(st.players[p].hand).map(c => c.id))].filter(id => id && C[id] && C[id].type === 'campeao' && !LEVEL_UP.has(id));
  /* estatísticas por deck (0.2.3): vitórias, derrotas e as cartas que você mais jogou, pela composição do deck */
  const estatDeck = cards => { try { return store.get('estatdeck', {})[E.deckCode(cards)] || null; } catch (e) { return null; } };
  function contaDeck(r, me, res) {
    if (ui.tut || !r.init) return;
    const deck = {}; [...(r.init.players[me].hand || []), ...(r.init.players[me].deck || [])].forEach(c => { if (c && c.id) deck[c.id] = (deck[c.id] || 0) + 1; });
    if (!Object.keys(deck).length) return;
    const chave = E.deckCode(deck), todos = store.get('estatdeck', {}), st = todos[chave] || { v: 0, d: 0, e: 0, cartas: {} };
    st[res === 'vitoria' ? 'v' : res === 'derrota' ? 'd' : 'e']++;
    const porUid = {}; [...(r.init.players[me].hand || []), ...(r.init.players[me].deck || [])].forEach(c => { porUid[c.uid] = c.id; });
    for (const a of r.actions || []) if (a && a.type === 'play' && a.player === me && porUid[a.card]) st.cartas[porUid[a.card]] = (st.cartas[porUid[a.card]] || 0) + 1;
    st.at = Date.now(); todos[chave] = st; store.set('estatdeck', todos);
  }
  const estatTexto = st => { if (!st) return ''; const n = st.v + st.d + (st.e || 0); return n ? `${n} partida${n > 1 ? 's' : ''} · ${st.v} vitória${st.v === 1 ? '' : 's'} · ${st.d} derrota${st.d === 1 ? '' : 's'} (${Math.round(st.v / n * 100)}%)` : ''; };
  function fimDePartida() {
    const r = ui.rec;
    if (!r || r.fim || !state || state.phase !== 'over' || ui.replayV || !r.init || r.init.seed !== state.seed) return;
    r.fim = true;
    const me = r.me === 1 ? 1 : 0, w = state.winner;
    const res = w === 'draw' ? 'empate' : w === me ? 'vitoria' : 'derrota';
    const campeoes = champsDe(r.init, me), opCampeoes = champsDe(r.init, 1 - me);
    const opPerfil = ui.net && ui.net.peer && ui.net.peer.perfil;
    const h = { id: Date.now(), data: Date.now(), modo: r.modo, nivel: r.nivel || '', eu: r.init.players[me].name, op: r.init.players[1 - me].name, opAvatar: opPerfil ? opPerfil.avatar : r.modo === 'bot' ? opCampeoes[0] || null : null,
      res, rodadas: state.round, campeoes, opCampeoes, me, init: r.init, actions: r.actions };
    /* guarda as 30 últimas; só as 12 mais novas mantêm o replay (cabe no armazenamento) */
    const hs = [h].concat(historico()).slice(0, 30).map((x, i) => i < 12 ? x : Object.assign({}, x, { init: undefined, actions: undefined }));
    store.set('historico', hs);
    try { contaDeck(r, me, res); } catch (e) { /* estatística é extra */ }
    if (store.get('historico', []).length !== hs.length) store.set('historico', hs.map((x, i) => i < 5 ? x : Object.assign({}, x, { init: undefined, actions: undefined })));
    /* maestria: só contra o bot e online (no modo local os dois jogam no mesmo aparelho) */
    ui.ganho = null;
    if (r.modo !== 'local' && campeoes.length) {
      const m = maestria(), pts = PONTOS[res], sobe = [];
      for (const id of campeoes) { const antes = nivelDe(m[id] || 0); m[id] = (m[id] || 0) + pts; if (nivelDe(m[id]) > antes) sobe.push(id); }
      store.set('maestria', m);
      ui.ganho = { pts, campeoes, sobe };
    }
  }
  const ganhoHTML = () => {
    const g = ui.ganho;
    if (!g || !state || state.phase !== 'over' || ui.replayV) return '';
    const m = maestria();
    return `<div class="ganho-maestria">${g.campeoes.map(id => `<span class="${g.sobe.includes(id) ? 'subiu' : ''}"><img src="${avatarImg(id)}" alt=""><b>+${g.pts}</b><small>${esc(C[id].name.split(',')[0])} · ${MAESTRIA[nivelDe(m[id] || 0)][0]}${g.sobe.includes(id) ? ' ✦' : ''}</small></span>`).join('')}</div>`;
  };

  /* ---------- replay ---------- */
  function achaReplay(id) {
    const h = historico().find(x => String(x.id) === String(id));
    if (h && h.init) return h;
    const r = (ui.replaysRec || []).find(x => x.id === id);
    if (r) return Object.assign({ id: r.id }, r.rep);
    for (const [cod, l] of Object.entries(ui.conversas || {})) { const it = l.find(x => x.id === id && x.rep); if (it) return Object.assign({ id: it.id }, it.rep); }
    return null;
  }
  function abreReplay(id) {
    const h = achaReplay(id);
    if (!h || !h.init) return;
    ui.replayVolta = ui.chatCom && ui.amigosOpen ? { chat: ui.chatCom } : { tab: ui.screen === 'perfil' ? ui.perfilTab : 'replays' };
    ui.amigosOpen = false;
    leaveNet();
    ui.rec = null; ui.bot = null; ui.covered = false;
    ui.replayV = { h, i: 0, tocando: true, vel: 1 };
    state = JSON.parse(JSON.stringify(h.init));
    ui.introKey = state.seed; ui.intro = null; ui.played = null; ui.dealtSet = new Set(); ui.dealing = new Set();
    ui.viewer = h.me === 1 ? 1 : 0; ui.screen = 'game';
    clearSelection();
    replayTick();
  }
  function replayIr(n) {
    const v = ui.replayV;
    if (!v) return;
    n = Math.max(0, Math.min(v.h.actions.length, n));
    state = JSON.parse(JSON.stringify(v.h.init));
    for (let i = 0; i < n; i++) E.apply(state, JSON.parse(JSON.stringify(v.h.actions[i])));
    v.i = n; ui.played = state.replayN || 0; ui.introKey = state.seed; ui.mullAfter = null;
    clearSelection(); render();
  }
  function replayPasso() {
    const v = ui.replayV;
    if (!v || v.i >= v.h.actions.length) { if (v) v.tocando = false; render(); return; }
    E.apply(state, JSON.parse(JSON.stringify(v.h.actions[v.i])));
    v.i++; ui.mullAfter = null;
    clearSelection(); render();
  }
  function replayTick() {
    const v = ui.replayV;
    clearTimeout(ui.replayT);
    if (!v) return;
    if (v.tocando && !ui.playing && !ui.intro) replayPasso();
    ui.replayT = setTimeout(replayTick, ui.playing ? 250 : 1100 / v.vel);
  }
  function sairReplay() {
    clearTimeout(ui.replayT);
    ui.replayV = null; state = null; ui.playing = null; document.body.classList.remove('animando');
    const v = ui.replayVolta || {}; ui.replayVolta = null;
    ui.screen = 'perfil'; ui.perfilTab = v.tab || 'replays'; ui.perfilDe = null;
    if (v.chat && amigoDe(v.chat)) { ui.amigosOpen = true; ui.chatCom = v.chat; }
  }
  const replayBar = () => {
    const v = ui.replayV;
    if (!v) return '';
    const n = v.h.actions.length;
    return `<div class="replay-bar" role="toolbar" aria-label="Replay"><span class="rotulo">${icon('olho')} Replay · ${esc(v.h.eu)} × ${esc(v.h.op)}</span>
      ${btn('rpinicio', '⏮', 'aria-label="Do começo"')}${btn('rpvolta', '◀', 'aria-label="Jogada anterior"')}${btn('rptoca', v.tocando ? '⏸' : '▶', `class="main" aria-label="${v.tocando ? 'Pausar' : 'Tocar'}"`)}${btn('rpavanca', '▶▶', 'aria-label="Próxima jogada"')}
      ${btn('rpvel', v.vel + '×', 'aria-label="Velocidade"')}<span class="muted">${v.i}/${n}</span>${btn('rpsair', 'Sair', 'class="perigo"')}</div>`;
  };

  /* ---------- telas do perfil ---------- */
  const PTABS = [['resumo', 'Resumo', 'user'], ['historico', 'Histórico', 'hist'], ['replays', 'Replays', 'olho'], ['maestria', 'Maestria', 'crown']];
  const MODO_NOME = { bot: 'Contra o bot', online: 'Online', local: 'Local' };
  const dataCurta = t => { try { return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function perfilBadge() {
    const m = maestria();
    return btn('perfil', `<span class="av" style="background-image:url(${avatarImg(meuAvatar())})"></span><span class="pnome"><b>${esc(myName())}</b><small>${icon('crown')} Maestria ${maestriaTotal(m)}</small></span>`, 'class="perfil-badge" aria-label="Seu perfil"');
  }
  function perfilScreen() {
    const outro = ui.perfilDe, p = outro || perfilPublico(), tab = ui.perfilTab;
    const tabs = PTABS.map(([k, t, ic]) => btn('ptab', `${icon(ic)}<span>${t}</span>`, `class="${tab === k ? 'on' : ''}" data-v="${k}" aria-current="${tab === k}"`)).join('');
    let corpo = '';
    if (tab === 'resumo') {
      const carta = p.carta ? `<img src="${IMG_FULL[p.carta]}" alt="${esc(C[p.carta].name)}">` : '<span class="vazio">Nenhuma carta</span>';
      const deck = p.deck ? `<span class="capa" style="background-image:url(${avatarImg(p.deck.capa)})"></span><b>${esc(p.deck.nome)}</b><small>${esc(p.deck.regioes)}</small>` : '<span class="vazio">Nenhum deck</span>';
      const hero = p.heroi ? `<span class="capa" style="background-image:url(${avatarImg(p.heroi)})"></span><b>${esc(C[p.heroi].name.split(',')[0])}</b>` : '';
      corpo = `<div class="presumo"><div class="pcol">
          <h2 class="pnomeg">${esc(p.nome)}</h2>
          <div class="avatar-grande" style="background-image:url(${avatarImg(p.avatar)})"></div>
          ${outro ? '' : btn('pickavatar', `${icon('capa')} Trocar foto`)}
          <div class="pbox fav"><h4>Deck favorito</h4><div class="favdeck">${deck}</div>${outro ? (p.deck && p.deck.code ? btn('copiadeckfav', `${icon('copy')} ${ui.copied ? 'Copiado' : 'Copiar código'}`) : '') : btn('pickdeck', 'Escolher')}</div>
        </div>
        <div class="pcol direita">
          <div class="pstats"><div class="pbox num"><h4>Partidas</h4><b>${p.partidas}</b></div><div class="pbox num"><h4>Vitórias</h4><b>${p.vitorias}</b></div><div class="pbox num"><h4>Maestria total</h4><b>${maestriaTotal(p.maestria)}</b></div></div>
          <div class="pduas"><div class="pbox fav cartafav"><h4>Carta favorita</h4><div class="cfav">${carta}</div>${outro ? '' : btn('pickcarta', 'Escolher')}</div>
          <div class="pbox fav"><h4>Campeão da tela inicial</h4><div class="favdeck">${hero || '<span class="vazio">Sorteado</span>'}</div>${outro ? '' : btn('pickhero', 'Escolher campeão')}
          ${outro ? '' : `<div class="opt-linha"><span>Ocultar meu histórico</span>${btn('ocultarhist', ui.perfil.ocultar ? 'Oculto' : 'Visível', `class="chave ${ui.perfil.ocultar ? 'on' : ''}" role="switch" aria-checked="${ui.perfil.ocultar}"`)}</div><small class="muted">Amigos e oponentes veem seu perfil; o histórico só se estiver visível.</small>`}</div></div>
        </div></div>`;
    } else if (tab === 'replays' && !outro) {
      const meus = meusReplays(), rec = ui.replaysRec || [];
      corpo = `<div class="preps"><h3 class="pc-sec">Suas últimas ${meus.length || 5} partidas</h3>
        <div class="rep-grade">${meus.map(h => repCartao(repDe(h), `${btn('verrep', '▶ Assistir', `class="main" data-id="${h.id}"`)}${btn('repenviar', `${icon('amigos')} Enviar a um amigo`, `data-id="${h.id}"`)}`)).join('') || '<div class="pvazio"><p>Nenhuma partida ainda. Os replays das suas 5 partidas mais recentes aparecem aqui.</p></div>'}</div>
        <h3 class="pc-sec">Recebidos de amigos</h3>
        <div class="rep-grade">${rec.map(r => repCartao(r.rep, `${btn('verrep', '▶ Assistir', `class="main" data-id="${r.id}"`)}${btn('reprecdel', icon('lixo'), `class="icobtn mini" data-id="${r.id}" aria-label="Apagar replay"`)}`, r.nome)).join('') || '<div class="pvazio"><p>Quando um amigo mandar um replay, ele aparece aqui.</p></div>'}</div></div>`;
    } else if (tab === 'historico') {
      const hs = outro ? p.historico : historico().map(h => Object.assign(resumoPartida(h), { id: h.id }));
      if (!hs) corpo = `<div class="pvazio">${icon('lock')}<p>${esc(p.nome)} ocultou o histórico.</p></div>`;
      else if (!hs.length) corpo = `<div class="pvazio"><p>Nenhuma partida ainda.</p></div>`;
      else corpo = `<div class="phist">${hs.map(h => `<div class="partida ${h.res}">
          <span class="resultado">${h.res === 'vitoria' ? 'Vitória' : h.res === 'empate' ? 'Empate' : 'Derrota'}</span>
          <div class="lados"><span class="mini">${h.campeoes.map(id => `<img src="${avatarImg(id)}" alt="${esc(C[id].name)}">`).join('')}</span><span class="vs">×</span>
          <span class="av" style="background-image:url(${avatarImg(h.opAvatar || h.opCampeoes[0])})"></span><span class="grow"><b>${esc(h.op)}</b><small>${MODO_NOME[h.modo] || ''}${h.nivel ? ' · ' + esc(h.nivel) : ''} · ${h.rodadas} rodada${h.rodadas === 1 ? '' : 's'} · ${dataCurta(h.data)}</small></span>
          <span class="mini">${h.opCampeoes.map(id => `<img src="${avatarImg(id)}" alt="${esc(C[id].name)}">`).join('')}</span></div>
          ${!outro && h.replay ? btn('replay', `▶ Replay`, `data-id="${h.id}"`) : ''}</div>`).join('')}</div>`;
    } else {
      const m = p.maestria || {};
      const ids = CAMPEOES().sort((a, b) => (m[b] || 0) - (m[a] || 0) || C[a].name.localeCompare(C[b].name));
      corpo = `<div class="pmaestria">${ids.map(id => {
        const pts = m[id] || 0, n = nivelDe(pts), prox = MAESTRIA[n + 1], ini = MAESTRIA[n][1];
        const pct = prox ? Math.round((pts - ini) / (prox[1] - ini) * 100) : 100;
        return `<div class="mcamp nv${n}"><div class="mart" style="background-image:url(${avatarImg(id)})"><span class="mnome">${esc(C[id].name.split(',')[0])}</span><span class="mselo">${MAESTRIA[n][0]}</span></div>
          <div class="mbarra"><i style="width:${pct}%"></i></div><small>${pts.toLocaleString('pt-BR')} PM${prox ? ` · ${prox[0]} em ${(prox[1] - pts).toLocaleString('pt-BR')}` : ' · nível máximo'}</small></div>`;
      }).join('')}</div><p class="muted centro-txt">Pontos de Maestria (PM) a cada partida contra o bot ou online, para os campeões do seu deck: vitória ${PONTOS.vitoria}, empate ${PONTOS.empate}, derrota ${PONTOS.derrota}. Níveis: ${MAESTRIA.map(x => x[0]).join(', ')}.</p>`;
    }
    const body = `<div class="perfil-tela"><nav class="ptabs" aria-label="Perfil">${tabs}</nav><div class="pcorpo">${corpo}</div>${btn('fechaperfil', '✕', 'class="pfechar" aria-label="Fechar perfil"')}</div>`;
    return `<main class="lor perfil-main">${body}</main>` + (ui.perfilPick ? perfilPickView() : '');
  }
  function perfilPickView() {
    const k = ui.perfilPick;
    if (k === 'avatar') {
      const ids = Object.keys(IMG_ART).filter(id => C[id]).sort((a, b) => (C[b].type === 'campeao') - (C[a].type === 'campeao') || C[a].name.localeCompare(C[b].name));
      return overlay(`<h2>Foto de perfil</h2><div class="avgrid">${ids.map(id => btn('setavatar', `<span style="background-image:url(${IMG_ART[id]})"></span>`, `class="${meuAvatar() === id ? 'on' : ''}" data-id="${id}" aria-label="${esc(C[id].name)}"`)).join('')}</div>
        <div class="row center">${btn('setavatar', 'Usar o campeão da tela inicial', 'data-id=""')}${btn('closepick', 'Fechar')}</div>`, 'tela', 'wide moldurada');
    }
    if (k === 'carta') {
      const ids = Object.keys(C).filter(id => IMG_FULL[id] && !/_tf$/.test(id)).sort((a, b) => C[a].cost - C[b].cost || C[a].name.localeCompare(C[b].name));
      return overlay(`<h2>Carta favorita</h2><div class="deckgrid">${ids.map(id => btn('setcarta', img(id), `class="img-btn ${ui.perfil.carta === id ? 'on' : ''}" data-id="${id}"`)).join('')}</div>
        <div class="row center">${ui.perfil.carta ? btn('setcarta', 'Nenhuma', 'data-id=""') : ''}${btn('closepick', 'Fechar')}</div>`, 'tela', 'wide moldurada');
    }
    const decks = ui.lib.map(l => ['lib:' + l.id, l]).concat(E.PRESETS.map(p => ['preset:' + p.id, p]));
    return overlay(`<h2>Deck favorito</h2><div class="favlista">${decks.map(([key, d]) => btn('setdeckfav', `${capa(d.cards, key)}<span class="grow"><b>${esc(d.name)}</b><small class="muted">${E.regionsOf(d.cards).join(' e ')}</small></span>`, `class="${ui.perfil.deck === key ? 'on' : ''}" data-id="${esc(key)}"`)).join('')}</div>
      <div class="row center">${ui.perfil.deck ? btn('setdeckfav', 'Nenhum', 'data-id=""') : ''}${btn('closepick', 'Fechar')}</div>`, 'tela', 'wide moldurada');
  }
  function verPerfil(p) { ui.perfilDe = perfilLimpo(p); if (!ui.perfilDe) return; ui.perfilTab = 'resumo'; ui.perfilDeVolta = { screen: ui.screen }; ui.amigosOpen = false; ui.screen = 'perfil'; }

  Object.assign(handlers, {
    perfil: () => { ui.perfilDe = null; ui.perfilTab = 'resumo'; ui.perfilDeVolta = null; ui.screen = 'perfil'; ui.settings = false; },
    ptab: d => { ui.perfilTab = d.v; },
    fechaperfil: () => { const v = ui.perfilDeVolta; ui.perfilDe = null; ui.perfilPick = null; ui.screen = v && v.screen === 'room' && ui.net ? 'room' : 'home'; ui.perfilDeVolta = null; },
    pickavatar: () => { ui.perfilPick = 'avatar'; },
    pickcarta: () => { ui.perfilPick = 'carta'; },
    pickdeck: () => { ui.perfilPick = 'deck'; },
    closepick: () => { ui.perfilPick = null; },
    setavatar: d => { ui.perfil.avatar = d.id && IMG_ART[d.id] ? d.id : null; salvaPerfil(); ui.perfilPick = null; },
    setcarta: d => { ui.perfil.carta = d.id && C[d.id] ? d.id : null; salvaPerfil(); ui.perfilPick = null; },
    setdeckfav: d => { ui.perfil.deck = d.id || null; salvaPerfil(); ui.perfilPick = null; },
    ocultarhist: () => { ui.perfil.ocultar = !ui.perfil.ocultar; salvaPerfil(); },
    copiadeckfav: () => { const d = ui.perfilDe && ui.perfilDe.deck; if (d && d.code) navigator.clipboard?.writeText(d.code).then(() => { ui.copied = true; render(); }, () => {}); },
    replay: d => abreReplay(d.id),
    rpinicio: () => { ui.replayV.tocando = false; replayIr(0); },
    rpvolta: () => { ui.replayV.tocando = false; replayIr(ui.replayV.i - 1); },
    rpavanca: () => { ui.replayV.tocando = false; if (ui.playing) ui.playing.skip = true; replayPasso(); },
    rptoca: () => { const v = ui.replayV; if (v.i >= v.h.actions.length) replayIr(0); v.tocando = !v.tocando; },
    rpvel: () => { const v = ui.replayV; v.vel = v.vel === 1 ? 2 : v.vel === 2 ? 4 : 1; },
    rpsair: () => sairReplay(),
    verperfilop: () => { const p = ui.net && ui.net.peer && ui.net.peer.perfil; if (p) verPerfil(p); }
  });

  /* ---------- amigos ----------
     Sem servidor: cada jogador escuta no seu código de amigo (Net.amigos). A lista fica neste aparelho
     (store 'amigos': {cod, nome, estado: 'amigo' | 'enviado' | 'recebido'}); online é quem respondeu na última sondagem. */
  const AMG = window.Net && window.Net.available() ? window.Net : null;
  let meuCod = (() => { let c = store.get('amigocod', null); if (!c && AMG) { c = AMG.codAmigo(); store.set('amigocod', c); } return c; })();
  Object.assign(ui, { amigos: (store.get('amigos', []) || []).filter(a => a && /^[A-Z0-9]{6}$/.test(a.cod)), amigosFora: store.get('amigosfora', {}) || {}, amigoOn: {}, amigosOpen: false, desafioIn: null, amigoAviso: '', amigoErr: '', codAmigo: '', amigoDel: null, redeAmigosEstado: '' });
  /* amigosFora: quem foi removido (código → data), para a remoção valer nos outros aparelhos da conta */
  /* 0.2.3 rev3: cada amigo leva a data (at) de quando entrou ou mudou; uma remoção antiga não apaga quem foi adicionado depois */
  const salvaAmigos = () => { for (const a of ui.amigos) { if (!a.at) a.at = Date.now(); delete ui.amigosFora[a.cod]; } store.set('amigosfora', ui.amigosFora); store.set('amigos', ui.amigos); };
  const amigoDe = cod => ui.amigos.find(a => a.cod === cod);
  const tiraAmigo = cod => { ui.amigos = ui.amigos.filter(a => a.cod !== cod); delete ui.amigoOn[cod]; ui.amigosFora[cod] = Date.now(); salvaAmigos(); };
  const PESO_AMIGO = { amigo: 3, enviado: 2, recebido: 1 };
  /* da conta: a lista de amigos é a soma dos aparelhos (menos os removidos) e o código de amigo passa a ser o da conta */
  function mesclaAmigos(d) {
    const fora = Object.assign({}, ui.amigosFora);
    for (const [k, v] of Object.entries(d.amigosfora || {})) if (/^[A-Z0-9]{6}$/.test(k)) fora[k] = Math.max(fora[k] || 0, +v || 0);
    const por = new Map(ui.amigos.map(a => [a.cod, a]));
    for (const a of Array.isArray(d.amigos) ? d.amigos : []) {
      if (!a || !/^[A-Z0-9]{6}$/.test(a.cod) || !PESO_AMIGO[a.estado] || a.cod === meuCod || a.cod === d.amigocod) continue;
      const b = por.get(a.cod), at = +a.at || 0;
      if (!b && fora[a.cod] && fora[a.cod] >= at) continue;   // removido depois de ser adicionado
      if (!b || PESO_AMIGO[a.estado] > PESO_AMIGO[b.estado]) por.set(a.cod, { cod: a.cod, nome: String(a.nome || 'Jogador').slice(0, 18), estado: a.estado, at: Math.max(at, b ? +b.at || 0 : 0) || Date.now() });
    }
    ui.amigos = [...por.values()].filter(a => !(fora[a.cod] && fora[a.cod] >= (+a.at || 0) && !ui.amigos.some(x => x.cod === a.cod)));
    ui.amigosFora = fora;
    salvaAmigos();
    if (typeof d.amigoemail === 'string' && emailOk(d.amigoemail) && !ui.meuEmail) { ui.meuEmail = d.amigoemail.toLowerCase(); ui.emailCampo = ui.meuEmail; store.set('amigoemail', ui.meuEmail); ligaEmail(); }
    if (typeof d.amigocod === 'string' && /^[A-Z0-9]{6}$/.test(d.amigocod) && d.amigocod !== meuCod) trocaCodigo(d.amigocod);
  }
  /* este aparelho passa a escutar no código da conta; os amigos que conheciam o código antigo são avisados */
  function trocaCodigo(novo) {
    const antigo = meuCod;
    meuCod = novo; store.set('amigocod', novo);
    ui.amigos = ui.amigos.filter(a => a.cod !== novo);
    if (!AMG) return;
    if (ui.redeAmigos) ui.redeAmigos.fechar();
    ui.redeAmigos = AMG.amigos(meuCod, REDE);
    ligaEmail();
    if (antigo && antigo !== novo) setTimeout(() => { for (const a of ui.amigos) envia(a.cod, { t: 'novocod', antigo }); }, 3000);
  }
  /* em partida ou numa sala: os amigos veem "Em partida" e os desafios são recusados sozinhos */
  const ocupado = () => !!(ui.net || (state && ui.screen === 'game'));
  const emJogoOnline = () => !!(ui.net && state && !ui.net.espectador && ui.net.status === 'on' && state.phase !== 'over');
  const eu = () => ({ nome: myName(), v: BUILD, ocupado: ocupado(), sala: emJogoOnline() });
  const redraw = () => { if (ui.screen !== 'game' && !ui.playing) render(); };
  const vivo = (cod, r) => { ui.amigoOn[cod] = r ? { on: true, ocupado: !!r.ocupado, sala: !!r.sala, v: r.v, t: Date.now() } : { on: false, t: Date.now() }; };
  const nomeDe = (a, nome) => { if (nome && a.nome !== nome) { a.nome = String(nome).slice(0, 18); salvaAmigos(); } };

  function amigoMsg(m) {
    const de = String(m.de || '').toUpperCase(), a = amigoDe(de);
    if (!/^[A-Z0-9]{6}$/.test(de) || de === meuCod) return null;
    if (m.t === 'novocod') {
      /* um amigo entrou na conta em outro aparelho e passou a usar o código da conta */
      const velho = amigoDe(String(m.antigo || '').toUpperCase());
      if (velho && !a) { velho.cod = de; salvaAmigos(); vivo(de, m); nomeDe(velho, m.nome); setTimeout(redraw, 0); }
      return Object.assign(eu(), { t: 'ok' });
    }
    if (a) { vivo(de, m); nomeDe(a, m.nome); }
    let r = { t: 'ok' };
    if (m.t === 'oi') {
      /* quem me tem como amigo e eu não (fui removido ou ele aceitou com o meu jogo fechado) */
      if (a && a.estado === 'enviado' && m.estado === 'amigo') { a.estado = 'amigo'; salvaAmigos(); }
      r = { t: 'oi', estado: a ? a.estado : null };
    } else if (m.t === 'pedido') {
      if (!a) { ui.amigos.push({ cod: de, nome: String(m.nome || 'Jogador').slice(0, 18), estado: 'recebido', at: Date.now() }); salvaAmigos(); vivo(de, m); avisa(`${String(m.nome || 'Um jogador').slice(0, 18)} quer ser seu amigo.`, () => { ui.amigosOpen = true; ui.chatCom = null; render(); }, 'Pedido de amizade'); }
      else if (a.estado === 'enviado') { a.estado = 'amigo'; salvaAmigos(); }
      r = { t: 'pedido', estado: amigoDe(de).estado === 'amigo' ? 'aceito' : 'recebido' };
    } else if (m.t === 'aceito') {
      if (a && a.estado === 'enviado') { a.estado = 'amigo'; salvaAmigos(); avisa(`${a.nome} aceitou o seu pedido de amizade.`, () => abreChat(de), 'Novo amigo'); }
    } else if (m.t === 'msg' || m.t === 'replay') {
      r = recebeItem(de, a, m);
    } else if (m.t === 'recusado' || m.t === 'removido') {
      if (a && (m.t === 'removido' || a.estado === 'enviado')) { if (m.t === 'recusado') ui.amigoAviso = `${a.nome} recusou o seu pedido de amizade.`; tiraAmigo(de); }
    } else if (m.t === 'desafio') {
      let res = 'visto';
      if (!a || a.estado !== 'amigo') res = 'naoamigo';
      else if (m.v !== BUILD) res = 'versao';
      else if (ocupado() || ui.desafioIn) res = 'ocupado';
      else ui.desafioIn = { cod: de, nome: a.nome, sala: String(m.sala || '').toUpperCase().slice(0, 5), senha: String(m.senha || '').slice(0, 16), ate: Date.now() + 60000 };
      r = { t: 'desafio', res };
    } else if (m.t === 'resposta') {
      const n = ui.net;
      if (n && n.desafio && n.desafio.cod === de && n.code === m.sala) {
        if (m.ok) n.desafio.estado = 'aceito';
        else desafioFalhou(`${n.desafio.nome} recusou o desafio.`);
      }
    } else if (m.t === 'perfil') {
      r = a && a.estado === 'amigo' ? { t: 'perfil', p: perfilPublico() } : { t: 'perfil', erro: 'Só amigos veem o perfil.' };
    } else if (m.t === 'quem') {
      /* alguém me procurou pelo e-mail: respondo com o meu código */
      r = { t: 'quem', cod: meuCod };
    } else if (m.t === 'assistir') {
      if (!a || a.estado !== 'amigo') r = { t: 'assistir', erro: 'Só amigos podem assistir.' };
      else if (!emJogoOnline()) r = { t: 'assistir', erro: `${myName()} não está numa partida online agora.` };
      else r = { t: 'assistir', sala: ui.net.code, senha: ui.net.pass || '', lado: ui.net.me };
    } else if (m.t === 'cancela') {
      if (ui.desafioIn && ui.desafioIn.cod === de) { ui.desafioIn = null; ui.amigoAviso = `${a ? a.nome : 'Seu amigo'} cancelou o desafio.`; }
    }
    if (a && a.estado === 'amigo' && m.v === BUILD && ui.saida.some(x => x.cod === de)) setTimeout(() => esvaziaSaida(de), 300);
    setTimeout(redraw, 0);
    return Object.assign(eu(), r);
  }

  const REDE = { mensagem: amigoMsg, estado: s => { ui.redeAmigosEstado = s; if (ui.amigosOpen) redraw(); } };
  if (AMG && meuCod) ui.redeAmigos = AMG.amigos(meuCod, REDE);
  /* e-mail: só o resumo (SHA-256) vira o endereço; o e-mail em si nunca sai do aparelho */
  async function resumoEmail(e) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('almas-impuras|' + String(e).trim().toLowerCase()));
    return 'e-' + [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim());
  ui.meuEmail = store.get('amigoemail', '') || '';
  ui.emailCampo = ui.meuEmail;
  function ligaEmail() {
    if (!ui.redeAmigos || !window.crypto || !crypto.subtle) return;
    if (!emailOk(ui.meuEmail)) { ui.redeAmigos.apelido(null); return; }
    resumoEmail(ui.meuEmail).then(h => ui.redeAmigos.apelido(h), () => {});
  }
  ligaEmail();
  const envia = (cod, msg, cb) => { if (ui.redeAmigos) ui.redeAmigos.enviar(cod, Object.assign(eu(), msg), cb); else if (cb) cb(null); };

  /* sondagem: a cada 10 s com a lista aberta, a cada 45 s com ela fechada (e nunca durante a partida) */
  let ultimaSonda = 0;
  function sondar(agora) {
    if (!ui.redeAmigos || (ocupado() && !ui.amigosOpen)) return;
    if (!agora && Date.now() - ultimaSonda < (ui.amigosOpen ? 10000 : 45000)) return;
    ultimaSonda = Date.now();
    for (const a of ui.amigos.slice()) {
      envia(a.cod, { t: a.estado === 'enviado' ? 'pedido' : 'oi', estado: a.estado }, r => {
        if (!amigoDe(a.cod)) return;
        vivo(a.cod, r);
        if (r) {
          nomeDe(a, r.nome);
          if (a.estado === 'enviado' && r.estado === 'aceito') { a.estado = 'amigo'; salvaAmigos(); }
          if (a.estado === 'amigo' && r.v === BUILD && r.estado !== null) esvaziaSaida(a.cod);
          /* 0.2.3 rev3: o aparelho dele não me conhece (jogo reinstalado, outro aparelho, código trocado ao entrar na conta):
             antes o amigo era apagado daqui e sumia da lista. Agora ele continua na lista e recebe um pedido de novo.
             Quem remove de propósito manda 'removido', e esse caminho continua apagando. */
          if (a.estado === 'amigo' && r.t === 'oi' && r.estado === null) { a.estado = 'enviado'; a.at = Date.now(); salvaAmigos(); envia(a.cod, { t: 'pedido' }); }
          else if (a.estado === 'recebido' && r.t === 'oi' && r.estado === null) tiraAmigo(a.cod); /* ele desistiu do pedido */
        }
        redraw();
      });
    }
  }
  setInterval(() => {
    sondar(false);
    const d = ui.desafioIn;
    if (d && Date.now() > d.ate) { ui.desafioIn = null; envia(d.cod, { t: 'resposta', ok: false, sala: d.sala }); redraw(); }
    const n = ui.net;
    if (n && n.desafio && !n.peer && n.desafio.estado !== 'aceito' && n.desafio.estado !== 'fim' && Date.now() > n.desafio.ate) desafioFalhou(`${n.desafio.nome} não respondeu ao desafio.`);
  }, 2000);
  setTimeout(() => sondar(true), 4000);

  function desafioFalhou(msg) {
    const n = ui.net;
    if (n && n.desafio) n.desafio.estado = 'fim';
    leaveNet(); ui.screen = 'home'; ui.amigoAviso = msg;
    redraw();
  }
  /* desafiar: abro uma sala fechada (fora da lista, com senha) e mando o código ao amigo */
  function desafiar(cod) {
    const a = amigoDe(cod);
    if (!a || ocupado()) return;
    const senha = Math.random().toString(36).slice(2, 10);
    ui.amigosOpen = false; ui.settings = false; ui.tab = 'jogar';
    openRoom(null, { cod, nome: a.nome, senha, estado: 'enviando', ate: Date.now() + 75000 });
    const n = ui.net;
    envia(cod, { t: 'desafio', sala: n.code, senha }, r => {
      if (ui.net !== n || !n.desafio || n.desafio.estado === 'fim') return;
      const res = r && r.res;
      if (res === 'visto') { n.desafio.estado = 'esperando'; render(); return; }
      desafioFalhou(!r ? `${a.nome} não está online.` : res === 'ocupado' ? `${a.nome} está numa partida agora.` : res === 'versao' ? `${a.nome} está com outra versão do jogo. Os dois precisam atualizar.` : `${a.nome} ainda não aceitou o seu pedido de amizade.`);
    });
  }

  const ESTADO_AMIGO = a => {
    if (a.estado === 'recebido') return ['pedido', 'Quer ser seu amigo'];
    if (a.estado === 'enviado') return ['enviado', 'Pedido enviado'];
    const o = ui.amigoOn[a.cod];
    if (!o) return ['procura', 'Procurando…'];
    if (!o.on) return ['off', 'Offline'];
    if (o.v && o.v !== BUILD) return ['on', 'Online · outra versão'];
    return o.ocupado ? ['ocupado', o.sala ? 'Em partida online' : 'Em partida'] : ['on', 'Online'];
  };
  const amigosPendentes = () => ui.amigos.filter(a => a.estado === 'recebido').length;
  function amigosView() {
    const ordem = { pedido: 0, on: 1, ocupado: 2, procura: 3, enviado: 4, off: 5 };
    const lista = ui.amigos.map(a => [a, ESTADO_AMIGO(a)]).sort((x, y) => ordem[x[1][0]] - ordem[y[1][0]] || x[0].nome.localeCompare(y[0].nome));
    const cartao = ([a, [k, txt]]) => {
      const o = ui.amigoOn[a.cod], pode = k === 'on' && o && o.v === BUILD && !ocupado();
      let acoes;
      if (ui.amigoDel === a.cod) acoes = `<span class="muted">Remover?</span>${btn('amigorem', 'Sim', `data-cod="${a.cod}"`)}${btn('amigodelno', 'Não')}`;
      else if (a.estado === 'recebido') acoes = `${btn('amigosim', 'Aceitar', `class="main" data-cod="${a.cod}"`)}${btn('amigonao', 'Recusar', `data-cod="${a.cod}"`)}`;
      else acoes = `${a.estado === 'amigo' ? btn('amigochat', `${icon('chat')}<span class="badge" ${ui.naoLidas[a.cod] ? '' : 'hidden'}>${ui.naoLidas[a.cod] || ''}</span>`, `class="icobtn mini chatbtn" data-cod="${a.cod}" aria-label="Mensagens com ${esc(a.nome)}"`) : ''}${a.estado === 'amigo' && o && o.on && o.sala && o.v === BUILD && !ocupado() ? btn('assistiramigo', `${icon('olho')} Assistir`, `data-cod="${a.cod}"`) : ''}${a.estado === 'amigo' && !(o && o.ocupado) ? btn('desafiar', `${icon('jogar')} Desafiar`, `class="main" data-cod="${a.cod}" ${pode ? '' : 'disabled'}`) : ''}${a.estado === 'amigo' && o && o.on ? btn('perfilamigo', icon('user'), `class="icobtn mini" data-cod="${a.cod}" aria-label="Perfil de ${esc(a.nome)}"`) : ''}${btn('amigodel', icon('lixo'), `class="icobtn mini" data-cod="${a.cod}" aria-label="Remover ${esc(a.nome)}"`)}`;
      return `<div class="amigo st-${k}"><span class="am-av" aria-hidden="true">${esc((a.nome || '?').trim().charAt(0).toUpperCase())}<i class="ponto"></i></span><div class="grow"><b>${esc(a.nome)}</b><small>${esc(txt)} · <span class="cod">${a.email ? esc(a.email) : a.cod}</span></small></div><div class="row">${acoes}</div></div>`;
    };
    const pedidos = lista.filter(x => x[1][0] === 'pedido'), resto = lista.filter(x => x[1][0] !== 'pedido');
    const online = lista.filter(x => x[1][0] === 'on' || x[1][0] === 'ocupado').length;
    const rede = !ui.redeAmigos ? 'Os amigos precisam de internet.' : ui.redeAmigosEstado === 'outra' ? 'O jogo está aberto em outra aba ou janela: os amigos veem você online por lá.' : ui.redeAmigosEstado === 'erro' ? 'Sem conexão agora. Tentando de novo…' : '';
    return overlay(`<div class="pc-brasao"><span class="pc-selo" aria-hidden="true">${icon('amigos')}</span><h2>Amigos</h2><p class="muted">${resto.length ? `${online} de ${resto.length} online` : 'Desafie e assista quem você conhece'}</p></div>
      <div class="pc-duas">
        <div class="pc-cartao meucod"><h3 class="pc-sec">Seu código de amigo</h3><div class="code-linha"><div class="code" aria-label="Seu código">${esc(meuCod || '—').split('').map(l => `<i>${l}</i>`).join('')}</div>${btn('copiacod', `${icon('copy')} ${ui.copiedCod ? 'Copiado' : 'Copiar'}`)}</div>
          <details class="meuemail" ${ui.emailAberto ? 'open' : ''}><summary>${ui.meuEmail ? `Amigos também acham você por <b>${esc(ui.meuEmail)}</b>` : 'Deixar os amigos acharem você pelo e-mail'}</summary>
            <div class="row"><input type="email" id="emailamigo" placeholder="seu@email.com" aria-label="Seu e-mail" autocomplete="email" spellcheck="false" value="${esc(ui.emailCampo)}">${btn('salvaemail', 'Salvar', 'class="main"')}${ui.meuEmail ? btn('tiraemail', 'Remover') : ''}</div>
            <small class="muted">Na rede vai apenas um código feito a partir do e-mail. Seus amigos precisam digitar o mesmo e-mail, e você precisa estar com o jogo aberto.</small></details></div>
        <div class="pc-cartao"><h3 class="pc-sec">Adicionar amigo</h3>
          <div class="row addamigo"><input type="text" id="codamigo" maxlength="80" placeholder="Código ou e-mail do amigo" aria-label="Código ou e-mail do amigo" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(ui.codAmigo)}">${btn('addamigo', ui.buscaEmail ? 'Procurando…' : 'Adicionar', `class="main" ${ui.buscaEmail ? 'disabled' : ''}`)}</div>
          <p class="muted pequeno">Troque códigos com quem você quer desafiar. O pedido chega na hora se o amigo estiver com o jogo aberto.</p>
          ${'Notification' in window && Notification.permission === 'default' ? `<p class="muted pequeno">${btn('notifsis', `${icon('bell')} Avisar mensagens e pedidos com o jogo em segundo plano`, 'class="link"')}</p>` : ''}
          ${ui.amigoErr ? `<p role="alert" class="banner">${esc(ui.amigoErr)}</p>` : ''}${rede ? `<p class="muted pequeno" role="status">${esc(rede)}</p>` : ''}</div>
      </div>
      ${pedidos.length ? `<h3 class="pc-sec">Pedidos de amizade <small>${pedidos.length}</small></h3><div class="amigos-lista">${pedidos.map(cartao).join('')}</div>` : ''}
      <h3 class="pc-sec">Seus amigos <small>${resto.length}</small></h3>
      <div class="amigos-lista">${resto.map(cartao).join('') || `<div class="pn-vazio pequeno"><span class="pc-selo" aria-hidden="true">${icon('amigos')}</span><p>Nenhum amigo ainda. Compartilhe o seu código para começar.</p></div>`}</div>
      <div class="row center pc-rodape">${btn('closeamigos', 'Fechar', 'class="main"')}</div>`, 'tela', 'moldurada painel-ornado amigos-box');
  }
  /* ---------- mensagens e replays entre amigos (0.2.2) ----------
     Entrega direta (os dois online). Amigo offline: com conta, a mensagem vai para a caixa de entrada dele no Firebase
     (Conta.caixa; chega mesmo com o jogo dele fechado); sem a caixa, fica na caixa de saída (store 'caixasaida') e sai
     quando ele aparecer. Conversas em 'conversas' ({código: [{id, de: 1 eu | 0 ele, txt | rep, t, ok}]}), não lidas em 'naolidas'. */
  Object.assign(ui, { conversas: store.get('conversas', {}) || {}, naoLidas: store.get('naolidas', {}) || {}, saida: store.get('caixasaida', []) || [], replaysRec: store.get('replaysrec', []) || [], chatCom: null, chatTxt: '', repEscolher: false, repPara: null });
  const salvaConversas = () => { store.set('conversas', ui.conversas); store.set('naolidas', ui.naoLidas); store.set('caixasaida', ui.saida); store.set('replaysrec', ui.replaysRec); };
  const naoLidasTotal = () => Object.entries(ui.naoLidas || {}).reduce((t, [c, n]) => t + (amigoDe(c) ? (+n || 0) : 0), 0);
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const hora = t => { try { const d = new Date(t), hoje = new Date().toDateString() === d.toDateString(); return (hoje ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  /* aviso no jogo (toque abre) e, com o jogo em segundo plano, do sistema */
  function avisa(texto, acao, titulo) {
    notificar(texto, 'amigo', acao);
    try { window.Fx.sound('tick'); } catch (e) { /* sem som */ }
    try {
      if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
        const n = new Notification(titulo || 'Almas Impuras', { body: texto, icon: 'icon-192.png', tag: 'almas-amigos-' + novoId() });
        n.onclick = () => { try { window.focus(); } catch (e) { /* janela */ } n.close(); if (acao) acao(); };
      }
    } catch (e) { /* aparelho sem avisos do sistema */ }
  }
  function guardaNaConversa(cod, item) {
    const l = ui.conversas[cod] = ui.conversas[cod] || [];
    if (l.some(x => x.id === item.id)) return false;
    l.push(item); if (l.length > 80) l.splice(0, l.length - 80);
    return true;
  }
  /* replay que chega: só o que o motor precisa, com tamanho limitado */
  function repLimpo(r) {
    if (!r || typeof r !== 'object' || !r.init || typeof r.init !== 'object' || !Array.isArray(r.init.players) || !Array.isArray(r.actions) || r.actions.length > 4000) return null;
    if (JSON.stringify(r).length > 400000) return null;
    const txt = (v, n) => String(v || '').slice(0, n), id = v => C[v] ? v : null;
    return { eu: txt(r.eu, 18) || 'Jogador', op: txt(r.op, 18) || 'Oponente', res: ['vitoria', 'derrota', 'empate'].includes(r.res) ? r.res : 'derrota', data: +r.data || Date.now(), modo: txt(r.modo, 10), nivel: txt(r.nivel, 12), rodadas: +r.rodadas || 0,
      campeoes: (r.campeoes || []).map(id).filter(Boolean).slice(0, 6), opCampeoes: (r.opCampeoes || []).map(id).filter(Boolean).slice(0, 6), opAvatar: id(r.opAvatar), me: r.me === 1 ? 1 : 0, init: r.init, actions: r.actions };
  }
  const repDe = h => ({ eu: h.eu, op: h.op, res: h.res, data: h.data, modo: h.modo, nivel: h.nivel, rodadas: h.rodadas, campeoes: h.campeoes, opCampeoes: h.opCampeoes, opAvatar: h.opAvatar, me: h.me, init: h.init, actions: h.actions });
  /* últimas 5 partidas com replay */
  const meusReplays = () => historico().filter(h => h.init && Array.isArray(h.actions)).slice(0, 5);
  function recebeItem(de, a, m) {
    if (!a || a.estado !== 'amigo') return { t: 'ok', erro: 'naoamigo' };
    const id = String(m.id || '').slice(0, 24);
    if (!id) return { t: 'ok' };
    let item;
    if (m.t === 'msg') { const txt = String(m.txt || '').slice(0, 500).trim(); if (!txt) return { t: 'ok', ok: id }; item = { id, de: 0, txt, t: +m.t0 || Date.now() }; }
    else { const rp = repLimpo(m.rep); if (!rp) return { t: 'ok', ok: id }; item = { id, de: 0, rep: rp, t: +m.t0 || Date.now() }; }
    if (guardaNaConversa(de, item)) {
      if (item.rep && !ui.replaysRec.some(x => x.id === id)) { ui.replaysRec.unshift({ id, de, nome: a.nome, t: item.t, rep: item.rep }); ui.replaysRec = ui.replaysRec.slice(0, 10); }
      const aberto = ui.chatCom === de && ui.amigosOpen && ui.screen !== 'game' && document.visibilityState === 'visible';
      if (!aberto) ui.naoLidas[de] = (ui.naoLidas[de] || 0) + 1;
      salvaConversas();
      if (!aberto) avisa(item.rep ? `${a.nome} mandou um replay: ${item.rep.eu} × ${item.rep.op}` : `${a.nome}: ${item.txt}`, () => abreChat(de), item.rep ? 'Replay recebido' : 'Nova mensagem');
      else setTimeout(rolaChat, 30);
    }
    return { t: 'ok', ok: id };
  }
  function marcaEntregue(id) { for (const l of Object.values(ui.conversas)) { const it = l.find(x => x.id === id); if (it && !it.ok) it.ok = true; } }
  const filaSaida = (cod, m) => { if (!ui.saida.some(x => x.m.id === m.id)) ui.saida.push({ cod, m }); if (ui.saida.length > 200) ui.saida.splice(0, ui.saida.length - 200); };
  /* caixa de entrada do Firebase (só com conta e as regras do CONTA.md) */
  const caixaPronta = () => { const K = window.Conta; return !!(K && K.caixa && K.caixa.disponivel() && caixaLigada); };
  function caixaEnvia(cod, m) { const K = window.Conta; if (!caixaPronta()) return Promise.resolve(false); return K.caixa.enviar(cod, Object.assign(eu(), m, { de: meuCod })); }
  function entrega(cod, m) {
    envia(cod, m, r => {
      if (r && r.ok === m.id) { marcaEntregue(m.id); ui.saida = ui.saida.filter(x => x.m.id !== m.id); salvaConversas(); redraw(); return; }
      if (r && r.erro === 'naoamigo') return;
      if (r && r.v === BUILD && !r.ok) return; /* online e na mesma versão, mas não confirmou: tenta na próxima sondagem */
      caixaEnvia(cod, m).then(ok => {
        if (ok) { marcaEntregue(m.id); ui.saida = ui.saida.filter(x => x.m.id !== m.id); } else filaSaida(cod, m);
        salvaConversas(); redraw();
      });
    });
  }
  function esvaziaSaida(cod) { for (const x of ui.saida.filter(y => y.cod === cod)) entrega(cod, x.m); }
  function mandaItem(cod, base) {
    const a = amigoDe(cod);
    if (!a || a.estado !== 'amigo') return;
    const id = novoId(), t0 = Date.now();
    const m = base.t === 'msg' ? { t: 'msg', id, t0, txt: base.txt } : { t: 'replay', id, t0, rep: base.rep };
    guardaNaConversa(cod, base.t === 'msg' ? { id, de: 1, txt: base.txt, t: t0, ok: false } : { id, de: 1, rep: base.rep, t: t0, ok: false });
    filaSaida(cod, m); salvaConversas();
    entrega(cod, m);
  }
  /* caixa de entrada: liga quando a conta entra; o que chega passa pelo mesmo caminho das mensagens diretas */
  let caixaLigada = '';
  function ligaCaixa() {
    const K = window.Conta, u = K.user && K.user();
    const chave = u && meuCod ? u.uid + '|' + meuCod : '';
    if (chave === caixaLigada) return;
    caixaLigada = '';
    if (!chave || !K.caixa) { if (K.caixa) K.caixa.parar(); return; }
    K.caixa.registrar(meuCod).then(ok => {
      if (!ok) return;
      caixaLigada = chave;
      K.caixa.ouvir(meuCod, d => { const r = amigoMsg(Object.assign({}, d)); if (r) redraw(); });
      for (const a of ui.amigos) if (a.estado === 'amigo' && ui.saida.some(x => x.cod === a.cod)) esvaziaSaida(a.cod);
    });
  }
  window.Conta.subscribe(() => setTimeout(ligaCaixa, 0));
  setTimeout(ligaCaixa, 3000);
  function rolaChat() { const l = document.querySelector('.chat-lista'); if (l) l.scrollTop = l.scrollHeight; }
  function abreChat(cod) {
    if (!amigoDe(cod)) return;
    ui.amigosOpen = true; ui.chatCom = cod; ui.repEscolher = false; ui.settings = false;
    delete ui.naoLidas[cod]; salvaConversas();
    render(); setTimeout(() => { rolaChat(); const i = document.getElementById('chattxt'); if (i && !matchMedia('(pointer: coarse)').matches) i.focus(); }, 40);
  }
  const repStatus = it => it.de ? `<small class="estado">${hora(it.t)} ${it.ok ? '✓' : '· guardada, sai quando ele aparecer'}</small>` : `<small class="estado">${hora(it.t)}</small>`;
  const resNome = r => r === 'vitoria' ? 'Vitória' : r === 'empate' ? 'Empate' : 'Derrota';
  /* cartão de replay (estilo Duel Links): os dois lados com os campeões e o resultado de quem jogou */
  function repCartao(rp, acoes, de) {
    const ladoEu = `<div class="rp-lado"><span class="av" style="background-image:url(${avatarImg(rp.campeoes[0])})"></span><b>${esc(rp.eu)}</b><span class="mini">${rp.campeoes.map(id => `<img src="${avatarImg(id)}" alt="${esc(C[id].name)}">`).join('')}</span></div>`;
    const ladoOp = `<div class="rp-lado op"><span class="av" style="background-image:url(${avatarImg(rp.opAvatar || rp.opCampeoes[0])})"></span><b>${esc(rp.op)}</b><span class="mini">${rp.opCampeoes.map(id => `<img src="${avatarImg(id)}" alt="${esc(C[id].name)}">`).join('')}</span></div>`;
    return `<div class="rp-cartao ${rp.res}"><div class="rp-faixa">${de ? `${esc(de)} · ` : ''}${resNome(rp.res)} de ${esc(rp.eu)}</div><div class="rp-vs">${ladoEu}<span class="rp-x">VS</span>${ladoOp}</div>
      <small class="muted">${MODO_NOME[rp.modo] || ''}${rp.nivel ? ' · ' + esc(rp.nivel) : ''} · ${rp.rodadas} rodada${rp.rodadas === 1 ? '' : 's'} · ${dataCurta(rp.data)}</small><div class="row center">${acoes}</div></div>`;
  }
  function chatView() {
    const a = amigoDe(ui.chatCom);
    if (!a) { ui.chatCom = null; return amigosView(); }
    const [k, est] = ESTADO_AMIGO(a), l = ui.conversas[a.cod] || [];
    const bolha = it => it.rep ? `<div class="msg ${it.de ? 'eu' : 'ele'} msg-rep">${repCartao(it.rep, btn('verrep', '▶ Assistir', `class="main" data-id="${it.id}"`), it.de ? '' : a.nome)}${repStatus(it)}</div>`
      : `<div class="msg ${it.de ? 'eu' : 'ele'}"><p>${esc(it.txt)}</p>${repStatus(it)}</div>`;
    const aviso = k === 'off' || k === 'procura' ? `<p class="muted pequeno chat-aviso">${esc(a.nome)} está offline. ${caixaPronta() ? 'A mensagem fica na caixa de entrada dele e chega quando ele abrir o jogo.' : 'A mensagem fica guardada e é entregue quando vocês dois estiverem com o jogo aberto.'}</p>` : '';
    const reps = meusReplays();
    const escolher = ui.repEscolher ? `<div class="chat-reps"><h4>Enviar um replay das suas últimas partidas</h4>${reps.length ? reps.map(h => btn('enviarep', `<span class="r-res ${h.res}">${resNome(h.res)}</span><span>${esc(h.eu)} × ${esc(h.op)}</span><small>${dataCurta(h.data)}</small>`, `class="rep-linha" data-id="${h.id}"`)).join('') : '<p class="muted">Jogue uma partida para ter replays.</p>'}</div>` : '';
    return overlay(`<div class="chat-topo">${btn('chatvolta', `${icon('voltar')}<span>Amigos</span>`, 'class="voltar"')}<span class="am-av st-${k}" aria-hidden="true">${esc((a.nome || '?').charAt(0).toUpperCase())}<i class="ponto"></i></span><div class="grow"><b>${esc(a.nome)}</b><small>${esc(est)}</small></div></div>
      <div class="chat-lista" role="log" aria-live="polite">${l.map(bolha).join('') || `<div class="pn-vazio pequeno"><p>Nenhuma mensagem ainda. Diga oi para ${esc(a.nome)}!</p></div>`}</div>${aviso}${escolher}
      <div class="chat-envio">${btn('chatrep', `${icon('olho')}<span>Replay</span>`, `class="chat-repbtn ${ui.repEscolher ? 'on' : ''}" aria-label="Enviar replay"`)}<input id="chattxt" type="text" maxlength="500" placeholder="Mensagem para ${esc(a.nome)}" aria-label="Mensagem" autocomplete="off" value="${esc(ui.chatTxt)}">${btn('chatenvia', 'Enviar', 'class="main"')}</div>`, 'tela', `moldurada painel-ornado chat-box st-${k}`);
  }
  /* enviar um replay da aba Replays: escolher o amigo */
  function repParaView() {
    const h = meusReplays().find(x => x.id === ui.repPara);
    if (!h) { ui.repPara = null; return ''; }
    const amigos = ui.amigos.filter(a => a.estado === 'amigo');
    return overlay(`<h2>Enviar replay</h2>${repCartao(repDe(h), '')}
      <h3 class="pc-sec">Para quem?</h3><div class="amigos-lista">${amigos.map(a => { const [k, est] = ESTADO_AMIGO(a); return `<div class="amigo st-${k}"><span class="am-av" aria-hidden="true">${esc(a.nome.charAt(0).toUpperCase())}<i class="ponto"></i></span><div class="grow"><b>${esc(a.nome)}</b><small>${esc(est)}</small></div>${btn('repmanda', 'Enviar', `class="main" data-cod="${a.cod}"`)}</div>`; }).join('') || '<p class="muted">Adicione amigos em Amigos para mandar replays.</p>'}</div>
      <div class="row center">${btn('repfecha', 'Fechar')}</div>`, 'tela', 'moldurada painel-ornado');
  }
  Object.assign(handlers, {
    amigochat: d => abreChat(d.cod),
    chatvolta: () => { ui.chatCom = null; ui.repEscolher = false; },
    chatenvia: () => { const t = String(ui.chatTxt || '').trim(); if (!t || !ui.chatCom) return; ui.chatTxt = ''; mandaItem(ui.chatCom, { t: 'msg', txt: t.slice(0, 500) }); setTimeout(() => { rolaChat(); const i = document.getElementById('chattxt'); if (i) { i.value = ''; i.focus(); } }, 30); },
    chatrep: () => { ui.repEscolher = !ui.repEscolher; },
    enviarep: d => { const h = meusReplays().find(x => x.id === +d.id); if (!h || !ui.chatCom) return; mandaItem(ui.chatCom, { t: 'replay', rep: repDe(h) }); ui.repEscolher = false; setTimeout(rolaChat, 30); },
    verrep: d => abreReplay(d.id),
    repenviar: d => { ui.repPara = +d.id; },
    repmanda: d => { const h = meusReplays().find(x => x.id === ui.repPara), a = amigoDe(d.cod); if (!h || !a) return; mandaItem(a.cod, { t: 'replay', rep: repDe(h) }); ui.repPara = null; notificar(`Replay enviado para ${a.nome}.`, 'ok'); },
    repfecha: () => { ui.repPara = null; },
    reprecdel: d => { ui.replaysRec = ui.replaysRec.filter(x => x.id !== d.id); salvaConversas(); },
    notifsis: () => { try { Notification.requestPermission().then(() => render()); } catch (e) { /* sem avisos */ } }
  });

  function desafioView() {
    const d = ui.desafioIn;
    return overlay(`<div class="desafio-in"><span class="selo" aria-hidden="true">${icon('jogar')}</span><h2>Desafio!</h2>
      <p><b>${esc(d.nome)}</b> está desafiando você para uma partida.</p>
      <div class="row center">${btn('desafiosim', 'Aceitar', 'class="main grande"')}${btn('desafionao', 'Recusar')}</div></div>`, 'tela', 'moldurada');
  }
  const avisoView = () => overlay(`<p>${esc(ui.amigoAviso)}</p><div class="row center">${btn('avisook', 'OK', 'class="main"')}</div>`, 'tela', 'moldurada');

  Object.assign(handlers, {
    amigos: () => { ui.amigosOpen = !ui.amigosOpen; ui.amigoErr = ''; ui.amigoDel = null; if (ui.amigosOpen) sondar(true); },
    closeamigos: () => { ui.amigosOpen = false; ui.amigoDel = null; },
    copiacod: () => { navigator.clipboard?.writeText(meuCod).then(() => { ui.copiedCod = true; render(); setTimeout(() => { ui.copiedCod = false; if (ui.amigosOpen) render(); }, 2000); }, () => {}); },
    addamigo: () => {
      const txt = ui.codAmigo.trim();
      ui.amigoErr = '';
      if (txt.includes('@')) {
        if (!emailOk(txt)) { ui.amigoErr = 'Esse e-mail não parece válido.'; return; }
        if (emailOk(ui.meuEmail) && txt.toLowerCase() === ui.meuEmail.toLowerCase()) { ui.amigoErr = 'Este é o seu próprio e-mail.'; return; }
        if (!window.crypto || !crypto.subtle) { ui.amigoErr = 'Este aparelho não consegue procurar por e-mail. Use o código.'; return; }
        ui.buscaEmail = true;
        resumoEmail(txt).then(h => envia(h, { t: 'quem' }, r => {
          ui.buscaEmail = false;
          const cod = r && String(r.cod || '').toUpperCase();
          if (!cod || !/^[A-Z0-9]{6}$/.test(cod)) { ui.amigoErr = 'Ninguém com esse e-mail está com o jogo aberto agora. Seu amigo precisa cadastrar o e-mail em Amigos e estar online; ou use o código dele.'; redraw(); return; }
          ui.codAmigo = cod;
          handlers.addamigo();
          const a = amigoDe(cod);
          if (a) { a.email = txt.toLowerCase(); salvaAmigos(); }
          redraw();
        }), () => { ui.buscaEmail = false; redraw(); });
        return;
      }
      const cod = txt.toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(cod)) { ui.amigoErr = 'O código de amigo tem 6 letras e números.'; return; }
      if (cod === meuCod) { ui.amigoErr = 'Este é o seu próprio código.'; return; }
      const a = amigoDe(cod);
      if (a && a.estado === 'recebido') { handlers.amigosim({ cod }); ui.codAmigo = ''; return; }
      if (a) { ui.amigoErr = `${a.nome} já está na sua lista.`; return; }
      const novo = { cod, nome: 'Jogador ' + cod, estado: 'enviado', at: Date.now() };
      ui.amigos.push(novo); salvaAmigos(); ui.codAmigo = '';
      envia(cod, { t: 'pedido' }, r => {
        if (!amigoDe(cod)) return;
        vivo(cod, r);
        if (!r) caixaEnvia(cod, { t: 'pedido' });
        if (r) { nomeDe(novo, r.nome); if (r.estado === 'aceito') { novo.estado = 'amigo'; salvaAmigos(); } }
        redraw();
      });
    },
    amigosim: d => { const a = amigoDe(d.cod); if (!a) return; a.estado = 'amigo'; salvaAmigos(); envia(a.cod, { t: 'aceito' }, r => { vivo(a.cod, r); if (!r) caixaEnvia(a.cod, { t: 'aceito' }); redraw(); }); },
    amigonao: d => { tiraAmigo(d.cod); envia(d.cod, { t: 'recusado' }); },
    amigodel: d => { ui.amigoDel = d.cod; },
    amigodelno: () => { ui.amigoDel = null; },
    amigorem: d => { const a = amigoDe(d.cod); ui.amigoDel = null; if (!a) return; tiraAmigo(a.cod); envia(a.cod, { t: a.estado === 'recebido' ? 'recusado' : 'removido' }); },
    desafiar: d => desafiar(d.cod),
    perfilamigo: d => {
      const a = amigoDe(d.cod);
      if (!a) return;
      envia(a.cod, { t: 'perfil' }, r => {
        if (!r || !r.p) { ui.amigoAviso = r && r.erro ? String(r.erro) : `${a.nome} não está online.`; redraw(); return; }
        verPerfil(r.p); redraw();
      });
    },
    salvaemail: () => {
      const e = ui.emailCampo.trim();
      ui.emailAberto = true;
      if (!emailOk(e)) { ui.amigoErr = 'Esse e-mail não parece válido.'; return; }
      ui.meuEmail = e.toLowerCase(); ui.emailCampo = ui.meuEmail; store.set('amigoemail', ui.meuEmail); ui.amigoErr = ''; ui.emailAberto = false;
      ligaEmail();
    },
    tiraemail: () => { ui.meuEmail = ''; ui.emailCampo = ''; store.set('amigoemail', ''); ligaEmail(); },
    assistiramigo: d => {
      const a = amigoDe(d.cod);
      if (!a || ocupado()) return;
      envia(a.cod, { t: 'assistir' }, r => {
        if (!r) { ui.amigoAviso = `${a.nome} não está online.`; redraw(); return; }
        if (r.erro || !r.sala) { ui.amigoAviso = String(r.erro || `${a.nome} não está numa partida online.`); redraw(); return; }
        watchRoom(String(r.sala).toUpperCase().slice(0, 5), String(r.senha || '').slice(0, 16), r.lado === 1 ? 1 : 0, a.nome);
      });
    },
    desafiosim: () => {
      const d = ui.desafioIn;
      ui.desafioIn = null;
      if (!d || ocupado()) return;
      envia(d.cod, { t: 'resposta', ok: true, sala: d.sala });
      for (const [k, v] of OPEN) ui[k] = v;
      ui.amigosOpen = false; ui.tab = 'jogar';
      joinRoom(d.sala, d.senha);
    },
    desafionao: () => { const d = ui.desafioIn; ui.desafioIn = null; if (d) envia(d.cod, { t: 'resposta', ok: false, sala: d.sala }); },
    avisook: () => { ui.amigoAviso = ''; }
  });

  /* Voltar (botão do Android ou Esc no computador): fecha o que estiver aberto, um passo de cada vez.
     Devolve false quando não há nada a fechar na tela inicial (o aplicativo então vai para segundo plano). */
  const OPEN = [['arteTela', null], ['tapeteOpen', false], ['perfilPick', null], ['amigoAviso', ''], ['zoom', null], ['amigosOpen', false], ['notas', false], ['foeOpen', false], ['handOpen', false], ['leaveAsk', null], ['delAsk', null], ['settings', false], ['contaOpen', false],
    ['musicOpen', false], ['histOpen', false], ['logOpen', false], ['rules', false], ['heroPick', false], ['coverFor', false], ['libOpen', null], ['showFilters', false], ['quit', false]];
  function back() {
    if (ui.replayV && !OPEN.some(([k]) => ui[k])) { sairReplay(); render(); return true; }
    if (ui.playing || ui.intro) return true;
    const open = OPEN.find(([k]) => ui[k]);
    if (ui.desafioIn) handlers.desafionao();
    else if (open) ui[open[0]] = open[1];
    else if (ui.splash && ui.screen !== 'game') return false;
    else if (ui.screen === 'game') { if (!state || state.prompt || ui.targeting) return true; ui.quit = true; }
    else if (ui.screen === 'deck') handlers.canceldeck();
    else if (ui.screen === 'rooms') ui.screen = 'home';
    else if (ui.screen === 'perfil') handlers.fechaperfil();
    else if (ui.screen === 'room') ui.leaveAsk = 'jogar';
    else if (ui.tab !== 'inicio') { ui.tab = 'inicio'; ui.mode = null; }
    else return false;
    render();
    return true;
  }
  window.UIBack = back;
  /* Windows: o aplicativo informa o modo de tela e avisa quando muda (F11) */
  if (window.almasApp && window.almasApp.tela) {
    window.almasApp.tela().then(t => { ui.telaPC = t; if (ui.settings) render(); });
    window.almasApp.aoMudarTela(t => { ui.telaPC = t; if (ui.settings) render(); });
  }
  /* navegador no PC: F11 alterna a tela cheia do jogo; o Esc fica preso ao jogo (só volta) enquanto ela estiver ligada */
  const prendeEsc = () => { if (document.fullscreenElement && navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape', 'F11']).catch(() => {}); };
  document.addEventListener('fullscreenchange', () => { prendeEsc(); if (ui.settings) render(); });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'F11' || window.almasApp) return;
    ev.preventDefault();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(prendeEsc).catch(() => {});
  });
  /* as cartas são arquivos (docs/cartas/): carrega todas aos poucos, em segundo plano, para nenhuma aparecer em branco na primeira vez */
  (function preload() {
    const urls = Object.values(IMG_ART).concat(Object.values(IMG_FULL)).filter(u => !/^data:/.test(u));
    if (!urls.length) return;
    /* só baixa para o cache (sem decodificar: não ocupa memória de imagem) */
    const get = u => window.fetch ? fetch(u).then(r => r.blob()).catch(() => {}) : new Promise(ok => { const im = new Image(); im.onload = im.onerror = ok; im.src = u; });
    const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
    let i = 0;
    const next = () => idle(() => {
      const lote = urls.slice(i, i + 4); i += 4;
      Promise.all(lote.map(get)).then(() => { if (i < urls.length) next(); });
    });
    setTimeout(next, 400);
  })();
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !document.getElementById('abertura')) back(); });

  function boot(data) {
    if (data && data.state && data.state.v === 6) { state = data.state; ui.introKey = state.seed; ui.seen = data.seen; ui.bot = data.bot ? { level: window.Bot.levelKey(data.bot.level) } : null; ui.screen = 'game'; ui.viewer = ui.bot ? 0 : E.whoActs(state) || 0; ui.covered = ui.hide && !ui.bot && state.phase !== 'over'; }
    render();
  }
  window.claude?.hot?.snapshot?.(() => ui.screen === 'game' && !ui.net ? { state, seen: ui.seen } : {});
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
  else boot(window.claude?.hot?.data);
})();
