/* Ponte entre a Forja e o Windows: diz que roda como aplicativo e abre links (download da atualização) no navegador. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('almasApp', { plataforma: 'Windows', abrir: url => ipcRenderer.send('abrir', String(url)) });
