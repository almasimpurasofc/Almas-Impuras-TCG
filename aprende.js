/* Avaliação aprendida dos bots: gera posições de partidas bot contra bot e ajusta a regressão logística
   (chance de vencer a partir das características de Bot.feats). Imprime LW/LB para colar em src/bot.js.
   node aprende.js [partidas] [nível] [tempo por jogada em ms] [chance de jogada ao acaso]
   Ex.: node aprende.js 20000 incomum          (rápido, ~1 min; foi assim que os pesos atuais nasceram)
        node aprende.js 3000 lendario 40 0.05  (partidas mais fortes, bem mais lento)
   Só indício: conferir no jogo (bot com os pesos novos contra os antigos) antes de trocar. */
const E = require('./src/engine.js');
const B = require('./src/bot.js');
const N = +process.argv[2] || 20000, LV = process.argv[3] || 'incomum', MS = +process.argv[4] || 40, EPS = process.argv[5] !== undefined ? +process.argv[5] : 0.15;
if (B.LEVELS[LV] && B.LEVELS[LV].budget) B.LEVELS[LV].budget = MS;
const [DA, DB] = E.PRESETS, X = [], Y = [];
let seed = 1;
for (let g = 0; g < N; g++) {
  const decks = g % 2 ? [DB.cards, DA.cards] : [DA.cards, DB.cards];
  const s = E.createGame({ names: ['X', 'Y'], decks, seed: seed++, firstPlayer: (g >> 1) % 2, autoPass: true, swap: true });
  const snaps = [];
  let lastR = 0, n = 0;
  while (s.phase !== 'over' && n++ < 3000) {
    if (s.phase === 'mulligan') { for (const p of [0, 1]) if (!s.players[p].mulliganDone) { const a = B.chooseSync(s, p, LV); a.player = p; E.apply(s, a); } continue; }
    /* uma foto no começo de cada rodada e algumas no meio (fora de combate e de perguntas) */
    if ((s.round !== lastR || Math.random() < 0.08) && !s.combat && !s.prompt) { lastR = s.round; for (const p of [0, 1]) snaps.push([p, B.feats(s, p)]); }
    const w = E.whoActs(s);
    let a;
    if (Math.random() < EPS) { const c = B.candidatesOf(s, w); a = c.length ? c[Math.floor(Math.random() * c.length)] : B.basic(s, w); }
    else a = B.chooseSync(s, w, LV);
    a.player = w;
    if (!E.apply(s, a).ok) { const b = B.basic(s, w); b.player = w; if (!E.apply(s, b).ok) break; }
  }
  if (s.phase !== 'over' || s.winner === 'draw') continue;
  for (const [p, f] of snaps) { X.push(f); Y.push(s.winner === p ? 1 : 0); }
  if (g % 1000 === 999) console.error(g + 1, 'partidas,', X.length, 'posições');
}

/* regressão logística: características padronizadas, descida do gradiente com um pouco de regularização */
const n = X.length, d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0);
for (const x of X) for (let j = 0; j < d; j++) mu[j] += x[j] / n;
for (const x of X) for (let j = 0; j < d; j++) sd[j] += (x[j] - mu[j]) ** 2 / n;
for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) + 1e-9;
const Z = X.map(x => x.map((v, j) => (v - mu[j]) / sd[j]));
const test = i => i % 5 === 0;
let w = new Array(d).fill(0), b = 0;
const sig = z => 1 / (1 + Math.exp(-z));
for (let it = 0; it < 600; it++) {
  const g = new Array(d).fill(0);
  let gb = 0, m = 0;
  for (let i = 0; i < n; i++) {
    if (test(i)) continue;
    let z = b; const zi = Z[i];
    for (let j = 0; j < d; j++) z += w[j] * zi[j];
    const e = sig(z) - Y[i];
    for (let j = 0; j < d; j++) g[j] += e * zi[j];
    gb += e; m++;
  }
  for (let j = 0; j < d; j++) w[j] -= (g[j] / m + 1e-3 * w[j]);
  b -= gb / m;
}
let ll = 0, ok = 0, m = 0;
for (let i = 0; i < n; i++) {
  if (!test(i)) continue;
  let z = b; for (let j = 0; j < d; j++) z += w[j] * Z[i][j];
  const p = Math.min(1 - 1e-6, Math.max(1e-6, sig(z)));
  ll -= Y[i] ? Math.log(p) : Math.log(1 - p); ok += (p > 0.5) === (Y[i] === 1) ? 1 : 0; m++;
}
console.error('posições', n, '| teste: log-loss', (ll / m).toFixed(4), 'acerto', (ok / m * 100).toFixed(1) + '%');
/* de volta à escala original: logit = LB + soma(LW[j] * x[j]) */
const LW = w.map((v, j) => +(v / sd[j]).toFixed(5)), LB = +(b - w.reduce((t, v, j) => t + v * mu[j] / sd[j], 0)).toFixed(5);
console.log('let LW = ' + JSON.stringify(LW) + ', LB = ' + LB + ';');
