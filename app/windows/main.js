/* Almas Impuras para Windows (Electron).
   O jogo é a mesma página publicada no GitHub Pages (pasta docs), servida de dentro do aplicativo pelo endereço
   app://jogo/ para que o progresso (decks, opções) fique guardado sempre no mesmo lugar.
   Tela: três modos (Tela cheia, Tela cheia em janela, Janela) e a resolução da janela, guardados em tela.json.
   F11 entra e sai da tela cheia; o Esc fica só para o jogo (voltar). */
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { Readable } = require('stream');

const PASTA = app.isPackaged ? path.join(process.resourcesPath, 'jogo') : path.join(__dirname, '..', '..', 'docs');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
/* a música começa sem precisar de um clique */
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

/* só uma janela do jogo por vez */
if (!app.requestSingleInstanceLock()) app.quit();

/* ---------- configuração da tela ---------- */
const MODOS = ['cheia', 'semborda', 'janela'];
const RESOLUCOES = [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]];
const ARQUIVO = () => path.join(app.getPath('userData'), 'tela.json');
/* modo: o atual; base: o modo sem tela cheia para onde o F11 volta */
let cfg = { modo: 'semborda', base: 'semborda', largura: 1366, altura: 768 };
try { Object.assign(cfg, JSON.parse(fs.readFileSync(ARQUIVO(), 'utf8'))); } catch (e) { /* primeira vez: padrão */ }
if (!MODOS.includes(cfg.modo)) cfg.modo = 'semborda';
if (cfg.base !== 'janela') cfg.base = 'semborda';
const salvar = () => { try { fs.writeFileSync(ARQUIVO(), JSON.stringify(cfg)); } catch (e) { /* sem disco: só não guarda */ } };

let win = null, moldura = true;
const tela = () => screen.getDisplayMatching(win ? win.getBounds() : screen.getPrimaryDisplay().bounds);
/* resoluções em pixels de verdade: com a escala do Windows (125%, 150%) um monitor Full HD aparece
   como 1536 × 864 para o Electron; multiplicar pela escala devolve os 1920 × 1080 reais */
