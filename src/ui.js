(function () {
  'use strict';
  const E = window.Engine, C = E.CARDS;
  const app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const store = {
    get(k, d) { try { const v = localStorage.getItem('almas:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { if (v === null) localStorage.removeItem('almas:' + k); else localStorage.setItem('almas:' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem salvar */ } }
  };

  const validDeck = d => d && E.checkDeck(d).ok ? d : Object.assign({}, E.DEFAULT_DECK);
  /* partida salva por uma versão antiga das cartas não é retomada */
  const savedGame = () => { const g = store.get('save', null); return g && g.state && g.state.v === 2 ? g : null; };
  let state = null;
  const online = window.Net && window.Net.available();
  const invited = (() => { try { return (new URLSearchParams(location.search).get('sala') || '').toUpperCase().slice(0, 5); } catch (e) { return ''; } })();
  const ui = {
    screen: 'home', viewer: 0, covered: false, zoom: null, rules: false, logOpen: false, quit: false,
    attackers: [], blocker: null, blocks: {}, targeting: null, mull: [], seen: [0, 0], error: '',
    editing: 0, draft: null,
    names: store.get('names', ['Jogador 1', 'Jogador 2']),
    decks: store.get('decks', [null, null]).map(validDeck),
    hide: store.get('hide', true),
    net: null, joinCode: invited, notice: '', copied: false
  };

  const elClass = id => id === 'fusao' ? 'el-fusao' : C[id].type === 'campeao' ? 'el-champ'
    : 'el-' + C[id].elements[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const img = (id, cls) => `<img class="${cls || ''}" src="${IMG_FULL[id]}" alt="${esc(C[id].name)}, custo ${C[id].cost}">`;
  const btn = (act, label, extra) => `<button type="button" data-act="${act}" ${extra || ''}>${label}</button>`;

  const soundToggles = () => `${btn('sound', `Efeitos: ${window.Fx.muted() ? 'desligados' : 'ligados'}`, `aria-pressed="${!window.Fx.muted()}"`)}${
    window.Fx.hasMusic() ? btn('music', `Música: ${window.Fx.musicOff() ? 'desligada' : 'ligada'}`, `aria-pressed="${!window.Fx.musicOff()}"`) : ''}`;
  const soundMenuBtn = () => btn('soundmenu', '♪', 'aria-label="Som e música"');
  let lastError = null;

  function clearSelection() { ui.attackers = []; ui.blocker = null; ui.blocks = {}; ui.targeting = null; ui.zoom = null; ui.mull = []; ui.error = ''; }

  function save() { if (state && !ui.net) store.set('save', state.phase === 'over' ? null : { state, seen: ui.seen }); }

  function syncViewer() {
    if (ui.net) { ui.viewer = ui.net.me; ui.covered = false; return; }
    const actor = E.whoActs(state);
    if (actor === null) { ui.covered = false; return; }
    if (actor !== ui.viewer) { clearSelection(); ui.viewer = actor; ui.covered = ui.hide; }
  }

  const myTurn = () => !ui.net || (E.whoActs(state) === ui.net.me && ui.net.status === 'on' && !ui.net.waiting);

  function send(action) {
    if (ui.net) { sendOnline(action); return; }
    action.player = E.whoActs(state);
    const before = state.logCount;
    const res = E.apply(state, action);
    if (!res.ok) { ui.error = res.error; render(); return; }
    clearSelection();
    ui.seen[action.player] = E.whoActs(state) === action.player ? state.logCount : before;
    syncViewer();
    save();
    render();
  }

  function startGame() {
    const names = ui.names.map((n, i) => n.trim() || 'Jogador ' + (i + 1));
    if (names[0] === names[1]) names[1] += ' (2)';
    state = E.createGame({ names, decks: ui.decks });
    clearSelection();
    ui.seen = [0, 0];
    ui.screen = 'game';
    ui.viewer = 0;
    ui.covered = ui.hide;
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
    if (n && n.me === 0 && state) store.set('room', { v: BUILD, code: n.code, guest: n.guest, decks: n.decks, state });
  }

  /* depois de qualquer mudança vinda da rede: limpa só as seleções que deixaram de valer */
  function refresh(changed) {
    if (changed) {
      const z = ui.zoom;
      clearSelection();
      if (z && (z.from === undefined || (z.from === 'board' && state && E.findUnit(state, z.uid)))) ui.zoom = z;
    }
    render();
  }

  const pushState = () => { if (state) ui.net.session.send({ t: 'state', state: E.viewFor(state, 1) }); };

  function newOnlineGame() {
    const n = ui.net, names = [myName(), n.guestName];
    if (names[0] === names[1]) names[1] += ' (2)';
    state = E.createGame({ names, decks: [ui.decks[0], n.decks] });
    ui.screen = 'game'; ui.viewer = 0; ui.covered = false;
    clearSelection();
    saveRoom();
    pushState();
  }

  function hostApply(action) {
    const res = E.apply(state, action);
    if (res.ok) { saveRoom(); pushState(); }
    return res;
  }

  function openRoom(saved) {
    leaveNet();
    const n = ui.net = { me: 0, code: saved ? saved.code : window.Net.code(), status: 'connecting', waiting: false,
      guest: saved ? saved.guest : null, decks: saved ? saved.decks : null, guestName: '' };
    state = saved ? saved.state : null;
    if (saved) n.guestName = state.players[1].name;
    clearSelection(); ui.notice = ''; ui.screen = state ? 'game' : 'room'; ui.viewer = 0; ui.covered = false;
    n.session = window.Net.session('host', n.code, {
      status: s => { n.status = s; render(); },
      hello: m => {
        if (m.v !== BUILD) return 'As versões do jogo são diferentes. Os dois precisam recarregar a página.';
        if (n.guest && n.guest !== m.token) return 'Esta sala já tem dois jogadores.';
        if (!state && !E.checkDeck(m.deck).ok) return 'O baralho enviado não é válido.';
        n.guest = String(m.token);
        if (!state) { n.guestName = String(m.name || 'Convidado').slice(0, 18); n.decks = m.deck; }
        return null;
      },
      welcome: () => { if (state) { pushState(); render(); } else { newOnlineGame(); render(); } },
      message: m => {
        if (m.t !== 'action' || !state || !m.action) return;
        const res = hostApply(Object.assign({}, m.action, { player: 1 }));
        if (res.ok) refresh(E.whoActs(state) === 0);
        else { n.session.send({ t: 'rejected', msg: res.error }); pushState(); }
      },
      refused: () => {}
    });
    render();
  }

  function joinRoom(code) {
    leaveNet();
    const n = ui.net = { me: 1, code, status: 'connecting', waiting: false };
    state = null; clearSelection(); ui.notice = ''; ui.screen = 'room'; ui.viewer = 1; ui.covered = false;
    n.session = window.Net.session('guest', code, {
      status: s => { n.status = s; if (s !== 'on') n.waiting = false; render(); },
      helloMsg: () => ({ t: 'hello', v: BUILD, token: token(), name: myName(), deck: ui.decks[0] }),
      message: m => {
        if (m.t === 'rejected') { n.waiting = false; ui.error = String(m.msg); render(); return; }
        if (m.t !== 'state') return;
        const changed = !state || state.logCount !== m.state.logCount || n.waiting;
        state = m.state; n.waiting = false; ui.screen = 'game';
        refresh(changed);
      },
      refused: msg => { leaveNet(); ui.screen = 'home'; ui.notice = msg; render(); }
    });
    render();
  }

  function leaveNet() {
    if (!ui.net) return;
    ui.net.session.close();
    ui.net = null;
    state = null;
  }

  function sendOnline(action) {
    if (!myTurn()) return;
    const n = ui.net;
    action.player = n.me;
    if (n.me === 0) {
      const res = hostApply(action);
      if (!res.ok) ui.error = res.error; else clearSelection();
    } else {
      clearSelection();
      n.waiting = true;
      n.session.send({ t: 'action', action });
    }
    render();
  }

  const inviteLink = () => location.origin + location.pathname + '?sala=' + ui.net.code;

  function roomScreen() {
    const n = ui.net;
    const body = n.me === 0
      ? `<p>Passe este código para o seu amigo:</p><div class="code">${n.code}</div>
         <p class="muted link">${esc(inviteLink())}</p>${btn('copy', ui.copied ? 'Link copiado' : 'Copiar link de convite', 'class="main"')}
         <p class="muted">Deixe esta tela aberta até ele entrar.</p>`
      : `<p>Entrando na sala</p><div class="code">${esc(n.code)}</div>`;
    return `<main class="home"><img class="logo" src="${IMG_LOGO}" alt="Almas Impuras">${body}
      <p role="status">${STATUS[n.status]}</p>${btn('home', 'Cancelar')}</main>`;
  }

  const netBanner = () => ui.net && ui.screen === 'game' && ui.net.status !== 'on' ? `<div class="banner" role="status">${STATUS[ui.net.status]}${ui.net.me === 0 ? ` Código da sala: <b>${ui.net.code}</b>` : ''}</div>` : '';

  /* ---------- telas ---------- */

  function home() {
    const saved = savedGame();
    const seat = (i, label) => {
      const isDefault = JSON.stringify(Object.entries(ui.decks[i]).sort()) === JSON.stringify(Object.entries(E.DEFAULT_DECK).sort());
      return `<div class="seat"><label for="name${i}" class="muted">${label}</label>
        <input type="text" id="name${i}" maxlength="18" value="${esc(ui.names[i])}">
        <div class="row"><span class="grow">${isDefault ? 'Baralho padrão' : 'Baralho personalizado'} · 30 cartas</span>${btn('deck', 'Montar baralho', `data-p="${i}"`)}</div></div>`;
    };
    const hideBox = `<label class="check"><input type="checkbox" id="hide" ${ui.hide ? 'checked' : ''}><span>Esconder a mão entre as vezes (tela para passar o aparelho). Desmarque para testar sozinho.</span></label>`;
    const resume = saved ? btn('continue', 'Continuar partida salva', 'class="main"') : '';
    const logo = `<h1><img class="logo" src="${IMG_LOGO}" alt="Almas Impuras"></h1>`;
    if (!online) {
      return `<main class="home">${logo}${resume}${seat(0, 'Nome do jogador 1')}${seat(1, 'Nome do jogador 2')}${hideBox}
        <div class="row center">${btn('start', 'Começar partida', saved ? '' : 'class="main"')}${btn('rules', 'Regras')}${soundToggles()}</div></main>`;
    }
    const room = savedRoom();
    return `<main class="home">${logo}
      ${ui.notice ? `<p role="alert" class="banner">${esc(ui.notice)}</p>` : ''}
      ${seat(0, 'Seu nome')}
      <div class="seat"><b>Jogar online</b>
        ${room ? btn('reopen', `Voltar à sala ${esc(room.code)}`, 'class="main"') : ''}
        ${btn('create', 'Criar sala', invited || room ? '' : 'class="main"')}
        <div class="row"><input type="text" id="code" class="grow codein" maxlength="5" placeholder="Código" aria-label="Código da sala" autocomplete="off" autocapitalize="characters" value="${esc(ui.joinCode)}">${btn('join', 'Entrar na sala', invited ? 'class="main"' : '')}</div>
      </div>
      <details ${ui.local ? 'open' : ''}><summary data-act="local">Jogar no mesmo aparelho</summary>
        ${resume}${seat(1, 'Nome do segundo jogador')}${hideBox}${btn('start', 'Começar partida')}</details>
      <div class="row center">${btn('rules', 'Regras')}${soundToggles()}</div></main>`;
  }

  function deckScreen() {
    const check = E.checkDeck(ui.draft);
    const cards = E.deckable().map(id => {
      const n = ui.draft[id] || 0;
      return `<div class="pickcard ${n ? '' : 'zero'}">${btn('zoomdeck', img(id), `class="img-btn" data-id="${id}"`)}
        <div class="step">${btn('less', '−', `data-id="${id}" aria-label="Tirar ${esc(C[id].name)}" ${n ? '' : 'disabled'}`)}<b>${n}/3</b>${btn('more', '+', `data-id="${id}" aria-label="Pôr ${esc(C[id].name)}" ${n >= 3 || check.total >= 30 ? 'disabled' : ''}`)}</div></div>`;
    }).join('');
    return `<h2>Baralho de ${esc(ui.names[ui.editing])}</h2>
      <p class="muted">30 cartas, até 3 cópias e no máximo 6 campeões. Cartas criadas por efeitos não aparecem aqui. Toque numa carta para ler.</p>
      <div class="deckgrid">${cards}</div>
      <div class="stick row"><b class="grow">${check.total}/30 cartas · campeões ${check.champions}/6</b>
      ${btn('defaultdeck', 'Usar padrão')}${btn('emptydeck', 'Esvaziar')}${btn('canceldeck', 'Cancelar')}${btn('savedeck', 'Salvar', `class="main" ${check.ok ? '' : 'disabled'}`)}</div>`;
  }

  function unitHTML(u, opts) {
    const d = C[u.id], p = E.power(u), h = E.health(u);
    const pc = p > d.power ? 'up' : p < d.power ? 'down' : '';
    const hc = u.damage > 0 ? 'down' : E.maxHealth(u) > d.health ? 'up' : '';
    const tags = [];
    if (u.barrier) tags.push(`<span class="bar">Barreira ${u.barrier}</span>`);
    if (u.lock) tags.push(`<span>Incap. ${u.lock.n || u.lock.next}</span>`);
    if ((d.keywords || []).includes('atropelar')) tags.push('<span title="Atropelar">Atrop.</span>');
    if (u.id === 'baldric') tags.push(`<span>${u.seen}/3</span>`);
    if (opts.order) tags.push(`<span>${opts.order}º</span>`);
    return `<div class="unit ${elClass(u.id)} ${opts.cls || ''}" data-act="unit" data-uid="${u.uid}" tabindex="0" role="button" aria-label="${esc(d.short)}, ataque ${p}, vida ${h}">
      <img src="${IMG_ART[u.id]}" alt=""><div class="tag">${tags.join('')}</div>
      ${btn('info', 'i', `class="info" data-uid="${u.uid}" aria-label="Ver carta de ${esc(d.short)}"`)}
      <div class="nm">${esc(d.short)}</div><div class="stat p ${pc}">${p}</div><div class="stat h ${hc}">${h}</div></div>`;
  }

  function unitClass(u) {
    const me = ui.viewer;
    if (ui.targeting) return ui.targeting.targets.includes(u.uid) ? 'target' : '';
    if (ui.attackers.includes(u.uid)) return 'sel';
    if (ui.blocker === u.uid) return 'sel';
    if (u.owner === me && myTurn() && !state.prompt && (E.canAttack(state, me) || E.context(state) === 'block')) return 'can';
    return '';
  }

  function hud(p) {
    const pl = state.players[p], mine = p === ui.viewer;
    const targetAlma = mine && ui.targeting && ui.targeting.targets.includes('alma');
    const alma = targetAlma ? btn('almatarget', `Alma ${pl.alma}`, 'class="alma target"') : `<span class="alma">Alma ${pl.alma}</span>`;
    return `<div class="hud"><span class="who">${esc(pl.name)}</span>${alma}
      <span class="mana">Mana ${pl.mana}/${pl.maxMana}</span><span class="spell">Reserva ${pl.spellMana}</span>
      ${state.attackToken === p ? `<span class="token ${state.tokenUsed ? 'used' : ''}">${state.tokenUsed ? 'Ataque usado' : 'Ficha de ataque'}</span>` : ''}
      <span class="muted"><span class="back" style="background-image:url(${IMG_BACK})"></span> baralho ${pl.deck.length}${mine ? '' : ' · mão ' + pl.hand.length}</span></div>`;
  }

  function bench(p) {
    const inLane = new Set();
    if (state.combat) state.combat.lanes.forEach(l => { inLane.add(l.a); if (l.b) inLane.add(l.b); });
    Object.values(ui.blocks).forEach(uid => inLane.add(uid));
    const units = state.players[p].board.filter(u => !inLane.has(u.uid));
    let out = units.map(u => unitHTML(u, { cls: unitClass(u), order: ui.attackers.indexOf(u.uid) + 1 })).join('');
    for (let i = units.length; i < 5; i++) out += '<div class="slot"></div>';
    return `<div class="bench">${out}</div>`;
  }

  function arena() {
    let out = '';
    const c = state.combat;
    if (c) {
      const me = ui.viewer, blocking = E.context(state) === 'block' && c.attacker !== me && !state.prompt && myTurn();
      const lanes = c.lanes.map((l, i) => {
        const a = E.findUnit(state, l.a);
        const bUid = l.b || ui.blocks[i];
        const b = bUid ? E.findUnit(state, bUid) : null;
        const top = a ? unitHTML(a, { cls: unitClass(a) }) : '<div class="slot">saiu</div>';
        const open = blocking && ui.blocker && E.canBlock(state, ui.blocker, l.a);
        let bot;
        if (b) bot = unitHTML(b, { cls: unitClass(b) });
        else if (open) bot = btn('lane', 'bloquear aqui', `class="slot open" data-i="${i}"`);
        else bot = `<div class="slot">${l.blocked ? 'bloqueador saiu' : 'sem bloqueio'}</div>`;
        return `<div class="lane">${c.attacker === me ? bot + top : top + bot}</div>`;
      }).join('');
      out += `<div class="lanes">${lanes}</div>`;
    }
    out += state.stack.slice().reverse().map((it, i) => {
      const t = typeof it.target === 'number' ? E.findUnit(state, it.target) : null;
      return `<div class="stackline">${btn('zoomid', `<img src="${IMG_FULL[it.id]}" alt="">`, `class="img-btn" data-id="${it.id}" aria-label="Ler ${esc(C[it.id].name)}"`)}<div>${i === 0 ? '<b>Próxima a resolver.</b> ' : ''}${esc(state.players[it.owner].name)}: ${esc(C[it.id].short)}${t ? ' em ' + esc(C[t.id].short) + ' de ' + esc(state.players[t.owner].name) : ''}</div></div>`;
    }).join('');
    out += `<div class="ticker" aria-live="polite">${state.log.slice(-3).map(l => `<div>${esc(l.text)}</div>`).join('')}</div>`;
    return `<section class="arena">${out}</section>`;
  }

  function actions() {
    const me = ui.viewer, ctx = E.context(state);
    let hint = '', buttons = '';
    if (!myTurn()) {
      const who = esc(state.players[E.whoActs(state)].name);
      hint = ui.net.status !== 'on' ? 'Aguardando a conexão.' : ui.net.waiting ? 'Enviando…' : `Vez de ${who}.`;
      return `<div class="actions row center"><div class="hint">${ui.error ? `<b style="color:var(--bad)">${esc(ui.error)}</b>` : hint}</div></div>`;
    }
    if (ui.targeting) {
      hint = 'Escolha o alvo de ' + C[ui.targeting.id].short + '.';
      buttons = btn('cancel', 'Cancelar');
    } else if (ctx === 'block') {
      const n = Object.keys(ui.blocks).length;
      hint = ui.blocker ? 'Toque no espaço destacado embaixo do atacante.' : 'Defenda: toque numa unidade sua para bloquear. Toque de novo no bloqueador para tirar.';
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
      hint = canAtk ? 'Jogue uma carta, selecione atacantes ou passe.' : 'Jogue uma carta ou passe.';
      if (ui.attackers.length) buttons += btn('attack', `Atacar com ${ui.attackers.length}${extra ? ` (paga ${extra} de mana)` : ''}`, `class="main" ${extra > state.players[me].mana ? 'disabled' : ''}`);
      else if (canAtk) buttons += btn('all', 'Selecionar todos');
      buttons += btn('ok', state.passes ? 'Encerrar rodada' : 'Passar a vez', ui.attackers.length ? '' : 'class="main"');
    }
    return `<div class="actions row center"><div class="hint">${ui.error ? `<b style="color:var(--bad)">${esc(ui.error)}</b>` : esc(hint)}</div>${buttons}</div>`;
  }

  function hand() {
    const me = ui.viewer;
    const cards = state.players[me].hand.map(c => {
      const ok = myTurn() && E.canPlay(state, me, c.uid).ok;
      const cost = E.costOf(c);
      return `<div class="hcard ${ok ? 'on' : 'off'}">${btn('hand', img(c.id), `class="img-btn" data-uid="${c.uid}"`)}<span class="cost ${cost < C[c.id].cost ? 'low' : ''}">${cost}</span></div>`;
    }).join('');
    return `<div class="hand" aria-label="Sua mão">${cards || '<span class="muted">Mão vazia.</span>'}</div>`;
  }

  function board() {
    const me = ui.viewer, foe = 1 - me;
    return `<div class="top"><img src="${IMG_ICON}" alt="" width="30" height="30"><h2>Rodada ${state.round} · vez de ${esc(state.players[ui.net ? E.whoActs(state) : me].name)}</h2>${btn('log', 'Registro')}${btn('rules', 'Regras')}${soundMenuBtn()}${btn('quit', 'Sair')}</div>
      ${hud(foe)}${bench(foe)}${arena()}${bench(me)}${hud(me)}${hand()}${actions()}`;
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
    const pl = state.players[ui.viewer];
    return overlay(`<h2>Mão inicial de ${esc(pl.name)}</h2><p class="muted">Toque nas cartas que quer trocar.</p>
      <div class="mull">${pl.hand.map(c => btn('mulltoggle', img(c.id), `class="img-btn ${ui.mull.includes(c.uid) ? 'out' : ''}" data-uid="${c.uid}" aria-pressed="${ui.mull.includes(c.uid)}"`)).join('')}</div>
      <div class="row center">${pl.hand.map((c, i) => btn('zoomid', 'Ler ' + (i + 1), `data-id="${c.id}"`)).join('')}</div>
      ${btn('mulligan', ui.mull.length ? `Trocar ${ui.mull.length}` : 'Manter a mão', 'class="main"')}`, 'solid');
  }

  function prompt() {
    const pr = state.prompt, who = esc(state.players[pr.player].name);
    if (pr.type === 'ava') {
      return overlay(`<h2>Ava: o que ${who} quer criar?</h2>
        <div class="row center">${img('mun_fogo', 'mini')}${img('pocao', 'mini')}</div>
        <div class="row center">${btn('answer', 'Munição sorteada', 'class="main" data-c="municao"')}${btn('answer', 'Poção de Cura', 'class="main" data-c="pocao"')}</div>`);
    }
    const t = E.findUnit(state, pr.target);
    const tn = esc(C[t.id].short);
    const text = {
      troca: [`${tn} vai levar ${pr.amount} de dano. Usar Troca Rápida para Isabel receber o golpe?`, 'troca', 'Usar Troca Rápida'],
      resiliencia: [`${tn} vai perder a Barreira (${pr.amount} de dano). Pagar 2 e usar Resiliência?`, 'resiliencia', 'Usar Resiliência'],
      fusao: [`${tn} seria abatido(a) com ${pr.amount} de dano. Isabel e Amanda recebem no lugar?`, 'fusao', 'Proteger']
    }[pr.type];
    return overlay(`<h2>Reação de ${who}</h2>${img(text[1], 'mini')}<p>${text[0]}</p>
      <div class="row center">${btn('answer', text[2], 'class="main" data-c="yes"')}${btn('answer', 'Não usar', 'data-c="no"')}</div>`);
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
    sold_valandur: [['baldric', 'Família Eldrac'], ['isabel', 'Família Eldrac'], ['fusao', 'Família Eldrac']]
  };

  /* A carta e, ao lado dela, as relacionadas: desliza com o dedo ou pelas setas. */
  function gallery(id) {
    const related = RELATED[id];
    if (!related) return img(id, 'bigcard');
    const slides = [[id, 'Esta carta']].concat(related);
    const i = Math.min(ui.zoom.i || 0, slides.length - 1);
    return `<p class="muted swipehint">Deslize para ver as cartas relacionadas</p>
      <div class="gallery" tabindex="0" aria-label="Carta e relacionadas">${slides.map(([cid, label]) =>
        `<figure class="slide"><figcaption>${label}${label === 'Esta carta' ? '' : ': <b>' + esc(C[cid].short) + '</b>'}</figcaption>${img(cid, 'bigcard')}</figure>`).join('')}</div>
      <div class="row center pager">${btn('slide', '‹', 'data-d="-1" aria-label="Carta anterior"')}<span class="count" aria-live="polite">${i + 1} de ${slides.length}</span>${btn('slide', '›', 'data-d="1" aria-label="Próxima carta"')}</div>`;
  }

  function slideTo(delta) {
    const g = app.querySelector('.gallery');
    if (!g) return;
    const i = Math.max(0, Math.min(g.children.length - 1, Math.round(g.scrollLeft / g.clientWidth) + delta));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.scrollTo({ left: i * g.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  }

  function zoom() {
    const z = ui.zoom;
    let id = z.id, extra = '', action = '';
    if (z.uid !== undefined && state) {
      const u = E.findUnit(state, z.uid);
      if (z.from === 'board' && u) {
        id = u.id;
        extra = `<p>Agora: ataque <b>${E.power(u)}</b>, vida <b>${E.health(u)}</b>${u.barrier ? `, Barreira <b>${u.barrier}</b>` : ''}${u.lock ? `. Incapacitado: paga ${u.lock.n || u.lock.next} de mana para atacar` : ''}${u.id === 'baldric' ? `. Viu ${u.seen}/3 criaturas caírem` : ''}.</p>`;
      } else if (z.from === 'hand') {
        const card = state.players[ui.viewer].hand.find(c => c.uid === z.uid);
        if (card) {
          id = card.id;
          const check = E.canPlay(state, ui.viewer, card.uid);
          extra = check.ok ? `<p>Custo agora: <b>${E.costOf(card)}</b></p>` : `<p class="muted">${esc(check.reason)}</p>`;
          action = btn('play', `Jogar ${esc(C[card.id].short)}`, `class="main" data-uid="${card.uid}" ${check.ok && myTurn() ? '' : 'disabled'}`);
        }
      }
    }
    return overlay(`${gallery(id)}${extra}<div class="row center">${action}${btn('close', 'Fechar')}</div>`);
  }

  function rules() {
    const sec = (t, items) => `<h3>${t}</h3><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
    return overlay(`<h2>Regras</h2>
      ${sec('Partida', ['Cada jogador tem 20 Pontos de Alma. Quem chegar a 0 perde.', 'Baralho de 30 cartas, até 3 cópias, até 6 campeões. Mão inicial de 4, com uma troca.', 'A cada rodada: +1 de mana (até 9), compra de 1 carta e a ficha de ataque muda de lado.', 'Até 3 de mana não usada ficam na reserva, só para magias.', 'Mão de no máximo 9; carta extra é descartada. Precisar comprar com o baralho vazio é derrota.', 'As ações se alternam. A rodada acaba quando os dois passam seguidos.'])}
      ${sec('Combate', ['Até 5 unidades por lado. Quem tem a ficha ataca uma vez por rodada.', 'Atacante bloqueado não fere a Alma, a não ser com Atropelar. O dano nas unidades permanece.', 'Resolve da esquerda para a direita.'])}
      ${sec('Velocidades', ['Lento: fora de combate; o oponente pode responder.', 'Foco: fora de combate; resolve na hora.', 'Rápido: também em combate; pode ser respondido.', 'Instantâneo: também em combate; resolve na hora.', 'Reação: o jogo oferece quando a condição acontece.'])}
      ${sec('Palavras-chave', ['Barreira: vida extra até ser destruída; não soma, vale a maior.', 'Ataque Rápido: ao atacar, golpeia primeiro.', 'Atropelar: o dano que sobra vai para a Alma.', 'Roubo de Vida: o dano causado cura sua Alma.', 'Elusivo: só é bloqueado por Elusivo.', 'Fúria: +1/+1 com menos da metade da vida.', 'Temporal: recupera toda a vida no início da rodada.', 'Fugaz: sai da mão no fim da rodada.', 'Consumível: usado uma vez.'])}
      ${sec('Como o jogo interpreta as cartas', ['Troca Rápida vale quando um atacante vai acertar uma unidade sua. Basta Isabel estar em campo, no combate ou não.', 'Poção de Cura é usada fora de combate, sem passar a vez, em aliados ou na sua Alma (máximo 20).', 'Ava: você escolhe entre Poção ou uma Munição sorteada.', 'Munição sem tipo definido é sorteada entre as três.', 'Incapacitante acumula (+1 de mana por uso) e dura até o próximo ataque do lado da unidade.', 'Soldados de Valandur ganham +1/+1 só com um Eldrac aliado em campo (Baldric, Isabel ou Isabel e Amanda). Se perderem o bônus já feridos, podem cair.', 'Reduções de ataque e o bônus de Amalia são permanentes.', 'Baldric conta criaturas abatidas dos dois lados enquanto está em campo. Ao subir de nível, todas as cópias sobem.', 'Com um Baldric em campo, as outras cópias na mão viram Criar Munição Alquímica.', 'Com o campo cheio não dá para invocar.'])}
      ${btn('closerules', 'Fechar', 'class="main"')}`, 'solid', 'wide');
  }

  const logView = () => overlay(`<h2>Registro da partida</h2><div>${state.log.slice().reverse().map(l => `<div><span class="muted">R${l.round}</span> ${esc(l.text)}</div>`).join('')}</div>${btn('closelog', 'Fechar', 'class="main"')}`, 'solid', 'wide');

  function gameOver() {
    const title = state.winner === 'draw' ? 'Empate' : `Vitória de ${esc(state.players[state.winner].name)}`;
    return overlay(`<img class="logo" src="${IMG_LOGO}" alt="Almas Impuras"><h2>${title}</h2>
      <p>${state.players.map(p => `${esc(p.name)}: Alma ${p.alma}`).join(' · ')}</p>
      <div class="news">${state.log.slice(-8).map(l => `<div>${esc(l.text)}</div>`).join('')}</div>
      ${ui.net && ui.net.me === 1 ? '<p class="muted">Só quem criou a sala pode começar outra partida.</p>' : ''}
      <div class="row center">${ui.net && ui.net.me === 1 ? '' : btn('start', 'Jogar de novo', 'class="main"')}${btn('home', 'Início')}</div>`, 'solid');
  }

  function render() {
    const hand0 = app.querySelector('.hand');
    const scroll = hand0 ? hand0.scrollLeft : 0;
    let out = '';
    if (ui.screen === 'home') out = home();
    else if (ui.screen === 'deck') out = deckScreen();
    else if (ui.screen === 'room') out = roomScreen();
    else {
      if (ui.covered) out = cover();
      else if (state.phase === 'over') out = gameOver();
      else if (state.phase === 'mulligan') {
        out = !ui.net || E.whoActs(state) === ui.net.me ? mulligan()
          : overlay(`<img class="cardback" src="${IMG_BACK}" alt=""><h2>${esc(state.players[E.whoActs(state)].name)} está escolhendo a mão inicial</h2>${btn('home', 'Sair')}`, 'solid');
      }
      else {
        out = board();
        if (state.prompt && (!ui.net || state.prompt.player === ui.net.me)) out += prompt();
      }
      if (ui.logOpen) out += logView();
      if (ui.quit) out += overlay(`<h2>Sair da partida?</h2><p class="muted">${!ui.net ? 'Ela fica salva neste aparelho para continuar depois.' : ui.net.me === 0 ? 'Você pode voltar à sala pela tela inicial.' : `Para voltar, entre de novo com o código ${ui.net.code}.`}</p><div class="row center">${btn('home', 'Sair', 'class="main"')}${btn('stay', 'Voltar ao jogo')}</div>`);
    }
    out += netBanner();
    if (ui.soundMenu) out += overlay(`<h2>Som</h2><div class="row center">${soundToggles()}</div>${btn('soundmenu', 'Fechar', 'class="main"')}`);
    if (ui.zoom) out += zoom();
    if (ui.rules) out += rules();
    app.innerHTML = out;
    const hand1 = app.querySelector('.hand');
    if (hand1) hand1.scrollLeft = scroll;
    const g = app.querySelector('.gallery');
    if (g && ui.zoom.i) g.scrollLeft = ui.zoom.i * g.clientWidth;
    if (ui.screen === 'game' && state) window.Fx.update(state, ui.net ? ui.net.me : null);
    else window.Fx.reset();
    window.Fx.music(ui.screen === 'game' ? 'game' : 'menu');
    if (ui.error && ui.error !== lastError) window.Fx.error();
    lastError = ui.error;
  }

  /* ---------- toques ---------- */

  function tapUnit(uid) {
    const u = E.findUnit(state, uid);
    if (!u) return;
    const me = ui.viewer;
    if (!myTurn()) { ui.zoom = { id: u.id, uid, from: 'board' }; return; }
    if (ui.targeting) {
      if (ui.targeting.targets.includes(uid)) send({ type: 'play', card: ui.targeting.card, target: uid });
      return;
    }
    if (E.context(state) === 'block') {
      const lane = Object.keys(ui.blocks).find(i => ui.blocks[i] === uid);
      if (lane !== undefined) { delete ui.blocks[lane]; return; }
      if (u.owner === me) {
        const free = state.combat.lanes.map((l, i) => i).filter(i => !ui.blocks[i] && E.canBlock(state, uid, state.combat.lanes[i].a));
        if (free.length === 1) { ui.blocks[free[0]] = uid; ui.blocker = null; }
        else ui.blocker = ui.blocker === uid ? null : uid;
        return;
      }
    }
    if (u.owner === me && E.canAttack(state, me)) {
      const i = ui.attackers.indexOf(uid);
      if (i >= 0) ui.attackers.splice(i, 1); else ui.attackers.push(uid);
      return;
    }
    ui.zoom = { id: u.id, uid, from: 'board' };
  }

  const handlers = {
    start: () => {
      if (!ui.net) { startGame(); return; }
      if (ui.net.me === 0 && ui.net.status === 'on') newOnlineGame();
    },
    create: () => { ui.copied = false; openRoom(null); },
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
    soundmenu: () => { ui.soundMenu = !ui.soundMenu; },
    continue: () => {
      const saved = savedGame();
      if (!saved) return;
      state = saved.state; ui.seen = saved.seen || [0, 0];
      clearSelection(); ui.screen = 'game'; ui.viewer = E.whoActs(state); ui.covered = ui.hide;
    },
    home: () => { leaveNet(); ui.screen = 'home'; ui.quit = false; clearSelection(); },
    quit: () => { ui.quit = true; },
    stay: () => { ui.quit = false; },
    deck: d => { ui.editing = +d.p; ui.draft = Object.assign({}, ui.decks[ui.editing]); ui.screen = 'deck'; },
    more: d => { ui.draft[d.id] = (ui.draft[d.id] || 0) + 1; },
    less: d => { ui.draft[d.id] -= 1; },
    defaultdeck: () => { ui.draft = Object.assign({}, E.DEFAULT_DECK); },
    emptydeck: () => { ui.draft = {}; },
    canceldeck: () => { ui.screen = 'home'; },
    savedeck: () => { ui.decks[ui.editing] = ui.draft; store.set('decks', ui.decks); ui.screen = 'home'; },
    zoomdeck: d => { ui.zoom = { id: d.id }; },
    zoomid: d => { ui.zoom = { id: d.id }; },
    close: () => { ui.zoom = null; },
    rules: () => { ui.rules = true; },
    closerules: () => { ui.rules = false; },
    log: () => { ui.logOpen = true; },
    closelog: () => { ui.logOpen = false; },
    reveal: () => { ui.covered = false; ui.seen[ui.viewer] = state.logCount; },
    mulltoggle: d => { const u = +d.uid; ui.mull = ui.mull.includes(u) ? ui.mull.filter(x => x !== u) : ui.mull.concat(u); },
    mulligan: () => send({ type: 'mulligan', uids: ui.mull.slice() }),
    hand: d => { const c = state.players[ui.viewer].hand.find(x => x.uid === +d.uid); ui.targeting = null; ui.zoom = { id: c.id, uid: c.uid, from: 'hand' }; },
    play: d => {
      const check = E.canPlay(state, ui.viewer, +d.uid);
      if (!check.ok || !myTurn()) return;
      const card = state.players[ui.viewer].hand.find(c => c.uid === +d.uid);
      ui.zoom = null; ui.attackers = []; ui.error = '';
      if (check.targets) ui.targeting = { card: card.uid, id: card.id, targets: check.targets };
      else send({ type: 'play', card: card.uid });
    },
    unit: d => tapUnit(+d.uid),
    info: d => { const u = E.findUnit(state, +d.uid); ui.zoom = { id: u.id, uid: u.uid, from: 'board' }; },
    almatarget: () => send({ type: 'play', card: ui.targeting.card, target: 'alma' }),
    lane: d => { ui.blocks[+d.i] = ui.blocker; ui.blocker = null; },
    block: () => send({ type: 'block', blocks: Object.assign({}, ui.blocks) }),
    attack: () => send({ type: 'attack', units: ui.attackers.slice() }),
    all: () => { ui.attackers = state.players[ui.viewer].board.filter(u => !u.lock && E.power(u) > 0).map(u => u.uid); },
    ok: () => send({ type: 'ok' }),
    answer: d => send({ type: 'answer', choice: d.c }),
    cancel: () => { ui.targeting = null; }
  };

  app.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.dataset.act === 'slide') { slideTo(+el.dataset.d); return; }
    handlers[el.dataset.act](el.dataset);
    render();
  });
  app.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.id === 'code') { handlers.join(); render(); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('div[data-act]')) { ev.preventDefault(); ev.target.click(); }
  });
  app.addEventListener('scroll', ev => {
    const g = ev.target;
    if (!ui.zoom || !g.classList || !g.classList.contains('gallery') || !g.clientWidth) return;
    ui.zoom.i = Math.round(g.scrollLeft / g.clientWidth);
    app.querySelector('.pager .count').textContent = `${ui.zoom.i + 1} de ${g.children.length}`;
  }, true);
  app.addEventListener('keydown', ev => {
    if (ui.zoom && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && app.querySelector('.gallery')) { ev.preventDefault(); slideTo(ev.key === 'ArrowLeft' ? -1 : 1); }
  });
  app.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'name0' || t.id === 'name1') { ui.names[+t.id.slice(-1)] = t.value; store.set('names', ui.names); }
    if (t.id === 'code') ui.joinCode = t.value;
    if (t.id === 'hide') { ui.hide = t.checked; store.set('hide', ui.hide); }
  });

  function boot(data) {
    if (data && data.state && data.state.v === 2) { state = data.state; ui.seen = data.seen; ui.screen = 'game'; ui.viewer = E.whoActs(state) || 0; ui.covered = ui.hide && state.phase !== 'over'; }
    render();
  }
  window.claude?.hot?.snapshot?.(() => ui.screen === 'game' && !ui.net ? { state, seen: ui.seen } : {});
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
  else boot(window.claude?.hot?.data);
})();
