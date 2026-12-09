/* Almas Impuras - gera as molduras das cartas (uma por elemento, normal e de campeão) a partir de molde.html.
   node molduras/molduras.js            -> assets/molduras/<elemento>.png e <elemento>-campeao.png (janela da arte transparente)
   node molduras/molduras.js exemplos   -> molduras/exemplos/<id>.jpg, cartas atuais montadas na moldura nova */
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const ELEMENTOS = ['Fogo', 'Água', 'Terra', 'Ar', 'Eletricidade', 'Luz', 'Trevas', 'Criação', 'Neutro'];
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');

async function main() {
  const modo = process.argv[2] || 'molduras';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 2100 } });
  await page.goto('file://' + path.join(__dirname, 'molde.html'));
  await page.evaluate(() => document.fonts.ready);
  const foto = async (c, arq, tipo) => {
    await page.evaluate(c => window.montar(c), c);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(80);
    await page.locator('#carta').screenshot(tipo === 'png' ? { path: arq, omitBackground: true } : { path: arq, type: 'jpeg', quality: 90 });
  };
  if (modo === 'exemplos') {
    const lista = require('./exemplos.json'), dir = path.join(__dirname, 'exemplos');
    fs.mkdirSync(dir, { recursive: true });
    for (const c of lista) {
      const arte = path.join(ROOT, 'molduras/arte', c.id + '.jpg');
      if (fs.existsSync(arte)) c.arte = 'data:image/jpeg;base64,' + fs.readFileSync(arte).toString('base64');
      await foto(c, path.join(dir, c.id + '.jpg'), 'jpg');
      console.log('exemplo', c.id);
    }
  } else {
    const dir = path.join(ROOT, 'assets/molduras');
    fs.mkdirSync(dir, { recursive: true });
    for (const el of ELEMENTOS) for (const campeao of [false, true]) for (const tipo of ['criatura', 'magia']) {
      if (campeao && tipo === 'magia') continue;
      const nome = slug(el) + (campeao ? '-campeao' : tipo === 'magia' ? '-magia' : '');
      await foto({ elemento: el, campeao, tipo, so: 'moldura' }, path.join(dir, nome + '.png'), 'png');
      console.log('moldura', nome);
    }
  }
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
