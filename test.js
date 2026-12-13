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
  assert.strictEqual(E.deckable().length, 38);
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
test('Fúria: +1/+1 só durante o ataque, e o fim dela não mata', () => {
  const s = game(), a = unit(s, 0, 'barbaros_deserto'); fight(s, [a], {});
  assert.strictEqual(s.players[1].alma, 17); assert.strictEqual(E.power(a), 2); assert(!a.fury);
  const t = game(), b = unit(t, 0, 'barbaros_deserto'), d = unit(t, 1, 'barbaros_deserto');
  t.players[1].board.length = 0; t.players[1].board.push(d);
  act(t, { type: 'attack', player: 0, units: [b.uid] });
  assert(b.fury && E.power(b) === 3 && E.health(b) === 2);
  b.damage = 1; act(t, { type: 'block', player: 1, blocks: {} });
  assert(alive(t, b) && !b.fury && b.damage === 0);
});
test('bloqueio: dano simultâneo e Barreira', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'sold_crimson'); fight(s, [a], { 0: b.uid });
  assert(!alive(s, b)); assert.strictEqual(a.damage, 2); assert.strictEqual(s.players[1].alma, 20);
});
test('Resiliência mantém 1 de Barreira', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'sold_crimson'); unit(s, 1, 'amalia'); card(s, 1, 'resiliencia');
  fight(s, [a], { 0: b.uid });
  assert.strictEqual(s.prompt.type, 'resiliencia');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(alive(s, b)); assert.strictEqual(b.barrier, 1); assert.strictEqual(b.damage, 0);
});
test('Flamejante: 1 de dano na Alma, e sobra vai para a Alma inimiga', () => {
  const s = game(), c = card(s, 0, 'mun_fogo');
  assert(E.canPlay(s, 0, c.uid).targets.includes('alma') && E.canPlay(s, 0, c.uid).targets.includes('foe_alma'));
  act(s, { type: 'play', player: 0, card: c.uid, target: 'foe_alma' }); act(s, { type: 'ok', player: 0 });
  assert.strictEqual(s.players[1].alma, 19);
  const s2 = game(), v = unit(s2, 1, 'alfred'); v.damage = 0; v.powerMod = 0; v.tempPower = 0; E.CARDS.alfred.health; const c2 = card(s2, 0, 'mun_fogo');
  act(s2, { type: 'play', player: 0, card: c2.uid, target: v.uid }); act(s2, { type: 'ok', player: 0 });
  assert(!alive(s2, v)); assert.strictEqual(s2.players[1].alma, 20);
  const s3 = game(), w = unit(s3, 1, 'alfred'); w.damage = 1; const c3 = card(s3, 0, 'mun_fogo');
  act(s3, { type: 'play', player: 0, card: c3.uid, target: w.uid }); act(s3, { type: 'ok', player: 0 });
  assert.strictEqual(s3.players[1].alma, 19);
});
test('Flamejante: Barreira conta antes da sobra', () => {
  const s = game(), v = unit(s, 1, 'sold_crimson'), c = card(s, 0, 'mun_fogo');
  act(s, { type: 'play', player: 0, card: c.uid, target: v.uid }); act(s, { type: 'ok', player: 0 });
  assert(alive(s, v)); assert.strictEqual(E.health(v), 2); assert.strictEqual(v.barrier, 0); assert.strictEqual(s.players[1].alma, 20);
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
  assert.strictEqual(s.prompt.type, 'municao'); act(s, { type: 'answer', player: 0, choice: 'mun_veneno' });
  const m = s.players[0].hand.find(c => c.id === 'mun_veneno'); assert(m); assert.strictEqual(E.costOf(m), 1);
  const e = card(s, 0, 'baldric'); run(s); assert.strictEqual(e.id, 'criar_mun');
  s.players[0].board = []; run(s); assert.strictEqual(e.id, 'baldric');
});
test('Baldric sobe de nível ao ver Ava cair, e a salvação funciona', () => {
  const s = game(), bal = unit(s, 0, 'baldric'), ava = unit(s, 1, 'ava'), c = card(s, 0, 'mun_fogo'); ava.damage = 1;
  act(s, { type: 'play', player: 0, card: c.uid, target: ava.uid }); act(s, { type: 'ok', player: 0 });
  assert.strictEqual(bal.id, 'baldric_up');
  bal.damage = 3; const v = unit(s, 1, 'gorrion'), c2 = card(s, 0, 'mun_fogo'); s.priority = 0;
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
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'amalia_up'), i = unit(s, 1, 'isabel'); card(s, 1, 'troca');
  fight(s, [a], { 0: b.uid }); assert.strictEqual(s.prompt.type, 'troca');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(!alive(s, i)); assert.strictEqual(b.barrier, 3);
});
test('Troca Rápida vale com Isabel também no combate', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), a2 = unit(s, 0, 'alfred'), b = unit(s, 1, 'amalia_up'), i = unit(s, 1, 'isabel'); card(s, 1, 'troca');
  fight(s, [a, a2], { 0: b.uid, 1: i.uid }); assert.strictEqual(s.prompt.type, 'troca');
  act(s, { type: 'answer', player: 1, choice: 'yes' });
  assert(!alive(s, i)); assert.strictEqual(b.barrier, 3);
});
test('Amanda reduz o ataque uma vez', () => {
  const s = game(), a = unit(s, 0, 'amalia_up'), m = unit(s, 1, 'amanda'); fight(s, [a], { 0: m.uid });
  assert.strictEqual(E.power(a), 4); assert(a.barrier === 1);
});
test('Gorrion e Amalia', () => {
  const s = game(), am = unit(s, 0, 'amalia_up'), g = card(s, 0, 'gorrion');
  act(s, { type: 'play', player: 0, card: g.uid }); assert.strictEqual(E.power(am), 6);
  endRound(s); assert.strictEqual(E.power(am), 6);
});
test('Amalia: ataca ao ser invocada com Barreira 2 e sobe de nível com 3 abates', () => {
  const s = game(), v = unit(s, 1, 'alfred'), c = card(s, 0, 'amalia');
  act(s, { type: 'play', player: 0, card: c.uid });
  s.queue.length && run(s);
  assert.strictEqual(s.prompt.type, 'target'); assert.strictEqual(s.prompt.kind, 'amalia');
  act(s, { type: 'answer', player: 0, choice: v.uid });
  const am = s.players[0].board.find(u => u.id === 'amalia');
  assert(!alive(s, v)); assert.strictEqual(am.damage, 0); assert.strictEqual(am.barrier, 0); assert.strictEqual(am.kills, 1);
  assert.strictEqual(s.players[1].alma, 20 - 3);
  am.kills = 1; const w = unit(s, 1, 'alfred'); s.players[0].board.forEach(u => { u.lock = null; });
  w.killer = am.uid; w.damage = 1; run(s); s.queue.unshift({ op: 'deaths' }); run(s);
  assert.strictEqual(am.id, 'amalia_up'); assert.strictEqual(am.barrier, 3);
});
test('campo cheio: só com swap, destruindo uma unidade escolhida', () => {
  const s = game();
  const us = [0,1,2,3,4].map(() => unit(s, 0, 'lobo'));
  const c = card(s, 0, 'lobo');
  assert(!E.canPlay(s, 0, c.uid).ok);
  s.swap = true;
  const ck = E.canPlay(s, 0, c.uid);
  assert(ck.ok && ck.replace.length === 5);
  assert(!E.apply(s, { type: 'play', player: 0, card: c.uid }).ok);
  act(s, { type: 'play', player: 0, card: c.uid, replace: us[2].uid });
  assert(!alive(s, us[2]) && s.players[0].board.length === 5);
});
test('magia rápida fica escondida do oponente e pode ser retirada antes de confirmar', () => {
  const s = game();
  const c = card(s, 0, 'escudo_roch'); const u = unit(s, 0, 'lobo');
  const m0 = s.players[0].mana;
  act(s, { type: 'play', player: 0, card: c.uid, target: u.uid });
  assert(s.added && s.stack.length === 1);
  const v = E.viewFor(s, 1);
  assert.strictEqual(v.stack[0].id, null);
  assert(!JSON.stringify(v.log).includes('Escudo'));
  assert(!E.apply(s, { type: 'retract', player: 1 }).ok);
  act(s, { type: 'retract', player: 0 });
  assert(!s.added && s.stack.length === 0 && s.players[0].mana === m0 && s.players[0].hand.some(h => h.uid === c.uid));
  unit(s, 1, 'lobo'); card(s, 1, 'escudo_roch');
  act(s, { type: 'play', player: 0, card: c.uid, target: u.uid });
  act(s, { type: 'ok', player: 0 });
  assert.strictEqual(E.viewFor(s, 1).stack[0].id, 'escudo_roch');
  assert(!E.apply(s, { type: 'retract', player: s.priority }).ok);
});
test('Escudo Rochoso dá Barreira 2; Resiliência cria Amalia no baralho', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), c = card(s, 0, 'escudo_roch');
  act(s, { type: 'play', player: 0, card: c.uid, target: a.uid }); act(s, { type: 'ok', player: 0 });
  assert.strictEqual(a.barrier, 2);
  const s2 = game(), x = unit(s2, 0, 'gorrion'), y = unit(s2, 1, 'sold_crimson'); unit(s2, 1, 'amalia'); card(s2, 1, 'resiliencia');
  const n = s2.players[1].deck.length;
  fight(s2, [x], { 0: y.uid }); act(s2, { type: 'answer', player: 1, choice: 'yes' });
  assert.strictEqual(s2.players[1].deck.length, n + 1);
});

