const E = require('./src/engine.js');
const assert = require('assert');
const { makeUnit, makeCard, run } = E._internal;
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.log('FALHOU:', name, '\n', e.message); process.exitCode = 1; } };

function game() {
  const s = E.createGame({ names: ['A', 'B'], decks: [E.DEFAULT_DECK, E.DEFAULT_DECK], seed: 7, firstPlayer: 0 });
  E.apply(s, { type: 'mulligan', player: 0, uids: [] });
  E.apply(s, { type: 'mulligan', player: 1, uids: [] });
  for (const p of s.players) { p.hand = []; p.mana = 9; p.maxMana = 9; }
  return s;
}
const unit = (s, p, id) => { const u = makeUnit(s, id, p); s.players[p].board.push(u); return u; };
const card = (s, p, id) => { const c = makeCard(s, id); s.players[p].hand.push(c); return c; };
const act = (s, a) => { const r = E.apply(s, a); assert(r.ok, JSON.stringify(a) + ' -> ' + r.error); return r; };
function fight(s, atk, blocks) {
  act(s, { type: 'attack', player: 0, units: atk.map(u => u.uid) });
  if (s.combat && s.combat.step === 'block') act(s, { type: 'block', player: 1, blocks });
}
const endRound = s => { const r = s.round; while (s.round === r && s.phase === 'play') act(s, { type: 'ok', player: s.priority }); };
const alive = (s, u) => !!E.findUnit(s, u.uid);