const escala = () => tela().scaleFactor || 1;
const fisico = () => { const d = tela(), k = escala(); return { width: Math.round(d.size.width * k), height: Math.round(d.size.height * k) }; };
const resolucoes = () => {
  const m = fisico(), l = RESOLUCOES.filter(([w, h]) => w <= m.width && h <= m.height);
  if (!l.some(([w, h]) => w === m.width && h === m.height)) l.push([m.width, m.height]);
  return l.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
/* o que o jogo precisa saber para desenhar a aba Vídeo */
const estado = () => ({ modo: cfg.modo, largura: cfg.largura, altura: cfg.altura, moldura, resolucoes: resolucoes(), monitor: fisico() });
const avisar = () => { if (win && !win.isDestroyed()) win.webContents.send('tela', estado()); };
/* janela com moldura (Janela) ou sem (Tela cheia em janela); a tela cheia usa a que já estiver aberta */
const querMoldura = modo => modo === 'janela' ? true : modo === 'semborda' ? false : cfg.base === 'janela';

function aplicar() {
  if (!win) return;
  const resto = () => {
    if (cfg.modo === 'cheia') { win.setFullScreen(true); return avisar(); }
    if (cfg.modo === 'semborda') { if (win.isMaximized()) win.unmaximize(); win.setBounds(tela().bounds); }
    else {
      if (win.isMaximized()) win.unmaximize();
      /* a janela do tamanho do monitor (ou maior que a área livre) fica maximizada */
      const a = tela().workAreaSize, k = escala(), w = Math.round(cfg.largura / k), h = Math.round(cfg.altura / k);
      if (w >= a.width || h >= a.height - 40) win.maximize();
      else { win.setContentSize(w, h); win.center(); }
    }
    avisar();
  };
  if (win.isFullScreen() && cfg.modo !== 'cheia') { win.once('leave-full-screen', () => setTimeout(resto, 60)); win.setFullScreen(false); }
  else resto();
}

function criar() {
  const velha = win;
  moldura = querMoldura(cfg.modo);
  win = new BrowserWindow({
    width: 1366, height: 768, minWidth: 800, minHeight: 450, frame: moldura,
    backgroundColor: '#000000', show: false, title: 'Almas Impuras',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { aplicar(); win.show(); if (velha && !velha.isDestroyed()) velha.destroy(); });
  win.loadURL('app://jogo/index.html');
  /* links para fora (download de atualização, convites) vão para o navegador */
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('app://')) { ev.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  /* F11 entra e sai da tela cheia; F5 recarrega; Ctrl+Shift+I abre as ferramentas de desenvolvedor.
     O Esc não mexe na tela: vai para o jogo, que o usa para voltar. */
  win.webContents.on('before-input-event', (ev, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11') { alternarCheia(); ev.preventDefault(); }
    else if (i.key === 'F5') { win.webContents.reload(); ev.preventDefault(); }
    else if (i.control && i.shift && i.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
  /* a janela redimensionada à mão vira a nova resolução da Janela */
  win.on('resized', () => { if (cfg.modo === 'janela' && !win.isFullScreen() && !win.isMaximized()) { const k = escala(); [cfg.largura, cfg.altura] = win.getContentSize().map(v => Math.round(v * k)); salvar(); avisar(); } });
}

function alternarCheia() {
  if (cfg.modo === 'cheia') cfg.modo = cfg.base;
  else { cfg.base = cfg.modo; cfg.modo = 'cheia'; }
  salvar(); aplicar();
}

function definir(novo) {
  if (novo && MODOS.includes(novo.modo)) {
    if (novo.modo !== 'cheia') cfg.base = novo.modo;
    cfg.modo = novo.modo;
  }
  if (novo && Number.isFinite(novo.largura) && Number.isFinite(novo.altura) && resolucoes().some(([w, h]) => w === novo.largura && h === novo.altura)) {
    cfg.largura = novo.largura; cfg.altura = novo.altura;
  }
  salvar();
  /* trocar entre com e sem moldura exige abrir a janela de novo (o jogo recarrega) */
  if (querMoldura(cfg.modo) !== moldura) criar(); else aplicar();
  return estado();
}

ipcMain.on('abrir', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('telacheia', () => alternarCheia());
ipcMain.handle('tela', () => estado());
ipcMain.handle('definirtela', (_e, novo) => definir(novo));

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
const TIPOS = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' };
function trecho(alvo, faixa) {
  let tam;
  try { tam = fs.statSync(alvo).size; } catch (e) { return new Response('não encontrado', { status: 404 }); }
  const m = /bytes=(\d*)-(\d*)/.exec(faixa) || [];
  let ini = m[1] ? +m[1] : NaN, fim = m[2] ? +m[2] : NaN;
  if (isNaN(ini)) { ini = Math.max(0, tam - (fim || 0)); fim = tam - 1; }
  if (isNaN(fim) || fim >= tam) fim = tam - 1;
  if (ini >= tam || ini > fim) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${tam}` } });
  const corpo = Readable.toWeb(fs.createReadStream(alvo, { start: ini, end: fim }));
  return new Response(corpo, { status: 206, headers: {
    'Content-Type': TIPOS[path.extname(alvo).toLowerCase()] || 'application/octet-stream',
    'Content-Length': String(fim - ini + 1), 'Content-Range': `bytes ${ini}-${fim}/${tam}`, 'Accept-Ranges': 'bytes' } });
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const { pathname } = new URL(req.url);
    const alvo = path.normalize(path.join(PASTA, decodeURIComponent(pathname)));
    if (!alvo.startsWith(PASTA)) return new Response('proibido', { status: 403 });
    /* música e sons: responde a pedidos de trecho (Range); sem isso o Chromium não consegue pular
       para outro ponto do áudio e a barra de tempo voltava ao início */
    const faixa = req.headers.get('range');
    if (faixa && /\.(mp3|ogg|wav|m4a)$/i.test(alvo)) return trecho(alvo, faixa);
    return net.fetch(pathToFileURL(alvo).toString());
  });
  criar();
});
app.on('window-all-closed', () => app.quit());