test('mulligan dos dois ao mesmo tempo e passe automático sem jogadas', () => {
  const s = E.createGame({ names: ['A', 'B'], decks: [E.DEFAULT_DECK, E.DEFAULT_DECK], seed: 3, firstPlayer: 0, autoPass: true });
  act(s, { type: 'mulligan', player: 1, uids: [] });
  assert.strictEqual(s.phase, 'mulligan');
  const idle = E.idleActions(s); assert.strictEqual(idle.length, 1); assert.strictEqual(idle[0].player, 0);
  act(s, idle[0]); assert.strictEqual(s.phase, 'play');
  for (const p of s.players) { p.hand = []; }
  s.priority = 0; E._internal.autoAdvance(s);
  assert(s.round >= 2, 'sem jogadas, as rodadas passam sozinhas');
  const s2 = game(); assert.deepStrictEqual(E.idleActions(s2).map(a => a.type), ['ok']);
});

test('Espada e Escudo: só oferece o que está no baralho', () => {
  const mk = keep => { const s = game(); s.players[0].deck = s.players[0].deck.filter(c => c.id !== 'espada' && c.id !== 'escudo'); for (const id of keep) s.players[0].deck.push(E._internal.makeCard(s, id)); return s; };
  let s = mk(['escudo']); let c = card(s, 0, 'espada_escudo'); const n = s.players[0].deck.length;
  s.players[0].mana = 9; act(s, { type: 'play', player: 0, card: c.uid }); for (let k = 0; k < 4 && s.stack.length && !s.prompt; k++) act(s, { type: 'ok', player: E.whoActs(s) });
  assert(!s.prompt); assert(s.players[0].hand.some(x => x.id === 'escudo')); assert(s.players[0].deck.some(x => x.id === 'timur'));
  s = mk([]); c = card(s, 0, 'espada_escudo'); s.players[0].mana = 9; act(s, { type: 'play', player: 0, card: c.uid }); for (let k = 0; k < 4 && s.stack.length && !s.prompt; k++) act(s, { type: 'ok', player: E.whoActs(s) });
  assert(!s.prompt); assert(!s.players[0].hand.some(x => x.id === 'escudo' || x.id === 'espada'));
  s = mk(['escudo', 'espada']); c = card(s, 0, 'espada_escudo'); s.players[0].mana = 9; act(s, { type: 'play', player: 0, card: c.uid }); for (let k = 0; k < 4 && s.stack.length && !s.prompt; k++) act(s, { type: 'ok', player: E.whoActs(s) });
  assert.strictEqual(s.prompt.type, 'equip'); assert.deepStrictEqual(s.prompt.options, ['espada', 'escudo']);
});

test('Arthon, Alfred, Isabel, Ava', () => {
  const s = game();
  const play = id => { const c = card(s, 0, id); s.priority = 0; act(s, { type: 'play', player: 0, card: c.uid }); };
  play('arthon'); assert.strictEqual(s.prompt.type, 'municao'); act(s, { type: 'answer', player: 0, choice: 'mun_incap' });
  assert.strictEqual(s.players[0].hand[0].id, 'mun_incap'); play('alfred');
  assert.strictEqual(E.costOf(s.players[0].hand[0]), 0);
  play('isabel'); assert(s.players[0].hand.some(c => c.id === 'troca'));
  play('ava'); assert.strictEqual(s.prompt.type, 'ava'); act(s, { type: 'answer', player: 0, choice: 'pocao' });
  assert(s.players[0].hand.some(c => c.id === 'pocao'));
  endRound(s); assert(!s.players[0].hand.some(c => c.id === 'troca'));
});
test('Ava cria a Munição escolhida', () => {
  const s = game(), c = card(s, 0, 'ava'); act(s, { type: 'play', player: 0, card: c.uid });
  act(s, { type: 'answer', player: 0, choice: 'mun_fogo' }); assert.deepStrictEqual(s.players[0].hand.map(x => x.id), ['mun_fogo']);
});
test('Baldric II escolhe a Munição no início da rodada', () => {
  const s = game(); unit(s, 0, 'baldric_up'); endRound(s);
  assert.strictEqual(s.prompt.type, 'municao'); assert.strictEqual(s.prompt.player, 0);
  act(s, { type: 'answer', player: 0, choice: 'mun_incap' }); assert(s.players[0].hand.some(c => c.id === 'mun_incap')); assert(!s.prompt);
});
test('Helena entra com as Espadas: +1 de ataque, Ataque Duplo, e a carta volta', () => {
  const s = game(), c = card(s, 0, 'helena'); act(s, { type: 'play', player: 0, card: c.uid });
  const h = s.players[0].board[0]; assert.deepStrictEqual(h.equip, ['espadas']); assert.strictEqual(E.power(h), 3);
  s.priority = 0; fight(s, [h], {}); assert.strictEqual(s.players[1].alma, 14);
  h.damage = 2; s.queue.push({ op: 'deaths' }); run(s); assert(s.players[0].hand.some(x => x.id === 'espadas'));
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
    fusao: [6, 5, 5], baldric: [2, 1, 3], baldric_up: [2, 2, 4], gorrion: [4, 3, 3], amalia: [5, 4, 4], amalia_up: [5, 5, 5] };
  for (const [id, [c, p, h]] of Object.entries(v)) { const d = E.CARDS[id]; assert.deepStrictEqual([d.cost, d.power, d.health], [c, p, h], id); }
  assert.strictEqual(E.CARDS.amalia_up.barrier, 3);
});
test('Soldados de Valandur ganham e perdem o bônus', () => {
  const s = game(), sv = unit(s, 0, 'sold_valandur'); run(s); assert.strictEqual(E.power(sv), 2);
  unit(s, 1, 'baldric'); run(s); assert.strictEqual(E.power(sv), 2, 'Eldrac inimigo não conta');
  const c = card(s, 0, 'isabel'); act(s, { type: 'play', player: 0, card: c.uid });
  assert.strictEqual(E.power(sv), 3); assert.strictEqual(E.health(sv), 2);
  sv.damage = 1; const isa = s.players[0].board.find(u => u.id === 'isabel'); isa.damage = 1;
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
  const s = game(); unit(s, 0, 'baldric'); const ava = unit(s, 0, 'ava'); ava.damage = 1; run(s);
  const before = fx.snapshot(s);
  assert.deepStrictEqual(fx.diff(before, fx.snapshot(s), E.CARDS), []);
  const m = card(s, 0, 'mun_fogo'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: m.uid, target: ava.uid }); act(s, { type: 'ok', player: 0 });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  const names = fx.diff(before, fx.snapshot(s), E.CARDS).map(e => e[0]);
  for (const n of ['level', 'death', 'spell']) assert(names.includes(n), n + ' em ' + names);
  assert.deepStrictEqual(fx.diff(null, fx.snapshot(s), E.CARDS), []);
});

/* ---------- deck do Timur ---------- */
const TIMUR = E.PRESETS[1].cards;
const play = (s, p, id, target) => { const c = card(s, p, id); s.priority = p; act(s, { type: 'play', player: p, card: c.uid, target }); return c; };
const settle = s => { let n = 0; while (s.stack.length && !s.prompt && n++ < 20) act(s, { type: 'ok', player: s.priority }); };
const answer = (s, choice) => act(s, { type: 'answer', player: s.prompt.player, choice });