test('baralho padrão válido e sem cartas criadas', () => {
  assert(E.checkDeck(E.DEFAULT_DECK).ok);
  assert.strictEqual(E.deckable().length, 11);
  assert(!E.checkDeck(Object.assign({}, E.DEFAULT_DECK, { criar_mun: 1 })).ok);
});
test('ava custa 2', () => assert.strictEqual(E.CARDS.ava.cost, 2));
test('rodada 1 e mana reservada até 3', () => {
  const s = game(); assert.strictEqual(s.round, 1);
  endRound(s); assert.strictEqual(s.players[0].spellMana, 3); assert.strictEqual(s.attackToken, 1);
});
test('ataque sem bloqueio atinge a Alma', () => {
  const s = game(), a = unit(s, 0, 'gorrion'); fight(s, [a], {});
  assert.strictEqual(s.players[1].alma, 17); assert.strictEqual(s.priority, 1);
});
test('bloqueio: dano simultâneo e Barreira', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'sold_crimson'); fight(s, [a], { 0: b.uid });
  assert(!alive(s, b)); assert.strictEqual(a.damage, 2); assert.strictEqual(s.players[1].alma, 20);
});
test('Resiliência mantém 1 de Barreira', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'sold_crimson'); card(s, 1, 'resiliencia');
  fight(s, [a], { 0: b.uid });
  assert.strictEqual(s.prompt.type, 'resiliencia');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(alive(s, b)); assert.strictEqual(b.barrier, 1); assert.strictEqual(b.damage, 0);
});
test('Flamejante: sobra vai para a Alma inimiga', () => {
  const s = game(), v = unit(s, 1, 'alfred'), c = card(s, 0, 'mun_fogo');
  act(s, { type: 'play', player: 0, card: c.uid, target: v.uid }); act(s, { type: 'ok', player: 0 });
  assert(!alive(s, v)); assert.strictEqual(s.players[1].alma, 19);
});
test('Flamejante: Barreira conta antes da sobra', () => {
  const s = game(), v = unit(s, 1, 'sold_crimson'), c = card(s, 0, 'mun_fogo');
  act(s, { type: 'play', player: 0, card: c.uid, target: v.uid }); act(s, { type: 'ok', player: 0 });
  assert(alive(s, v)); assert.strictEqual(E.health(v), 1); assert.strictEqual(s.players[1].alma, 20);
});
test('Baldric vira magia e volta a ser campeão', () => {
  const s = game(), c = card(s, 0, 'baldric'), d = card(s, 0, 'baldric');
  act(s, { type: 'play', player: 0, card: c.uid });
  assert.strictEqual(d.id, 'criar_mun');
  act(s, { type: 'ok', player: 1 });
  const before = s.players[0].deck.length;
  act(s, { type: 'play', player: 0, card: d.uid });
  if (s.stack.length) act(s, { type: 'ok', player: 0 });
  assert.strictEqual(s.players[0].deck.length, before + 1);
  const m = s.players[0].hand[0]; assert(E.CARDS[m.id].munition); assert.strictEqual(E.costOf(m), 1);
  const e = card(s, 0, 'baldric'); run(s); assert.strictEqual(e.id, 'criar_mun');
  s.players[0].board = []; run(s); assert.strictEqual(e.id, 'baldric');
});
test('Baldric sobe de nível ao ver Ava cair, e a salvação funciona', () => {
  const s = game(), bal = unit(s, 0, 'baldric'), ava = unit(s, 1, 'ava'), c = card(s, 0, 'mun_fogo');
  act(s, { type: 'play', player: 0, card: c.uid, target: ava.uid }); act(s, { type: 'ok', player: 0 });
  assert.strictEqual(bal.id, 'baldric_up');
  bal.damage = 2; const v = unit(s, 1, 'gorrion'), c2 = card(s, 0, 'mun_fogo'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: c2.uid, target: bal.uid }); act(s, { type: 'ok', player: 0 });
  assert(alive(s, bal)); assert.strictEqual(E.health(bal), 1); assert(!alive(s, v));
});
test('fusão no fim da rodada', () => {
  const s = game(); unit(s, 0, 'isabel'); unit(s, 0, 'amanda'); endRound(s);
  assert.deepStrictEqual(s.players[0].board.map(u => u.id), ['fusao']);
});
test('Isabel e Amanda protegem um aliado', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'alfred'), f = unit(s, 1, 'fusao');
  fight(s, [a], { 0: b.uid }); assert.strictEqual(s.prompt.type, 'fusao');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(alive(s, b)); assert.strictEqual(f.damage, 3); assert.strictEqual(E.power(a), 2);
});
test('Troca Rápida redireciona o golpe', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'amalia'), i = unit(s, 1, 'isabel'); card(s, 1, 'troca');
  fight(s, [a], { 0: b.uid }); assert.strictEqual(s.prompt.type, 'troca');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(!alive(s, i)); assert.strictEqual(b.barrier, 3);
});
test('Troca Rápida vale com Isabel também no combate', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), a2 = unit(s, 0, 'alfred'), b = unit(s, 1, 'amalia'), i = unit(s, 1, 'isabel'); card(s, 1, 'troca');
  fight(s, [a, a2], { 0: b.uid, 1: i.uid }); assert.strictEqual(s.prompt.type, 'troca');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(!alive(s, i)); assert.strictEqual(b.barrier, 3);
});
test('Amanda reduz o ataque uma vez', () => {
  const s = game(), a = unit(s, 0, 'amalia'), m = unit(s, 1, 'amanda'); fight(s, [a], { 0: m.uid });
  assert.strictEqual(E.power(a), 2); assert(a.barrier === 1);
});
test('Gorrion e Amalia', () => {
  const s = game(), am = unit(s, 0, 'amalia'), g = card(s, 0, 'gorrion');
  act(s, { type: 'play', player: 0, card: g.uid }); assert.strictEqual(E.power(am), 4);
  endRound(s); assert.strictEqual(E.power(am), 4);
});
test('Arthon, Alfred, Isabel, Ava', () => {
  const s = game();
  const play = id => { const c = card(s, 0, id); s.priority = 0; act(s, { type: 'play', player: 0, card: c.uid }); };
  play('arthon'); play('alfred');
  assert.strictEqual(E.costOf(s.players[0].hand[0]), 0);
  play('isabel'); assert(s.players[0].hand.some(c => c.id === 'troca'));
  play('ava'); assert.strictEqual(s.prompt.type, 'ava'); act(s, { type: 'answer', player: 0, choice: 'pocao' });
  assert(s.players[0].hand.some(c => c.id === 'pocao'));
  endRound(s); assert(!s.players[0].hand.some(c => c.id === 'troca'));
});
test('Poção cura sem passar a vez', () => {
  const s = game(), p = card(s, 0, 'pocao'); s.players[0].alma = 15;
  act(s, { type: 'play', player: 0, card: p.uid, target: 'alma' });
  assert.strictEqual(s.players[0].alma, 17); assert.strictEqual(s.priority, 0);
});
test('Incapacitante cobra 1 mana no ataque seguinte', () => {
  const s = game(), a = unit(s, 0, 'gorrion'); a.lock = { n: 1, next: 0 };
  fight(s, [a], {}); assert.strictEqual(s.players[0].mana, 8); assert.strictEqual(a.lock, null);
});
test('palavras-chave futuras', () => {
  E.CARDS.t = { name: 'T', short: 'T', type: 'criatura', cost: 1, power: 5, health: 2, keywords: ['atropelar', 'roubo_de_vida', 'ataque_rapido'] };
  const s = game(), a = unit(s, 0, 't'), b = unit(s, 1, 'gorrion'); s.players[0].alma = 10;
  fight(s, [a], { 0: b.uid });
  assert.strictEqual(s.players[1].alma, 18); assert.strictEqual(s.players[0].alma, 15); assert.strictEqual(a.damage, 0);
  delete E.CARDS.t;
});

