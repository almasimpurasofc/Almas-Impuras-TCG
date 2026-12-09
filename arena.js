/* Arena de bots: node arena.js [partidas] [nivelA] [nivelB]   (deck de A = Baldric e Amalia, de B = Timur; troca de lado a cada partida) */
const E = require('./src/engine.js');
const Bot = require('./src/bot.js');
const N = +process.argv[2] || 20, LA = process.argv[3] || 'incomum', LB = process.argv[4] || 'comum';
if (process.env.CFG) for (const [k, v] of Object.entries(JSON.parse(process.env.CFG))) Object.assign(Bot.LEVELS[k], v);
const [A, B] = E.PRESETS;
function play(seed, levels, decks, opts) {
  const s = E.createGame({ names: ['X', 'Y'], decks, seed, firstPlayer: seed % 2, autoPass: true, swap: true });
  let n = 0;
  while (s.phase !== 'over' && n++ < 4000) {
    let who = E.whoActs(s);
    if (s.phase === 'mulligan') { for (const p of [0, 1]) if (!s.players[p].mulliganDone) { Object.assign(Bot.OPT, opts[p]); const a = Bot.chooseSync(s, p, levels[p]); a.player = p; E.apply(s, a); } continue; }
    Object.assign(Bot.OPT, opts[who]); const a = Bot.chooseSync(s, who, levels[who]); a.player = who;
    const r = E.apply(s, a);
    if (!r.ok) throw new Error('jogada recusada ' + JSON.stringify(a) + ' ' + r.error);
  }
  return s;
}
let wa = 0, wb = 0, d = 0; const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const flip = g % 2, deckSwap = (g >> 1) % 2;
  // posição 0/1 alternam entre A e B; os decks também alternam
  const lv = flip ? [LB, LA] : [LA, LB];
  const decks = deckSwap ? [B.cards, A.cards] : [A.cards, B.cards];
  const OA = JSON.parse(process.env.OA || '{}'), OB = JSON.parse(process.env.OB || '{}'), base = { atk: 'simples', order: 'valor', trade: 0 };
  const s = play(g + 100, lv, decks, flip ? [Object.assign({}, base, OB), Object.assign({}, base, OA)] : [Object.assign({}, base, OA), Object.assign({}, base, OB)]);
  const aSeat = flip ? 1 : 0;
  if (s.winner === 'draw') d++; else if (s.winner === aSeat) wa++; else wb++;
}
console.log(`${LA} x ${LB}: ${wa} x ${wb} (empates ${d}) em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