test('decks prontos válidos e limite de duas regiões', () => {
  for (const pr of E.PRESETS) assert(E.checkDeck(pr.cards).ok, pr.id + ' ' + E.checkDeck(pr.cards).errors);
  assert.deepStrictEqual(E.regionsOf(TIMUR), ['Panko', 'Fordoho']);
  assert.deepStrictEqual(E.regionsOf(E.DEFAULT_DECK), ['Valandur', 'Crimson']);
  const mix = Object.assign({}, E.DEFAULT_DECK, { escudo_roch: 0, ritmo: 3 });
  assert(!E.checkDeck(mix).ok && /regiões/.test(E.checkDeck(mix).errors.join()));
  for (const id of ['timur_up', 'espada', 'escudo', 'lobo', 'espada_escudo']) assert(!E.deckable().includes(id), id);
});
test('cartas neutras (poções) entram em deck com duas regiões', () => {
  const d = Object.assign({}, E.DEFAULT_DECK);
  const tira = Object.keys(d).find(id => d[id] >= 2 && E.CARDS[id].type !== 'campeao');
  d[tira] -= 2; d.pocao = 1; d.pocao_mana = 1;
  assert.deepStrictEqual(E.regionsOf(d), ['Valandur', 'Crimson']);
  assert(E.checkDeck(d).ok, JSON.stringify(E.checkDeck(d).errors));
});
test('valores das cartas de Panko e Fordoho', () => {
  const v = { sold_panko: [1, 2, 1], luxan: [3, 2, 2], frederick: [3, 1, 5], carlos: [4, 3, 3], filipe: [4, 3, 2], victor: [6, 5, 4], timur: [4, 4, 4], timur_up: [4, 5, 5], lobo: [2, 2, 2] };
  for (const [id, [c, p, h]] of Object.entries(v)) { const d = E.CARDS[id]; assert.deepStrictEqual([d.cost, d.power, d.health], [c, p, h], id); }
  assert.deepStrictEqual(['corrente', 'comprar_equip', 'espada_escudo', 'ritmo', 'espada', 'escudo'].map(id => E.CARDS[id].cost), [7, 1, 2, 4, 3, 2]);
});
test('Timur cria os equipamentos, equipa os dois e sobe de nível', () => {
  const s = game(), before = s.players[0].deck.length;
  play(s, 0, 'timur');
  assert.strictEqual(s.players[0].deck.length, before + 2);
  const t = s.players[0].board[0];
  play(s, 0, 'espada', t.uid); assert.strictEqual(s.priority, 1, 'equipar passa a vez'); assert.strictEqual(t.id, 'timur');
  const again = card(s, 0, 'espada'); assert(!E.canPlay(s, 0, again.uid).ok, 'duas espadas não');
  s.players[0].mana = 9;
  play(s, 0, 'escudo', t.uid);
  assert.strictEqual(t.id, 'timur_up'); assert.strictEqual(E.power(t), 5); assert.strictEqual(E.health(t), 6);
  assert(s.players[0].leveled.includes('timur'));
  const second = card(s, 0, 'timur_up'); run(s); assert.strictEqual(second.id, 'espada_escudo');
  s.players[0].board = []; run(s); assert.strictEqual(second.id, 'timur_up');
});
test('Timur: Barreira opcional e Paralisar no início da rodada', () => {
  const s = game(), t = unit(s, 0, 'timur_up'), foe = unit(s, 1, 'gorrion');
  endRound(s);
  assert.strictEqual(s.prompt.kind, 'barrier'); answer(s, t.uid); assert.strictEqual(t.barrier, 1);
  assert.strictEqual(s.prompt.kind, 'stun'); assert(!s.prompt.optional); answer(s, foe.uid);
  assert(foe.stun && !s.prompt);
  assert(!E.canBlock(s, foe.uid, t.uid)); assert(!E.canAttack(s, 1));
  endRound(s); assert.strictEqual(s.prompt.kind, 'stun', 'sem aliado sem Barreira, não pergunta'); answer(s, foe.uid); assert(foe.stun);
});
test('Escudo salva uma vez e quebra', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'alfred'); b.equip = ['escudo'];
  fight(s, [a], { 0: b.uid }); assert.strictEqual(s.prompt.type, 'escudo'); answer(s, 'yes');
  assert(alive(s, b)); assert.strictEqual(E.health(b), 1); assert.deepStrictEqual(b.equip, []);
  const s2 = game(), a2 = unit(s2, 0, 'gorrion'), b2 = unit(s2, 1, 'alfred'); b2.equip = ['escudo'];
  fight(s2, [a2], { 0: b2.uid }); answer(s2, 'no'); assert(!alive(s2, b2));
});
test('Espada ganha +1/+1 por abate, até +3', () => {
  const s = game(), a = unit(s, 0, 'victor'); a.equip = ['espada'];
  const b = unit(s, 1, 'alfred'); fight(s, [a], { 0: b.uid });
  assert.strictEqual(a.honor, 1); assert.strictEqual(E.power(a), 6);
  a.honor = 3; const c = unit(s, 1, 'alfred'); s.priority = 0; s.tokenUsed = false; s.combat = null; fight(s, [a], { 0: c.uid }); assert.strictEqual(a.honor, 3);
});
test('Soldados de Panko ferem a Alma ao atacar, mesmo bloqueados', () => {
  const s = game(), a = unit(s, 0, 'sold_panko'), b = unit(s, 1, 'amalia_up'); fight(s, [a], { 0: b.uid });
  assert.strictEqual(s.players[1].alma, 19);
  const s2 = game(), x = unit(s2, 0, 'sold_panko'); s2.players[1].alma = 1;
  act(s2, { type: 'attack', player: 0, units: [x.uid] }); assert.strictEqual(s2.phase, 'over'); assert.strictEqual(s2.winner, 0);
});
test('Filipe fere ao entrar e chama o Lobo uma vez só', () => {
  const s = game(), v = unit(s, 1, 'alfred');
  play(s, 0, 'filipe'); assert.strictEqual(s.prompt.kind, 'filipe'); answer(s, v.uid); assert(!alive(s, v));
  const f = s.players[0].board[0]; s.priority = 0;
  act(s, { type: 'attack', player: 0, units: [f.uid] });
  assert.deepStrictEqual(s.players[0].board.map(u => u.id), ['filipe', 'lobo']);
  assert.strictEqual(s.players[1].alma, 15, 'Filipe 3 + Lobo 2 sem bloqueadores');
  s.priority = 0; s.tokenUsed = false; act(s, { type: 'attack', player: 0, units: [f.uid] });
  assert.strictEqual(s.players[0].board.length, 2);
});
test('Carlos obriga o bloqueio', () => {
  const s = game(); unit(s, 0, 'carlos'); const x = unit(s, 1, 'alfred'), y = unit(s, 1, 'gorrion');
  s.attackToken = 1; endRound(s);
  assert.strictEqual(s.attackToken, 0); assert.strictEqual(s.prompt.kind, 'taunt'); answer(s, x.uid);
  const c = s.players[0].board[0]; act(s, { type: 'attack', player: 0, units: [c.uid] });
  assert.deepStrictEqual(E.forcedBlocks(s), { 0: x.uid });
  assert(!E.apply(s, { type: 'block', player: 1, blocks: {} }).ok);
  assert(!E.apply(s, { type: 'block', player: 1, blocks: { 0: y.uid } }).ok);
  act(s, { type: 'block', player: 1, blocks: { 0: x.uid } });
});
test('Victor ganha ataque por inimigo até a próxima rodada', () => {
  const s = game(); unit(s, 1, 'alfred'); unit(s, 1, 'ava');
  play(s, 0, 'victor'); const v = s.players[0].board[0]; assert.strictEqual(E.power(v), 7);
  endRound(s); assert.strictEqual(E.power(v), 5);
});
test('Luxan dá a ficha de ataque sem tirar a do oponente', () => {
  const s = game(); s.attackToken = 1;
  play(s, 0, 'luxan'); s.priority = 0; assert(E.canAttack(s, 0));
  fight(s, [s.players[0].board[0]], {}); assert(!E.hasToken(s, 0)); assert(E.hasToken(s, 1));
});
test('Frederick: +0/+1 à direita ao atacar', () => {
  const s = game(), f = unit(s, 0, 'frederick'), r = unit(s, 0, 'amanda'), b = unit(s, 1, 'sold_valandur');
  r.damage = 1; fight(s, [f, r], { 1: b.uid });
  assert(alive(s, r) || s.prompt, 'com +1 sobrevive');
  assert.strictEqual(r.bless, 1);
});
test('Frederick não dá bônus a quem não está no combate', () => {
  const s = game(), f = unit(s, 0, 'frederick'), r = unit(s, 0, 'alfred'), x = unit(s, 0, 'gorrion'); unit(s, 1, 'ava'); card(s, 1, 'mun_fogo');
  act(s, { type: 'attack', player: 0, units: [x.uid] });
  assert.strictEqual(r.bless, 0, 'no banco'); assert.strictEqual(f.bless, 0);
  const s2 = game(), a = unit(s2, 0, 'gorrion'), g = unit(s2, 1, 'frederick'), h = unit(s2, 1, 'alfred'); card(s2, 1, 'mun_fogo');
  act(s2, { type: 'attack', player: 0, units: [a.uid] });
  act(s2, { type: 'block', player: 1, blocks: { 0: g.uid } });
  assert.strictEqual(h.bless, 0, 'defendendo');
});
test('Frederick: +0/+1 à direita também ao bloquear', () => {
  const s = game(), a1 = unit(s, 0, 'gorrion'), a2 = unit(s, 0, 'amanda'), g = unit(s, 1, 'frederick'), h = unit(s, 1, 'alfred');
  act(s, { type: 'attack', player: 0, units: [a1.uid, a2.uid] });
  act(s, { type: 'block', player: 1, blocks: { 0: g.uid, 1: h.uid } });
  assert.strictEqual(h.bless, 1);
});
test('cartas novas: Faelin, Machado, Poções e Marko na montagem', () => {
  for (const id of ['faelin', 'machado', 'pocao', 'pocao_mana', 'marko']) assert(E.deckable().includes(id), id);
  assert(!E.deckable().includes('marko_up'));
  const v = { faelin: [2, 1, 3], marko: [5, 4, 4], marko_up: [5, 5, 5] };
  for (const [id, [c, a, h]] of Object.entries(v)) assert.deepStrictEqual([E.CARDS[id].cost, E.CARDS[id].power, E.CARDS[id].health], [c, a, h], id);
  assert.strictEqual(Object.values(E.PRESETS[1].cards).reduce((a, b) => a + b, 0), 30);
});
test('Faelin: Elusivo e 1 de dano a qualquer coisa no início da rodada', () => {
  const s = game(), f = unit(s, 0, 'faelin'), x = unit(s, 1, 'alfred'), y = unit(s, 1, 'faelin');
  assert(!E.canBlock(s, x.uid, f.uid) && E.canBlock(s, y.uid, f.uid));
  endRound(s);
  assert.strictEqual(s.prompt.kind, 'faelin');
  assert(s.prompt.targets.includes('foe_alma') && s.prompt.targets.includes('alma') && s.prompt.targets.includes(x.uid));
  while (s.prompt && s.prompt.source !== f.uid) answer(s, 'foe_alma');
  answer(s, x.uid);
  assert(!alive(s, x));
  const before = s.players[1].alma;
  endRound(s); while (s.prompt && s.prompt.kind === 'faelin') answer(s, s.prompt.player === 0 ? 'foe_alma' : 'alma');
  assert.strictEqual(s.players[1].alma, before - 2);
});
test('Machado do Colosso: +1/+0 e Atropelar', () => {
  const s = game(), u = unit(s, 0, 'alfred'), c = card(s, 0, 'machado');
  act(s, { type: 'play', player: 0, card: c.uid, target: u.uid });
  assert.strictEqual(E.power(u), 2); assert(E.hasKw(u, 'atropelar'));
});
test('Poção de Mana recupera a reserva', () => {
  const s = game(); s.players[0].spellMana = 0; const c = card(s, 0, 'pocao_mana');
  act(s, { type: 'play', player: 0, card: c.uid });
  while (s.stack.length || s.priority !== 0) act(s, { type: 'ok', player: s.priority });
  assert.strictEqual(s.players[0].spellMana, 3);
});
test('Marko: -1 de mana do oponente, Escudo de Feitiço, Desafiador e nível 2', () => {
  const s = game(), m = unit(s, 0, 'marko'), x = unit(s, 1, 'alfred'), y = unit(s, 1, 'amanda');
  endRound(s);
  assert.strictEqual(s.players[1].mana, s.players[1].maxMana - 1);
  assert.strictEqual(s.players[0].mana, s.players[0].maxMana);
  /* Escudo de Feitiço anula a primeira magia do inimigo */
  s.priority = 1; s.players[1].mana = 9; const mf = card(s, 1, 'mun_fogo'), mf2 = card(s, 1, 'mun_fogo');
  act(s, { type: 'play', player: 1, card: mf.uid, target: m.uid });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  assert.strictEqual(m.damage, 0); assert(!E.hasKw(m, 'escudo_feitico'));
  s.priority = 1;
  act(s, { type: 'play', player: 1, card: mf2.uid, target: m.uid });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  assert.strictEqual(m.damage, 1);
  /* terceira magia vista: sobe de nível e destrói a reserva do oponente */
  s.priority = 0; s.players[0].mana = 9; const r = card(s, 0, 'mun_fogo');
  assert.strictEqual(s.players[0].markoSpells, 2);
  act(s, { type: 'play', player: 0, card: r.uid, target: 'foe_alma' });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  assert.strictEqual(m.id, 'marko_up');
  assert.strictEqual(s.players[1].spellMana, 0); assert(s.players[1].noReserve);
  endRound(s); while (s.prompt) answer(s, s.prompt.optional ? 'skip' : s.prompt.targets[0]);
  assert.strictEqual(s.players[1].spellMana, 0, 'reserva continua destruída');
});
test('Transfiguração Divina: magia do Marko, +2/+2, Atropelar, Barreira 2, imune a magias baratas até o fim da rodada', () => {
  const s = game(), m = unit(s, 0, 'marko'), c = card(s, 0, 'marko');
  E._internal.run(s);
  E.apply(s, { type: 'ok', player: 1 }); s.priority = 0;
  const h = s.players[0].hand.find(x => x.uid === c.uid);
  assert.strictEqual(h.id, 'transfiguracao', 'cópia vira a magia');
  act(s, { type: 'play', player: 0, card: c.uid });
  while (s.stack.length) act(s, { type: 'ok', player: s.priority });
  assert(m.tf); assert.strictEqual(E.power(m), 6); assert.strictEqual(E.health(m), 6);
  assert(E.hasKw(m, 'atropelar')); assert.strictEqual(m.barrier, 2);
  s.priority = 1; s.players[1].mana = 9; const mf = card(s, 1, 'mun_fogo');
  assert(!E.canPlay(s, 1, mf.uid).targets.includes(m.uid), 'Munição (2) não mira o Marko');
  m.damage = 5;
  endRound(s); while (s.prompt) answer(s, s.prompt.optional ? 'skip' : s.prompt.targets[0]);
  assert(!m.tf); assert(alive(s, m)); assert.strictEqual(E.power(m), 4); assert.strictEqual(m.barrier, 0);
  assert(!E.hasKw(m, 'atropelar')); assert.strictEqual(E.health(m), 1);
});
test('Desafiador obriga o inimigo escolhido a bloquear', () => {
  const s = game(), m = unit(s, 0, 'marko'), x = unit(s, 1, 'alfred'), y = unit(s, 1, 'amanda');
  act(s, { type: 'attack', player: 0, units: [m.uid] });
  assert.strictEqual(s.prompt.kind, 'desafio'); assert(s.prompt.optional);
  answer(s, y.uid);
  const r = E.apply(s, { type: 'block', player: 1, blocks: {} });
  assert(!r.ok);
  act(s, { type: 'block', player: 1, blocks: { 0: y.uid } });
  while (s.combat) act(s, { type: 'ok', player: s.priority });
  assert(!alive(s, y)); assert.strictEqual(y.taunt === null || !alive(s, y), true);
});
test('Desafiador escolhido no posicionamento do ataque (sem pergunta depois)', () => {
  let s = game(), m = unit(s, 0, 'marko'), x = unit(s, 1, 'alfred'), y = unit(s, 1, 'amanda');
  act(s, { type: 'attack', player: 0, units: [m.uid], challenges: { [m.uid]: y.uid } });
  assert(!s.prompt || s.prompt.kind !== 'desafio', 'não pergunta de novo');
  assert.strictEqual(y.taunt, m.uid); assert(y.challenged);
  assert(!E.apply(s, { type: 'block', player: 1, blocks: {} }).ok, 'o desafiado é obrigado a bloquear');
  /* 0 = escolheu não desafiar: ninguém é obrigado e não há pergunta */
  s = game(); m = unit(s, 0, 'marko'); x = unit(s, 1, 'alfred');
  act(s, { type: 'attack', player: 0, units: [m.uid], challenges: { [m.uid]: 0 } });
  assert(!s.prompt || s.prompt.kind !== 'desafio'); assert(!x.taunt);
  /* alvo inválido (unidade própria) ou quem não tem Desafiador: recusado */
  s = game(); m = unit(s, 0, 'marko'); const z = unit(s, 0, 'alfred'); x = unit(s, 1, 'alfred');
  assert(!E.apply(s, { type: 'attack', player: 0, units: [m.uid], challenges: { [m.uid]: z.uid } }).ok);
  assert(!E.apply(s, { type: 'attack', player: 0, units: [m.uid, z.uid], challenges: { [z.uid]: x.uid } }).ok);
});
test('Frederick leva o golpe no lugar de um aliado, uma vez por batalha', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'alfred'), f = unit(s, 1, 'frederick');
  fight(s, [a], { 0: b.uid }); assert.strictEqual(s.prompt.type, 'frederick'); answer(s, 'yes');
  assert(alive(s, b)); assert.strictEqual(f.damage, 3); assert.strictEqual(f.guardUsed, false);
});
test('roteiro do combate: ordem da esquerda para a direita, Ataque Rápido e Atropelar', () => {
  const s = game(), a = unit(s, 0, 'carlos'), b = unit(s, 0, 'gorrion'), x = unit(s, 1, 'victor'), y = unit(s, 1, 'arthon');
  fight(s, [a, b], { 0: x.uid, 1: y.uid });
  let n = 0; while ((s.combat || s.prompt) && n++ < 10) act(s, { type: 'ok', player: s.priority });
  const f = s.replay.filter(r => r.type === 'strike');
  assert.deepStrictEqual(f.map(r => r.hits.map(h => h.src)), [[a.uid], [x.uid], [b.uid, y.uid]]);
  assert.strictEqual(f[2].hits[0].through, 2, 'sobra do Gorrion vai para a Alma');
});
test('roteiro de efeitos: Escudo da Ignorância e Baldric que se reconstrói', () => {
  const s = game(), t = unit(s, 0, 'timur'), x = unit(s, 1, 'victor');
  x.bless = 9;
  t.equip.push('escudo'); t.damage = 3;
  fight(s, [t], { 0: x.uid });
  let n = 0; while (!s.prompt && s.combat && n++ < 10) act(s, { type: 'ok', player: s.priority });
  act(s, { type: 'answer', player: s.prompt.player, choice: 'yes' });
  assert(s.replay.some(f => f.kind === 'escudo' && f.uid === t.uid));
  const r = game(), b = unit(r, 0, 'baldric_up'), y = unit(r, 1, 'victor');
  b.damage = E.maxHealth(b) - 1;
  fight(r, [b], { 0: y.uid });
  n = 0; while (r.combat && !r.prompt && n++ < 10) act(r, { type: 'ok', player: r.priority });
  const f = r.replay.find(g => g.kind === 'renasce');
  assert(f && f.uid === b.uid && f.victim === y.uid && E.health(f.after.units[0][0]) === 1);
});
test('Ataque Duplo golpeia duas vezes', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'victor');
  play(s, 0, 'ritmo', a.uid); act(s, { type: 'ok', player: 0 }); settle(s);
  assert(a.extra.includes('ataque_duplo'));
  s.priority = 0; fight(s, [a], { 0: b.uid });
  assert(!alive(s, b), '3 + 3 contra 4 de vida'); assert(!alive(s, a), 'leva o contra-golpe de 5');
  const s2 = game(), c = unit(s2, 0, 'alfred'); c.extra = ['ataque_duplo']; fight(s2, [c], {});
  assert.strictEqual(s2.players[1].alma, 18);
});
test('Corrente de Trovões: golpes em ordem até o aliado cair', () => {
  const s = game(), me = unit(s, 0, 'gorrion'), a = unit(s, 1, 'alfred'), b = unit(s, 1, 'sold_valandur'), c = unit(s, 1, 'ava');
  const k = card(s, 0, 'corrente');
  assert(!E.apply(s, { type: 'play', player: 0, card: k.uid, target: [me.uid] }).ok);
  assert(!E.apply(s, { type: 'play', player: 0, card: k.uid, target: [a.uid, me.uid] }).ok);
  act(s, { type: 'play', player: 0, card: k.uid, target: [me.uid, a.uid, b.uid, c.uid] });
  act(s, { type: 'ok', player: 0 }); settle(s);
  assert(!alive(s, a) && !alive(s, b)); assert(!alive(s, me), 'caiu no segundo golpe'); assert(alive(s, c));
});
test('Comprar Equipamento é rápido', () => {
  const s = game(); const pl = s.players[0];
  assert.strictEqual(E.CARDS.comprar_equip.speed, 'rapido');
  pl.deck.unshift(makeCard(s, 'espada'));
  play(s, 0, 'comprar_equip'); act(s, { type: 'ok', player: 0 }); settle(s); assert.deepStrictEqual(pl.hand.map(c => c.id), ['espada']);
  const a = unit(s, 0, 'gorrion'), k = card(s, 0, 'comprar_equip'); unit(s, 1, 'alfred'); s.priority = 0;
  act(s, { type: 'attack', player: 0, units: [a.uid] });
  if (s.priority === 1) act(s, { type: 'block', player: 1, blocks: {} });
  assert(E.canPlay(s, 0, k.uid).ok, 'vale em combate');
});
test('cópia do Timur vira a magia dele e volta', () => {
  const s = game(), pl = s.players[0], c = card(s, 0, 'timur'), d = card(s, 0, 'timur');
  act(s, { type: 'play', player: 0, card: c.uid });
  assert.strictEqual(d.id, 'espada_escudo');
  const before = pl.deck.length;
  s.priority = 0; act(s, { type: 'play', player: 0, card: d.uid }); act(s, { type: 'ok', player: 0 }); settle(s);
  assert.strictEqual(s.prompt.type, 'equip'); answer(s, 'escudo');
  assert.deepStrictEqual(pl.hand.map(x => x.id), ['escudo']);
  assert(pl.deck.some(x => x.id === 'timur')); assert(pl.deck.length <= before + 1);
  const e = card(s, 0, 'timur'); run(s); assert.strictEqual(e.id, 'espada_escudo');
  pl.board = []; run(s); assert.strictEqual(e.id, 'timur');
});
test('equipamentos voltam para a mão quando a unidade cai', () => {
  const s = game(), a = unit(s, 0, 'victor'), b = unit(s, 1, 'alfred'); b.equip = ['espada'];
  fight(s, [a], { 0: b.uid }); assert.deepStrictEqual(s.players[1].hand.map(c => c.id), ['espada']);
  const s2 = game(), a2 = unit(s2, 0, 'victor'), b2 = unit(s2, 1, 'alfred'); b2.equip = ['espada', 'escudo'];
  fight(s2, [a2], { 0: b2.uid }); answer(s2, 'no');
  assert.deepStrictEqual(s2.players[1].hand.map(c => c.id).sort(), ['escudo', 'espada']);
});
test('Lobo sem espaço é destruído', () => {
  const s = game(), f = unit(s, 0, 'filipe'); for (let i = 0; i < 4; i++) unit(s, 0, 'alfred');
  act(s, { type: 'attack', player: 0, units: [f.uid] });
  assert.strictEqual(s.players[0].board.length, 5); assert(!s.players[0].board.some(u => u.id === 'lobo'));
  assert(s.log.some(l => /Lobo Atroz é destruído/.test(l.text)));
});
test('Oculto: sem magia como alvo durante o combate', () => {
  const s = game(), c = unit(s, 0, 'carlos'), o = unit(s, 1, 'gorrion'), m = card(s, 1, 'mun_fogo');
  s.priority = 1; assert(E.canPlay(s, 1, m.uid).targets.includes(c.uid), 'fora do combate pode');
  s.priority = 0; act(s, { type: 'attack', player: 0, units: [c.uid] });
  const k = E.canPlay(s, 1, m.uid);
  assert(k.ok && k.targets.includes(o.uid) && !k.targets.includes(c.uid));
  assert(!E.apply(s, { type: 'play', player: 1, card: m.uid, target: c.uid }).ok);
});
test('Frederick: bônus permanente, acumula a cada ataque', () => {
  const s = game(), f = unit(s, 0, 'frederick'), r = unit(s, 0, 'alfred'); unit(s, 1, 'gorrion'); card(s, 1, 'mun_fogo');
  act(s, { type: 'attack', player: 0, units: [f.uid, r.uid] });
  assert.strictEqual(E.health(r), 2, 'antes dos bloqueios');
  act(s, { type: 'block', player: 1, blocks: {} });
  let n = 0; while (s.combat && n++ < 10) act(s, { type: 'ok', player: s.priority });
  assert.strictEqual(r.bless, 1); assert.strictEqual(E.health(r), 2, 'continua depois do combate');
  s.players[0].board.splice(0, 1);
  assert.strictEqual(E.health(r), 2, 'continua sem o Frederick');
  s.players[0].board.unshift(f); s.attackToken = 0; s.tokenUsed = false; s.priority = 0;
  act(s, { type: 'attack', player: 0, units: [f.uid, r.uid] });
  assert.strictEqual(r.bless, 2);
});
test('Escudo salva quem tinha o bônus do Frederick', () => {
  const s = game(); unit(s, 0, 'gorrion');
  const f = unit(s, 1, 'frederick'), r = unit(s, 1, 'carlos'), a2 = unit(s, 0, 'alfred');
  r.equip = ['escudo']; r.damage = 2;
  fight(s, [s.players[0].board[0], a2], { 0: r.uid, 1: f.uid });
  let n = 0; while ((s.prompt || s.combat) && n++ < 10) { if (s.prompt) answer(s, s.prompt.type === 'escudo' ? 'yes' : 'no'); else act(s, { type: 'ok', player: s.priority }); }
  assert(alive(s, r)); assert(E.health(r) >= 1);
});