test('valores das cartas corrigidas', () => {
  const v = { alfred: [1, 1, 1], sold_valandur: [1, 2, 1], arthon: [2, 1, 1], ava: [2, 1, 2], amanda: [3, 2, 3], isabel: [3, 3, 2],
    fusao: [6, 5, 5], baldric: [2, 1, 3], baldric_up: [2, 2, 4], gorrion: [4, 3, 3], amalia: [5, 3, 3] };
  for (const [id, [c, p, h]] of Object.entries(v)) { const d = E.CARDS[id]; assert.deepStrictEqual([d.cost, d.power, d.health], [c, p, h], id); }
  assert.strictEqual(E.CARDS.amalia.barrier, 3);
});
test('Soldados de Valandur ganham e perdem o bônus', () => {
  const s = game(), sv = unit(s, 0, 'sold_valandur'); run(s); assert.strictEqual(E.power(sv), 2);
  unit(s, 1, 'baldric'); run(s); assert.strictEqual(E.power(sv), 2, 'Eldrac inimigo não conta');
  const c = card(s, 0, 'isabel'); act(s, { type: 'play', player: 0, card: c.uid });
  assert.strictEqual(E.power(sv), 3); assert.strictEqual(E.health(sv), 2);
  sv.damage = 1; const isa = s.players[0].board.find(u => u.id === 'isabel');
  const m = card(s, 1, 'mun_fogo'); act(s, { type: 'play', player: 1, card: m.uid, target: isa.uid }); act(s, { type: 'ok', player: 1 });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  assert(!alive(s, isa)); assert(!alive(s, sv), 'ferido, cai ao perder o bônus');
});
test('Gorrion atropela', () => {
  const s = game(), g = unit(s, 0, 'gorrion'), b = unit(s, 1, 'alfred'); fight(s, [g], { 0: b.uid });
  assert.strictEqual(s.players[1].alma, 18);
});
test('Incapacitante acumula e depois acaba', () => {
  const s = game(), a = unit(s, 1, 'amalia');
  for (let i = 0; i < 2; i++) {
    const c = card(s, 0, 'mun_incap'); s.priority = 0;
    act(s, { type: 'play', player: 0, card: c.uid, target: a.uid }); act(s, { type: 'ok', player: 0 });
    while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  }
  assert.strictEqual(E.lockCost(s, [a.uid]), 2);
  s.attackToken = 1; s.priority = 1; s.players[1].mana = 1;
  assert(!E.apply(s, { type: 'attack', player: 1, units: [a.uid] }).ok);
  s.players[1].mana = 5; act(s, { type: 'attack', player: 1, units: [a.uid] });
  assert.strictEqual(s.players[1].mana, 3);
  if (s.combat) act(s, { type: 'block', player: 0, blocks: {} });
  assert.strictEqual(a.lock, null);
});

