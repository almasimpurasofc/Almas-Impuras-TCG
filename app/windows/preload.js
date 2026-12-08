/* Ponte entre o jogo e o Windows: diz ao jogo que ele roda como aplicativo, abre links no navegador
   e controla a tela (modo e resolução). */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('almasApp', {
  plataforma: 'Windows',
  abrir: url => ipcRenderer.send('abrir', String(url)),
  telaCheia: () => ipcRenderer.send('telacheia'),
  tela: () => ipcRenderer.invoke('tela'),
  definirTela: c => ipcRenderer.invoke('definirtela', { modo: c && c.modo, largura: c && +c.largura, altura: c && +c.altura }),
  aoMudarTela: f => ipcRenderer.on('tela', (_e, t) => f(t))
});