/* partidas aleatórias: nada pode travar nem quebrar os limites */
let finished = 0;
for (let g = 0; g < 2000; g++) {
  let seed = g * 977 + 1;
  const r = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const s = E.createGame({ names: ['A', 'B'], decks: [E.PRESETS[g % 2].cards, E.PRESETS[(g >> 1) % 2].cards], seed: g, autoPass: g % 2 === 0 });
  let steps = 0;
  try {
    while (s.phase !== 'over' && steps++ < 4000) {
      const p = E.whoActs(s), pl = s.players[p];
      let a;
      if (s.prompt) {
        const pr = s.prompt;
        const opts = pr.type === 'ava' ? E.MUNITIONS.concat('pocao') : pr.type === 'municao' ? E.MUNITIONS : pr.type === 'equip' ? ['espada', 'escudo'] : pr.type === 'target' ? pr.targets.concat(pr.optional ? ['skip'] : []) : ['yes', 'no'];
        a = { type: 'answer', choice: opts[r(opts.length)] };
      }
      else if (s.phase === 'mulligan') a = { type: 'mulligan', uids: pl.hand.filter(() => r(3) === 0).map(c => c.uid) };
      else {
        const plays = pl.hand.map(c => ({ c, k: E.canPlay(s, p, c.uid) })).filter(x => x.k.ok);
        if (plays.length && r(3)) {
          const x = plays[r(plays.length)];
          let target = x.k.targets ? x.k.targets[r(x.k.targets.length)] : undefined;
          if (x.k.chain) target = [target].concat(x.k.chain.slice(0, 1 + r(3)));
          a = { type: 'play', card: x.c.uid, target };
        }
        else if (E.context(s) === 'block') {
          const free = pl.board.slice(), blocks = {};
          const forced = E.forcedBlocks(s);
          for (const uid of Object.values(forced)) free.splice(free.findIndex(u => u.uid === uid), 1);
          s.combat.lanes.forEach((l, i) => { if (forced[i]) blocks[i] = forced[i]; else if (free.length && r(2)) { const b = free.pop(); if (E.canBlock(s, b.uid, l.a)) blocks[i] = b.uid; } });
          a = { type: 'block', blocks };
        } else if (E.canAttack(s, p) && r(2)) {
          let u = pl.board.filter(x => !x.stun && r(4)).map(x => x.uid);
          if (!u.length || E.lockCost(s, u) > pl.mana) u = pl.board.filter(x => !x.lock && !x.stun).map(x => x.uid);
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

test('código de deck: ida e volta e sem colisões entre as cartas', () => {
  const ids = E.deckable(), seen = new Set(ids.map(E.cardHash));
  assert.strictEqual(seen.size, ids.length);
  for (const pr of E.PRESETS) {
    const back = E.fromCode(E.deckCode(pr.cards, pr.name + ' ✦ ação'));
    assert.deepStrictEqual(back.cards, Object.fromEntries(Object.entries(pr.cards).filter(([, n]) => n > 0)));
    assert.strictEqual(back.name, pr.name + ' ✦ ação');
  }
  assert.strictEqual(E.fromCode('lixo'), null);
});

test('bots de todas as dificuldades terminam partidas com jogadas legais', () => {
  const Bot = require('./src/bot.js');
  for (const lv of Object.keys(Bot.LEVELS)) {
    const s = E.createGame({ names: ['A', 'B'], decks: [E.PRESETS[0].cards, E.PRESETS[1].cards], autoPass: true, swap: true, seed: 7 });
    let n = 0;
    while (s.phase !== 'over' && n++ < 1500) {
      const p = E.whoActs(s);
      const a = Bot.chooseSync(s, p, n % 2 ? lv : 'incomum'); a.player = p;
      const r = E.apply(s, a);
      assert(r.ok, lv + ' ' + JSON.stringify(a) + ' ' + r.error);
    }
    assert(s.phase === 'over', lv + ' não terminou');
  }
});
test('bots jogam com as cartas novas (Marko, Faelin, Machado, Poções)', () => {
  const Bot = require('./src/bot.js');
  const deck = { marko: 3, faelin: 3, machado: 3, pocao: 3, pocao_mana: 3, sold_panko: 3, luxan: 3, frederick: 3, carlos: 3, filipe: 3 };
  assert(E.checkDeck(deck).ok, JSON.stringify(E.checkDeck(deck)));
  for (const [lv, seed] of [['comum', 1], ['incomum', 2], ['sagrado', 3], ['incomum', 4], ['comum', 5]]) {
    const s = E.createGame({ names: ['A', 'B'], decks: [deck, seed % 2 ? E.PRESETS[0].cards : deck], autoPass: true, swap: true, seed });
    let n = 0;
    while (s.phase !== 'over' && n++ < 2000) {
      const p = E.whoActs(s);
      const a = Bot.chooseSync(s, p, lv); a.player = p;
      const r = E.apply(s, a);
      assert(r.ok, lv + ' ' + JSON.stringify(a) + ' ' + r.error);
    }
    assert(s.phase === 'over', lv + ' não terminou');
  }
});
test('histórico guarda as cartas jogadas com a rodada', () => {
  const s = E.createGame({ names: ['A', 'B'], decks: [E.PRESETS[0].cards, E.PRESETS[1].cards], autoPass: true, swap: true, seed: 3 });
  const Bot = require('./src/bot.js');
  assert(s.seed === 3 && Array.isArray(s.hist), 'estado sem seed/hist');
  let n = 0;
  while (s.phase !== 'over' && n++ < 400 && s.hist.length < 3) {
    const p = E.whoActs(s), a = Bot.chooseSync(s, p, 'incomum'); a.player = p;
    assert(E.apply(s, a).ok);
  }
  assert(s.hist.length >= 3 && s.hist.every(h => h.id && h.round >= 1 && (h.p === 0 || h.p === 1)), 'histórico vazio');
});
test('Rüdiguer troca de posição antes do ataque se resolver', () => {
  const s = game(); s.players[0].maxMana = 5;
  const r = unit(s, 0, 'rudiguer'), a = unit(s, 0, 'alfred'), b = unit(s, 0, 'amanda'), x = unit(s, 1, 'victor');
  act(s, { type: 'attack', player: 0, units: [r.uid, a.uid] });
  act(s, { type: 'block', player: 1, blocks: { 0: x.uid } });
  if (!s.prompt) act(s, { type: 'ok', player: 0 });
  assert.strictEqual(s.prompt && s.prompt.kind, 'rudiguer');
  assert(s.prompt.optional && s.prompt.targets.includes(a.uid) && s.prompt.targets.includes(b.uid));
  answer(s, b.uid);
  /* Amanda (do banco) entra no lugar do Rüdiguer e leva o golpe do Victor; ele volta ao banco sem a Fúria */
  assert(!s.combat || s.combat.lanes[0].a === b.uid);
  while (s.combat || s.prompt) { if (s.prompt) answer(s, s.prompt.optional ? 'skip' : (s.prompt.targets || ['no'])[0]); else act(s, { type: 'ok', player: s.priority }); }
  assert(alive(s, r) && !r.fury && r.damage === 0, 'Rüdiguer ficou no banco');
  assert(!alive(s, b), 'Amanda bloqueada pelo Victor');
});
test('Rüdiguer troca de faixa com outro atacante e pode recusar', () => {
  const s = game(); s.players[0].maxMana = 5;
  const r = unit(s, 0, 'rudiguer'), a = unit(s, 0, 'alfred'), x = unit(s, 1, 'victor');
  act(s, { type: 'attack', player: 0, units: [r.uid, a.uid] });
  act(s, { type: 'block', player: 1, blocks: { 1: x.uid } });
  if (!s.prompt) act(s, { type: 'ok', player: 0 });
  answer(s, a.uid);
  assert(!alive(s, x) || x.damage >= 5, 'Victor bloqueou o Rüdiguer (6/6 com Fúria)');
  assert(alive(s, a), 'Alfred passou para a faixa livre');
  const s2 = game(); s2.players[0].maxMana = 5;
  const r2 = unit(s2, 0, 'rudiguer'), a2 = unit(s2, 0, 'alfred');
  act(s2, { type: 'attack', player: 0, units: [r2.uid] });
  if (s2.combat && s2.combat.step === 'block') act(s2, { type: 'block', player: 1, blocks: {} });
  if (!s2.prompt) act(s2, { type: 'ok', player: 0 });
  answer(s2, 'skip');
  assert.strictEqual(s2.players[1].alma, 14, 'Rüdiguer com Fúria acerta 6');
});
test('Rüdiguer sobe de nível com 9 de mana máxima e empresta o Temporal', () => {
  const s = game(), r = unit(s, 0, 'rudiguer'), a = unit(s, 0, 'amanda');
  E._internal.run(s);
  assert.strictEqual(r.id, 'rudiguer_up');
  assert(E.hasKw(r, 'temporal') && E.hasKw(r, 'furia'));
  endRound(s);
  assert.strictEqual(s.prompt && s.prompt.kind, 'temporal');
  answer(s, a.uid);
  assert(E.hasKw(a, 'temporal') && !E.hasKw(r, 'temporal'));
  a.damage = 2; r.damage = 3;
  endRound(s);
  assert.strictEqual(a.damage, 0, 'quem recebeu cura no início da rodada');
  assert.strictEqual(r.damage, 3, 'o Rüdiguer não cura nessa rodada');
  assert(!E.hasKw(a, 'temporal') && E.hasKw(r, 'temporal'), 'o Temporal voltou');
  assert.strictEqual(s.prompt && s.prompt.kind, 'temporal');
});
test('Remanejo Temporal: aliados abatidos na rodada voltam, ficha de ataque e Rüdiguer no baralho', () => {
  const s = game(), r = unit(s, 0, 'rudiguer'), a = unit(s, 0, 'alfred'), x = unit(s, 1, 'victor');
  s.players[0].maxMana = 5;
  act(s, { type: 'attack', player: 0, units: [a.uid] });
  act(s, { type: 'block', player: 1, blocks: { 0: x.uid } });
  while (s.combat || s.prompt) { if (s.prompt) answer(s, 'skip'); else act(s, { type: 'ok', player: s.priority }); }
  assert(!alive(s, a));
  const c = card(s, 0, 'rudiguer'); E._internal.run(s);
  assert.strictEqual(s.players[0].hand.find(h => h.uid === c.uid).id, 'remanejo');
  assert.strictEqual(E.CARDS.remanejo.cost, 6);
  const deck = s.players[0].deck.length;
  s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid });
  settle(s);
  assert(s.players[0].board.some(u => u.id === 'alfred'), 'Alfred voltou');
  assert(E.hasToken(s, 0), 'recebeu a ficha');
  assert.strictEqual(s.players[0].deck.length, deck + 1);
  assert(s.players[0].deck.some(d => d.id === 'rudiguer'));
});
test('Cleiton: Disparo de Magma no início da rodada, só com ele em campo, sobe com 3 e cria com custo 0', () => {
  const s = game(), cl = unit(s, 0, 'cleiton'), x = unit(s, 1, 'victor'), y = unit(s, 1, 'gorrion');
  endRound(s);
  const mg = s.players[0].hand.find(h => h.id === 'magma');
  assert(mg && E.CARDS.magma.fleeting, 'criou o Disparo');
  s.priority = 0;
  assert.deepStrictEqual(E.canPlay(s, 0, mg.uid).targets, [x.uid, y.uid], 'só inimigos');
  for (let i = 0; i < 3; i++) {
    s.priority = 0; s.players[0].mana = 9;
    const m = i ? card(s, 0, 'magma') : mg;
    act(s, { type: 'play', player: 0, card: m.uid, target: i < 2 ? x.uid : y.uid }); settle(s);
  }
  assert(!alive(s, x), 'Victor (4 de vida) caiu com 2 disparos');
  assert.strictEqual(cl.id, 'cleiton_up');
  assert(E.hasKw(cl, 'furia'));
  endRound(s); while (s.prompt) answer(s, s.prompt.optional ? 'skip' : s.prompt.targets[0]);
  const m0 = s.players[0].hand.find(h => h.id === 'magma');
  assert.strictEqual(E.costOf(m0), 0);
  const s2 = game(), m2 = card(s2, 0, 'magma'); unit(s2, 1, 'alfred');
  assert(!E.canPlay(s2, 0, m2.uid).ok, 'sem Cleiton não pode');
  const c2 = card(s2, 0, 'cleiton'); unit(s2, 0, 'cleiton'); E._internal.run(s2);
  assert.strictEqual(s2.players[0].hand.find(h => h.uid === c2.uid).id, 'magma_campeao');
});
test('Lanças de Terra: até 3 lanças de 1, podendo repetir; Escudo de Feitiço para só uma', () => {
  const s = game(), a = unit(s, 1, 'alfred'), b = unit(s, 1, 'amanda'), m = unit(s, 1, 'marko');
  const c = card(s, 0, 'lancas'); s.priority = 0;
  assert(!E.apply(s, { type: 'play', player: 0, card: c.uid, target: [a.uid, a.uid, b.uid, b.uid] }).ok, 'no máximo 3');
  act(s, { type: 'play', player: 0, card: c.uid, target: [b.uid, b.uid, a.uid] }); settle(s);
  assert(!alive(s, a)); assert.strictEqual(b.damage, 2);
  const c2 = card(s, 0, 'lancas'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: c2.uid, target: [m.uid, m.uid] }); settle(s);
  assert(m.shieldGone); assert.strictEqual(m.damage, 1);
});
test('Fissura no Ar: dano igual ao ataque do aliado', () => {
  const s = game(), v = unit(s, 0, 'victor'), x = unit(s, 1, 'gorrion');
  const c = card(s, 0, 'fissura'); s.priority = 0;
  assert(!E.apply(s, { type: 'play', player: 0, card: c.uid, target: [x.uid, v.uid] }).ok, 'aliado primeiro');
  act(s, { type: 'play', player: 0, card: c.uid, target: [v.uid, x.uid] }); settle(s);
  assert(!alive(s, x)); assert.strictEqual(v.damage, 0);
});
test('Esquiva: atacante não recebe dano de poder igual ou menor; Escudo Pétreo dá Esquiva 2 até a rodada seguinte', () => {
  const s = game(), a = unit(s, 0, 'gorrion'), b = unit(s, 1, 'sold_crimson');
  const c = card(s, 0, 'escudo_petreo'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid, target: a.uid }); settle(s);
  assert.strictEqual(a.esquiva, 2); s.priority = 0;
  fight(s, [a], { 0: b.uid });
  if (s.combat) { act(s, { type: 'ok', player: s.priority }); settle(s); }
  assert.strictEqual(a.damage, 0); assert(!alive(s, b));
  const t = game(), x = unit(t, 0, 'gorrion'), y = unit(t, 1, 'isabel'); x.esquiva = 2;
  fight(t, [x], { 0: y.uid });
  if (t.combat) { act(t, { type: 'ok', player: t.priority }); settle(t); }
  assert(!alive(t, x), 'poder 3 passa da Esquiva 2');
  const r = game(), z = unit(r, 1, 'gorrion'); z.esquiva = 2; endRound(r); assert(!z.esquiva);
});
test('Marcus paralisa um inimigo ao ser invocado, até o fim da rodada', () => {
  const s = game(), x = unit(s, 1, 'gorrion'); const c = card(s, 0, 'marcus'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid }); settle(s);
  assert.strictEqual(s.prompt && s.prompt.kind, 'stun');
  act(s, { type: 'answer', player: 0, choice: x.uid }); assert(x.stun);
  endRound(s); assert(!x.stun);
  assert(E.CARDS.sold_fordoho.keywords.includes('ataque_rapido'));
});
test('Dante cura 2 de uma unidade ou de uma Alma', () => {
  const s = game(), x = unit(s, 0, 'gorrion'); x.damage = 2; s.players[0].alma = 15;
  const c = card(s, 0, 'dante'); s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid }); settle(s);
  assert.strictEqual(s.prompt && s.prompt.kind, 'dante'); assert(s.prompt.targets.includes('alma') && s.prompt.targets.includes('foe_alma'));
  act(s, { type: 'answer', player: 0, choice: x.uid }); assert.strictEqual(x.damage, 0);
  const t = game(); t.players[0].alma = 15; const d = card(t, 0, 'dante'); t.priority = 0;
  act(t, { type: 'play', player: 0, card: d.uid }); settle(t);
  act(t, { type: 'answer', player: 0, choice: 'alma' }); assert.strictEqual(t.players[0].alma, 17);
});
test('Templários compram duas cartas e descartam uma', () => {
  const s = game(), c = card(s, 0, 'templarios'), keep = card(s, 0, 'ritmo'), n = s.players[0].deck.length; s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid }); settle(s);
  assert.strictEqual(s.prompt && s.prompt.type, 'descarte');
  assert.strictEqual(s.players[0].hand.length, 3); assert.strictEqual(s.players[0].deck.length, n - 2);
  act(s, { type: 'answer', player: 0, choice: String(keep.uid) });
  assert.strictEqual(s.players[0].hand.length, 2); assert(!s.players[0].hand.some(x => x.uid === keep.uid));
  assert.strictEqual(E.CARDS.cleiton.cost, 3);
});
test('Transfiguração Divina custa 6 e coloca um Marko no baralho', () => {
  const s = game(); unit(s, 0, 'marko');
  assert.strictEqual(E.CARDS.transfiguracao.cost, 6);
  const c = card(s, 0, 'transfiguracao'), n = s.players[0].deck.length; s.priority = 0;
  act(s, { type: 'play', player: 0, card: c.uid }); settle(s);
  assert.strictEqual(s.players[0].deck.length, n + 1);
});
test('bots jogam com Rüdiguer, Cleiton, Lanças e Fissura', () => {
  const Bot = require('./src/bot.js');
  const deck = Object.assign({}, E.PRESETS[1].cards, { timur: 0, rudiguer: 3, machado: 0, fissura: 2 });
  const deckC = { cleiton: 3, marko: 3, lancas: 3, barbaros_deserto: 3, sold_panko: 3, luxan: 3, frederick: 3, carlos: 3, filipe: 3, faelin: 3 };
  assert(E.checkDeck(deck).ok, JSON.stringify(E.checkDeck(deck)));
  assert(E.checkDeck(deckC).ok, JSON.stringify(E.checkDeck(deckC)));
  for (const [lv, seed] of [['comum', 11], ['incomum', 12], ['sagrado', 13], ['comum', 14]]) {
    const s = E.createGame({ names: ['A', 'B'], decks: seed % 2 ? [deck, deckC] : [deckC, deck], autoPass: true, swap: true, seed });
    let n = 0;
    while (s.phase !== 'over' && n++ < 3000) {
      const p = E.whoActs(s);
      const a = Bot.chooseSync(s, p, lv); a.player = p;
      const r = E.apply(s, a);
      assert(r.ok, lv + ' ' + JSON.stringify(a) + ' ' + r.error);
    }
    assert(s.phase === 'over', lv + ' não terminou');
  }
});
/* ---------- Maya Lazaya (Kurogane) e Percepção Divina ---------- */
test('Maya: cartas, magia de campeão e exceção de região', () => {
  assert.strictEqual(E.CARDS.maya.cost, 2); assert.strictEqual(E.CARDS.maya.power, 2); assert.strictEqual(E.CARDS.maya.health, 2); assert.strictEqual(E.CARDS.maya_up.power, 3);
  assert(E.CARDS.maya.keywords.includes('elusivo')); assert.strictEqual(E.CARDS.maya.region, 'Kurogane');
  assert.strictEqual(E.LEVEL.maya, 'maya_up'); assert.strictEqual(E.CHAMPION_SPELL.maya, 'percepcao');
  assert.strictEqual(E.CARDS.percepcao.cost, 5); assert.strictEqual(E.CARDS.percepcao.speed, 'lento');
  assert(E.deckable().includes('maya') && !E.deckable().includes('maya_up') && !E.deckable().includes('percepcao'));
  /* duas regiões + Maya continua válido; a Maya não conta como região */
  const deck = Object.assign({}, E.PRESETS[2].cards, { rudiguer: 0, maya: 3 });
  const r = E.checkDeck(deck);
  assert(r.ok, JSON.stringify(r)); assert(!r.regions.includes('Kurogane'));
  /* sem a exceção, as outras cartas continuam presas ao limite de regiões */
  const outra = E.checkDeck(Object.assign({}, deck, { maya: 0, sold_crimson: 3 }));
  assert(!outra.ok && outra.errors.some(x => /regiões/.test(x)), JSON.stringify(outra));
  assert(E.REGIAO_LIVRE.maya && !E.REGIAO_LIVRE.percepcao);
});
test('Maya: no início da rodada, troca a primeira carta comprada', () => {
  const s = game(); unit(s, 0, 'maya');
  const deck0 = s.players[0].deck.length;
  endRound(s);
  assert.strictEqual(s.prompt && s.prompt.type, 'maya'); assert.strictEqual(s.prompt.player, 0);
  const uid = s.prompt.card, drawn = s.players[0].drawn;
  answer(s, 'yes');
  assert(!s.players[0].hand.some(c => c.uid === uid) || s.players[0].deck.length === deck0 - 2, 'a carta voltou ao baralho');
  assert.strictEqual(s.players[0].hand.length, 1); assert.strictEqual(s.players[0].deck.length, deck0 - 1);
  assert.strictEqual(s.players[0].drawn, drawn + 1, 'a troca conta como compra');
});
test('Maya: manter a carta não troca nada; sem Maya não pergunta', () => {
  const s = game(); unit(s, 0, 'maya'); endRound(s);
  const uid = s.prompt.card; answer(s, 'no');
  assert(s.players[0].hand.some(c => c.uid === uid));
  const t = game(); endRound(t); assert(!t.prompt || t.prompt.type !== 'maya');
});
test('Maya sobe de nível com 10 compras', () => {
  const s = game(); unit(s, 0, 'maya'); s.players[0].drawn = 9;
  endRound(s); if (s.prompt && s.prompt.type === 'maya') answer(s, 'no');
  assert(s.players[0].board.some(u => u.id === 'maya_up'), 'subiu');
  assert(s.players[0].leveled.includes('maya'));
});
test('Maya nível 2: revela a primeira compra do oponente e pode obrigá-lo a trocar', () => {
  const s = game(); unit(s, 0, 'maya_up');
  endRound(s);
  assert.strictEqual(s.prompt.type, 'maya'); answer(s, 'no');
  assert.strictEqual(s.prompt.type, 'mayaRevela'); assert.strictEqual(s.prompt.player, 0);
  const uid = s.prompt.card, c = s.players[1].hand.find(x => x.uid === uid);
  assert(c.revealed, 'revelada');
  const v = E.viewFor(s, 0); assert(v.players[1].hand.some(x => x.revealed && x.id === c.id), 'quem tem a Maya vê a carta');
  assert.strictEqual(E.viewFor(s, 1).prompt.type, 'wait');
  const n1 = s.players[1].hand.length, d1 = s.players[1].deck.length;
  answer(s, 'yes');
  assert(!s.players[1].hand.some(x => x.uid === uid), 'trocada');
  assert.strictEqual(s.players[1].hand.length, n1); assert.strictEqual(s.players[1].deck.length, d1);
});
test('Percepção Divina: uma carta da mão do oponente volta ao baralho dele e você compra 1', () => {
  const s = game(); s.priority = 0;
  const a = card(s, 1, 'gorrion'), b = card(s, 1, 'ritmo'), c = card(s, 0, 'percepcao');
  const d1 = s.players[1].deck.length, d0 = s.players[0].deck.length;
  act(s, { type: 'play', player: 0, card: c.uid }); settle(s);
  assert.strictEqual(s.prompt.type, 'percepcao'); assert.deepStrictEqual(s.prompt.cards.map(x => x[1]).sort(), ['gorrion', 'ritmo']);
  answer(s, String(b.uid));
  assert(!s.players[1].hand.some(x => x.uid === b.uid)); assert.strictEqual(s.players[1].deck.length, d1 + 1);
  assert.strictEqual(s.players[0].hand.length, 1); assert.strictEqual(s.players[0].deck.length, d0 - 1);
  /* mão do oponente vazia: só compra */
  const t = game(); t.priority = 0; const e = card(t, 0, 'percepcao');
  act(t, { type: 'play', player: 0, card: e.uid }); settle(t);
  assert(!t.prompt); assert.strictEqual(t.players[0].hand.length, 1);
});
test('Escudo Pétreo: Esquiva 2 num aliado até o início da próxima rodada', () => {
  const s = game(); s.priority = 0; const u = unit(s, 0, 'gorrion'), c = card(s, 0, 'escudo_petreo');
  act(s, { type: 'play', player: 0, card: c.uid, target: u.uid }); settle(s);
  assert.strictEqual(u.esquiva, 2);
  endRound(s); assert.strictEqual(u.esquiva, 0);
});
test('bots jogam com a Maya (perguntas de troca e Percepção Divina)', () => {
  const Bot = require('./src/bot.js');
  const deck = Object.assign({}, E.PRESETS[2].cards, { rudiguer: 0, maya: 3 });
  const deckB = Object.assign({}, E.PRESETS[0].cards, { amalia: 0, maya: 3 });
  for (const [lv, seed] of [['comum', 21], ['incomum', 22], ['sagrado', 23]]) {
    const s = E.createGame({ names: ['A', 'B'], decks: [deck, deckB], autoPass: true, swap: true, seed });
    let n = 0, perguntas = 0;
    while (s.phase !== 'over' && n++ < 3000) {
      const p = E.whoActs(s);
      if (s.prompt && /maya|percepcao/i.test(s.prompt.type)) perguntas++;
      const a = Bot.chooseSync(s, p, lv); a.player = p;
      const r = E.apply(s, a);
      assert(r.ok, lv + ' ' + JSON.stringify(a) + ' ' + r.error);
    }
    assert(s.phase === 'over', lv + ' não terminou');
  }
});
console.log(passed + ' testes ok; ' + finished + ' partidas aleatórias terminadas');

