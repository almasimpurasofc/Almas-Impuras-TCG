/* Falas entre personagens. Só enfeite: observa o campo e não influencia as regras.
   Para acrescentar um par, incluir as conversas em CONVERSAS e os gatilhos em watch(). */
(function (root) {
  'use strict';

  /* a = Ava, b = Baldric. I = antes de subir de nível, II = depois. */
  const CONVERSAS = {
    chega_ava_I: [['a', 'Baldric! Nossa, quanto tempo! Você continua com a mesma cara de encrenca.'], ['b', 'Ava?! Pelos céus... Você continua viva!'], ['a', 'Que jeito horrível de cumprimentar alguém!']],
    chega_ava_II: [['a', 'Baldric... Você está tão diferente.'], ['b', 'Eu sinto muito, Ava. Por tudo.'], ['a', 'Ei... Olhe para mim. Você não precisa se desculpar por estar aqui.']],
    chega_baldric_I: [['b', 'Espera... Ava? É você mesmo?!'], ['a', 'Quem mais seria, seu cabeça de vento?'], ['b', 'Hah! Senti falta disso.']],
    chega_baldric_II: [['b', 'Desta vez, não vou deixar nada acontecer com você.'], ['a', 'Baldric, eu sei me cuidar!'], ['b', 'Eu sei. Só... deixe-me tentar mesmo assim.']],
    morre_ava_I: [['b', 'Eu... Falhei de novo...'], ['a', 'A culpa não é sua...']],
    morre_ava_II: [['a', 'Acho que... não teremos mais tempo...'], ['b', 'Não, Ava! Eu não posso perder você outra vez!']],
    morre_baldric_I: [['b', 'Ava... Desculpe. Acho que não vou conseguir voltar desta vez...'], ['a', 'Baldric? Não! Você prometeu, seu idiota!']],
    morre_baldric_II: [['b', 'Ava... Eu queria ter dito...'], ['a', 'Não ouse terminar essa frase, Baldric!']],
    nivel_baldric: [['b', 'Ava... me desculpa por tudo que eu fiz.'], ['a', 'Baldric... Eu não te culpo por isso.']],
    /* soldados, comandantes e generais */
    crimson_chega: [['s', 'Protegeremos nosso reino com nossa vida!']],
    crimson_amalia: [['s', 'Fique atrás de nós, Vossa Alteza.']],
    morre_crimson: [['s', 'Nosso escudo... Seguirá de pé...']],
    valandur_chega: [['s', 'Vamos orgulhar Valandur!']],
    valandur_eldrac: [['s', 'Vamos os defender com nossas vidas!']],
    gorrion_chega: [['g', 'Vamos homens! Não se amedrontem!']],
    gorrion_efeito: [['g', 'Vamos homens! Não se amedrontem!'], ['s', 'Seguiremos ao seu lado comandante!']],
    gorrion_resposta: [['s', 'Vamos orgulhar Valandur!'], ['g', 'Homens, avante!']],
    morre_gorrion: [['g', 'Cairei com honra...']],
    panko_chega: [['s', 'Vamos derrubar um deles antes de cair!']],
    panko_general: [['s', 'General, qual o próximo passo?']],
    panko_timur: [['s', 'Comandante, seguiremos pela honra da espada e escudo.']],
    filipe_lobo: [['f', 'Obrigado pela ajuda amigão.']],
    amalia_resiliencia: [['m', 'Eu ainda não provei do que eu sou capaz.']],
    /* durante a partida, no começo de uma rodada com os dois em campo */
    conversa_I_1: [['a', 'Ainda guarda aquela bugiganga que encontrei para você?'], ['b', 'Claro! Você disse que dava sorte!'], ['a', 'E dava?'], ['b', 'Bem... Estou aqui, não estou?']],
    conversa_I_2: [['b', 'Aposto que ainda não consegue me vencer numa corrida!'], ['a', 'Quer mesmo passar vergonha na frente de todo mundo?']],
    conversa_II_1: [['b', 'Você deveria ficar longe de mim.'], ['a', 'Passei anos sem você. Não vou começar de novo agora.']],
    conversa_II_2: [['a', 'Você não precisa carregar tudo sozinho, sabia?'], ['b', 'Alguém precisa.'], ['a', 'Então que tal deixar alguém carregar você um pouco?']]
  };

  let off = false;
  try { off = root.localStorage.getItem('almas:semfalas') === 'true'; } catch (e) { /* sem armazenamento */ }
  let mem = null, queue = [], current = null, timer = 0, follow = 0, typing = 0, typed = null;
  /* onde cada carta apareceu por último, para quem fala depois de abatido */
  const places = new Map();

  const isBaldric = id => id === 'baldric' || id === 'baldric_up';
  const level = id => id === 'baldric_up' ? 'II' : 'I';

  /* quem fala ao ser abatido: a carta fica na mesa até a conversa acabar (Fx.table espera esta promessa) */
  const dying = new Map();
  function release(item) {
    if (!item || item.dead == null) return;
    const d = dying.get(item.dead);
    if (d) { dying.delete(item.dead); d.done(); }
  }
  function close() {
    release(current);
    clearTimeout(timer);
    clearInterval(follow);
    clearInterval(typing);
    typing = 0;
    if (current && current.el) current.el.remove();
    current = null;
  }

  /* balão pequeno logo acima da carta de quem fala (abaixo, se não couber em cima) */
  function anchor() {
    if (!current || !current.el) return;
    const el = current.el, uid = current.uids[el.dataset.who];
    const card = document.querySelector('.mesa .unit[data-uid="' + uid + '"]');
    if (card) places.set(uid, card.getBoundingClientRect());
    const r = places.get(uid);
    /* carta de dialogo coberta por outra tela: espera */
    el.style.visibility = document.querySelector('.mesa') && !document.querySelector('.overlay,.chat') ? '' : 'hidden';
    if (!r) return;
    const w = el.offsetWidth, h = el.offsetHeight, mid = r.left + r.width / 2;
    const left = Math.max(6, Math.min(root.innerWidth - w - 6, mid - w / 2));
    const below = r.top - h - 10 < 4;
    el.classList.toggle('abaixo', below);
    el.style.left = left + 'px';
    el.style.top = (below ? r.top + r.height + 10 : r.top - h - 10) + 'px';
    el.style.setProperty('--seta', Math.max(12, Math.min(w - 12, mid - left)) + 'px');
  }

  /* as letras aparecem uma a uma, surgindo suavemente; o texto inteiro já ocupa o lugar (o balão não pula) */
  function typeOut(p, words) {
    clearInterval(typing);
    const text = words.join(' ');
    p.textContent = '';
    const chars = Array.from(text).map(ch => { const s = document.createElement('span'); s.className = 'letra'; s.textContent = ch; p.appendChild(s); return s; });
    typed = { p, words, show: () => chars.forEach(s => s.classList.add('on')) };
    let n = 0;
    typing = setInterval(() => {
      /* espaços passam junto com a letra seguinte */
      while (n < chars.length && chars[n].textContent === ' ') chars[n++].classList.add('on');
      if (n < chars.length) chars[n++].classList.add('on');
      if (n >= chars.length) { clearInterval(typing); typing = 0; }
    }, 32);
  }
  function finishTyping() {
    clearInterval(typing);
    typing = 0;
    if (typed) typed.show(typed.words.length);
    anchor();
  }

  function line() {
    clearTimeout(timer);
    if (!current) return;
    /* espera a animação de subida de nível ou de embaralhar terminar */
    if (document.querySelector('.levelup,.fusion,.shuffling,.dado')) { timer = setTimeout(line, 250); return; }
    const step = CONVERSAS[current.key][current.i++];
    if (!step) { close(); next(); return; }
    const [who, text] = step;
    if (!current.el) {
      const el = document.createElement('div');
      el.className = 'talk';
      el.setAttribute('role', 'status');
      el.innerHTML = '<b></b><p></p><button type="button" aria-label="Fechar diálogo">×</button>';
      el.addEventListener('click', ev => {
        if (ev.target.closest('button')) { close(); next(); }
        else if (typing) finishTyping();
        else line();
      });
      document.body.appendChild(el);
      current.el = el;
      /* a carta se mexe quando a mesa muda: o balão acompanha */
      follow = setInterval(anchor, 150);
    }
    const el = current.el;
    el.dataset.who = who;
    el.querySelector('b').textContent = (current.names && current.names[who]) || (who === 'a' ? 'Ava' : 'Baldric');
    const words = text.split(' ');
    typeOut(el.querySelector('p'), words);
    anchor();
    timer = setTimeout(line, 1700 + text.length * 32 + text.length * 40);
  }

  function next() {
    if (current || !queue.length) return;
    current = Object.assign({ i: 0, el: null }, queue.shift());
    timer = setTimeout(line, 350);
  }

  /* um abate interrompe qualquer conversa que não seja sobre outro abate */
  function say(key, owner, baldric, uids, extra) {
    const once = (extra && extra.once || key) + ':' + owner;
    if (mem.said.has(once)) return false;
    mem.said.add(once);
    if (off) return false;
    const item = { key, baldric, uids, names: extra && extra.names };
    if (key.startsWith('morre')) {
      /* a carta abatida é a que fala na conversa sobre a própria morte */
      item.dead = extra && extra.dead != null ? extra.dead : null;
      if (item.dead != null && !dying.has(item.dead)) {
        let done; const promise = new Promise(r => { done = r; });
        /* nunca segura a carta mais que 14 s */
        const t = setTimeout(() => { dying.delete(item.dead); done(); }, 14000);
        dying.set(item.dead, { promise, done: () => { clearTimeout(t); done(); } });
      }
      queue.filter(q => !q.key.startsWith('morre')).forEach(release);
      queue = queue.filter(q => q.key.startsWith('morre'));
      if (current && !current.key.startsWith('morre')) close();
      queue.push(item);
    } else if (queue.length < 2) queue.push(item);
    next();
    return true;
  }

  /* chamada a cada desenho da partida, inclusive durante o combate golpe a golpe */
  function watch(state) {
    try { watchNow(state); } catch (e) { /* diálogos são só enfeite: nunca travam a partida */ }
  }
  function watchNow(state) {
    if (!state || state.phase !== 'play') { if (state && state.phase === 'mulligan') reset(); return; }
    const key = state.players.map(p => p.name).join('|');
    const units = new Map();
    state.players.forEach((p, owner) => p.board.forEach(u => units.set(u.uid, { uid: u.uid, id: u.id, owner })));
    if (!mem || mem.key !== key || state.round < mem.round || state.logCount < mem.log) {
      if (mem) reset();
      mem = { key, round: state.round, log: state.logCount, units, said: new Set() };
      return;
    }
    document.querySelectorAll('.mesa .unit[data-uid]').forEach(el => places.set(+el.dataset.uid, el.getBoundingClientRect()));
    const old = mem.units, newRound = state.round > mem.round;
    mem.units = units; mem.round = state.round; mem.log = state.logCount;
    groups(state, old, units, newRound);
    for (let p = 0; p < 2; p++) {
      const now = [...units.values()].filter(u => u.owner === p), was = [...old.values()].filter(u => u.owner === p);
      const ava = now.find(u => u.id === 'ava'), bal = now.find(u => isBaldric(u.id));
      const deadAva = was.find(u => u.id === 'ava' && !units.has(u.uid)), deadBal = was.find(u => isBaldric(u.id) && !units.has(u.uid));
      if (deadAva && bal) {
        const before = old.get(bal.uid) || bal;
        say('morre_ava_' + level(before.id), p, before.id, { a: deadAva.uid, b: bal.uid }, { dead: deadAva.uid });
      }
      if (deadBal && ava) say('morre_baldric_' + level(deadBal.id), p, deadBal.id, { a: ava.uid, b: deadBal.uid }, { dead: deadBal.uid });
      if (!ava || !bal) continue;
      const uids = { a: ava.uid, b: bal.uid };
      const newAva = !old.has(ava.uid), newBal = !old.has(bal.uid);
      const leveled = !newBal && old.get(bal.uid).id === 'baldric' && bal.id === 'baldric_up';
      if (leveled) say('nivel_baldric', p, bal.id, uids);
      else if (newAva && !newBal) say('chega_ava_' + level(bal.id), p, bal.id, uids);
      else if (newBal && !newAva) say('chega_baldric_' + level(bal.id), p, bal.id, uids);
      else if (newRound && !newAva && !newBal && !current && !queue.length) {
        for (const n of [1, 2]) if (say('conversa_' + level(bal.id) + '_' + n, p, bal.id, uids)) break;
      }
    }
  }

  /* falas de uma só carta ou de um grupo (soldados, Gorrion, Filipe...). Só enfeite, uma vez por rodada. */
  const CS = () => (root.Engine && root.Engine.CARDS) || {};
  const nm = id => (CS()[id] || {}).short || id;
  function groups(state, old, units, newRound) {
    for (let p = 0; p < 2; p++) {
      const now = [...units.values()].filter(u => u.owner === p), was = [...old.values()].filter(u => u.owner === p);
      const fresh = now.filter(u => !old.has(u.uid)), has = ids => now.filter(u => ids.includes(u.id)), r = state.round;
      const one = (key, once, who, names, dead) => say(key, p, null, who, { once: once + ':r' + r, names, dead });
      const sc = has(['sold_crimson']), sv = has(['sold_valandur']), sp = has(['sold_panko']), gor = has(['gorrion'])[0];
      const freshOf = ids => fresh.filter(u => ids.includes(u.id));
      const ams = has(['amalia', 'amalia_up']);
      if (freshOf(['sold_crimson']).length) one('crimson_chega', 'cc', { s: freshOf(['sold_crimson'])[0].uid }, { s: nm('sold_crimson') });
      else if (sc.length && ams.length && (freshOf(['amalia', 'amalia_up']).length || newRound || !mem.seenAm)) { mem.seenAm = true; one('crimson_amalia', 'ca', { s: sc[0].uid }, { s: nm('sold_crimson') }); }
      const deadC = was.find(u => u.id === 'sold_crimson' && !units.has(u.uid));
      if (deadC) one('morre_crimson', 'mc', { s: deadC.uid }, { s: nm('sold_crimson') }, deadC.uid);
      const freshSv = freshOf(['sold_valandur']), freshG = freshOf(['gorrion']);
      if (gor && freshG.length && sv.length) one('gorrion_efeito', 'ge', { g: gor.uid, s: sv[0].uid }, { g: nm('gorrion'), s: nm('sold_valandur') });
      else if (freshG.length) one('gorrion_chega', 'gc', { g: gor.uid }, { g: nm('gorrion') });
      else if (freshSv.length && gor) one('gorrion_resposta', 'gr', { g: gor.uid, s: freshSv[0].uid }, { g: nm('gorrion'), s: nm('sold_valandur') });
      else if (freshSv.length) one('valandur_chega', 'vc', { s: freshSv[0].uid }, { s: nm('sold_valandur') });
      else if (sv.length && has(['baldric', 'baldric_up', 'isabel', 'fusao']).length && (freshOf(['baldric', 'baldric_up', 'isabel', 'fusao']).length || newRound)) one('valandur_eldrac', 've', { s: sv[0].uid }, { s: nm('sold_valandur') });
      const deadG = was.find(u => u.id === 'gorrion' && !units.has(u.uid));
      if (deadG) one('morre_gorrion', 'mg', { g: deadG.uid }, { g: nm('gorrion') }, deadG.uid);
      const generals = ['filipe', 'frederick', 'luxan', 'carlos'];
      if (freshOf(['sold_panko']).length) one('panko_chega', 'pc', { s: freshOf(['sold_panko'])[0].uid }, { s: nm('sold_panko') });
      else if (sp.length && has(['timur', 'timur_up']).length && (freshOf(['timur', 'timur_up']).length || newRound)) one('panko_timur', 'pt', { s: sp[0].uid }, { s: nm('sold_panko') });
      else if (sp.length && has(generals).length && (freshOf(generals).length || newRound)) one('panko_general', 'pg', { s: sp[0].uid }, { s: nm('sold_panko') });
      const fil = has(['filipe'])[0];
      if (fil && freshOf(['lobo']).length) one('filipe_lobo', 'fl', { f: fil.uid }, { f: nm('filipe') });
    }
  }

  /* chamada pela tela quando Resiliência salva a Amalia */
  function speak(key, uid, who, name) {
    if (off || !mem) return;
    const item = { key, baldric: null, uids: { [who]: uid }, names: { [who]: name } };
    if (queue.length < 2) queue.push(item);
    next();
  }

  function reset() { queue.forEach(release); queue = []; close(); mem = null; places.clear(); [...dying.values()].forEach(d => d.done()); dying.clear(); }

  function toggle() {
    off = !off;
    try { root.localStorage.setItem('almas:prefsAt', String(Date.now())), localStorage.setItem('almas:semfalas', off); } catch (e) { /* sem armazenamento */ }
    if (off) { queue = []; close(); }
  }

  root.Talk = { watch, speak, reset, toggle, off: () => off, CONVERSAS, dying: uid => (dying.get(uid) || {}).promise || null };
})(typeof window !== 'undefined' ? window : globalThis);