test('efeitos: subida de nível, morte e magia são percebidas', () => {
  const fx = require('./src/fx.js');
  const s = game(); unit(s, 0, 'baldric'); const ava = unit(s, 0, 'ava'); run(s);
  const before = fx.snapshot(s);
  assert.deepStrictEqual(fx.diff(before, fx.snapshot(s), E.CARDS), []);
  const m = card(s, 0, 'mun_fogo'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: m.uid, target: ava.uid }); act(s, { type: 'ok', player: 0 });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  const names = fx.diff(before, fx.snapshot(s), E.CARDS).map(e => e[0]);
  for (const n of ['level', 'death', 'spell']) assert(names.includes(n), n + ' em ' + names);
  assert.deepStrictEqual(fx.diff(null, fx.snapshot(s), E.CARDS), []);
});

/* partidas aleatórias: nada pode travar nem quebrar os limites */
let finished = 0;
for (let g = 0; g < 600; g++) {
  let seed = g * 977 + 1;
  const r = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const s = E.createGame({ names: ['A', 'B'], decks: [E.DEFAULT_DECK, E.DEFAULT_DECK], seed: g });
  let steps = 0;
  try {
    while (s.phase !== 'over' && steps++ < 4000) {
      const p = E.whoActs(s), pl = s.players[p];
      let a;
      if (s.prompt) a = { type: 'answer', choice: s.prompt.type === 'ava' ? ['municao', 'pocao'][r(2)] : ['yes', 'no'][r(2)] };
      else if (s.phase === 'mulligan') a = { type: 'mulligan', uids: pl.hand.filter(() => r(3) === 0).map(c => c.uid) };
      else {
        const plays = pl.hand.map(c => ({ c, k: E.canPlay(s, p, c.uid) })).filter(x => x.k.ok);
        if (plays.length && r(3)) { const x = plays[r(plays.length)]; a = { type: 'play', card: x.c.uid, target: x.k.targets ? x.k.targets[r(x.k.targets.length)] : undefined }; }
        else if (E.context(s) === 'block') {
          const free = pl.board.slice(), blocks = {};
          s.combat.lanes.forEach((l, i) => { if (free.length && r(2)) { const b = free.pop(); if (E.canBlock(s, b.uid, l.a)) blocks[i] = b.uid; } });
          a = { type: 'block', blocks };
        } else if (E.canAttack(s, p) && r(2)) {
          let u = pl.board.filter(() => r(4)).map(x => x.uid);
          if (!u.length || E.lockCost(s, u) > pl.mana) u = pl.board.filter(x => !x.lock).map(x => x.uid);
          a = u.length ? { type: 'attack', units: u } : { type: 'ok' };
        } else a = { type: 'ok' };
      }
      a.player = p;
      const res = E.apply(s, a);
      assert(res.ok, JSON.stringify(a) + ' ' + res.error);
      for (const q of s.players) {
        assert(q.board.length <= 5, 'campo'); assert(q.hand.length <= 9, 'mão');
        assert(q.mana >= 0 && q.spellMana >= 0 && q.spellMana <= 3, 'mana');
        assert(q.board.every(u => E.health(u) > 0) || s.prompt || s.phase === 'over', 'morto em campo');
      }
      assert(!s.queue.length || s.prompt, 'fila parada');
      JSON.parse(JSON.stringify(s));
    }
    assert(s.phase === 'over', 'não terminou');
    finished++;
  } catch (e) { console.log('partida', g, e.message); process.exitCode = 1; break; }
}
console.log(passed + ' testes ok; ' + finished + ' partidas aleatórias terminadas');
