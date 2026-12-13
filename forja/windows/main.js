/* Forja de Cartas para Windows (Electron). A página é a mesma do site (docs/criador), montada em forja/site por forja/montar.py
   e servida por app://forja/ para que as cartas (IndexedDB) fiquem sempre no mesmo lugar.
   Exportar abre a janela "Salvar como". F11: tela cheia · F5: recarregar · Ctrl+Shift+I: ferramentas de desenvolvedor. */
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const PASTA = app.isPackaged ? path.join(process.resourcesPath, 'site') : path.join(__dirname, '..', 'site');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

const ARQ = () => path.join(app.getPath('userData'), 'janela.json');
let cfg = { largura: 1440, altura: 900, max: true };
try { Object.assign(cfg, JSON.parse(fs.readFileSync(ARQ(), 'utf8'))); } catch (e) { /* primeira vez */ }
const salvar = () => { try { fs.writeFileSync(ARQ(), JSON.stringify(cfg)); } catch (e) { /* sem disco */ } };

let win = null;
function criar() {
  win = new BrowserWindow({
    width: cfg.largura, height: cfg.altura, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#0c0508',
    title: 'Forja de Cartas', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: true }
  });
  Menu.setApplicationMenu(null);
  win.webContents.session.setSpellCheckerLanguages(['pt-BR']);
  win.once('ready-to-show', () => { if (cfg.max) win.maximize(); win.show(); });
  win.loadURL('app://forja/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('app://')) { ev.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.webContents.on('before-input-event', (ev, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); ev.preventDefault(); }
    else if (i.key === 'F5') { win.webContents.reload(); ev.preventDefault(); }
    else if (i.control && i.shift && i.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
  const guarda = () => { if (!win.isMaximized() && !win.isFullScreen()) [cfg.largura, cfg.altura] = win.getSize(); cfg.max = win.isMaximized(); salvar(); };
  win.on('resized', guarda); win.on('maximize', guarda); win.on('unmaximize', guarda);
}

ipcMain.on('abrir', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const { pathname } = new URL(req.url);
    const alvo = path.normalize(path.join(PASTA, decodeURIComponent(pathname)));
    if (!alvo.startsWith(PASTA)) return new Response('proibido', { status: 403 });
    return net.fetch(pathToFileURL(alvo).toString());
  });
  criar();
});
app.on('window-all-closed', () => app.quit());
