/* Gera assets/icones/*.png (256 px, fundo transparente) a partir de src/icones.js. Uso: node icones.js */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const I = require('./src/icones.js');
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
(async () => {
  const dir = path.join(__dirname, 'assets', 'icones');
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 256, height: 256 } });
  const items = I.REGIOES.map(n => ['regiao-' + slug(n), I.regiao(n)]).concat(I.ELEMENTOS.map(n => ['elemento-' + slug(n), I.elemento(n)]));
  for (const [nome, svg] of items) {
    await pg.setContent('<style>html,body{margin:0;background:transparent}svg{width:256px;height:256px;display:block}</style>' + svg);
    await pg.screenshot({ path: path.join(dir, nome + '.png'), omitBackground: true });
  }
  /* folha com todos, para conferir */
  await pg.setViewportSize({ width: 1180, height: 420 });
  await pg.setContent('<style>body{margin:0;background:#1a050c;font:14px sans-serif;color:#f0d08a;display:flex;flex-direction:column;gap:14px;padding:18px}div{display:flex;gap:18px}figure{margin:0;text-align:center}svg{width:96px;height:96px;display:block}</style><div>' + I.REGIOES.map(n => '<figure>' + I.regiao(n) + n + '</figure>').join('') + '</div><div>' + I.ELEMENTOS.map(n => '<figure>' + I.elemento(n) + n + '</figure>').join('') + '</div>');
  await pg.screenshot({ path: path.join(dir, 'todos.png') });
  await b.close();
  console.log(items.length + ' ícones em assets/icones/');
})();
