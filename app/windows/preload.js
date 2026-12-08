/* Ponte entre o jogo e o Windows: diz ao jogo que ele roda como aplicativo e abre links no navegador. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('almasApp', {
  plataforma: 'Windows',
  abrir: url => ipcRenderer.send('abrir', String(url)),
  telaCheia: () => ipcRenderer.send('telacheia')
});
