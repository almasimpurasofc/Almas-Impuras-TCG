/* Almas Impuras para Windows (Electron).
   O jogo é a mesma página publicada no GitHub Pages (pasta docs), servida de dentro do aplicativo pelo endereço
   app://jogo/ para que o progresso (decks, opções) fique guardado sempre no mesmo lugar. */
const { app, BrowserWindow, protocol, net, shell, ipcMain, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const PASTA = app.isPackaged ? path.join(process.resourcesPath, 'jogo') : path.join(__dirname, '..', '..', 'docs');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
/* a música começa sem precisar de um clique */
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

/* só uma janela do jogo por vez */
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function abrir() {
  win = new BrowserWindow({
    width: 1366, height: 768, minWidth: 800, minHeight: 450,
    backgroundColor: '#000000', show: false, title: 'Almas Impuras',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadURL('app://jogo/index.html');
  /* links para fora (download de atualização, convites) vão para o navegador */
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('app://')) { ev.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  /* F11 alterna tela cheia; F5 recarrega; Ctrl+Shift+I abre as ferramentas de desenvolvedor */
  win.webContents.on('before-input-event', (ev, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); ev.preventDefault(); }
    else if (i.key === 'F5') { win.webContents.reload(); ev.preventDefault(); }
    else if (i.control && i.shift && i.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
}

ipcMain.on('abrir', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('telacheia', () => { if (win) win.setFullScreen(!win.isFullScreen()); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const { pathname } = new URL(req.url);
    const alvo = path.normalize(path.join(PASTA, decodeURIComponent(pathname)));
    if (!alvo.startsWith(PASTA)) return new Response('proibido', { status: 403 });
    return net.fetch(pathToFileURL(alvo).toString());
  });
  abrir();
});
app.on('window-all-closed', () => app.quit());
