/* Forja de Cartas como aplicativo (Android pelo Capacitor; Windows pelo Electron). No site, não faz nada.
   - Salvar: no Android, o arquivo vai para Documentos/Forja de Cartas e abre a janela de compartilhar (Drive, WhatsApp, Galeria...);
     no Windows, o download normal já abre a janela "Salvar como".
   - Atualização: fica com js/abertura.js ("Procurando atualizações...").
   - Entrar com Google não funciona dentro de aplicativo: o editor esconde o botão (fica e-mail e senha). */
(function (root) {
  'use strict';
  const SITE = 'https://almasimpurasofc.github.io/Almas-Impuras-TCG/criador/';
  const cap = root.Capacitor, android = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), pc = !!root.almasApp;
  if (!android && !pc) return;
  document.documentElement.classList.add('app-forja', android ? 'app-android' : 'app-pc');
  const P = () => (cap && cap.Plugins) || {};
  const aviso = txt => {
    let t = document.getElementById('forjaAviso');
    if (!t) { t = document.createElement('div'); t.id = 'forjaAviso'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:90vw;padding:10px 16px;border-radius:8px;background:#1c0a0e;border:1px solid #d3a85c;color:#f0d08a;font:500 14px Montserrat,sans-serif;box-shadow:0 6px 18px #000a;transition:opacity .3s'; document.body.appendChild(t); }
    t.textContent = txt; t.style.opacity = '1'; clearTimeout(aviso.h); aviso.h = setTimeout(() => { t.style.opacity = '0'; }, 3800);
  };
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

  async function salvar(blob, nome) {
    if (!android) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); return; }
    const { Filesystem, Share } = P();
    if (!Filesystem) { aviso('Não consegui salvar neste aparelho.'); return; }
    let uri = '';
    try {
      const data = await base64(blob);
      try {
        const r = await Filesystem.writeFile({ path: 'Forja de Cartas/' + nome, data, directory: 'DOCUMENTS', recursive: true });
        uri = r.uri; aviso('Salvo em Documentos/Forja de Cartas: ' + nome);
      } catch (e) {
        /* sem acesso a Documentos: fica no cache só para compartilhar */
        const r = await Filesystem.writeFile({ path: nome, data, directory: 'CACHE' });
        uri = r.uri;
      }
      if (Share && uri) await Share.share({ title: nome, files: [uri], dialogTitle: 'Salvar ou enviar ' + nome }).catch(() => {});
    } catch (e) { aviso('Não consegui salvar: ' + (e && e.message || e)); }
  }

  /* botão voltar do Android: fecha a janela aberta (os diálogos da Forja são <dialog>) antes de sair */
  if (android && P().App) P().App.addListener('backButton', () => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const cheio = document.querySelector('.palco.cheio'); if (d) d.close(); else if (cheio) cheio.querySelector('.sair-cheio').click(); else P().App.exitApp(); });

  root.ForjaApp = { app: true, android, pc, salvar };
})(window);
