/* Almas Impuras - jogadores automáticos (bots) em seis dificuldades (Comum, Incomum, Sagrado, Lendário, Divino, Profano).
   Só decide jogadas: quem aplica é a tela (ou o simulador). Sem DOM, funciona também no Node e em Web Workers.

   Comum    : joga quase ao acaso, erra de propósito.
   Incomum  : regras simples (basic): joga a carta de mais valor, ataca com o que é seguro, bloqueia quando compensa.
   Sagrado  : testa as melhores jogadas simulando até o fim da rodada em vários futuros sorteados.
   Lendário, Divino, Profano: árvore MCTS com informação oculta (mcts), com mais tempo a cada nível; o Profano
              enxerga a mão do oponente.
   A nota de cada mesa vem da avaliação aprendida (learned: regressão logística sobre feats, ajustada com
   milhares de partidas por aprende.js). Na tela, os níveis com busca pensam em Web Workers (botPool em src/ui.js):
   cada worker monta a sua árvore e as raízes são somadas (merge). */
(function (root) {
  'use strict';
  const E = root.Engine || require('./engine.js');
  const C = E.CARDS;

  /* policy: como o bot imagina o resto da rodada nas simulações (basic = regras simples; smart = testa cada carta
     na mesa e fica com a melhor, que é como ele "lê" o que a carta faz) */
  const LEVELS = {
    comum:    { name: 'Comum', desc: 'Iniciante: joga quase ao acaso e erra de propósito. Bom para aprender as regras.', min: 500, budget: 0 },
    incomum:  { name: 'Incomum', desc: 'Aprendiz: segue o básico, joga a carta mais cara e ataca quando parece seguro.', min: 800, budget: 0 },
    sagrado:  { name: 'Sagrado', desc: 'Veterano: testa as melhores jogadas em vários futuros possíveis antes de decidir e quase não desperdiça cartas.', min: 1100, budget: 900, rounds: 0, samples: 8, top: 6 },
    lendario: { name: 'Lendário', desc: 'Estrategista: avalia a mesa com o que aprendeu em milhares de partidas, compara grupos de ataque e bloqueios e monta combos.', min: 1500, budget: 2000, rounds: 0, samples: 8, top: 12, mcts: true },
    divino:   { name: 'Divino', desc: 'Mestre: imagina as respostas dos dois lados em dezenas de milhares de futuros possíveis antes de cada jogada e pune cada erro.', min: 1900, budget: 3500, rounds: 0, samples: 14, top: 16, mcts: true },
    profano:  { name: 'Profano', desc: 'Implacável: enxerga a sua mão e pensa mais fundo que qualquer outro. Só para quem domina o jogo.', min: 2300, budget: 4500, rounds: 0, samples: 18, top: 20, peek: true, mcts: true }
  };
  if (typeof process !== 'undefined' && process.env && process.env.LV) for (const [k, v] of Object.entries(JSON.parse(process.env.LV))) Object.assign(LEVELS[k], v);
  /* nomes antigos (guardados nas configurações de quem já jogava) */
  const ALIAS = { facil: 'comum', mediano: 'incomum', dificil: 'sagrado' };
  const levelKey = k => LEVELS[k] ? k : ALIAS[k] || 'incomum';

  const OPT = { atk: 'simples', order: 'valor', trade: 0, block: 'padrao' };
  const F = Object.assign({ roll: 'rodada', learned: 12, ev3: 0, uv2: 1, ev2: 1, halving: 1, settle: 1, moreBlocks: 1, atkSets: 1, bestBlock: 0, mcts: 1 }, typeof process !== 'undefined' && process.env && process.env.BOTF ? JSON.parse(process.env.BOTF) : {});
  /* pesos da avaliação (ajustados por partidas bot contra bot: node treino.js) */
  const W = Object.assign({ pw: 1.12, hp: 1.1, par: 0.35, champ: 3.5, up: 2.8, soul: 3.5, low: 1.6, hand: 1.1, foeHand: 1.95, lethal: 5, token: 1.05, lvl: 3, kw: 1, res: 0.5, prog: 2 },
    typeof process !== 'undefined' && process.env && process.env.BOTW ? JSON.parse(process.env.BOTW) : {});
  const isTimur = u => u.id === 'timur' || u.id === 'timur_up';
  /* o peso de cada palavra-chave: o bot lê as da carta e as ganhas por efeito */
  const KW_VAL = { elusivo: 1.7, atropelar: 0.9, ataque_rapido: 1.2, ataque_duplo: 2, oculto: 0.8, desafiador: 1.1, escudo_feitico: 1.3, furia: 0.9, temporal: 1.1, roubo_de_vida: 1.3 };
  const unitValue = u => {
    const d = C[u.id], pw = E.power(u), hp = E.health(u);
    if (!F.uv2) { let w = pw * 1.7 + hp * 1.15 + (u.barrier || 0) * 0.9 + (u.equip || []).length * 1.4 + ((d.keywords || []).length + (u.extra || []).length) * 0.8; if (d.type === 'campeao') w += 3.5; if (u.id.endsWith('_up')) w += 4; if (u.stun) w *= 0.45; return w; }
    let v = pw * W.pw + hp * W.hp + Math.min(pw, hp) * W.par + (u.barrier || 0) * 0.9 + (u.equip || []).length * 1.4;
    for (const k of (d.keywords || []).concat(u.extra || [])) v += W.kw * (KW_VAL[k] || 0.7) * (k === 'ataque_duplo' || k === 'atropelar' || k === 'roubo_de_vida' ? Math.max(0.5, pw / 2) : 1);
    if (u.shieldGone) v -= KW_VAL.escudo_feitico;
    if (d.type === 'campeao') v += W.champ;
    if (u.id.endsWith('_up')) v += W.up;
    if (u.tf) v += 2;
    if (u.stun) v *= 0.45;
    return v;
  };
  const best = (list, f) => list.slice().sort((a, b) => f(b) - f(a))[0];
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* cópia profunda rápida (sem passar por JSON); a cópia é "de simulação": o motor não grava registro,
     histórico nem o roteiro das animações nela */
  function deep(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) { const n = v.length, o = new Array(n); for (let i = 0; i < n; i++) o[i] = deep(v[i]); return o; }
    const o = {};
    for (const k in v) { const x = v[k]; if (x !== undefined) o[k] = deep(x); }
    return o;
  }
  function clone(s) {
    const c = {};
    for (const k in s) if (k !== 'replay' && k !== 'log' && k !== 'hist' && k !== 'toDeck' && s[k] !== undefined) c[k] = deep(s[k]);
    c.replay = []; c.log = []; c.hist = []; c.toDeck = []; c.sim = true;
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
    if (F.learned) return learned(s, p) * F.learned;
    const me = s.players[p], op = s.players[1 - p];
    const soul = a => a + (a < 7 ? (7 - a) * W.low : 0);
    let v = (soul(me.alma) - soul(op.alma)) * W.soul;
    v += me.board.reduce((t, u) => t + unitValue(u), 0) - op.board.reduce((t, u) => t + unitValue(u), 0);
    if (!F.ev2) { v += me.hand.length * 1.3 - (knowHand ? op.hand.length * 1.3 : 4); for (const u of me.board) if (u.id === 'amalia') v += (u.kills || 0) * 2.2; if (s.attackToken === p) v += 1.5; if (me.deck.length <= 2) v -= 8; if (op.deck.length <= 2) v += 5; return v; }
    /* mão: quantidade e qualidade (o que o bot sabe da do oponente) */
    const handV = h => h.reduce((t, c) => t + 1 + Math.min(cardValue(c), 9) * 0.12, 0);
    v += handV(me.hand) * W.hand - (knowHand ? handV(op.hand) * W.hand : Math.min(op.hand.length, 6) * W.foeHand);
    /* ameaça de vitória: força em campo contra a Alma do outro */
    const force = F.ev3 ? through : pl => pl.board.filter(u => !u.stun).reduce((t, u) => t + E.power(u), 0);
    const mine = force(me, op), theirs = force(op, me);
    if (mine >= op.alma) v += W.lethal + (s.attackToken === p ? 6 : 0);
    else v += Math.max(0, mine - op.alma / 2) * 0.4;
    if (theirs >= me.alma) v -= W.lethal + (s.attackToken === 1 - p ? 6 : 0);
    v += ((me.leveled || []).length - (op.leveled || []).length) * W.lvl;
    for (const u of me.board) if (u.id === 'amalia') v += (u.kills || 0) * 2.2;
    if (F.ev3) v += progress(me) - progress(op) + ((me.noReserve ? 0 : me.spellMana || 0) - (op.noReserve ? 0 : op.spellMana || 0)) * W.res;
    if (s.attackToken === p) v += W.token;
    if (me.deck.length <= 2) v -= 8;
    if (op.deck.length <= 2) v += 5;
    return v;
  }

  /* dano que passa se atacar com tudo: o oponente bloqueia os mais fortes (um bloqueador por atacante; Elusivo só
     por Elusivo) e o Atropelar ainda passa o excesso */
  function through(pl, foe) {
    const atk = pl.board.filter(u => !u.stun && !u.lock && E.power(u) > 0).sort((a, b) => E.power(b) - E.power(a));
    const blk = foe.board.filter(u => !u.stun);
    let nb = blk.length, nbEl = blk.filter(u => E.hasKw(u, 'elusivo')).length, dmg = 0;
    const maxHp = blk.reduce((m, u) => Math.max(m, E.health(u) + (u.barrier || 0)), 0);
    for (const u of atk) {
      const pw = E.power(u) * (E.hasKw(u, 'ataque_duplo') ? 2 : 1), el = E.hasKw(u, 'elusivo');
      if (el ? nbEl > 0 : nb > 0) { if (el) nbEl--; nb--; if (E.hasKw(u, 'atropelar')) dmg += Math.max(0, pw - maxHp); }
      else dmg += pw;
    }
    return dmg;
  }
  /* quanto falta para os campeões em campo subirem de nível (subir vale muito) */
  function progress(pl) {
    let v = 0;
    for (const u of pl.board) {
      if (u.id === 'baldric') v += (u.seen || 0) / 3;
      else if (u.id === 'amalia') v += (u.kills || 0) / 2;
      else if (u.id === 'timur') v += ['espada', 'escudo'].filter(e => (u.equip || []).includes(e)).length / 2;
      else if (u.id === 'marko') v += Math.min(E.MARKO_SPELLS, pl.markoSpells || 0) / E.MARKO_SPELLS;
      else if (u.id === 'cleiton') v += Math.min(3, pl.magmas || 0) / 3;
      else if (u.id === 'rudiguer') v += (pl.maxMana || 0) / 9;
    }
    return v * W.prog;
  }

  /* ---------- avaliação aprendida (F.learned) ----------
     Regressão logística ajustada com posições de partidas entre bots (características em feats, pesos em LW):
     dá o logit da chance de vencer de p. Treinar de novo: gerar posições e ajustar (ver CLAUDE.md, "Bots"). */
  const KWL = ['elusivo', 'atropelar', 'ataque_rapido', 'ataque_duplo', 'oculto', 'desafiador', 'escudo_feitico', 'furia', 'temporal', 'roubo_de_vida'];
  const SIDE_K = ['alma', 'low', 'dead', 'pw', 'hp', 'n', 'mn', 'champ', 'up', 'lvl', 'hand', 'handU', 'handV', 'deck', 'deckOut', 'res', 'stun', 'eq', 'thr', 'lethal'];
  function throughL(pl, foe) {
    const atk = pl.board.filter(u => !u.stun && !u.lock && E.power(u) > 0).sort((a, b) => E.power(b) - E.power(a));
    const blk = foe.board.filter(u => !u.stun);
    let nb = blk.length, nbEl = blk.filter(u => E.hasKw(u, 'elusivo')).length, dmg = 0;
    for (const u of atk) {
      const pw = E.power(u) * (E.hasKw(u, 'ataque_duplo') ? 2 : 1), el = E.hasKw(u, 'elusivo');
      if (el ? nbEl > 0 : nb > 0) { if (el) nbEl--; nb--; } else dmg += pw;
    }
    return dmg;
  }
  function sideF(s, p) {
    const pl = s.players[p], op = s.players[1 - p], b = pl.board;
    let pw = 0, hp = 0, mn = 0, champ = 0, up = 0, stun = 0, eq = 0;
    for (const u of b) { const a = E.power(u), h = E.health(u); pw += a; hp += h + (u.barrier || 0); mn += Math.min(a, h); if (C[u.id].type === 'campeao') champ++; if (u.id.endsWith('_up')) up++; if (u.stun) stun++; eq += (u.equip || []).length; }
    const kw = KWL.map(k => b.filter(u => E.hasKw(u, k)).reduce((t, u) => t + Math.max(1, E.power(u)) / 3, 0));
    const thr = throughL(pl, op);
    return { alma: pl.alma, low: Math.max(0, 8 - pl.alma), dead: pl.alma <= 4 ? 1 : 0, pw, hp, n: b.length, mn, champ, up, lvl: (pl.leveled || []).length,
      hand: pl.hand.length, handU: pl.hand.filter(c => C[c.id].type !== 'magia').length, handV: pl.hand.reduce((t, c) => t + Math.min(9, E.costOf(c)), 0),
      deck: Math.min(pl.deck.length, 6), deckOut: pl.deck.length <= 2 ? 1 : 0, res: pl.noReserve ? 0 : (pl.spellMana || 0), stun, eq, thr, lethal: thr >= op.alma ? 1 : 0, kw };
  }
  function feats(s, p) {
    const a = sideF(s, p), o = sideF(s, 1 - p), v = [];
    for (const k of SIDE_K) v.push(a[k], o[k]);
    for (let i = 0; i < KWL.length; i++) v.push(a.kw[i] - o.kw[i]);
    const tok = s.attackToken === p ? 1 : 0;
    v.push(tok, tok * a.lethal, (1 - tok) * o.lethal, Math.min(s.round, 15) / 15);
    return v;
  }
  let LW = [0.06973, -0.06801, -0.09644, 0.09322, -0.0199, 0.05225, 0.04191, -0.0428, 0.08883, -0.09124, 0.09279, -0.0833, 0.04086, -0.03813, 0.44371, -0.47023, -0.03626, 0.05902, 0.53328, -0.51699, -0.01595, 0.0196, 0.29067, -0.29171, -0.02265, 0.02206, 1.92464, -1.88349, 0.0, 0.0, 0.01832, -0.01956, -0.73167, 0.95025, 0.2638, -0.2756, 0.02349, -0.02344, -0.12091, 0.14847, 0.60282, 0.05796, -0.15641, 0.27508, 0.11495, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0459, 0.75859, -0.74179, 0.02337], LB = -0.31299;
  function learned(s, p) {
    const f = feats(s, p);
    let z = LB;
    for (let i = 0; i < f.length; i++) z += LW[i] * f[i];
    return z;
  }

  /* ---------- jogadas simples (usadas pelo mediano e dentro das simulações) ---------- */
  function basic(s, p) {
    const me = s.players[p], op = s.players[1 - p];
    if (s.prompt) {
      const pr = s.prompt;
      if (pr.type === 'ava' || pr.type === 'municao') return { type: 'answer', choice: 'mun_fogo' };
      if (pr.type === 'equip') return { type: 'answer', choice: pr.options.find(id => !me.hand.some(c => c.id === id) && !me.board.some(u => isTimur(u) && u.equip.includes(id))) || pr.options[0] };
      /* Maya: troca a carta comprada que vai demorar a ser jogada; no nível 2, obriga o oponente a trocar a que ele jogaria logo */
      if (pr.type === 'maya') return { type: 'answer', choice: C[pr.id] && C[pr.id].cost > me.maxMana + 2 ? 'yes' : 'no' };
      if (pr.type === 'mayaRevela') return { type: 'answer', choice: C[pr.id] && C[pr.id].cost <= op.maxMana + 1 ? 'yes' : 'no' };
      /* Percepção Divina: devolve ao baralho a carta mais valiosa do oponente */
      if (pr.type === 'percepcao') {
        const c = best(pr.cards.filter(x => C[x[1]]).map(([uid, id]) => ({ uid, id, discount: 0 })), c => cardValue(c));
        return { type: 'answer', choice: c ? c.uid : pr.options[0] };
      }
      /* Templários: descarta a carta de menor valor (fugaz primeiro) */
      if (pr.type === 'descarte') {
        const c = best(me.hand.filter(c => pr.options.includes(String(c.uid))), c => -cardValue(c) + (C[c.id].fleeting ? 3 : 0));
        return { type: 'answer', choice: c ? String(c.uid) : pr.options[0] };
      }
      /* Dante: cura o aliado mais ferido (que valha a pena); senão, a própria Alma */
      if (pr.type === 'target' && pr.kind === 'dante') {
        const hurt = best(pr.targets.map(uid => E.findUnit(s, uid)).filter(u => u && u.owner === p && u.damage > 0), u => Math.min(2, u.damage) * 2 + unitValue(u) * 0.2);
        return { type: 'answer', choice: hurt ? hurt.uid : 'alma' };
      }
      if (pr.type === 'target' && pr.kind === 'faelin') {
        const kill = best(pr.targets.map(uid => E.findUnit(s, uid)).filter(u => u && u.owner !== p && E.health(u) + u.barrier <= 1 && !E.hasKw(u, 'escudo_feitico')), unitValue);
        return { type: 'answer', choice: kill ? kill.uid : 'foe_alma' };
      }
      /* Rüdiguer: nas regras simples não troca de lugar; empresta o Temporal ao aliado valioso mais ferido */
      if (pr.type === 'target' && pr.kind === 'rudiguer') return { type: 'answer', choice: 'skip' };
      if (pr.type === 'target' && pr.kind === 'temporal') {
        const src = E.findUnit(s, pr.source), hurt = best(pr.targets.map(uid => E.findUnit(s, uid)).filter(u => u && u.damage > (src ? src.damage : 0)), u => u.damage + unitValue(u) * 0.2);
        return { type: 'answer', choice: hurt ? hurt.uid : 'skip' };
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
    if (E.context(s) === 'block') return { type: 'block', blocks: OPT.block === 'padrao' ? blockPlans(s, p)[0] : blockPlans(s, p, OPT.block)[0] };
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
    if (OPT.atk === 'todos') return pool.map(x => x.uid);
    if (OPT.atk === 'massa') {
      /* ataca com todos se os bloqueadores não dão conta de tudo; senão só quem não morre "de graça" */
      const blockers = op.board.filter(b => !b.stun).length;
      if (pool.length > blockers) return pool.map(x => x.uid);
      return pool.filter(x => { const hp = E.health(x) + x.barrier; return !op.board.some(b => !b.stun && E.power(b) >= hp && E.health(b) + b.barrier > E.power(x)); }).map(x => x.uid);
    }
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

  /* unidades de p no combate e quem está à frente de cada uma */
  const inCombat = (s, p) => s.combat ? s.combat.lanes.map(l => E.findUnit(s, s.combat.attacker === p ? l.a : l.b)).filter(Boolean) : [];
  const foeOf = (s, u) => { const l = s.combat && s.combat.lanes.find(l => l.a === u.uid || l.b === u.uid); return l ? E.findUnit(s, l.a === u.uid ? l.b : l.a) : null; };

  /* alvo "razoável" de uma carta, ou null se não vale jogar */
  function playFor(s, p, card, k) {
    const me = s.players[p], op = s.players[1 - p], id = card.id;
    let target, replace;
    if (k.replace) replace = best(me.board.filter(u => k.replace.includes(u.uid)), u => -unitValue(u)).uid;
    if (id === 'pocao') {
      /* cura 2: na Alma, ou numa unidade valiosa ferida que voltaria a aguentar um golpe */
      const hurt = best(me.board.filter(u => k.targets && k.targets.includes(u.uid) && u.damage >= 2), unitValue);
      if (hurt && (me.alma >= 12 || unitValue(hurt) > 7)) target = hurt.uid;
      else if (me.alma >= 19) return null;
      else target = 'alma';
    }
    else if (id === 'pocao_mana') { if (me.noReserve || (me.spellMana || 0) >= 2) return null; }
    else if (id === 'comprar_equip') { if (!me.deck.some(c => C[c.id].type === 'equipamento')) return null; }
    else if (id === 'transfiguracao') { if (!me.board.some(u => u.id === 'marko' || u.id === 'marko_up')) return null; }
    else if (id === 'remanejo') { if (!(me.fallen || []).length || me.board.length >= 5) return null; }
    else if (id === 'machado' || id === 'espadas') {
      /* equipamento de ataque: na unidade que mais aproveita (forte, viva, que pode atacar) */
      const x = best(me.board.filter(u => k.targets.includes(u.uid) && !u.stun), u => E.power(u) + E.health(u) * 0.6 + (C[u.id].type === 'campeao' ? 2 : 0) - (id === 'machado' && E.hasKw(u, 'atropelar') ? 3 : 0) - (id === 'espadas' && E.hasKw(u, 'ataque_duplo') ? 4 : 0));
      if (!x) return null;
      target = x.uid;
    }
    else if (id === 'espada' || id === 'escudo') {
      const t = me.board.find(u => isTimur(u) && k.targets.includes(u.uid));
      if (!t) return null;
      target = t.uid;
    } else if (id === 'ritmo' && s.combat) {
      /* truque de combate: Ataque Duplo na unidade em combate que mais rende */
      const x = best(inCombat(s, p).filter(u => k.targets.includes(u.uid) && !u.extra.includes('ataque_duplo') && E.power(u) >= 2), u => E.power(u) + (foeOf(s, u) ? 0 : 2));
      if (!x) return null;
      target = x.uid;
    } else if (id === 'escudo_roch') {
      /* Barreira só vale no combate, na unidade que morreria */
      if (!s.combat) return null;
      const x = best(inCombat(s, p).filter(u => { const f = foeOf(s, u); return k.targets.includes(u.uid) && f && E.power(f) >= E.health(u) + u.barrier && E.power(f) < E.health(u) + 2; }), unitValue);
      if (!x) return null;
      target = x.uid;
    } else if (id === 'escudo_petreo') {
      /* Esquiva 2: no atacante que levaria um golpe de poder 2 ou menor */
      if (!s.combat || s.combat.attacker !== p) return null;
      const x = best(inCombat(s, p).filter(u => { const f = foeOf(s, u); return k.targets.includes(u.uid) && !(u.esquiva >= 2) && f && E.power(f) > 0 && E.power(f) <= 2; }), u => unitValue(u) + (E.power(foeOf(s, u)) >= E.health(u) + u.barrier ? 3 : 0));
      if (!x) return null;
      target = x.uid;
    } else if (id === 'ritmo') {
      if (!E.canAttack(s, p)) return null;
      const x = best(me.board.filter(u => k.targets.includes(u.uid) && !u.stun && !u.extra.includes('ataque_duplo') && E.power(u) >= 3), unitValue);
      if (!x) return null;
      target = x.uid;
    } else if (id === 'corrente') {
      if (!me.board.length || !op.board.length) return null;
      const ally = best(me.board, unitValue);
      target = [ally.uid].concat(op.board.slice().sort((a, b) => unitValue(a) - unitValue(b)).slice(0, 3).map(u => u.uid));
    } else if (id === 'lancas' || id === 'fissura') {
      target = multiPlan(s, p, id, k);
      if (!target) return null;
    } else if (id === 'mun_fogo') {
      const foes = op.board.filter(u => k.targets.includes(u.uid) && E.health(u) + u.barrier <= 1);
      if (foes.length) target = best(foes, unitValue).uid;
      else if (op.alma <= 3 && k.targets.includes('foe_alma')) target = 'foe_alma';
      else return null;
    } else if (k.targets) {
      const foes = op.board.filter(u => k.targets.includes(u.uid) && sane(s, p, id, u.uid)).filter(u => E.power(u) > 0);
      if (!foes.length) return null;
      target = best(foes, unitValue).uid;
    }
    return { card, target, replace };
  }

  /* Lanças de Terra: lanças em quem morre com elas (mais valioso primeiro), o resto no mais valioso.
     Fissura no Ar: o aliado mais forte no inimigo mais valioso que ele derruba (ou no mais valioso). */
  function multiPlan(s, p, id, k) {
    const foes = (k.chain || []).map(uid => E.findUnit(s, uid)).filter(Boolean);
    if (!foes.length) return null;
    const hp = u => E.health(u) + u.barrier + (E.hasKw(u, 'escudo_feitico') ? 1 : 0);
    if (id === 'lancas') {
      const out = [];
      for (const u of foes.slice().sort((a, b) => unitValue(b) - unitValue(a))) if (out.length + hp(u) <= 3) for (let i = 0; i < hp(u); i++) out.push(u.uid);
      if (!out.length) return null;
      while (out.length < 3) out.push(best(foes, unitValue).uid);
      return out;
    }
    const ally = best(s.players[p].board.filter(u => (k.targets || []).includes(u.uid)), u => E.power(u));
    if (!ally || E.power(ally) < 2) return null;
    const kill = foes.filter(u => hp(u) <= E.power(ally));
    if (!kill.length) return null;
    return [ally.uid, best(kill, unitValue).uid];
  }

  /* planos de bloqueio: do mais cauteloso ao mais agressivo; o primeiro é o "padrão" */
  function blockPlans(s, p, only) {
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
    for (const mode of only ? [only] : ['padrao', 'seguro', 'tudo']) plans.push(make(mode));
    plans.push(Object.assign({}, forced));
    const seen = new Set();
    return plans.filter(b => { const k = JSON.stringify(b); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  /* mais jeitos de bloquear: os planos de sempre e, a partir do padrão, tirar ou trocar um bloqueador por vez */
  function blockVariants(s, p) {
    const plans = blockPlans(s, p), base = plans[0], lanes = s.combat.lanes, forced = E.forcedBlocks(s);
    const me = s.players[p], free = me.board.filter(b => !b.stun && !Object.values(forced).includes(b.uid));
    const out = plans.slice();
    for (let i = 0; i < lanes.length; i++) {
      if (forced[i]) continue;
      const x = E.findUnit(s, lanes[i].a);
      if (base[i]) { const b = Object.assign({}, base); delete b[i]; out.push(b); }
      const used = new Set(Object.values(base));
      for (const bl of free) {
        if (used.has(bl.uid) || !E.canBlock(s, bl.uid, x.uid)) continue;
        out.push(Object.assign({}, base, { [i]: bl.uid }));
      }
    }
    const seen = new Set();
    return out.filter(b => { const k = JSON.stringify(b); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 14);
  }

  /* alvos com sentido: carta que ajuda vai só em aliado, carta que fere só em inimigo (ou na Alma dele).
     Sem isso a busca às vezes "achava" bom dar Ritmo Acelerado a uma unidade do oponente. */
  const AJUDA = ['ritmo', 'escudo_roch', 'escudo_petreo', 'machado', 'espadas', 'espada', 'escudo', 'pocao'], FERE = ['mun_fogo', 'mun_incap', 'mun_veneno', 'magma', 'magma_campeao'];
  function sane(s, p, id, target) {
    if (target === undefined || Array.isArray(target)) return true;
    if (target === 'alma') return !FERE.includes(id);
    if (target === 'foe_alma') return !AJUDA.includes(id);
    const u = E.findUnit(s, target);
    if (!u) return true;
    if (AJUDA.includes(id)) {
      if (u.owner !== p) return false;
      if (id === 'ritmo') return !u.stun && !u.extra.includes('ataque_duplo') && E.power(u) > 0;
      return true;
    }
    if (FERE.includes(id)) {
      if (u.owner === p) return false;
      if (id === 'mun_incap') return !u.stun;
      if (id === 'mun_veneno') return E.power(u) > 0;
    }
    return true;
  }
  /* o mesmo para as perguntas de alvo dos efeitos */
  function saneAnswer(s, p, pr, choice) {
    if (choice === 'skip') return true;
    if (pr.kind === 'faelin') { if (choice === 'alma') return false; const u = E.findUnit(s, choice); return !u || u.owner !== p; }
    if (pr.kind === 'dante') { if (choice === 'foe_alma') return false; const u = E.findUnit(s, choice); return !u || (u.owner === p && u.damage > 0); }
    const u = E.findUnit(s, choice);
    if (!u) return true;
    if (pr.kind === 'barrier') return u.owner === p;
    if (['filipe', 'stun', 'taunt', 'amalia', 'desafio'].includes(pr.kind)) return u.owner !== p;
    if (pr.kind === 'temporal' || pr.kind === 'rudiguer') return u.owner === p;
    return true;
  }

  /* ---------- todas as jogadas que valem ser testadas ---------- */
  function candidates(s, p, lv) {
    const me = s.players[p], op = s.players[1 - p], out = [];
    if (s.prompt) {
      const pr = s.prompt;
      if (pr.type === 'ava' || pr.type === 'municao') return E.MUNITIONS.map(choice => ({ type: 'answer', choice }));
      if (pr.type === 'equip' || pr.type === 'descarte' || pr.type === 'percepcao') return pr.options.map(choice => ({ type: 'answer', choice }));
      if (pr.type === 'target') {
        const ok = pr.targets.filter(choice => saneAnswer(s, p, pr, choice));
        return (ok.length ? ok : pr.targets).map(choice => ({ type: 'answer', choice })).concat(pr.optional ? [{ type: 'answer', choice: 'skip' }] : []);
      }
      return [{ type: 'answer', choice: 'yes' }, { type: 'answer', choice: 'no' }];
    }
    if (E.context(s) === 'block') return (F.moreBlocks ? blockVariants(s, p) : blockPlans(s, p)).map(blocks => ({ type: 'block', blocks }));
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
      } else if (id === 'lancas' || id === 'fissura') {
        const plan = multiPlan(s, p, id, k), foes = (k.chain || []).map(uid => E.findUnit(s, uid)).filter(Boolean).sort((a, b) => unitValue(b) - unitValue(a));
        targets = plan ? [plan] : [];
        if (id === 'lancas' && foes.length) targets.push([foes[0].uid, foes[0].uid, foes[0].uid]);
        if (id === 'fissura' && foes.length) { const ally = best(me.board.filter(u => (k.targets || []).includes(u.uid)), u => E.power(u)); if (ally) targets.push([ally.uid, foes[0].uid]); }
        if (!targets.length) continue;
      } else if (k.targets) {
        targets = k.targets.filter(t => sane(s, p, id, t)).slice(0, 12);
        if (!targets.length) continue;
      } else targets = [undefined];
      for (const target of targets) for (const replace of reps) {
        const key = id + '|' + JSON.stringify(target) + '|' + replace;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(Object.assign({ type: 'play', card: card.uid }, target !== undefined ? { target } : {}, replace !== undefined ? { replace } : {}));
      }
    }
    const pool0 = me.board.filter(x => E.power(x) > 0 && !x.lock && !x.stun);
    if (E.canAttack(s, p) && pool0.length) {
      const pool = pool0;
      const n = pool.length, masks = [];
      for (let m = 1; m < (1 << n); m++) masks.push(m);
      masks.sort((a, b) => bits(b) - bits(a));
      let picked = masks.length > 12 ? masks.slice(0, 1).concat(masks.slice(1).filter((m, i) => i % Math.ceil(masks.length / 11) === 0)) : masks;
      if (F.atkSets && masks.length > 12) {
        /* grupos que fazem sentido: todos, os "seguros", os seguros com mais um, cada um sozinho e os mais fortes */
        const idx = uid => pool.findIndex(u => u.uid === uid), mask = uids => uids.reduce((m, uid) => idx(uid) >= 0 ? m | (1 << idx(uid)) : m, 0);
        const keep = OPT.atk; OPT.atk = 'avaliado'; const safe = attackers(s, p); OPT.atk = keep;
        const set = new Set([(1 << n) - 1, mask(safe)]);
        for (let i = 0; i < n; i++) { set.add(1 << i); set.add(mask(safe) | (1 << i)); set.add(((1 << n) - 1) & ~(1 << i)); }
        const strong = pool.map((u, i) => [i, E.power(u)]).sort((a, b) => b[1] - a[1]);
        for (let k = 2; k < n; k++) set.add(strong.slice(0, k).reduce((m, [i]) => m | (1 << i), 0));
        set.delete(0);
        picked = [...set];
      }
      /* campo do oponente vazio: ninguém bloqueia, então atacar com todos é sempre o melhor grupo */
      if (!op.board.length) picked = [(1 << n) - 1];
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

  /* "lê" a carta: depois de jogá-la, deixa a pilha resolver (os dois confirmam / respondem com o básico)
     para enxergar o efeito de verdade antes de dar a nota */
  function settle(c) {
    if (!F.settle) return c;
    for (let i = 0; i < 10 && c.phase === 'play' && (c.added || c.stack.length || c.prompt); i++) {
      const who = E.whoActs(c);
      if (who === null || who === undefined) break;
      const a = basic(c, who);
      a.player = who;
      if (!E.apply(c, a).ok) break;
    }
    return c;
  }

  /* política "esperta" das simulações: testa cada carta jogável (com alvos razoáveis) e fica com a que deixa a
     mesa melhor; ataca e bloqueia como as regras simples, mas só com quem compensa */
  function smart(s, p) {
    if (s.prompt || s.phase !== 'play' || s.added) return basic(s, p);
    const ctx = E.context(s);
    if (ctx === 'block') return basic(s, p);
    const me = s.players[p], base = evaluate(s, p, false);
    let bestA = null, bestV = base + 0.4;
    for (const card of me.hand) {
      const k = E.canPlay(s, p, card.uid);
      if (!k.ok) continue;
      const pl = playFor(s, p, card, k);
      const tries = pl ? [pl.target] : [];
      if (k.targets && !['pocao', 'corrente', 'lancas', 'fissura', 'espada', 'escudo'].includes(card.id)) for (const t of k.targets.filter(t => sane(s, p, card.id, t)).slice(0, 3)) if (!tries.includes(t)) tries.push(t);
      for (const target of tries.slice(0, 4)) {
        const a = Object.assign({ type: 'play', card: card.uid, player: p }, target !== undefined ? { target } : {}, pl && pl.replace ? { replace: pl.replace } : k.replace ? { replace: k.replace[0] } : {});
        const c = clone(s);
        if (!E.apply(c, a).ok) continue;
        const v = evaluate(settle(c), p, false);
        if (v > bestV) { bestV = v; delete a.player; bestA = a; }
      }
    }
    if (bestA) return bestA;
    if (ctx === 'main' && E.canAttack(s, p)) {
      const keep = OPT.atk; OPT.atk = 'avaliado';
      const u = attackers(s, p);
      OPT.atk = keep;
      if (u.length) return { type: 'attack', units: u };
    }
    return { type: 'ok' };
  }

  /* joga os dois lados até o fim da rodada (ou de mais rodadas) */
  /* bloqueio "de verdade" nas simulações: quem bloqueia testa os planos e fica com o que deixa a mesa melhor
     para ele depois do combate (assim o bot não ataca contando com um bloqueio ruim do oponente) */
  function bestBlock(s, p) {
    const plans = blockPlans(s, p);
    if (plans.length < 2) return { type: 'block', blocks: plans[0] || {} };
    let bestB = plans[0], bestV = -Infinity;
    for (const blocks of plans) {
      const c = clone(s);
      if (!E.apply(c, { type: 'block', blocks, player: p }).ok) continue;
      for (let i = 0; i < 30 && c.combat && c.phase === 'play'; i++) {
        const who = E.whoActs(c);
        if (who === null || who === undefined) break;
        const a = basic(c, who); a.player = who;
        if (!E.apply(c, a).ok) break;
      }
      const v = evaluate(c, p, false);
      if (v > bestV) { bestV = v; bestB = blocks; }
    }
    return { type: 'block', blocks: bestB };
  }
  const blockAware = pol => (s, p) => (F.bestBlock && !s.prompt && s.phase === 'play' && E.context(s) === 'block') ? bestBlock(s, p) : pol(s, p);

  function rollout(c, rounds, policy) {
    const stop = c.round + 1 + (rounds || 0), pol = blockAware(policy === 'smart' ? smart : basic);
    /* F.roll 'calmo': para assim que a mesa fica parada (sem combate, pilha nem pergunta); a avaliação faz o resto */
    const quiet = F.roll === 'calmo';
    for (let i = 0; i < 90 && c.phase === 'play' && c.round < stop; i++) {
      if (quiet && i > 0 && !c.combat && !c.stack.length && !c.prompt && !c.added) break;
      const who = E.whoActs(c);
      if (who === null || who === undefined) break;
      const a = pol(c, who);
      a.player = who;
      if (!E.apply(c, a).ok) break;
    }
    return c;
  }

  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  /* escolhe a jogada (gerador: devolve o controle de vez em quando para a tela não travar) */
  /* opts.stats: em vez da jogada, devolve as visitas de cada jogada da raiz (para somar as árvores de vários
     workers: busca em paralelo pela raiz); opts.budget troca o tempo do nível */
  function* think(s, p, level, opts) {
    level = levelKey(level);
    const lv = opts && opts.budget ? Object.assign({}, LEVELS[level], { budget: opts.budget }) : LEVELS[level];
    if (opts && opts.stats) { const r = yield* think(s, p, level, Object.assign({}, opts, { stats: false, raw: true })); return r && r.stats ? r : { stats: null, move: r }; }
    if (s.phase === 'mulligan') return mulligan(s, p, level);
    const cands = candidates(s, p, lv);
    if (!cands.length) return { type: 'ok' };
    if (cands.length === 1) return cands[0];

    if (level === 'comum') {
      /* erra de propósito: ignora a lógica boa e escolhe quase ao acaso */
      if (s.prompt || E.context(s) === 'block') return cands[rnd(cands.length)];
      if (Math.random() < 0.3) return { type: 'ok' };
      const plays = cands.filter(a => a.type === 'play'), attacks = cands.filter(a => a.type === 'attack');
      const pool = plays.concat(attacks.length && Math.random() < 0.5 ? [attacks[rnd(attacks.length)]] : []);
      return pool.length ? pool[rnd(pool.length)] : { type: 'ok' };
    }
    if (level === 'incomum') return basic(s, p);

    const t0 = now(), peek = !!lv.peek;
    /* primeira passada barata: nota a mesa logo depois de cada jogada */
    const scored = [];
    let lastQ = now();
    for (const a of cands) {
      const c = clone(s);
      a.player = p;
      if (!E.apply(c, a).ok) continue;
      delete a.player;
      scored.push({ a, quick: evaluate(a.type === 'play' ? settle(c) : c, p, peek) });
      if (now() - lastQ > 12) { yield; lastQ = now(); }
    }
    if (!scored.length) return { type: 'ok' };
    scored.sort((x, y) => y.quick - x.quick);
    /* jogar cartas é nota imediata; ataques e passar só se medem simulando, então entram sempre */
    const top = scored.filter(x => x.a.type === 'play').slice(0, lv.top).concat(scored.filter(x => x.a.type !== 'play'));
    /* a jogada "padrão" das regras simples sempre entra na disputa */
    const std = basic(s, p), stdKey = JSON.stringify(std);
    if (!top.some(x => JSON.stringify(x.a) === stdKey)) { const f = scored.find(x => JSON.stringify(x.a) === stdKey); if (f) top.push(f); }
    if (lv.mcts && F.mcts) return yield* mcts(s, p, lv, top, peek, t0, opts && opts.raw);

    /* as mesmas "versões possíveis do que não vejo" valem para todas as jogadas: compara maçã com maçã */
    const worlds = [];
    for (let k = 0; k < lv.samples; k++) worlds.push(determinize(s, p, peek));
    for (const x of top) { x.sum = 0; x.n = 0; }
    let alive = top.slice();
    for (let k = 0; k < worlds.length; k++) {
      for (const x of alive) {
        const c = clone(worlds[k]);
        x.a.player = p;
        const ok = E.apply(c, x.a).ok;
        delete x.a.player;
        if (!ok) continue;
        rollout(c, lv.rounds, lv.policy);
        x.sum += evaluate(c, p, peek); x.n++;
        if (lv.rounds && k % 2 === 1) yield;
      }
      yield;
      if (k >= 1 && now() - t0 > lv.budget) break;
      /* corte sucessivo: as piores saem e as boas ganham mais simulações */
      if (F.halving && k >= 1 && k % 2 === 1 && alive.length > 3) {
        alive.sort((x, y) => (y.n ? y.sum / y.n : -1e9) - (x.n ? x.sum / x.n : -1e9));
        alive = alive.slice(0, Math.max(3, Math.ceil(alive.length * 0.6)));
      }
    }
    for (const x of top) if (!alive.includes(x)) x.n = 0;
    for (const x of top) if (x.n) x.deep = x.sum / x.n;
    const done = top.filter(x => x.deep !== undefined);
    if (!done.length) return top[0].a;
    /* peso maior para a simulação; a nota imediata desempata */
    const win = best(done, x => x.deep + x.quick * 0.15);
    return win.a;
  }

  /* ---------- árvore MCTS com informação oculta (ISMCTS, Cowling, Powley e Whitehouse, 2012) ----------
     Cada iteração sorteia um "mundo" coerente com o que o bot sabe (determinize), desce a árvore escolhendo as
     jogadas dos DOIS lados pelo UCB (cada lado procura o melhor para si), abre uma jogada ainda não testada,
     simula até o fim da rodada e devolve a nota para cima. Os nós guardam quantas vezes cada jogada esteve
     disponível (nos mundos sorteados as opções do oponente mudam), como pede o ISMCTS. */
  const keyOf = a => JSON.stringify(a, (k, v) => k === 'player' ? undefined : v);
  function branch(c, who, lv) {
    /* nós internos: as jogadas candidatas, no máximo MC.wide, sempre com a jogada "padrão" das regras simples */
    const all = candidates(c, who, lv);
    if (all.length <= MC.wide) return all;
    const std = basic(c, who), k = keyOf(std);
    const rest = shuffle(all.filter(a => keyOf(a) !== k)).slice(0, MC.wide - 1);
    return all.some(a => keyOf(a) === k) ? [std].concat(rest) : rest.concat(shuffle(all).slice(0, 1));
  }
  const MC = Object.assign({ c: 0.7, scale: 12, depth: 8, wide: 10, prior: 6 },
    typeof process !== 'undefined' && process.env && process.env.BOTMC ? JSON.parse(process.env.BOTMC) : {});
  function* mcts(s, p, lv, top, peek, t0, raw) {
    const base = evaluate(s, p, peek), reward = v => 1 / (1 + Math.exp(-(v - base) / MC.scale));
    const mk = who => ({ who, n: 0, w: 0, kids: new Map(), avail: new Map() });
    const root = mk(null);
    /* a nota imediata entra como "visitas virtuais" (o ponto de partida de cada jogada da raiz) */
    for (const x of top) { const ch = mk(p); ch.n = MC.prior; ch.w = MC.prior * reward(x.quick); ch.a = x.a; root.kids.set(keyOf(x.a), ch); }
    const rootActs = top.map(x => x.a);
    let it = 0, lastY = now();
    for (;;) {
      const c = determinize(s, p, peek);
      let nd = root;
      const path = [];
      for (let depth = 0; depth < MC.depth && c.phase === 'play'; depth++) {
        const who = E.whoActs(c);
        if (who === null || who === undefined) break;
        const acts = depth === 0 ? rootActs : branch(c, who, lv);
        if (!acts.length) break;
        let pick = null, fresh = false;
        const untried = [];
        for (const a of acts) { const k = keyOf(a); nd.avail.set(k, (nd.avail.get(k) || 0) + 1); if (!nd.kids.has(k)) untried.push([k, a]); }
        if (untried.length) { pick = untried[rnd(untried.length)]; fresh = true; }
        else {
          let bestU = -Infinity;
          for (const a of acts) {
            const k = keyOf(a), ch = nd.kids.get(k);
            const u = !ch.n ? Infinity : ch.w / ch.n + MC.c * Math.sqrt(Math.log(nd.avail.get(k)) / ch.n);
            if (u > bestU) { bestU = u; pick = [k, a]; }
          }
        }
        if (!pick) break;
        const a = Object.assign({}, pick[1], { player: who });
        if (!E.apply(c, a).ok) break;
        let ch = nd.kids.get(pick[0]);
        if (!ch) { ch = mk(who); ch.a = pick[1]; nd.kids.set(pick[0], ch); }
        path.push(ch);
        nd = ch;
        if (fresh || c.round > s.round) break;
      }
      rollout(c, lv.rounds, lv.policy);
      const r = reward(evaluate(c, p, peek));
      for (const ch of path) { ch.n++; ch.w += ch.who === p ? r : 1 - r; }
      it++;
      /* devolve a vez à tela a cada ~12 ms para ela não travar (celular lento) */
      if (now() - lastY > 12) { yield; lastY = now(); if (now() - t0 > lv.budget) break; }
      if (lv.iters && it >= lv.iters) break;
    }
    /* a jogada mais visitada (a mais robusta) */
    if (raw) return { stats: [...root.kids.values()].map(ch => ({ a: ch.a, n: ch.n, w: ch.w })), iters: it };
    let bestCh = null;
    for (const ch of root.kids.values()) if (!bestCh || ch.n > bestCh.n || (ch.n === bestCh.n && ch.w > bestCh.w)) bestCh = ch;
    return bestCh ? bestCh.a : top[0].a;
  }

  function mulligan(s, p, level) {
    const hand = s.players[p].hand;
    level = levelKey(level);
    if (level === 'comum') return { type: 'mulligan', uids: hand.filter(() => Math.random() < 0.4).map(c => c.uid) };
    const cheap = hand.filter(c => C[c.id].cost <= 3).length;
    const keepLimit = level === 'incomum' ? 3 : 4;
    const uids = hand.filter(c => {
      const d = C[c.id];
      if (d.cost <= 2) return false;
      if (d.type === 'campeao' && d.cost <= 4) return false;
      if (d.cost >= 6) return true;
      return d.cost > keepLimit - (cheap >= 2 ? 0 : 1);
    }).map(c => c.uid);
    return { type: 'mulligan', uids };
  }

  /* soma as raízes de várias árvores (uma por worker) e escolhe a jogada mais visitada */
  function merge(results) {
    const acc = new Map();
    for (const r of results) {
      if (!r) continue;
      if (!r.stats) { if (r.move) return r.move; continue; }
      for (const x of r.stats) { const k = keyOf(x.a), o = acc.get(k) || { a: x.a, n: 0, w: 0 }; o.n += x.n; o.w += x.w; acc.set(k, o); }
    }
    let b = null;
    for (const o of acc.values()) if (!b || o.n > b.n || (o.n === b.n && o.w > b.w)) b = o;
    return b ? b.a : { type: 'ok' };
  }

  /* roda o gerador até o fim (Node, testes) */
  function chooseSync(s, p, level, opts) {
    const g = think(s, p, level, opts);
    let r;
    do { r = g.next(); } while (!r.done);
    return r.value;
  }

  const api = { W, OPT, F, MC, LEVELS, ALIAS, levelKey, think, chooseSync, merge, candidatesOf: (s, p) => candidates(s, p, {}), feats, setLearned: (w, b) => { LW = w; LB = b; }, basic, smart, evaluate, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Bot = api;
})(typeof window !== 'undefined' ? window : globalThis);
