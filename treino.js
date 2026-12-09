/* Treino dos bots: ajusta os pesos da avaliação (W em src/bot.js) por partidas bot contra bot.
   node treino.js [partidas por teste] [nível] [rodadas]
   Para cada peso tenta subir e descer 30%; fica com a mudança que vence o peso atual por pelo menos 56%.
   No fim imprime o W novo (copiar para src/bot.js). Só indício: confirmar com o arena.js. */
const E = require('./src/engine.js');
const Bot = require('./src/bot.js');
const N = +process.argv[2] || 80, LV = process.argv[3] || 'sagrado', R = +process.argv[4] || 1;
const [A, B] = E.PRESETS;
function match(wA, wB, seed0) {
  let a = 0, b = 0;
  for (let g = 0; g < N; g++) {
    const aSeat = g % 2, decks = (g >> 1) % 2 ? [B.cards, A.cards] : [A.cards, B.cards];
    const s = E.createGame({ names: ['X', 'Y'], decks, seed: seed0 + (g >> 1), firstPlayer: (g >> 2) % 2, autoPass: true, swap: true });
    const w = p => p === aSeat ? wA : wB;
    let n = 0;
    while (s.phase !== 'over' && n++ < 4000) {
      if (s.phase === 'mulligan') { for (const p of [0, 1]) if (!s.players[p].mulliganDone) { Object.assign(Bot.W, w(p)); const x = Bot.chooseSync(s, p, LV); x.player = p; E.apply(s, x); } continue; }
      const who = E.whoActs(s); Object.assign(Bot.W, w(who));
      const x = Bot.chooseSync(s, who, LV); x.player = who;
      if (!E.apply(s, x).ok) throw new Error('jogada recusada');
    }
    if (s.winner === aSeat) a++; else if (s.winner !== 'draw') b++;
  }
  return a / Math.max(1, a + b);
}
let cur = Object.assign({}, Bot.W), seed = 3000;
for (let r = 0; r < R; r++) for (const k of Object.keys(cur)) for (const f of [1.3, 0.7]) {
  const cand = Object.assign({}, cur, { [k]: +(cur[k] * f).toFixed(3) });
  const rate = match(cand, cur, seed); seed += N;
  console.log(`${k} ${cur[k]} -> ${cand[k]}: ${(rate * 100).toFixed(0)}%` + (rate >= 0.56 ? '  (fica)' : ''));
  if (rate >= 0.56) { cur = cand; break; }
}
console.log('W =', JSON.stringify(cur));
