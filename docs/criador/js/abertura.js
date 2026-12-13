/* Abertura da Forja: logotipo e "Procurando atualizações..." (como no jogo e na Ficha).
   Compara a página com o versao.json publicado (forja/montar.py grava o mesmo build no <meta name="forja-build"> e no versao.json):
   - aplicativos (Android/Windows): versão maior no site → "Baixar atualização" (.apk ou .exe) ou "Continuar";
   - site: build diferente = página guardada em cache; recarrega uma vez.
   Sem internet ou sem resposta, segue sozinho (as cartas ficam no aparelho). */
(function (root) {
  'use strict';
  const SITE = 'https://almasimpurasofc.github.io/Almas-Impuras-TCG/criador/';
  const tela = document.getElementById('abertura');
  if (!tela) return;
  const cap = root.Capacitor, android = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), pc = !!root.almasApp, app = android || pc;
  const q = s => tela.querySelector(s);
  const meta = document.querySelector('meta[name=forja-build]'), BUILD = meta ? meta.content : '';
  const status = (t, pontos) => { q('.ab-status').innerHTML = t.replace(/[<>&]/g, '') + (pontos ? '<i>.</i><i>.</i><i>.</i>' : ''); };
  const maior = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const busca = (url, ms) => { const c = root.AbortController ? new AbortController() : null, t = setTimeout(() => c && c.abort(), ms);
    return fetch(url, { cache: 'no-store', signal: c && c.signal }).then(r => r.ok ? r.json() : null).catch(() => navigator.onLine === false ? 'offline' : null).finally(() => clearTimeout(t)); };
  const trava = () => { if (root.ForjaTrava) root.ForjaTrava(); };
  const sair = () => { tela.classList.add('saindo'); trava(); setTimeout(() => { tela.hidden = true; trava(); }, 520); };
  const espera = ms => new Promise(ok => setTimeout(ok, ms));

  async function verificar() {
    const t0 = Date.now();
    const [local, remoto] = await Promise.all([app ? busca('versao.json', 3000) : Promise.resolve(null), busca((app ? SITE : '') + 'versao.json?t=' + Date.now(), 6000)]);
    await espera(Math.max(0, 1300 - (Date.now() - t0)));
    tela.classList.add('pronta');
    if (local && local.numero) q('.ab-ver').textContent = 'Versão ' + local.numero;
    else if (remoto && remoto.numero && !app) q('.ab-ver').textContent = 'Versão ' + remoto.numero;
    if (remoto === 'offline') { status('Sem internet: a Forja funciona normalmente'); await espera(1500); return; }
    if (!remoto || !remoto.numero) { status('Não deu para verificar agora'); await espera(1000); return; }
    if (!app) {
      if (BUILD && remoto.build && remoto.build !== BUILD) {
        let tentou = false;
        try { tentou = sessionStorage.getItem('forja:recarregou') === remoto.build; sessionStorage.setItem('forja:recarregou', remoto.build); } catch (e) { tentou = true; }
        if (!tentou) { status('Atualizando', true); await espera(400); location.reload(); return new Promise(() => {}); }
      }
      status('Forja atualizada'); await espera(600); return;
    }
    if (!local || !maior(remoto.numero, local.numero)) { status('Forja atualizada'); await espera(600); return; }
    status('Nova versão disponível: ' + remoto.numero);
    const link = android ? remoto.apk : remoto.exe;
    q('.ab-botoes').innerHTML = '<button class="bt ouro" data-ab="baixar">Baixar atualização</button><button class="bt" data-ab="seguir">Continuar assim mesmo</button><small>Suas cartas continuam salvas: instale a nova por cima.</small>';
    await new Promise(ok => { q('.ab-botoes').onclick = e => { const b = e.target.closest('[data-ab]'); if (!b) return;
      if (b.dataset.ab === 'baixar' && link) { if (pc) root.almasApp.abrir(link); else root.location.href = link; }
      ok(); }; });
  }
  verificar().then(sair, sair);
  root.ForjaAbertura = { verificar: () => { tela.hidden = false; tela.classList.remove('saindo', 'pronta'); trava(); q('.ab-botoes').innerHTML = ''; status('Procurando atualizações', true); return verificar().then(sair, sair); } };
})(window);
