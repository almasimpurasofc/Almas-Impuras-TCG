/* Almas Impuras - jogadores automáticos (bots) em cinco dificuldades.
   Só decide jogadas: quem aplica é a tela (ou o simulador). Sem DOM, funciona também no Node.

   facil    : joga quase ao acaso, erra de propósito.
   mediano  : regras simples (jogar a carta mais cara, atacar com o que é seguro, bloquear quando compensa).
   dificil  : avalia cada jogada olhando a mesa depois dela e simula o combate seguinte.
   divino   : testa as jogadas com simulações até o fim da rodada, sem saber a mão do oponente (embaralha o que não vê).
   profano  : como o divino, mas enxerga a mão do oponente, pensa por mais tempo e simula duas rodadas. */
(function (root) {
  'use strict';
  const E = root.Engine || require('./engine.js');
  const C = E.CARDS;

  const LEVELS = {
    facil:   { name: 'Fácil', desc: 'Joga quase ao acaso e erra de propósito. Bom para aprender as regras e conhecer as cartas.', min: 500, budget: 0 },
    mediano: { name: 'Mediano', desc: 'Segue o básico: joga a carta mais cara que pode, ataca com o que é seguro e bloqueia quando compensa.', min: 800, budget: 0 },
    dificil: { name: 'Difícil', desc: 'Confere a mesa depois de cada jogada possível e simula o combate seguinte. Quase não desperdiça cartas.', min: 1200, budget: 700, rounds: 0, samples: 2, top: 6 },
    divino:  { name: 'Divino', desc: 'Testa muitas jogadas com simulações até o fim da rodada, tentando adivinhar a sua mão. Pensa por mais tempo e planeja ataques e bloqueios.', min: 1800, budget: 1800, rounds: 0, samples: 8, top: 12 },
    profano: { name: 'Profano', desc: 'O mais implacável: simula a fundo e enxerga a sua mão. Treino extremo, para quem já domina o jogo.', min: 2600, budget: 3200, rounds: 0, samples: 12, top: 16, peek: true }
  };

  const OPT = { atk: 'simples', order: 'custo', trade: 0 };
  const isTimur = u => u.id === 'timur' || u.id === 'timur_up';
  const unitValue = u => {
    const d = C[u.id];
    let v = E.power(u) * 1.7 + E.health(u) * 1.15 + (u.barrier || 0) * 0.9 + (u.equip || []).length * 1.4 + ((d.keywords || []).length + (u.extra || []).length) * 0.8;
    if (d.type === 'campeao') v += 3.5;
    if (u.id.endsWith('_up')) v += 4;
    if (u.stun) v *= 0.45;
    return v;
  };
  const best = (list, f) => list.slice().sort((a, b) => f(b) - f(a))[0];
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function clone(s) {
    const c = JSON.parse(JSON.stringify(s, (k, v) => (k === 'replay' || k === 'log' ? undefined : v)));
    c.replay = []; c.log = [];
    return c;
  }

  /* o que o jogador p sabe: o que não vê é embaralhado (profano enxerga a mão do oponente) */
  function determinize(s, p, peek) {
    const c = clone(s), me = c.players[p], op = c.players[1 - p];
    c.rng = (Math.random() * 4294967295) >>> 0;
    shuffle(me.deck);
    if (peek) shuffle(op.deck);
    else { const pool = shuffle(op.hand.concat(op.deck)), n = op.hand.length; op.hand = pool.slice(0, n); op.deck = pool.slice(n); }
    return c;
  }

  /* ---------- avaliação ---------- */
  function evaluate(s, p, knowHand) {
    if (s.phase === 'over') return s.winner === 'draw' ? 0 : s.winner === p ? 100000 : -100000;
    const me = s.players[p], op = s.players[1 - p];
    const soul = a => a + (a < 7 ? (7 - a) * 1.6 : 0);
    let v = (soul(me.alma) - soul(op.alma)) * 5;
    v += me.board.reduce((t, u) => t + unitValue(u), 0) - op.board.reduce((t, u) => t + unitValue(u), 0);
    v += me.hand.length * 1.3 - (knowHand ? op.hand.length * 1.3 : 4);
    for (const u of me.board) if (u.id === 'amalia') v += (u.kills || 0) * 2.2;
    if (s.attackToken === p) v += 1.5;
    if (me.deck.length <= 2) v -= 8;
    if (op.deck.length <= 2) v += 5;
    return v;
  }

  /* ---------- jogadas simples (usadas pelo mediano e dentro das simulações) ---------- */
  function basic(s, p) {
    const me = s.players[p], op = s.players[1 - p];
    if (s.prompt) {
      const pr = s.prompt;
      if (pr.type === 'ava' || pr.type === 'municao') return { type: 'answer', choice: 'mun_fogo' };
      if (pr.type === 'equip') return { type: 'answer', choice: pr.options.find(id => !me.hand.some(c => c.id === id) && !me.board.some(u => isTimur(u) && u.equip.includes(id))) || pr.options[0] };
      if (pr.type === 'target' && pr.kind === 'faelin') {
        const kill = best(pr.targets.map(uid => E.findUnit(s, uid)).filter(u => u && u.owner !== p && E.health(u) + u.barrier <= 1 && !E.hasKw(u, 'escudo_feitico')), unitValue);
        return { type: 'answer', choice: kill ? kill.uid : 'foe_alma' };
      }
      if (pr.type === 'target' && pr.kind === 'desafio') {
        const src = E.findUnit(s, pr.source), atk = src ? E.power(src) : 0, hp = src ? E.health(src) + src.barrier : 0;
        const units = pr.targets.map(uid => E.findUnit(s, uid)).filter(Boolean);
        const prey = best(units.filter(u => E.health(u) + u.barrier <= atk && E.power(u) < hp), unitValue) || best(units.filter(u => E.power(u) < hp), u => -E.health(u));
        return { type: 'answer', choice: prey ? prey.uid : 'skip' };
      }
      if (pr.type === 'target') {
        const units = pr.targets.map(uid => E.findUnit(s, uid));
        const mineT = units.filter(u => u.owner === p);
        const pickOne = pr.kind === 'filipe' ? (best(units.filter(u => u.owner !== p && E.health(u) + u.barrier <= 2), unitValue) || best(units.filter(u => u.owner !== p), unitValue) || best(units, unitValue))
          : pr.kind === 'taunt' ? best(units, u => -unitValue(u)) : mineT.length && pr.kind === 'barrier' ? best(mineT, unitValue) : best(units, unitValue);
        return { type: 'answer', choice: pickOne.uid };
      }
      return { type: 'answer', choice: 'yes' };
    }
    if (s.phase === 'mulligan') return { type: 'mulligan', uids: me.hand.filter(c => C[c.id].cost > 3).map(c => c.uid) };
    if (E.context(s) === 'block') return { type: 'block', blocks: blockPlans(s, p)[0] };
    if (s.added) return { type: 'ok' };
    const plays = [];
    for (const card of me.hand) {
      const k = E.canPlay(s, p, card.uid);
      if (!k.ok) continue;
      const pl = playFor(s, p, card, k);
      if (pl) plays.push(pl);
    }
    plays.sort((a, b) => OPT.order === 'valor' ? (cardValue(b.card) - cardValue(a.card)) : (E.costOf(b.card) - E.costOf(a.card)));
    if (plays.length) { const x = plays[0]; return Object.assign({ type: 'play', card: x.card.uid }, x.target !== undefined ? { target: x.target } : {}, x.replace ? { replace: x.replace } : {}); }
    if (E.canAttack(s, p)) {
      const u = attackers(s, p);
      if (u.length) return { type: 'attack', units: u };
    }
    return { type: 'ok' };
  }

  /* quem vale a pena mandar para o ataque */
  function attackers(s, p) {
    const me = s.players[p], op = s.players[1 - p];
    const pool = me.board.filter(x => E.power(x) > 0 && !x.lock && !x.stun);
    if (OPT.atk === 'simples') return pool.filter(x => !op.board.length || E.health(x) + x.barrier > 1 || E.power(x) >= 2 || x.id === 'sold_panko').map(x => x.uid);
    const defenders = op.board.filter(b => !b.stun);
    const lethal = pool.reduce((t, x) => t + E.power(x), 0) >= op.alma;
    return pool.filter(x => {
      if (!defenders.length || lethal) return true;
      const hp = E.health(x) + x.barrier, pw = E.power(x);
      /* seguro: nenhum defensor o derrota sem morrer, ou ele derrota qualquer defensor */
      const killers = defenders.filter(b => E.power(b) >= hp);
      if (!killers.length) return true;
      const cheap = killers.every(b => E.health(b) + b.barrier <= pw && unitValue(b) <= unitValue(x) + OPT.trade);
      return cheap || (op.alma <= pw * 2 && hp > 1);
    }).map(x => x.uid);
  }

  const cardValue = c => { const d = C[c.id]; return d.type === 'magia' ? E.costOf(c) * 0.9 : (d.power || 0) * 1.7 + (d.health || 0) * 1.15 + (d.type === 'campeao' ? 3.5 : 0) + ((d.keywords || []).length) * 0.8 + 0.01; };

  /* alvo "razoável" de uma carta, ou null se não vale jogar */
  function playFor(s, p, card, k) {
    const me = s.players[p], op = s.players[1 - p], id = card.id;
    let target, replace;
    if (k.replace) replace = best(me.board.filter(u => k.replace.includes(u.uid)), u => -unitValue(u)).uid;
    if (id === 'pocao') { if (me.alma >= 19) return null; target = 'alma'; }
    else if (id === 'espada' || id === 'escudo') {
      const t = me.board.find(u => isTimur(u) && k.targets.includes(u.uid));
      if (!t) return null;
      target = t.uid;
    } else if (id === 'ritmo') {
      if (!E.canAttack(s, p)) return null;
      const x = best(me.board.filter(u => k.targets.includes(u.uid) && !u.stun && !u.extra.includes('ataque_duplo') && E.power(u) >= 3), unitValue);
      if (!x) return null;
      target = x.uid;
    } else if (id === 'corrente') {
      if (!me.board.length || !op.board.length) return null;
      const ally = best(me.board, unitValue);
      target = [ally.uid].concat(op.board.slice().sort((a, b) => unitValue(a) - unitValue(b)).slice(0, 3).map(u => u.uid));
    } else if (id === 'escudo_roch') {
      if (!me.board.length) return null;
      target = best(me.board.filter(u => k.targets.includes(u.uid)), unitValue).uid;
    } else if (id === 'mun_fogo') {
      const foes = op.board.filter(u => k.targets.includes(u.uid) && E.health(u) + u.barrier <= 1);
      if (foes.length) target = best(foes, unitValue).uid;
      else if (op.alma <= 3 && k.targets.includes('foe_alma')) target = 'foe_alma';
      else return null;
    } else if (k.targets) {
      const foes = op.board.filter(u => k.targets.includes(u.uid)).filter(u => E.power(u) > 0);
      if (!foes.length) return null;
      target = best(foes, unitValue).uid;
    }
    return { card, target, replace };
  }

  /* planos de bloqueio: do mais cauteloso ao mais agressivo; o primeiro é o "padrão" */
  function blockPlans(s, p) {
    const me = s.players[p], forced = E.forcedBlocks(s), lanes = s.combat.lanes;
    const free = me.board.filter(b => !b.stun && !Object.values(forced).includes(b.uid));
    const plans = [];
    const incoming = lanes.reduce((t, l) => t + E.power(E.findUnit(s, l.a)), 0);
    /* padrão: bloqueia quando sobrevive, quando troca bem ou quando a Alma está em risco */
    const make = mode => {
      const blocks = Object.assign({}, forced), pool = free.slice();
      let left = incoming;
      const order = lanes.map((l, i) => i).sort((a, b) => E.power(E.findUnit(s, lanes[b].a)) - E.power(E.findUnit(s, lanes[a].a)));
      for (const i of order) {
        if (blocks[i]) continue;
        const x = E.findUnit(s, lanes[i].a), ap = E.power(x);
        if (!ap && mode !== 'tudo') continue;
        const can = pool.filter(b => E.canBlock(s, b.uid, x.uid));
        let c = can.filter(b => E.health(b) + b.barrier > ap && E.power(b) >= E.health(x) + x.barrier);
        if (mode !== 'seguro' && !c.length) c = can.filter(b => E.power(b) >= E.health(x) + x.barrier && unitValue(b) <= unitValue(x) + 1);
        if (mode !== 'seguro' && !c.length) c = can.filter(b => E.health(b) + b.barrier > ap);
        if (mode === 'tudo' && !c.length) c = can.slice();
        if (!c.length && left >= me.alma) c = can.slice();
        if (c.length) { const pick = best(c, b => -unitValue(b)); blocks[i] = pick.uid; pool.splice(pool.indexOf(pick), 1); left -= ap; }
      }
      return blocks;
    };
    for (const mode of ['padrao', 'seguro', 'tudo']) plans.push(make(mode));
    plans.push(Object.assign({}, forced));
    const seen = new Set();
    return plans.filter(b => { const k = JSON.stringify(b); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  /* ---------- todas as jogadas que valem ser testadas ---------- */
  function candidates(s, p, lv) {
    const me = s.players[p], op = s.players[1 - p], out = [];
    if (s.prompt) {
      const pr = s.prompt;
      if (pr.type === 'ava' || pr.type === 'municao') return E.MUNITIONS.map(choice => ({ type: 'answer', choice }));
      if (pr.type === 'equip') return pr.options.map(choice => ({ type: 'answer', choice }));
      if (pr.type === 'target') return pr.targets.map(choice => ({ type: 'answer', choice })).concat(pr.optional ? [{ type: 'answer', choice: 'skip' }] : []);
      return [{ type: 'answer', choice: 'yes' }, { type: 'answer', choice: 'no' }];
    }
    if (E.context(s) === 'block') return blockPlans(s, p).map(blocks => ({ type: 'block', blocks }));
    if (s.added) return [{ type: 'ok' }];
    const seen = new Set();
    for (const card of me.hand) {
      const k = E.canPlay(s, p, card.uid);
      if (!k.ok) continue;
      const id = card.id;
      if (id === 'pocao' && me.alma >= 20) continue;
      const reps = k.replace ? k.replace.map(uid => E.findUnit(s, uid)).sort((a, b) => unitValue(a) - unitValue(b)).slice(0, 2).map(u => u.uid) : [undefined];
      let targets;
      if (id === 'pocao') targets = ['alma'];
      else if (id === 'corrente') {
        if (!me.board.length || !op.board.length) continue;
        const ally = best(me.board, unitValue), foes = op.board.slice().sort((a, b) => unitValue(b) - unitValue(a));
        targets = [[ally.uid].concat(foes.slice(0, 3).map(u => u.uid)), [ally.uid].concat(foes.slice(-3).map(u => u.uid))];
      } else if (k.targets) targets = k.targets.slice(0, 12);
      else targets = [undefined];
      for (const target of targets) for (const replace of reps) {
        const key = id + '|' + JSON.stringify(target) + '|' + replace;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(Object.assign({ type: 'play', card: card.uid }, target !== undefined ? { target } : {}, replace !== undefined ? { replace } : {}));
      }
    }
    if (E.canAttack(s, p)) {
      const pool = me.board.filter(x => E.power(x) > 0 && !x.lock && !x.stun);
      const n = pool.length, masks = [];
      for (let m = 1; m < (1 << n); m++) masks.push(m);
      masks.sort((a, b) => bits(b) - bits(a));
      const picked = masks.length > 12 ? masks.slice(0, 1).concat(masks.slice(1).filter((m, i) => i % Math.ceil(masks.length / 11) === 0)) : masks;
      for (const m of picked) out.push({ type: 'attack', units: pool.filter((u, i) => m & (1 << i)).map(u => u.uid) });
    }
    out.push({ type: 'ok' });
    return out;
  }
  const bits = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };

  /* ---------- simulação ---------- */
  function step(c, p, policy) {
    const who = E.whoActs(c);
    if (who === null || who === undefined) return false;
    const a = policy(c, who);
    a.player = who;
    return E.apply(c, a).ok;
  }

  /* joga os dois lados com as regras simples até o fim da rodada (ou de mais rodadas) */
  function rollout(c, rounds) {
    const stop = c.round + 1 + (rounds || 0);
    for (let i = 0; i < 90 && c.phase === 'play' && c.round < stop; i++) {
      const who = E.whoActs(c);
      if (who === null || who === undefined) break;
      const a = basic(c, who);
      a.player = who;
      if (!E.apply(c, a).ok) break;
    }
    return c;
  }

  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  /* escolhe a jogada (gerador: devolve o controle de vez em quando para a tela não travar) */
  function* think(s, p, level) {
    const lv = LEVELS[level] || LEVELS.mediano;
    if (s.phase === 'mulligan') return mulligan(s, p, level);
    const cands = candidates(s, p, lv);
    if (!cands.length) return { type: 'ok' };
    if (cands.length === 1) return cands[0];

    if (level === 'facil') {
      /* erra de propósito: ignora a lógica boa e escolhe quase ao acaso */
      if (s.prompt || E.context(s) === 'block') return cands[rnd(cands.length)];
      if (Math.random() < 0.3) return { type: 'ok' };
      const plays = cands.filter(a => a.type === 'play'), attacks = cands.filter(a => a.type === 'attack');
      const pool = plays.concat(attacks.length && Math.random() < 0.5 ? [attacks[rnd(attacks.length)]] : []);
      return pool.length ? pool[rnd(pool.length)] : { type: 'ok' };
    }
    if (level === 'mediano') return basic(s, p);

    const t0 = now(), peek = !!lv.peek;
    /* primeira passada barata: nota a mesa logo depois de cada jogada */
    const scored = [];
    for (const a of cands) {
      const c = clone(s);
      a.player = p;
      if (!E.apply(c, a).ok) continue;
      delete a.player;
      scored.push({ a, quick: evaluate(c, p, peek) });
    }
    if (!scored.length) return { type: 'ok' };
    scored.sort((x, y) => y.quick - x.quick);
    /* jogar cartas é nota imediata; ataques e passar só se medem simulando, então entram sempre */
    const top = scored.filter(x => x.a.type === 'play').slice(0, lv.top).concat(scored.filter(x => x.a.type !== 'play'));
    /* a jogada "padrão" das regras simples sempre entra na disputa */
    const std = basic(s, p), stdKey = JSON.stringify(std);
    if (!top.some(x => JSON.stringify(x.a) === stdKey)) { const f = scored.find(x => JSON.stringify(x.a) === stdKey); if (f) top.push(f); }

    /* as mesmas "versões possíveis do que não vejo" valem para todas as jogadas: compara maçã com maçã */
    const worlds = [];
    for (let k = 0; k < lv.samples; k++) worlds.push(determinize(s, p, peek));
    for (const x of top) { x.sum = 0; x.n = 0; }
    for (let k = 0; k < worlds.length; k++) {
      for (const x of top) {
        const c = clone(worlds[k]);
        x.a.player = p;
        const ok = E.apply(c, x.a).ok;
        delete x.a.player;
        if (!ok) continue;
        rollout(c, lv.rounds);
        x.sum += evaluate(c, p, peek); x.n++;
      }
      yield;
      if (k >= 1 && now() - t0 > lv.budget) break;
    }
    for (const x of top) if (x.n) x.deep = x.sum / x.n;
    const done = top.filter(x => x.deep !== undefined);
    if (!done.length) return top[0].a;
    /* peso maior para a simulação; a nota imediata desempata */
    const win = best(done, x => x.deep + x.quick * 0.15);
    return win.a;
  }

  function mulligan(s, p, level) {
    const hand = s.players[p].hand;
    if (level === 'facil') return { type: 'mulligan', uids: hand.filter(() => Math.random() < 0.4).map(c => c.uid) };
    const cheap = hand.filter(c => C[c.id].cost <= 3).length;
    const keepLimit = level === 'mediano' ? 3 : 4;
    const uids = hand.filter(c => {
      const d = C[c.id];
      if (d.cost <= 2) return false;
      if (d.type === 'campeao' && d.cost <= 4) return false;
      if (d.cost >= 6) return true;
      return d.cost > keepLimit - (cheap >= 2 ? 0 : 1) + (level === 'mediano' ? 0 : 0);
    }).map(c => c.uid);
    return { type: 'mulligan', uids };
  }

  /* roda o gerador até o fim (Node, testes) */
  function chooseSync(s, p, level) {
    const g = think(s, p, level);
    let r;
    do { r = g.next(); } while (!r.done);
    return r.value;
  }

  const api = { OPT, LEVELS, think, chooseSync, basic, evaluate, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Bot = api;
})(typeof window !== 'undefined' ? window : globalThis);