/* 0.2.3: cada tutorial chega ao fim no motor (com a sequência de jogadas que o roteiro pede) */
{
  const T = require('./src/tutorial.js');
  const un = (s, id, p = 0) => s.players[p].board.find(x => x.id === id), mao = (s, pre) => s.players[0].hand.find(c => c.id.startsWith(pre)), alvo = s => s.players[1].board[0] && s.players[1].board[0].uid;
  const scripts = {
    baldric: s => s.prompt ? null : mao(s, 'baldric') ? { type: 'play', card: mao(s, 'baldric').uid } : s.added ? { type: 'ok' } : mao(s, 'mun_') && alvo(s) ? { type: 'play', card: mao(s, 'mun_').uid, target: alvo(s) } : null,
    amalia: s => s.prompt ? { type: 'answer', choice: s.prompt.targets[0] } : mao(s, 'amalia') ? { type: 'play', card: mao(s, 'amalia').uid } : E.context(s) === 'main' && !s.combat && E.canAttack(s, 0) && un(s, 'amalia') ? { type: 'attack', units: [un(s, 'amalia').uid] } : null,
    timur: s => s.prompt ? null : mao(s, 'timur') ? { type: 'play', card: mao(s, 'timur').uid } : s.added ? { type: 'ok' } : (mao(s, 'escudo') || mao(s, 'espada')) && un(s, 'timur') ? { type: 'play', card: (mao(s, 'escudo') || mao(s, 'espada')).uid, target: un(s, 'timur').uid } : null,
    marko: s => s.prompt ? null : s.added ? { type: 'ok' } : mao(s, 'mun_') && alvo(s) ? { type: 'play', card: mao(s, 'mun_').uid, target: alvo(s) } : null,
    rudiguer: s => s.prompt ? { type: 'answer', choice: s.prompt.targets ? s.prompt.targets[0] : 'no' } : E.context(s) === 'main' && !s.combat && E.canAttack(s, 0) && un(s, 'rudiguer') ? { type: 'attack', units: s.players[0].board.map(u => u.uid) } : null,
    cleiton: s => s.prompt ? null : s.added ? { type: 'ok' } : mao(s, 'magma') && alvo(s) ? { type: 'play', card: mao(s, 'magma').uid, target: alvo(s) } : null,
    maya: () => null
  };
  for (const L of T.LICOES) test('tutorial ' + L.id + ' chega ao fim', () => {
    const s = L.monta(E); let passo = 0;
    const avanca = () => { while (passo < L.passos.length) { const p = L.passos[passo]; if (p.espera) return; if (p.ate) { if (p.ate(s)) { passo++; continue; } return; } passo++; } };
    const bot = () => { let g = 0; while (E.whoActs(s) === 1 && g++ < 40 && s.phase !== 'over') assert.ok(E.apply(s, T.jogadaInstrutor(E, s, L)).ok, 'instrutor'); };
    avanca();
    for (let i = 0; i < 60 && passo < L.passos.length && s.phase !== 'over'; i++) {
      if (E.whoActs(s) !== 0) { bot(); avanca(); continue; }
      const a = scripts[L.id](s) || E.idleActions(s)[0]; a.player = 0; const p = L.passos[passo];
      if (p && p.espera && p.espera(a, s)) passo++;
      assert.ok(E.apply(s, a).ok, 'jogada ' + a.type); bot(); avanca();
    }
    assert.ok(passo >= L.passos.length, 'parou no passo ' + passo);
  });
  console.log('tutoriais conferidos');
}
