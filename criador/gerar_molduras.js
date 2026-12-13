/* Almas Impuras · Card Creator — gera as camadas das molduras em alta resolução (2x: 3000 × 4200) a partir de
   molduras/molde.html (o desenho original das molduras, em SVG). Saída em PNG numa pasta temporária;
   `python3 criador/gerar_molduras.py` chama este script e converte para WebP em docs/criador/molduras/.
   node criador/gerar_molduras.js <pasta> */
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const ELEMENTOS = ['Fogo', 'Água', 'Terra', 'Ar', 'Eletricidade', 'Luz', 'Trevas', 'Criação', 'Neutro'];
const REGIOES = ['Valandur', 'Crimson', 'Panko', 'Fordoho', 'Artemísia', 'Garia', 'Kurogane'];
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 2100 }, deviceScaleFactor: 2 });
  await page.goto('file://' + path.join(ROOT, 'molduras', 'molde.html'));
  await page.evaluate(() => document.fonts.ready);
  const foto = async (c, arq) => {
    await page.evaluate(c => window.montar(c), c);
    await page.waitForTimeout(60);
    await page.locator('#carta').screenshot({ path: path.join(out, arq), omitBackground: true });
  };
  /* magiacampeao: magia de campeão (caixa de texto da magia, placa e ouro do campeão, coroa) */
  const so = process.argv[3] ? process.argv[3].split(',') : ['normal', 'campeao', 'magia', 'magiacampeao'];
  for (const el of ELEMENTOS) for (const v of so)
    await foto({ elemento: el, campeao: v === 'campeao' || v === 'magiacampeao', tipo: v === 'magia' || v === 'magiacampeao' ? 'magia' : v === 'campeao' ? 'campeao' : 'criatura', parte: 'base' }, 'base-' + slug(el) + '-' + v + '.png');
  if (process.argv[3]) { await browser.close(); return; }
  for (const p of ['ataque', 'vida', 'brasao']) for (const v of ['normal', 'campeao'])
    await foto({ elemento: 'Neutro', campeao: v === 'campeao', tipo: 'criatura', parte: p }, p + '-' + v + '.png');
  /* brasões das regiões (o mesmo SVG do jogo, src/icones.js) */
  const p2 = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 2 });
  await p2.setContent('<html><body style="margin:0;background:transparent"><div id="b" style="width:256px;height:256px"></div><script>' + fs.readFileSync(path.join(ROOT, 'src/runas.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'src/icones.js'), 'utf8') + '</script></body></html>');
  for (const r of REGIOES) {
    await p2.evaluate(r => { document.getElementById('b').innerHTML = Icones.regiao(r).replace('<svg', '<svg width="256" height="256"'); }, r);
    await p2.locator('#b').screenshot({ path: path.join(out, 'regiao-' + slug(r) + '.png'), omitBackground: true });
  }
  await browser.close();
})();
