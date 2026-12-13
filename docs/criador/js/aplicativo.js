/* Forja de Cartas como aplicativo (Android pelo Capacitor; Windows pelo Electron). No site, não faz nada.
   - Salvar: no Android, o arquivo vai para Documentos/Forja de Cartas e abre a janela de compartilhar (Drive, WhatsApp, Galeria...);
     no Windows, o download normal já abre a janela "Salvar como".
   - Atualização: compara com o versao.json publicado no site e oferece baixar o .apk ou o .exe novo.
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

  /* ---------- versão nova ---------- */
  const maior = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  async function verificar() {
    let local = null, remoto = null;
    try { local = await (await fetch('versao.json', { cache: 'no-store' })).json(); } catch (e) { return; }
    try { remoto = await (await fetch(SITE + 'versao.json?t=' + Date.now(), { cache: 'no-store' })).json(); } catch (e) { return; }
    if (!remoto || !local || !maior(remoto.numero, local.numero)) return;
    const link = android ? remoto.apk : remoto.exe;
    const caixa = document.createElement('div');
    caixa.style.cssText = 'position:fixed;inset:0;z-index:9998;display:grid;place-items:center;background:#000b';
    caixa.innerHTML = '<div style="max-width:min(420px,90vw);padding:22px;border-radius:10px;background:#1c0a0e;border:1px solid #d3a85c;color:#f3e4cc;font:14px/1.5 Montserrat,sans-serif;text-align:center;box-shadow:0 10px 30px #000">'
      + '<h3 style="margin:0 0 8px;font:400 20px Marcellus,serif;color:#f0d08a">Nova versão da Forja</h3><p style="margin:0 0 14px">Saiu a versão ' + String(remoto.numero).replace(/[<>&]/g, '') + '. Suas cartas continuam salvas: instale por cima.</p>'
      + '<button data-x="baixar" style="padding:10px 18px;margin:4px;border:0;border-radius:6px;background:linear-gradient(#f6dc95,#c08a3a);color:#2a0e05;font-weight:700">Baixar atualização</button>'
      + '<button data-x="depois" style="padding:10px 18px;margin:4px;border:1px solid #a87a3c;border-radius:6px;background:#2a0a12;color:#f0d08a">Depois</button></div>';
    caixa.addEventListener('click', e => {
      const b = e.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x === 'baixar' && link) { if (pc) root.almasApp.abrir(link); else root.location.href = link; }
      caixa.remove();
    });
    document.body.appendChild(caixa);
  }
  root.addEventListener('load', () => setTimeout(verificar, 1500));
  /* botão voltar do Android: fecha a janela aberta (os diálogos da Forja são <dialog>) antes de sair */
  if (android && P().App) P().App.addListener('backButton', () => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) d.close(); else P().App.exitApp(); });

  root.ForjaApp = { app: true, android, pc, salvar };
})(window);
