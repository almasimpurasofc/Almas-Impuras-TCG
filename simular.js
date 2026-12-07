/* Partidas entre jogadores automáticos simples: indício de ritmo e de força, não substitui teste com gente.
   node simular.js [partidas por confronto] */
const E = require('./src/engine.js');
const N = +process.argv[2] || 3000;
const C = E.CARDS;
const isTimur = u => u.id === 'timur' || u.id === 'timur_up';
const value = u => E.power(u) * 2 + E.health(u) + u.barrier + (u.equip || []).length * 2;
const best = (list, f) => list.slice().sort((a, b) => f(b) - f(a))[0];

function choose(s) {
  const p = E.whoActs(s), me = s.players[p], op = s.players[1 - p];
  if (s.prompt) {
    const pr = s.prompt;
    if (pr.type === 'ava' || pr.type === 'municao') return { type: 'answer', choice: 'mun_fogo' };
    if (pr.type === 'equip') return { type: 'answer', choice: pr.options.find(id => !me.hand.some(c => c.id === id) && !me.board.some(u => isTimur(u) && u.equip.includes(id))) || pr.options[0] };
    if (pr.type === 'target') {
      const units = pr.targets.map(uid => E.findUnit(s, uid));
      const pickOne = pr.kind === 'filipe' ? (best(units.filter(u => E.health(u) + u.barrier <= 2), value) || best(units, value))
        : pr.kind === 'taunt' ? best(units, u => -value(u)) : best(units, value);
      return { type: 'answer', choice: pickOne.uid };
    }
    return { type: 'answer', choice: 'yes' };
  }
  if (s.phase === 'mulligan') return { type: 'mulligan', uids: me.hand.filter(c => C[c.id].cost > 3).map(c => c.uid) };
  if (E.context(s) === 'block') {
    const forced = E.forcedBlocks(s), blocks = Object.assign({}, forced);
    const free = me.board.filter(b => !b.stun && !Object.values(forced).includes(b.uid));
    let incoming = s.combat.lanes.reduce((t, l) => t + E.power(E.findUnit(s, l.a)), 0);
    s.combat.lanes.forEach((l, i) => {
      if (blocks[i]) return;
      const x = E.findUnit(s, l.a), ap = E.power(x);
      if (!ap) return;
      let c = free.filter(b => E.health(b) + b.barrier > ap);
      if (!c.length) c = free.filter(b => E.power(b) >= E.health(x) + x.barrier);
      if (!c.length && incoming >= me.alma) c = free.slice();
      if (c.length) { blocks[i] = c[0].uid; free.splice(free.indexOf(c[0]), 1); incoming -= ap; }
    });
    return { type: 'block', blocks };
  }
  const plays = [];
  for (const card of me.hand) {
    const k = E.canPlay(s, p, card.uid);
    if (!k.ok) continue;
    const id = card.id;
    let target;
    if (id === 'pocao') { if (me.alma >= 19) continue; target = 'alma'; }
    else if (id === 'espada' || id === 'escudo') {
      /* só no Timur: sem ele em campo, o equipamento fica guardado na mão */
      const timur = me.board.find(u => isTimur(u) && k.targets.includes(u.uid));
      if (!timur) continue;
      target = timur.uid;
    }
    else if (id === 'ritmo') {
      /* só em quem pode atacar agora */
      if (!E.canAttack(s, p)) continue;
      const x = best(me.board.filter(u => k.targets.includes(u.uid) && !u.stun && !u.extra.includes('ataque_duplo') && E.power(u) >= 3), value);
      if (!x) continue;
      target = x.uid;
    } else if (id === 'corrente') {
      const ally = best(me.board, value);
      const foes = op.board.slice().sort((a, b) => value(a) - value(b)).slice(0, 3);
      target = [ally.uid].concat(foes.map(u => u.uid));
    } else if (k.targets) {
      const foes = op.board.filter(u => k.targets.includes(u.uid)).filter(u => id === 'mun_fogo' ? E.health(u) + u.barrier <= 2 : E.power(u) > 0);
      if (!foes.length) continue;
      target = best(foes, value).uid;
    }
    plays.push({ card, target });
  }
  plays.sort((a, b) => E.costOf(b.card) - E.costOf(a.card));
  if (plays.length) return { type: 'play', card: plays[0].card.uid, target: plays[0].target };
  if (E.canAttack(s, p)) {
    const u = me.board.filter(x => E.power(x) > 0 && !x.lock && !x.stun && (!op.board.length || E.health(x) + x.barrier > 1 || E.power(x) >= 2 || x.id === 'sold_panko')).map(x => x.uid);
    if (u.length) return { type: 'attack', units: u };
  }
  return { type: 'ok' };
}

function match(deckA, deckB, seed, count) {
  const s = E.createGame({ names: ['A', 'B'], decks: [deckA, deckB], seed, firstPlayer: seed % 2 });
  let n = 0;
  while (s.phase !== 'over' && n++ < 6000) {
    const p = E.whoActs(s), a = choose(s);
    a.player = p;
    const res = E.apply(s, a);
    if (!res.ok) throw new Error(seed + ' ' + JSON.stringify(a) + ' ' + res.error);
  }
  if (s.phase !== 'over') throw new Error('não terminou ' + seed);
  return s;
}

module.exports = { match, choose };
if (require.main === module) {
  const [A, B] = E.PRESETS;
  for (const [x, y] of [[A, A], [B, B], [A, B]]) {
    const rounds = [], wins = [0, 0];
    let draws = 0, deckout = 0, leveled = 0;
    for (let g = 0; g < N; g++) {
      /* alterna quem senta em cada cadeira */
      const swap = (g >> 1) % 2;
      const s = match(swap ? y.cards : x.cards, swap ? x.cards : y.cards, g);
      rounds.push(s.round);
      if (s.winner === 'draw') draws++; else wins[s.winner ^ swap]++;
      if (s.players.every(q => q.alma > 0)) deckout++;
      leveled += s.players.filter(q => q.leveled.length).length;
    }
    rounds.sort((a, b) => a - b);
    const q = f => rounds[Math.floor(f * (N - 1))];
    const pct = v => (100 * v / N).toFixed(1) + '%';
    console.log(`${x.name} x ${y.name}: rodadas ${q(.1)}/${q(.5)}/${q(.9)} (p10/mediana/p90)` +
      (x === y ? '' : `, vitórias ${pct(wins[0])} x ${pct(wins[1])}`) +
      `, empates ${pct(draws)}, fim por baralho vazio ${pct(deckout)}, campeão subiu em ${(50 * leveled / N).toFixed(0)}% dos lados`);
  }
}
