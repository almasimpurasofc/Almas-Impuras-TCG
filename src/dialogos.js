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
    morre_ava_I: [['a', 'Baldric... Não de novo...'], ['b', 'Ava?! Não! Acabamos de nos reencontrar!']],
    morre_ava_II: [['a', 'Acho que... não teremos mais tempo...'], ['b', 'Não, Ava! Eu não posso perder você outra vez!']],
    morre_baldric_I: [['b', 'Ava... Desculpe. Acho que não vou conseguir voltar desta vez...'], ['a', 'Baldric? Não! Você prometeu, seu idiota!']],
    morre_baldric_II: [['b', 'Ava... Eu queria ter dito...'], ['a', 'Não ouse terminar essa frase, Baldric!']],
    nivel_baldric: [['b', 'Ava... me desculpa por tudo que eu fiz.'], ['a', 'Baldric... Eu não te culpo por isso.']],
    /* durante a partida, no começo de uma rodada com os dois em campo */
    conversa_I_1: [['a', 'Ainda guarda aquela bugiganga que encontrei para você?'], ['b', 'Claro! Você disse que dava sorte!'], ['a', 'E dava?'], ['b', 'Bem... Estou aqui, não estou?']],
    conversa_I_2: [['b', 'Aposto que ainda não consegue me vencer numa corrida!'], ['a', 'Quer mesmo passar vergonha na frente de todo mundo?']],
    conversa_II_1: [['b', 'Você deveria ficar longe de mim.'], ['a', 'Passei anos sem você. Não vou começar de novo agora.']],
    conversa_II_2: [['a', 'Você não precisa carregar tudo sozinho, sabia?'], ['b', 'Alguém precisa.'], ['a', 'Então que tal deixar alguém carregar você um pouco?']]
  };

  let off = false;
  try { off = root.localStorage.getItem('almas:semfalas') === 'true'; } catch (e) { /* sem armazenamento */ }
  let mem = null, queue = [], current = null, timer = 0;

  const isBaldric = id => id === 'baldric' || id === 'baldric_up';
  const level = id => id === 'baldric_up' ? 'II' : 'I';

  function close() {
    clearTimeout(timer);
    if (current && current.el) current.el.remove();
    current = null;
  }

  function line() {
    clearTimeout(timer);
    if (!current) return;
    /* espera a animação de subida de nível ou de embaralhar terminar */
    if (document.querySelector('.levelup,.fusion,.shuffling')) { timer = setTimeout(line, 250); return; }
    const step = CONVERSAS[current.key][current.i++];
    if (!step) { close(); next(); return; }
    const [who, text] = step;
    if (!current.el) {
      const el = document.createElement('div');
      el.className = 'talk';
      el.setAttribute('role', 'status');
      el.innerHTML = '<img alt=""><div><b></b><p></p></div><button type="button" aria-label="Fechar diálogo">×</button>';
      el.addEventListener('click', ev => {
        if (ev.target.closest('button')) { close(); next(); } else line();
      });
      document.body.appendChild(el);
      current.el = el;
    }
    const el = current.el;
    el.dataset.who = who;
    el.querySelector('img').src = IMG_ART[who === 'a' ? 'ava' : current.baldric];
    el.querySelector('b').textContent = who === 'a' ? 'Ava' : 'Baldric';
    el.querySelector('p').textContent = text;
    timer = setTimeout(line, 1700 + text.length * 45);
  }

  function next() {
    if (current || !queue.length) return;
    current = Object.assign({ i: 0, el: null }, queue.shift());
    timer = setTimeout(line, 350);
  }

  /* um abate interrompe qualquer conversa que não seja sobre outro abate */
  function say(key, owner, baldric) {
    const once = key + ':' + owner;
    if (mem.said.has(once)) return false;
    mem.said.add(once);
    if (off) return false;
    const item = { key, baldric };
    if (key.startsWith('morre')) {
      queue = queue.filter(q => q.key.startsWith('morre'));
      if (current && !current.key.startsWith('morre')) close();
      queue.push(item);
    } else if (queue.length < 2) queue.push(item);
    next();
    return true;
  }

  /* chamada a cada desenho da partida, inclusive durante o combate golpe a golpe */
  function watch(state) {
    if (!state || state.phase !== 'play') { if (state && state.phase === 'mulligan') reset(); return; }
    const key = state.players.map(p => p.name).join('|');
    const units = new Map();
    state.players.forEach((p, owner) => p.board.forEach(u => units.set(u.uid, { uid: u.uid, id: u.id, owner })));
    if (!mem || mem.key !== key || state.round < mem.round || state.logCount < mem.log) {
      if (mem) reset();
      mem = { key, round: state.round, log: state.logCount, units, said: new Set() };
      return;
    }
    const old = mem.units, newRound = state.round > mem.round;
    mem.units = units; mem.round = state.round; mem.log = state.logCount;
    for (let p = 0; p < 2; p++) {
      const now = [...units.values()].filter(u => u.owner === p), was = [...old.values()].filter(u => u.owner === p);
      const ava = now.find(u => u.id === 'ava'), bal = now.find(u => isBaldric(u.id));
      const deadAva = was.find(u => u.id === 'ava' && !units.has(u.uid)), deadBal = was.find(u => isBaldric(u.id) && !units.has(u.uid));
      if (deadAva && bal) {
        const before = old.get(bal.uid) || bal;
        say('morre_ava_' + level(before.id), p, before.id);
      }
      if (deadBal && ava) say('morre_baldric_' + level(deadBal.id), p, deadBal.id);
      if (!ava || !bal) continue;
      const newAva = !old.has(ava.uid), newBal = !old.has(bal.uid);
      const leveled = !newBal && old.get(bal.uid).id === 'baldric' && bal.id === 'baldric_up';
      if (leveled) say('nivel_baldric', p, bal.id);
      else if (newAva && !newBal) say('chega_ava_' + level(bal.id), p, bal.id);
      else if (newBal && !newAva) say('chega_baldric_' + level(bal.id), p, bal.id);
      else if (newRound && !newAva && !newBal && !current && !queue.length) {
        for (const n of [1, 2]) if (say('conversa_' + level(bal.id) + '_' + n, p, bal.id)) break;
      }
    }
  }

  function reset() { queue = []; close(); mem = null; }

  function toggle() {
    off = !off;
    try { root.localStorage.setItem('almas:semfalas', off); } catch (e) { /* sem armazenamento */ }
    if (off) { queue = []; close(); }
  }

  root.Talk = { watch, reset, toggle, off: () => off, CONVERSAS };
})(typeof window !== 'undefined' ? window : globalThis);
